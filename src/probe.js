'use strict';

/**
 * Opt-in zero-emit native TypeScript 7.x (`tsgo` / `typescript/sync` / `tsc`)
 * probe for delta diagnostics.
 *
 * Strictly opt-in (`--probe`): never runs during a normal manifest/config scan.
 * Discovers `typescript/sync`, a `tsgo` binary, or a TypeScript 7.x `tsc`
 * binary, runs a zero-emit check (`--noEmit`), and computes delta diagnostics
 * against an optional pre-7 baseline `tsc` when available.
 */

const cp = require('node:child_process');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const semver = require('semver');

const { findTsconfig } = require('./tsconfig');

const DEFAULT_TIMEOUT_MS = 60000;
const VERSION_TIMEOUT_MS = 5000;

function isTs7Semver(v) {
  if (!v || !semver.valid(v)) return false;
  return semver.satisfies(v, '>=7.0.0', { includePrerelease: true }) || semver.major(v) >= 7;
}

function toPosix(p) {
  return String(p).split(path.sep).join('/');
}

function normalizeDiagFile(file, baseDir) {
  if (!file) return null;
  const trimmed = String(file).trim();
  if (!trimmed) return null;
  if (baseDir) {
    const abs = path.isAbsolute(trimmed) ? trimmed : path.resolve(baseDir, trimmed);
    const rel = path.relative(baseDir, abs);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return toPosix(rel);
    }
  }
  return toPosix(trimmed);
}

/**
 * Parse a single `tsc` / `tsgo` diagnostic line without backtracking regexes.
 * Supports:
 *   - `path/file.ts(12,5): error TS2322: msg`
 *   - `path/file.ts:12:5 - error TS2322: msg`
 *   - `error TS5107: msg`
 */
function parseDiagnosticLine(rawLine, baseDir) {
  const line = rawLine.trimEnd();
  if (!line) return null;
  const tagRe = /(error|warning|message) TS(\d+):/;
  const tagMatch = tagRe.exec(line);
  if (!tagMatch) return null;

  const category = tagMatch[1];
  const code = `TS${tagMatch[2]}`;
  const message = line.slice(tagMatch.index + tagMatch[0].length).trim();
  const prefix = line.slice(0, tagMatch.index).trimEnd();

  if (!prefix) {
    return { file: null, line: 1, column: 1, category, code, message };
  }

  // Standard paren format: `<file>(<line>,<col>):`
  if (prefix.endsWith('):')) {
    const open = prefix.lastIndexOf('(');
    if (open > 0) {
      const coords = prefix.slice(open + 1, -2).split(',');
      if (coords.length === 2 && /^\d+$/.test(coords[0]) && /^\d+$/.test(coords[1])) {
        return {
          file: normalizeDiagFile(prefix.slice(0, open), baseDir),
          line: Number(coords[0]),
          column: Number(coords[1]),
          category,
          code,
          message,
        };
      }
    }
  }

  // Colon format: `<file>:<line>:<col> -`
  if (prefix.endsWith('-')) {
    const loc = prefix.slice(0, -1).trimEnd();
    const lastColon = loc.lastIndexOf(':');
    const prevColon = lastColon > 0 ? loc.lastIndexOf(':', lastColon - 1) : -1;
    if (prevColon > 0) {
      const ln = loc.slice(prevColon + 1, lastColon);
      const col = loc.slice(lastColon + 1);
      if (/^\d+$/.test(ln) && /^\d+$/.test(col)) {
        return {
          file: normalizeDiagFile(loc.slice(0, prevColon), baseDir),
          line: Number(ln),
          column: Number(col),
          category,
          code,
          message,
        };
      }
    }
  }

  return null;
}

/**
 * Parse `tsc` / `tsgo` diagnostic output (`--pretty false`) into structured records.
 */
function parseTscDiagnostics(output, baseDir) {
  if (!output) return [];
  const diagnostics = [];
  const lines = String(output).split(/\r?\n/);
  for (const rawLine of lines) {
    const parsed = parseDiagnosticLine(rawLine, baseDir);
    if (parsed) diagnostics.push(parsed);
  }
  return diagnostics;
}

