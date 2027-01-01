'use strict';

/**
 * GitHub Action entry point. No @actions/* packages — only the bundled core —
 * to keep the runtime dependency surface to `semver` alone.
 *
 * Reads inputs from the environment (GitHub sets INPUT_<NAME>), emits workflow
 * commands (::error/::warning/::notice) as annotations, sets outputs, and can
 * write a SARIF file for GitHub code scanning.
 */

const path = require('node:path');
const fs = require('node:fs');
const core = require('./core');
const { humanReport, humanReportMany, jsonReport, jsonReportMany, peerText } = require('./report');
const { buildSarif } = require('./sarif');

// GitHub uppercases the input name and replaces spaces with underscores, keeps
// dashes. So `package-dir` -> INPUT_PACKAGE-DIR. Be tolerant of both forms.
function getInput(name, fallback) {
  const keys = ['INPUT_' + name.toUpperCase(), 'INPUT_' + name.toUpperCase().replace(/-/g, '_')];
  for (const key of keys) {
    const v = process.env[key];
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return fallback;
}

function getBoolInput(name, fallback) {
  const v = getInput(name, null);
  if (v == null) return fallback;
  return /^(true|1|yes|on)$/i.test(v);
}

function escapeData(s) {
  return String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}
function emit(cmd, message) {
  process.stdout.write(`::${cmd}::${escapeData(message)}\n`);
}
function setOutput(name, value) {
  const file = process.env.GITHUB_OUTPUT;
  if (file) {
    const delim = `ghadelimiter_${name}_${Buffer.byteLength(String(value))}`;
    fs.appendFileSync(file, `${name}<<${delim}\n${value}\n${delim}\n`);
  } else {
    process.stdout.write(`::set-output name=${name}::${escapeData(value)}\n`);
  }
}
function appendSummary(md) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) {
    try {
      fs.appendFileSync(file, md + '\n');
    } catch (_) {
      /* ignore */
    }
  }
}

function summarizeProbe(results, probeEnabled) {
  if (!probeEnabled) {
    return { status: 'disabled', added: 0, resolved: 0, hasExplicitError: false, firstError: null };
  }
  let ran = false;
  let hasError = false;
  let hasExplicitError = false;
  let firstError = null;
  let added = 0;
  let resolved = 0;
  for (const r of results) {
    const p = r && r.probe;
    if (!p) continue;
    if (p.ran) {
      ran = true;
      added += (p.deltaDiagnostics && p.deltaDiagnostics.length) || 0;
      resolved += (p.resolvedDiagnostics && p.resolvedDiagnostics.length) || 0;
    }
    if (p.explicitError) {
      hasExplicitError = true;
      hasError = true;
      if (!firstError) firstError = p.error;
    } else if (p.ran && p.error) {
      hasError = true;
      if (!firstError) firstError = p.error;
    }
  }
  const status = hasError ? 'error' : ran ? 'ran' : 'unavailable';
  return { status, added, resolved, hasExplicitError, firstError };
}

function writeProbeOutputs(probeStats) {
  setOutput('probe-status', probeStats.status);
  setOutput('probe-added-count', String(probeStats.added));
  setOutput('probe-resolved-count', String(probeStats.resolved));
}

function probeSummarySuffix(probeStats) {
  if (probeStats.status === 'disabled') return '';
  if (probeStats.status === 'ran') {
    return `\n\nProbe: **ran** (${probeStats.added} added, ${probeStats.resolved} resolved).`;
  }
  if (probeStats.status === 'unavailable') {
    return '\n\nProbe: **unavailable** (no native TypeScript 7 compiler found).';
  }
  return `\n\nProbe: **error** (${probeStats.firstError || 'see error annotation above'}).`;
}