function diagnosticFingerprint(d) {
  return `${d.file || ''}|${d.line || 0}|${d.column || 0}|${d.category || 'error'}|${d.code || ''}|${d.message || ''}`;
}

/**
 * Compute multiset differential diagnostics between a baseline (e.g. TS 5/6)
 * and a target (TS 7.x / tsgo) run.
 *
 * @returns {{ added: Array, resolved: Array, unchanged: Array }}
 */
function diffDiagnostics(baseline, target) {
  const baseCounts = new Map();
  for (const d of baseline || []) {
    const fp = diagnosticFingerprint(d);
    baseCounts.set(fp, (baseCounts.get(fp) || 0) + 1);
  }
  const added = [];
  const unchanged = [];
  for (const d of target || []) {
    const fp = diagnosticFingerprint(d);
    const n = baseCounts.get(fp) || 0;
    if (n > 0) {
      baseCounts.set(fp, n - 1);
      unchanged.push(d);
    } else {
      added.push(d);
    }
  }
  const targetCounts = new Map();
  for (const d of target || []) {
    const fp = diagnosticFingerprint(d);
    targetCounts.set(fp, (targetCounts.get(fp) || 0) + 1);
  }
  const resolved = [];
  for (const d of baseline || []) {
    const fp = diagnosticFingerprint(d);
    const n = targetCounts.get(fp) || 0;
    if (n > 0) {
      targetCounts.set(fp, n - 1);
    } else {
      resolved.push(d);
    }
  }
  return { added, resolved, unchanged };
}

function isJsScript(filePath) {
  return /\.(?:[cm]?js)$/i.test(String(filePath || ''));
}

function resolveWindowsCmdShim(cmdPath) {
  try {
    const text = fs.readFileSync(cmdPath, 'utf8');
    const marker = '%dp0%\\';
    let idx = text.indexOf(marker);
    while (idx !== -1) {
      const start = idx + marker.length;
      let end = start;
      while (end < text.length && !/[\r\n"\s]/.test(text[end])) end++;
      const rel = text.slice(start, end);
      if (/\.(?:[cm]?js|exe)$/i.test(rel)) {
        const target = path.resolve(path.dirname(cmdPath), rel);
        if (fs.existsSync(target)) return target;
      }
      idx = text.indexOf(marker, end);
    }
  } catch (_) {
    /* ignore unreadable shim */
  }
  return null;
}

function spawnCommand(command, args, opts = {}) {
  const spawnOpts = {
    cwd: opts.cwd,
    encoding: 'utf8',
    timeout: opts.timeoutMs || DEFAULT_TIMEOUT_MS,
    windowsHide: true,
    shell: false,
  };
  let target = command;
  if (process.platform === 'win32' && /\.(?:cmd|bat)$/i.test(target)) {
    const unwrapped = resolveWindowsCmdShim(target);
    if (unwrapped) target = unwrapped;
  }
  if (isJsScript(target)) {
    return cp.spawnSync(process.execPath, [target, ...args], spawnOpts);
  }
  return cp.spawnSync(target, args, spawnOpts);
}

function probeBinaryVersion(command, cwd) {
  const run = spawnCommand(command, ['--version'], { cwd, timeoutMs: VERSION_TIMEOUT_MS });
  if (run.error) return { ok: false, version: null, error: run.error.message };
  const text = `${run.stdout || ''}\n${run.stderr || ''}`.trim();
  const m = text.match(/Version\s+([0-9]+\.[0-9]+\.[0-9]+[^\s,]*)/i) || text.match(/\b([0-9]+\.[0-9]+\.[0-9]+[^\s,]*)\b/);
  return {
    ok: run.status === 0,
    version: m ? m[1] : null,
    raw: text,
    error: run.status === 0 ? null : text || `exit code ${run.status}`,
  };
}

function readInstalledPkg(pkgDir) {
  try {
    const p = path.join(pkgDir, 'package.json');
    if (!fs.existsSync(p)) return null;
    const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
    return doc && typeof doc === 'object' ? doc : null;
  } catch (_) {
    return null;
  }
}

function resolveBinFromPkg(pkgDir, pkg, preferredNames) {
  if (!pkg || !pkg.bin) return null;
  let rel = null;
  if (typeof pkg.bin === 'string') {
    rel = pkg.bin;
  } else if (typeof pkg.bin === 'object') {
    for (const name of preferredNames) {
      if (typeof pkg.bin[name] === 'string') {
        rel = pkg.bin[name];
        break;
      }
    }
  }
  if (!rel) return null;
  const full = path.resolve(pkgDir, rel);
  return fs.existsSync(full) ? full : null;
}

function localBinCandidates(dir, binName) {
  const binDir = path.join(dir, 'node_modules', '.bin');
  const names =
    process.platform === 'win32'
      ? [`${binName}.cmd`, `${binName}.exe`, binName]
      : [binName];
  return names.map((n) => path.join(binDir, n)).filter((p) => fs.existsSync(p));
}

function isRunnableSyncModule(mod) {
  if (!mod || typeof mod !== 'object') return false;
  if (typeof mod.checkProject === 'function') return true;
  return (
    typeof mod.createProgram === 'function' &&
    typeof mod.getPreEmitDiagnostics === 'function' &&
    typeof mod.readConfigFile === 'function' &&
    typeof mod.parseJsonConfigFileContent === 'function'
  );
}

function uniqueDirs(dir, root) {
  const out = [];
  const seen = new Set();
  for (const d of [dir, root]) {
    if (!d) continue;
    const abs = path.resolve(d);
    if (!seen.has(abs)) {
      seen.add(abs);
      out.push(abs);
    }
  }
  return out;
}

/**
 * Discover a native TypeScript 7.x / tsgo runtime for `--probe`.
 * Preference order:
 *   1. Explicit `opts.probeModule` or `opts.probeBin`
 *   2. `typescript/sync` programmatic module (TS 7.1+)
 *   3. Local or PATH `tsgo` binary
 *   4. Local or PATH `tsc` binary reporting version >= 7.0.0
 */
function detectProbeRuntime(dir, opts = {}) {
  const dirs = uniqueDirs(dir, opts.root);

  if (opts.probeModule) {
    if (isRunnableSyncModule(opts.probeModule)) {
      return {
        available: true,
        kind: 'typescript-sync',
        mod: opts.probeModule,
        source: 'injected',
        version: opts.probeModule.version || null,
      };
    }
    return {
      available: false,
      explicit: true,
      error: 'Provided probeModule does not expose a runnable typescript/sync zero-emit API.',
    };
  }

  if (opts.probeBin) {
    const binPath = String(opts.probeBin).trim();
    const isPathLike = binPath.includes('/') || binPath.includes('\\') || binPath.startsWith('.');
    const resolved = isPathLike ? path.resolve(dir || process.cwd(), binPath) : binPath;
    if (isPathLike && !fs.existsSync(resolved)) {
      return {
        available: false,
        explicit: true,
        error: `Configured probe binary not found: ${resolved}`,
      };
    }
    const ver = probeBinaryVersion(resolved, dir);
    if (!ver.ok && ver.error) {
      return {
        available: false,
        explicit: true,
        error: `Could not execute probe binary "${resolved}": ${ver.error}`,
      };
    }
    return {
      available: true,
      kind: 'binary',
      name: path.basename(resolved),
      command: resolved,
      version: ver.version,
    };
  }

  // 1. Try programmatic `typescript/sync` (TypeScript 7.1+).
  if (opts.disableSyncApi !== true) {
    for (const d of dirs) {
      try {
        const localReq = createRequire(path.join(d, 'package.json'));
        const resolved = localReq.resolve('typescript/sync');
        const mod = localReq(resolved);
        if (isRunnableSyncModule(mod)) {
          const tsPkg = readInstalledPkg(path.join(d, 'node_modules', 'typescript'));
          return {
            available: true,
            kind: 'typescript-sync',
            mod,
            source: resolved,
            version: mod.version || (tsPkg && tsPkg.version) || null,
          };
        }
      } catch (_) {
        /* typescript/sync not installed in this directory */
      }
    }
  }

  // 2. Local `tsgo` binary (node_modules/.bin/tsgo or @typescript/native-preview).
  for (const d of dirs) {
    const bins = localBinCandidates(d, 'tsgo');
    if (bins.length > 0) {
      const ver = probeBinaryVersion(bins[0], d);
      if (ver.ok) {
        return { available: true, kind: 'binary', name: 'tsgo', command: bins[0], version: ver.version };
      }
    }
    const previewDir = path.join(d, 'node_modules', '@typescript', 'native-preview');
    const previewPkg = readInstalledPkg(previewDir);
    const previewBin = resolveBinFromPkg(previewDir, previewPkg, ['tsgo']);
    if (previewBin) {
      const ver = probeBinaryVersion(previewBin, d);
      if (ver.ok) {
        return {
          available: true,
          kind: 'binary',
          name: 'tsgo',
          command: previewBin,
          version: ver.version || (previewPkg && previewPkg.version) || null,
        };
      }
    }
  }

  // 3. Local TS 7.x `tsc` (including aliased `@typescript/native`).
  for (const d of dirs) {
    const candidates = [
      path.join(d, 'node_modules', 'typescript'),
      path.join(d, 'node_modules', '@typescript', 'native'),
    ];
    for (const pkgDir of candidates) {
      const pkg = readInstalledPkg(pkgDir);
      if (!pkg || pkg.name !== 'typescript' || !isTs7Semver(pkg.version)) continue;
      const bin = resolveBinFromPkg(pkgDir, pkg, ['tsc', 'tsgo']);
      if (bin) {
        return {
          available: true,
          kind: 'binary',
          name: path.basename(bin),
          command: bin,
          version: pkg.version,
        };
      }
    }
  }

  // 4. PATH lookup for `tsgo` or TS 7.x `tsc` (skipped when opts.searchPath === false).
  if (opts.searchPath !== false) {
    const tsgoVer = probeBinaryVersion('tsgo', dir);
    if (tsgoVer.ok) {
      return { available: true, kind: 'binary', name: 'tsgo', command: 'tsgo', version: tsgoVer.version };
    }
    const tscVer = probeBinaryVersion('tsc', dir);
    if (tscVer.ok && isTs7Semver(tscVer.version)) {
      return { available: true, kind: 'binary', name: 'tsc', command: 'tsc', version: tscVer.version };
    }
  }

  return {
    available: false,
    explicit: false,
    error:
      'Native TypeScript 7 compiler (typescript/sync, tsgo, or typescript >= 7.0) not found. Install @typescript/native-preview or typescript@^7.1.1-rc, or pass --probe-bin <path>.',
  };
}

/**
 * Discover an optional pre-7 `tsc` baseline for differential delta diagnostics.
 */
function detectBaselineRuntime(dir, opts = {}) {
  if (opts.baselineBin) {
    const binPath = String(opts.baselineBin).trim();
    const isPathLike = binPath.includes('/') || binPath.includes('\\') || binPath.startsWith('.');
    const resolved = isPathLike ? path.resolve(dir || process.cwd(), binPath) : binPath;
    if (isPathLike && !fs.existsSync(resolved)) return null;
    const ver = probeBinaryVersion(resolved, dir);
    return ver.ok
      ? { kind: 'binary', name: path.basename(resolved), command: resolved, version: ver.version }
      : null;
  }

  const dirs = uniqueDirs(dir, opts.root);
  for (const d of dirs) {
    const tsDir = path.join(d, 'node_modules', 'typescript');
    const pkg = readInstalledPkg(tsDir);
    if (pkg && pkg.version && semver.valid(pkg.version) && !isTs7Semver(pkg.version)) {
      const bin = resolveBinFromPkg(tsDir, pkg, ['tsc']);
      if (bin) {
        return { kind: 'binary', name: 'tsc', command: bin, version: pkg.version };
      }
    }
    const shimDir = path.join(d, 'node_modules', '@typescript', 'typescript6');
    const shimPkg = readInstalledPkg(shimDir);
    if (shimPkg) {
      const bin = resolveBinFromPkg(shimDir, shimPkg, ['tsc']);
      if (bin) {
        return { kind: 'binary', name: 'tsc', command: bin, version: shimPkg.version || null };
      }
    }
  }
  return null;
}

function diagCategoryName(cat) {
  if (typeof cat === 'string') return cat.toLowerCase();
  if (cat === 0) return 'warning';
  if (cat === 1) return 'error';
  return 'message';
}

function flattenSyncMessage(mod, messageText) {
  if (typeof messageText === 'string') return messageText;
  if (typeof mod.flattenDiagnosticMessageText === 'function') {
    return mod.flattenDiagnosticMessageText(messageText, '\n');
  }
  if (messageText && typeof messageText.messageText === 'string') return messageText.messageText;
  return String(messageText || '');
}

function normalizeSyncDiagnostic(mod, d, baseDir) {
  let file = null;
  let line = 1;
  let column = 1;
  if (d && d.file && typeof d.file.fileName === 'string') {
    file = normalizeDiagFile(d.file.fileName, baseDir);
    if (typeof d.start === 'number' && typeof d.file.getLineAndCharacterOfPosition === 'function') {
      const lc = d.file.getLineAndCharacterOfPosition(d.start);
      line = lc.line + 1;
      column = lc.character + 1;
    }
  } else if (d && typeof d.file === 'string') {
    file = normalizeDiagFile(d.file, baseDir);
    if (typeof d.line === 'number') line = d.line;
    if (typeof d.column === 'number') column = d.column;
  }
  const codeVal = typeof d.code === 'string' && d.code.startsWith('TS') ? d.code : `TS${d.code}`;
  return {
    file,
    line,
    column,
    category: diagCategoryName(d.category),
    code: codeVal,
    message: flattenSyncMessage(mod, d.messageText != null ? d.messageText : d.message).trim(),
  };
}

/**
 * Run a single zero-emit compiler probe against `tsconfigPath`.
 */
function runCompilerProbe(runtime, tsconfigPath, opts = {}) {
  const baseDir = path.dirname(tsconfigPath);
  if (runtime.kind === 'typescript-sync') {
    const mod = runtime.mod;
    try {
      let rawDiags;
      if (typeof mod.checkProject === 'function') {
        const res = mod.checkProject(tsconfigPath, { noEmit: true });
        rawDiags = Array.isArray(res) ? res : (res && res.diagnostics) || [];
      } else {
        const readRes = mod.readConfigFile(tsconfigPath, (p) => fs.readFileSync(p, 'utf8'));
        if (readRes && readRes.error) {
          rawDiags = [readRes.error];
        } else {
          const parsed = mod.parseJsonConfigFileContent(
            readRes.config,
            mod.sys || {
              useCaseSensitiveFileNames: process.platform !== 'win32',
              readDirectory: () => [],
              fileExists: (p) => fs.existsSync(p),
              readFile: (p) => fs.readFileSync(p, 'utf8'),
            },
            baseDir
          );
          const program = mod.createProgram({
            rootNames: parsed.fileNames || [],
            options: Object.assign({}, parsed.options || {}, { noEmit: true }),
          });
          rawDiags = (parsed.errors || []).concat(mod.getPreEmitDiagnostics(program) || []);
        }
      }
      const diagnostics = rawDiags.map((d) => normalizeSyncDiagnostic(mod, d, baseDir));
      const hasError = diagnostics.some((d) => d.category === 'error');
      return {
        ok: !hasError,
        exitCode: hasError ? 1 : 0,
        diagnostics,
        version: runtime.version || null,
        error: null,
      };
    } catch (e) {
      return {
        ok: false,
        exitCode: 2,
        diagnostics: [],
        version: runtime.version || null,
        error: `typescript/sync probe failed: ${e.message}`,
      };
    }
  }

  // Binary execution: always pass --noEmit --pretty false -p <tsconfigPath>.
  const args = ['--noEmit', '--pretty', 'false', '-p', tsconfigPath];
  const run = spawnCommand(runtime.command, args, {
    cwd: baseDir,
    timeoutMs: opts.timeoutMs || DEFAULT_TIMEOUT_MS,
  });
  if (run.error) {
    return {
      ok: false,
      exitCode: null,
      diagnostics: [],
      version: runtime.version || null,
      error: `Failed to spawn ${runtime.command}: ${run.error.message}`,
    };
  }
  const combined = `${run.stdout || ''}\n${run.stderr || ''}`;
  const diagnostics = parseTscDiagnostics(combined, baseDir);
  return {
    ok: run.status === 0,
    exitCode: run.status,
    diagnostics,
    version: runtime.version || null,
    error:
      run.status !== 0 && diagnostics.length === 0
        ? combined.trim() || `${runtime.command} exited with status ${run.status}`
        : null,
  };
}

/**
 * Run the opt-in zero-emit TS 7.x delta diagnostic probe for a project dir.
 * Never throws on missing compiler; returns a structured graceful fallback.
 */
function probeProject(dir, opts = {}) {
  const tsconfigPath = opts.tsconfigPath || findTsconfig(dir);
  if (!tsconfigPath || !fs.existsSync(tsconfigPath)) {
    return {
      requested: true,
      ran: false,
      available: false,
      explicitError: false,
      engine: null,
      command: null,
      version: null,
      exitCode: null,
      deltaMode: null,
      diagnostics: [],
      deltaDiagnostics: [],
      resolvedDiagnostics: [],
      unchangedCount: 0,
      baseline: { ran: false, version: null, diagnosticCount: 0 },
      error: 'No tsconfig.json found to probe.',
    };
  }

  const runtime = detectProbeRuntime(dir, opts);
  if (!runtime.available) {
    return {
      requested: true,
      ran: false,
      available: false,
      explicitError: !!runtime.explicit,
      engine: null,
      command: null,
      version: null,
      exitCode: null,
      deltaMode: null,
      diagnostics: [],
      deltaDiagnostics: [],
      resolvedDiagnostics: [],
      unchangedCount: 0,
      baseline: { ran: false, version: null, diagnosticCount: 0 },
      error: runtime.error,
    };
  }

  const targetRun = runCompilerProbe(runtime, tsconfigPath, opts);
  const baselineRuntime = opts.noBaseline ? null : detectBaselineRuntime(dir, opts);
  const sameCommand =
    baselineRuntime &&
    runtime.command &&
    path.resolve(baselineRuntime.command) === path.resolve(runtime.command);

  if (baselineRuntime && !sameCommand) {
    const baseRun = runCompilerProbe(baselineRuntime, tsconfigPath, opts);
    if (!baseRun.error) {
      const diff = diffDiagnostics(baseRun.diagnostics, targetRun.diagnostics);
      return {
        requested: true,
        ran: true,
        available: true,
        explicitError: false,
        engine: runtime.kind,
        command: runtime.command || runtime.source,
        version: runtime.version || targetRun.version,
        exitCode: targetRun.exitCode,
        deltaMode: 'differential',
        diagnostics: targetRun.diagnostics,
        deltaDiagnostics: diff.added,
        resolvedDiagnostics: diff.resolved,
        unchangedCount: diff.unchanged.length,
        baseline: {
          ran: true,
          version: baselineRuntime.version || baseRun.version,
          diagnosticCount: baseRun.diagnostics.length,
        },
        error: targetRun.error,
      };
    }
  }

  return {
    requested: true,
    ran: true,
    available: true,
    explicitError: false,
    engine: runtime.kind,
    command: runtime.command || runtime.source,
    version: runtime.version || targetRun.version,
    exitCode: targetRun.exitCode,
    deltaMode: 'target-only',
    diagnostics: targetRun.diagnostics,
    deltaDiagnostics: targetRun.diagnostics,
    resolvedDiagnostics: [],
    unchangedCount: 0,
    baseline: { ran: false, version: null, diagnosticCount: 0 },
    error: targetRun.error,
  };
}

module.exports = {
  parseTscDiagnostics,
  diagnosticFingerprint,
  diffDiagnostics,
  detectProbeRuntime,
  detectBaselineRuntime,
  runCompilerProbe,
  probeProject,
};