function emitProbeNotices(results) {
  for (const r of results) {
    const p = r && r.probe;
    if (!p) continue;
    if (p.explicitError || (p.ran && p.error)) {
      emit('error', `ts7-compat-guard probe: ${p.error}`);
    } else if (!p.ran) {
      emit('notice', `ts7-compat-guard probe not run (unavailable): ${p.error}`);
    }
  }
}

function annotateConflicts(result, mode) {
  // dependencies — severity is per-entry since v3 (shim downgrades, partial support)
  for (const conf of result.conflicts) {
    const severity = conf.severity || (result.ts7 ? 'conflict' : 'warning');
    if (severity === 'conflict') {
      emit('error', `CONFLICT: ${conf.pkg} — ${conf.reason} Fix: ${conf.fix}`);
    } else if (conf.downgradedByShim) {
      emit(
        'warning',
        `${conf.pkg} — ${conf.reason} (downgraded: TS6 API shim present) Fix: ${conf.fix}`
      );
    } else if (conf.partial) {
      emit(
        'warning',
        `${conf.pkg} — partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ''}. ${conf.reason} Fix: ${conf.fix}`
      );
    } else {
      emit(
        'warning',
        `${conf.pkg} will break when typescript is upgraded to ^7 — plan migration now. Fix: ${conf.fix}`
      );
    }
  }
  // installed-tree peer findings — warning by default, error with strict-peers
  for (const p of result.peerFindings || []) {
    emit(p.severity === 'conflict' ? 'error' : 'warning', peerText(p));
  }
  // TS7-ready notices — informational, never fail
  for (const n of result.notices || []) {
    emit(
      'notice',
      `NOTICE: ${n.pkg} ${n.effectiveVersion} — TS7 supported since ${n.readySince || n.ts7Ready}${n.source ? ` (source: ${n.source}${n.checkedAt ? `, checked ${n.checkedAt}` : ''})` : ''}`
    );
  }
  if (result.shim && result.shim.present) {
    emit(
      'notice',
      `TS6 API shim present (@typescript/typescript6) — Compiler-API conflicts downgraded to warnings. See ${result.shim.helpUri}`
    );
  }
  // tsconfig removed options — annotate on the tsconfig.json file/line,
  // pathed relative to the workspace so GitHub links the annotation correctly.
  const tsFindings = (result.tsconfig && result.tsconfig.findings) || [];
  const tsFile =
    result.tsconfig && result.tsconfig.absPath
      ? path.relative(process.cwd(), result.tsconfig.absPath).split(path.sep).join('/')
      : result.tsconfig && result.tsconfig.path;
  for (const f of tsFindings) {
    const loc = tsFile ? `file=${tsFile},line=${f.line},col=${f.column}` : '';
    const cmd = f.severity === 'conflict' ? 'error' : 'warning';
    const prefix = f.severity === 'conflict' ? 'CONFLICT' : 'WARNING';
    emit(
      loc ? `${cmd} ${loc}` : cmd,
      `${prefix}: tsconfig ${f.option} — ${f.reason} Fix: ${f.fix}`
    );
  }
  // advisories — non-failing notices
  for (const a of result.risks || []) {
    const loc = tsFile ? `file=${tsFile},line=${a.line},col=${a.column}` : '';
    emit(loc ? `notice ${loc}` : 'notice', `ADVISORY: ${a.title} — ${a.reason} Fix: ${a.fix}`);
  }
  // opt-in native TS 7.x probe delta diagnostics
  const probeDelta = (result.probe && result.probe.ran && result.probe.deltaDiagnostics) || [];
  for (const d of probeDelta) {
    const absDiag = d.file && result.dir ? path.resolve(result.dir, d.file) : null;
    const diagFile = absDiag
      ? path.relative(process.cwd(), absDiag).split(path.sep).join('/')
      : d.file || tsFile;
    const loc = diagFile ? `file=${diagFile},line=${d.line || 1},col=${d.column || 1}` : '';
    const cmd = d.category === 'error' && mode !== 'warn' ? 'error' : 'warning';
    emit(loc ? `${cmd} ${loc}` : cmd, `PROBE DELTA [${d.code}]: ${d.message}`);
  }
}

function main() {
  const dirInput = getInput('package-dir', '.');
  const mode = getInput('mode', 'fail');
  const recursive = getBoolInput('recursive', false);
  const sarifFile = getInput('sarif-file', null);
  const ignoreInput = getInput('ignore', '');
  const useConfig = getBoolInput('config', true);
  const targetTs = getInput('target-ts', null);
  const strictPeers = getBoolInput('strict-peers', false);
  const strictUndetermined = getBoolInput('strict-undetermined', false);
  const peers = getBoolInput('peers', true);
  const probeBin = getInput('probe-bin', null);
  const probeBaseline = getInput('probe-baseline', null);
  const probe = getBoolInput('probe', false) || !!probeBin;

  if (targetTs != null && !require('semver').valid(String(targetTs).trim())) {
    emit('error', `ts7-compat-guard: target-ts must be an exact semver version like 7.1.2, got "${targetTs}"`);
    process.exitCode = 1;
    return;
  }

  const resolvedDir = path.resolve(process.cwd(), dirInput);

  let config = {};
  try {
    if (useConfig) config = core.loadConfig(resolvedDir);
  } catch (e) {
    emit('error', `ts7-compat-guard: ${e.message}`);
    process.exitCode = 1;
    return;
  }

  const ignore = []
    .concat(Array.isArray(config.ignore) ? config.ignore : [])
    .concat(
      String(ignoreInput)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
  const extraDb = config.db && typeof config.db === 'object' ? config.db : {};
  const effectiveMode = mode === 'warn' || mode === 'fail' ? mode : config.mode || 'fail';
  const analyzeOpts = {
    extraDb,
    ignore,
    peers,
    strictPeers,
    strictUndetermined,
    targetTs: targetTs || undefined,
    probe,
    probeBin: probeBin || undefined,
    baselineBin: probeBaseline || undefined,
  };
  const version = safeVersion();

  if (recursive) {
    let dirs;
    try {
      dirs = core.findPackageDirs(resolvedDir);
    } catch (e) {
      emit('error', `ts7-compat-guard: ${e.message}`);
      process.exitCode = 1;
      return;
    }
    if (dirs.length === 0) {
      emit('error', `ts7-compat-guard: no package.json found under ${resolvedDir}`);
      process.exitCode = 1;
      return;
    }
    const agg = core.analyzeMany(dirs, Object.assign({ root: resolvedDir }, analyzeOpts));
    process.stdout.write(humanReportMany(agg, { color: false, root: resolvedDir }).join('\n') + '\n');
    for (const r of agg.results) {
      if (r.conflicts) annotateConflicts(r, effectiveMode);
    }
    emitProbeNotices(agg.results);
    if (sarifFile) writeSarif(agg.results, resolvedDir, version, sarifFile);

    const json = jsonReportMany(agg, { root: resolvedDir });
    const probeStats = summarizeProbe(agg.results, probe);
    const activeCount = agg.results.reduce((n, r) => n + (r.activeConflictCount || 0), 0);
    setOutput('ts7', String(agg.results.some((r) => r.ts7)));
    setOutput('conflict-count', String(activeCount));
    setOutput('tsconfig-count', String(agg.summary.totalTsconfigFindings));
    setOutput('advisory-count', String(agg.summary.totalAdvisories));
    setOutput('notice-count', String(agg.summary.totalNotices || 0));
    setOutput('peer-count', String(agg.summary.totalPeerFindings || 0));
    setOutput('shim-detected', String(!!agg.summary.shimDetected));
    setOutput('undetermined-count', String(agg.summary.undeterminedPackages || 0));
    const rootResult = agg.results.find((r) => r.typescript && r.typescript.effectiveVersion) || null;
    setOutput('ts-version', rootResult ? rootResult.typescript.effectiveVersion : '');
    setOutput('ts-source', rootResult ? rootResult.typescript.effectiveSource : '');
    setOutput('status', agg.summary.activeConflictPackages > 0 ? 'conflict' : agg.summary.packagesWithConflicts > 0 ? 'warning' : agg.summary.totalAdvisories > 0 ? 'advisory' : (agg.summary.totalNotices || 0) > 0 ? 'notice' : (agg.summary.undeterminedPackages || 0) > 0 ? 'undetermined' : 'clean');
    writeProbeOutputs(probeStats);
    setOutput('json', JSON.stringify(json));
    staleDbNotice(agg.results.find((r) => r.dbStale && r.dbStale.stale));
    for (const r of agg.results) undeterminedNotice(r);
    if (peers && !agg.summary.peerScanRan) {
      emit(
        'notice',
        'ts7-compat-guard: installed-tree peer scan not run — no node_modules found; run npm install for full coverage.'
      );
    }
    appendSummary(
      `### ts7-compat-guard\n\nScanned **${agg.summary.packagesScanned}** package(s): ` +
        `**${agg.summary.activeConflictPackages}** with active conflicts, ` +
        `**${agg.summary.packagesWithConflicts - agg.summary.activeConflictPackages}** with warnings, ` +
        `**${agg.summary.totalPeerFindings || 0}** installed-tree peer finding(s), ` +
        `**${agg.summary.totalNotices || 0}** notice(s), ` +
        `**${agg.summary.totalAdvisories}** advisory(ies)` +
        `${agg.summary.shimDetected ? ' — TS6 API shim detected' : ''}.` +
        probeSummarySuffix(probeStats)
    );

    if (probeStats.hasExplicitError || (effectiveMode === 'fail' && probeStats.status === 'error')) {
      process.exitCode = 1;
    } else if (effectiveMode === 'fail' && agg.summary.activeConflictPackages > 0) {
      emit('error', `ts7-compat-guard failed: ${agg.summary.activeConflictPackages} package(s) have active TypeScript 7 conflicts.`);
      process.exitCode = 1;
    } else {
      process.exitCode = 0;
    }
    return;
  }

  // ---- single ----
  let result;
  try {
    result = core.analyzeDir(resolvedDir, analyzeOpts);
  } catch (e) {
    emit('error', `ts7-compat-guard: ${e.message}`);
    process.exitCode = 1;
    return;
  }

  process.stdout.write(humanReport(result, { color: false }).join('\n') + '\n');

  const json = jsonReport(result);
  const probeStats = summarizeProbe([result], probe);
  const tsCount = (result.tsconfig && result.tsconfig.findings.length) || 0;
  setOutput('ts7', String(result.ts7));
  setOutput('conflict-count', String(result.activeConflictCount));
  setOutput('tsconfig-count', String(tsCount));
  setOutput('advisory-count', String(result.advisoryCount));
  setOutput('notice-count', String(result.noticeCount || 0));
  setOutput('peer-count', String(result.peerFindingCount || 0));
  setOutput('shim-detected', String(!!(result.shim && result.shim.present)));
  setOutput('ts-version', result.typescript.effectiveVersion || '');
  setOutput('ts-source', result.typescript.effectiveSource || '');
  setOutput('undetermined-count', String(result.typescript.undetermined ? 1 : 0));
  setOutput('status', json.status);
  writeProbeOutputs(probeStats);
  setOutput('json', JSON.stringify(json));

  const probeDeltaCount = (result.probe && result.probe.ran && result.probe.deltaDiagnostics.length) || 0;
  const anyFinding =
    result.conflicts.length > 0 ||
    tsCount > 0 ||
    result.advisoryCount > 0 ||
    (result.noticeCount || 0) > 0 ||
    (result.peerFindingCount || 0) > 0 ||
    (result.shim && result.shim.present) ||
    probeDeltaCount > 0;
  if (anyFinding) annotateConflicts(result, effectiveMode);
  else if (!probe || probeStats.status === 'ran') {
    emit('notice', 'ts7-compat-guard: no TypeScript 7.0 / tsgo readiness issues found.');
  }
  emitProbeNotices([result]);
  if (result.peerScan && !result.peerScan.disabled && !result.peerScan.ran) {
    emit(
      'notice',
      'ts7-compat-guard: installed-tree peer scan not run — no node_modules found; run npm install for full coverage.'
    );
  }
  staleDbNotice(result.dbStale && result.dbStale.stale ? result : null);
  undeterminedNotice(result);

  if (sarifFile) writeSarif([result], resolvedDir, version, sarifFile);

  appendSummary(
    `### ts7-compat-guard\n\n\`typescript\` ${result.typescript.raw || 'n/a'} → ` +
      `${result.ts7 ? (result.ts71 ? 'TypeScript 7.1+ detected' : 'TypeScript 7.0 detected') : result.typescript.undetermined ? 'undetermined' : 'TypeScript 6.x'} · ` +
      `**${result.activeConflictCount}** conflict(s), **${result.warningCount}** warning(s), ` +
      `**${result.peerFindingCount || 0}** installed-tree peer finding(s), ` +
      `**${result.advisoryCount}** advisory(ies) (status: ${json.status}).` +
      probeSummarySuffix(probeStats)
  );

  if (probeStats.hasExplicitError || (effectiveMode === 'fail' && probeStats.status === 'error')) {
    process.exitCode = 1;
  } else if (effectiveMode === 'fail' && result.hasActiveConflict) {
    emit('error', `ts7-compat-guard failed: ${result.activeConflictCount} build-breaking TypeScript 7 conflict(s) detected.`);
    process.exitCode = 1;
  } else {
    process.exitCode = 0;
  }
}

function undeterminedNotice(result) {
  const und = result && result.typescript && result.typescript.undetermined;
  if (!und) return;
  emit(
    'notice',
    `ts7-compat-guard: typescript "${und.spec}" → undetermined: ${und.reason}; run npm install for a definite answer.`
  );
}

function staleDbNotice(result) {
  if (!result) return;
  emit(
    'notice',
    `ts7-compat-guard: readiness db generated ${result.dbStale.generatedAt} (${result.dbStale.days} days ago) — entries may be stale; refresh with \`ts7-compat-guard db --check\`.`
  );
}

function writeSarif(results, root, version, file) {
  try {
    const sarif = buildSarif(results, { root, version });
    const abs = path.resolve(process.cwd(), file);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, JSON.stringify(sarif, null, 2) + '\n');
    emit('notice', `ts7-compat-guard: SARIF written to ${file}`);
  } catch (e) {
    emit('warning', `ts7-compat-guard: could not write SARIF to ${file}: ${e.message}`);
  }
}

/**
 * The version is injected at build time via esbuild --define.
 *
 * It used to be `require('../package.json').version`, but esbuild inlines the
 * WHOLE manifest when it sees that, so any unrelated package.json edit — a new
 * script, an allowScripts entry — changed dist/action.js and reddened the
 * bundle-drift job. That happened three times in one day. Injecting just the
 * string keeps the bundle a function of the source only.
 */
function safeVersion() {
  if (typeof __TS7_VERSION__ === 'string') return __TS7_VERSION__;
  // Unbundled (src/ ships to npm, where the define does not exist). Read at
  // runtime rather than `require('../package.json')` — esbuild cannot inline a
  // readFileSync, so the bundle stays decoupled from the manifest.
  try {
    const fs = require('node:fs');
    const path = require('node:path');
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version;
  } catch (_) {
    return '0.0.0';
  }
}

if (require.main === module) {
  main();
}

module.exports = { main, getInput, getBoolInput, summarizeProbe };
