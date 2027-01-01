'use strict';

/**
 * Zero-dependency test runner. Exercises the pure core, report layer, SARIF,
 * the CLI (in-process AND spawned), the Action entry, and the bundled dist.
 * Covers every acceptance criterion plus all v1 hardening features.
 */

const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const core = require('../src/core');
const report = require('../src/report');
const sarif = require('../src/sarif');
const cli = require('../src/cli');

const FIX = (name) => path.join(__dirname, 'fixtures', name);
const CLI_PATH = path.join(__dirname, '..', 'src', 'cli.js');
const ACTION_PATH = path.join(__dirname, '..', 'src', 'action.js');
const DIST = path.join(__dirname, '..', 'dist', 'action.js');

let passed = 0;
let failed = 0;

const pending = [];
function test(name, fn) {
  try {
    const r = fn();
    if (r && typeof r.then === 'function') {
      // Async test — settled before the summary prints (see the end of file).
      pending.push(
        r.then(
          () => {
            passed++;
            process.stdout.write(`  ✓ ${name}\n`);
          },
          (e) => {
            failed++;
            process.stdout.write(`  ✗ ${name}\n    ${e.message}\n`);
          }
        )
      );
      return;
    }
    passed++;
    process.stdout.write(`  ✓ ${name}\n`);
  } catch (e) {
    failed++;
    process.stdout.write(`  ✗ ${name}\n    ${e.message}\n`);
  }
}
function section(name) {
  process.stdout.write(`\n${name}\n`);
}

function runCli(argv) {
  let out = '';
  let err = '';
  const code = cli.run(argv, { out: (s) => (out += s), err: (s) => (err += s), isTTY: false });
  return { code, out, err };
}
function spawnCli(args, opts = {}) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], { encoding: 'utf8', ...opts });
}
function spawnAction(env, script = ACTION_PATH, opts = {}) {
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: Object.assign({}, process.env, env),
    ...opts,
  });
}

// -------------------- core: version analysis --------------------
section('core.analyzeTypescriptVersion');
const tv = core.analyzeTypescriptVersion;
test('^7.0.0 -> TS7', () => assert.strictEqual(tv('^7.0.0').ts7, true));
test('^7 -> TS7', () => assert.strictEqual(tv('^7').ts7, true));
test('7.x -> TS7', () => assert.strictEqual(tv('7.x').ts7, true));
test('>=7.0.0 -> TS7', () => assert.strictEqual(tv('>=7.0.0').ts7, true));
test('7.0.0-beta.1 prerelease -> TS7', () => assert.strictEqual(tv('7.0.0-beta.1').ts7, true));
test('8.0.0 -> TS7', () => assert.strictEqual(tv('8.0.0').ts7, true));
test('workspace:^7.0.0 -> TS7', () => assert.strictEqual(tv('workspace:^7.0.0').ts7, true));
test('npm:typescript@^7 alias -> TS7', () => assert.strictEqual(tv('npm:typescript@^7').ts7, true));
test('^6.2.0 -> not TS7', () => assert.strictEqual(tv('^6.2.0').ts7, false));
test('~6.5 -> not TS7', () => assert.strictEqual(tv('~6.5').ts7, false));
test('5.4.0 -> not TS7', () => assert.strictEqual(tv('5.4.0').ts7, false));
test('null -> not TS7, not satisfiable', () => {
  const r = tv(null);
  assert.strictEqual(r.ts7, false);
  assert.strictEqual(r.satisfiable, false);
});
test('"*" -> not TS7 (conservative)', () => assert.strictEqual(tv('*').ts7, false));
test('"latest" tag -> not TS7 (conservative)', () => assert.strictEqual(tv('latest').ts7, false));
test('git url -> not TS7 (conservative)', () =>
  assert.strictEqual(tv('git+https://github.com/microsoft/TypeScript.git').ts7, false));

// -------------------- core: typescript spec source --------------------
section('core.getTypescriptSpec (precedence)');
test('override wins over devDependency', () => {
  const s = core.getTypescriptSpec({
    devDependencies: { typescript: '^7.0.0' },
    overrides: { typescript: '^6.5.0' },
  });
  assert.strictEqual(s.raw, '^6.5.0');
  assert.strictEqual(s.source, 'overrides');
});
test('resolutions detected when no dep', () => {
  const s = core.getTypescriptSpec({ resolutions: { typescript: '7.0.2' } });
  assert.strictEqual(s.source, 'resolutions');
});
test('pnpm.overrides detected', () => {
  const s = core.getTypescriptSpec({ pnpm: { overrides: { typescript: '^7' } } });
  assert.strictEqual(s.source, 'pnpm.overrides');
});
test('nested (scoped) override ignored', () => {
  const s = core.getTypescriptSpec({ overrides: { 'some-dep': { typescript: '^7' } }, devDependencies: { typescript: '^6.0.0' } });
  assert.strictEqual(s.source, 'devDependencies');
});

// -------------------- core: analyze --------------------
section('core.analyze / analyzeDir');
test('ts7 + vue tools -> conflicts, ts7 true', () => {
  const r = core.analyzeDir(FIX('ts7-vue'));
  assert.strictEqual(r.ts7, true);
  const names = r.conflicts.map((c) => c.pkg);
  assert.ok(names.includes('@vue/language-tools'));
  assert.ok(names.includes('vue-tsc'));
  assert.ok(!names.includes('typescript'));
});
test('ts6 + vue tools -> conflicts present but ts7 false', () => {
  const r = core.analyzeDir(FIX('ts6-vue'));
  assert.strictEqual(r.ts7, false);
  assert.ok(r.conflicts.length > 0);
});
test('ts7 + clean -> no conflicts', () => {
  const r = core.analyzeDir(FIX('ts7-clean'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.conflicts.length, 0);
});
test('no typescript key + conflicting dep -> ts7 false', () => {
  const r = core.analyzeDir(FIX('no-typescript'));
  assert.strictEqual(r.ts7, false);
  assert.strictEqual(r.conflicts.length, 1);
  assert.strictEqual(r.conflicts[0].pkg, 'ts-morph');
});
test('overrides pin typescript to ^6 -> ts7 false (fix recognised)', () => {
  const r = core.analyzeDir(FIX('overrides-pin'));
  assert.strictEqual(r.ts7, false);
  assert.strictEqual(r.typescript.source, 'overrides');
  assert.ok(r.conflicts.length > 0); // still warns
});
test('resolutions pin typescript to 7 -> ts7 true', () => {
  const r = core.analyzeDir(FIX('resolutions-ts7'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.source, 'resolutions');
  assert.strictEqual(r.conflicts[0].pkg, 'ts-morph');
});
test('ignore option removes a conflict and records it', () => {
  const r = core.analyzeDir(FIX('config-ignore'), { ignore: ['ts-node'] });
  const names = r.conflicts.map((c) => c.pkg);
  assert.ok(!names.includes('ts-node'));
  assert.ok(names.includes('@vue/language-tools'));
  assert.strictEqual(r.ignored[0].pkg, 'ts-node');
});
test('extraDb adds a detected package', () => {
  const r = core.analyze(
    { devDependencies: { typescript: '^7.0.0', 'my-ts-tool': '^1.0.0' } },
    { extraDb: { 'my-ts-tool': { reason: 'custom', fix: 'do x' } } }
  );
  assert.ok(r.conflicts.some((c) => c.pkg === 'my-ts-tool'));
});
test('missing package.json throws ENOPKG', () => {
  assert.throws(() => core.analyzeDir(FIX('does-not-exist')), /No package.json/);
});
test('expanded db includes ts-loader, typedoc, api-extractor', () => {
  assert.ok(core.builtinDb['ts-loader']);
  assert.ok(core.builtinDb['typedoc']);
  assert.ok(core.builtinDb['@microsoft/api-extractor']);
});

// -------------------- core: exit codes --------------------
section('core.exitCodeFor');
test('fail + ts7 + conflicts -> 1', () =>
  assert.strictEqual(core.exitCodeFor(core.analyzeDir(FIX('ts7-vue')), 'fail'), 1));
test('fail + ts6 + conflicts -> 0', () =>
  assert.strictEqual(core.exitCodeFor(core.analyzeDir(FIX('ts6-vue')), 'fail'), 0));
test('warn + ts7 + conflicts -> 0', () =>
  assert.strictEqual(core.exitCodeFor(core.analyzeDir(FIX('ts7-vue')), 'warn'), 0));

// -------------------- core: recursion --------------------
section('core.findPackageDirs / analyzeMany');
test('findPackageDirs returns root + 2 workspace pkgs, skips node_modules', () => {
  // create a node_modules pkg at runtime (gitignored so not committed) to prove skipping
  const nm = path.join(FIX('monorepo'), 'node_modules', 'gen-dep');
  fs.mkdirSync(nm, { recursive: true });
  fs.writeFileSync(
    path.join(nm, 'package.json'),
    JSON.stringify({ name: 'gen-dep', dependencies: { typescript: '^7', 'ts-morph': '^23' } })
  );
  const dirs = core.findPackageDirs(FIX('monorepo'));
  const rels = dirs.map((d) => path.relative(FIX('monorepo'), d).split(path.sep).join('/') || '.');
  assert.ok(rels.includes('.'), 'root');
  assert.ok(rels.includes('packages/web'));
  assert.ok(rels.includes('packages/api'));
  assert.ok(!rels.some((r) => r.includes('node_modules')), 'must skip node_modules: ' + rels.join(','));
});
test('analyzeMany summary counts active conflicts', () => {
  const dirs = core.findPackageDirs(FIX('monorepo'));
  const agg = core.analyzeMany(dirs);
  assert.strictEqual(agg.summary.activeConflictPackages, 1); // only packages/web has @astrojs
  assert.ok(agg.summary.packagesScanned >= 3);
});
test('exitCodeForMany fail -> 1 when an active conflict exists', () => {
  const agg = core.analyzeMany(core.findPackageDirs(FIX('monorepo')));
  assert.strictEqual(core.exitCodeForMany(agg, 'fail'), 1);
  assert.strictEqual(core.exitCodeForMany(agg, 'warn'), 0);
});

// -------------------- core: config --------------------
section('core.loadConfig');
test('loads .ts7guardrc.json ignore', () => {
  const cfg = core.loadConfig(FIX('config-ignore'));
  assert.deepStrictEqual(cfg.ignore, ['ts-node']);
});
test('absent config -> {}', () => assert.deepStrictEqual(core.loadConfig(FIX('ts7-vue')), {}));

// -------------------- report --------------------
section('report');
test('human report (ts7) has CONFLICT + Fix', () => {
  const text = report.humanReport(core.analyzeDir(FIX('ts7-vue')), { color: false }).join('\n');
  assert.ok(text.includes('=== TypeScript 7.0 / tsgo Readiness ==='));
  assert.ok(/CONFLICT: @vue\/language-tools/.test(text));
  assert.ok(/Fix:/.test(text));
});
test('human report shows source note for overrides', () => {
  const text = report.humanReport(core.analyzeDir(FIX('overrides-pin')), { color: false }).join('\n');
  assert.ok(/via overrides/.test(text));
});
test('human report (ts6) has WARNING migration text', () => {
  const text = report.humanReport(core.analyzeDir(FIX('ts6-vue')), { color: false }).join('\n');
  assert.ok(/WARNING: @vue\/language-tools will break when typescript is upgraded to \^7 — plan migration now\./.test(text));
});
test('human report ignored line', () => {
  const text = report.humanReport(core.analyzeDir(FIX('config-ignore'), { ignore: ['ts-node'] }), { color: false }).join('\n');
  assert.ok(/Ignored \(1\): ts-node/.test(text));
});
test('json report shape', () => {
  const j = report.jsonReport(core.analyzeDir(FIX('ts7-vue')));
  assert.strictEqual(j.tool, 'ts7-compat-guard');
  assert.strictEqual(j.ts7, true);
  assert.strictEqual(j.status, 'conflict');
  assert.ok(j.conflicts.every((c) => c.pkg && c.reason && c.fix && c.severity === 'conflict'));
});
test('json status clean/warning correct', () => {
  assert.strictEqual(report.jsonReport(core.analyzeDir(FIX('ts7-clean'))).status, 'clean');
  assert.strictEqual(report.jsonReport(core.analyzeDir(FIX('ts6-vue'))).status, 'warning');
});
test('humanReportMany + jsonReportMany', () => {
  const agg = core.analyzeMany(core.findPackageDirs(FIX('monorepo')));
  const text = report.humanReportMany(agg, { color: false, root: FIX('monorepo') }).join('\n');
  assert.ok(/recursive/.test(text));
  assert.ok(/packages\/web/.test(text));
  const j = report.jsonReportMany(agg, { root: FIX('monorepo') });
  assert.strictEqual(j.mode, 'recursive');
  assert.ok(Array.isArray(j.packages));
});

// -------------------- sarif --------------------
section('sarif');
test('buildSarif well-formed for ts7 conflict', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('ts7-vue'))], { root: FIX('ts7-vue'), version: '1.0.0' });
  assert.strictEqual(s.version, '2.1.0');
  assert.ok(s.$schema.includes('sarif'));
  assert.strictEqual(s.runs.length, 1);
  assert.strictEqual(s.runs[0].tool.driver.name, 'ts7-compat-guard');
  assert.ok(s.runs[0].results.length >= 2);
  assert.ok(s.runs[0].results.every((r) => r.level === 'error'));
  assert.ok(s.runs[0].tool.driver.rules.length >= 2);
  // uri must be relative + posix
  const uri = s.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri;
  assert.ok(!path.isAbsolute(uri) && !uri.includes('\\'));
});
test('buildSarif warning level for ts6', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('ts6-vue'))], { root: FIX('ts6-vue') });
  assert.ok(s.runs[0].results.every((r) => r.level === 'warning'));
});
test('buildSarif clean -> zero results', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('ts7-clean'))], { root: FIX('ts7-clean') });
  assert.strictEqual(s.runs[0].results.length, 0);
});

// -------------------- CLI (in-process) --------------------
section('cli (in-process)');
test('AC1: ts7 + vue -> CONFLICT, exit 1', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-vue')]);
  assert.ok(/CONFLICT: @vue\/language-tools/.test(out));
  assert.strictEqual(code, 1);
});
test('AC2: ts6 + vue -> WARNING only, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('ts6-vue')]);
  assert.ok(/WARNING:/.test(out) && !/CONFLICT:/.test(out));
  assert.strictEqual(code, 0);
});
test('AC3: ts7 + clean -> exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-clean')]);
  assert.ok(!/CONFLICT:/.test(out));
  assert.strictEqual(code, 0);
});
test('AC4: --json valid JSON', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-vue'), '--json']);
  assert.strictEqual(JSON.parse(out).status, 'conflict');
  assert.strictEqual(code, 1);
});
test('mode=warn on ts7 conflict -> exit 0', () =>
  assert.strictEqual(runCli(['--dir', FIX('ts7-vue'), '--mode', 'warn']).code, 0));
test('--dir=path equals form', () => assert.strictEqual(runCli([`--dir=${FIX('ts7-vue')}`]).code, 1));
test('--ignore removes conflict -> exit 1 still (vue remains)', () => {
  const { code, out } = runCli(['--dir', FIX('config-ignore'), '--ignore', 'ts-node']);
  assert.ok(!/CONFLICT: ts-node/.test(out));
  assert.ok(/CONFLICT: @vue\/language-tools/.test(out));
  assert.strictEqual(code, 1);
});
test('--ignore both -> clean exit 0', () => {
  const { code } = runCli(['--dir', FIX('config-ignore'), '--ignore', 'ts-node,@vue/language-tools']);
  assert.strictEqual(code, 0);
});
test('config file ignore applied automatically', () => {
  const { out } = runCli(['--dir', FIX('config-ignore')]);
  assert.ok(!/CONFLICT: ts-node/.test(out)); // ignored via .ts7guardrc.json
});
test('--no-config disables config ignore', () => {
  const { out } = runCli(['--dir', FIX('config-ignore'), '--no-config']);
  assert.ok(/CONFLICT: ts-node/.test(out));
});
test('overrides pin -> WARNING not CONFLICT, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('overrides-pin')]);
  assert.ok(/WARNING:/.test(out) && !/CONFLICT:/.test(out));
  assert.strictEqual(code, 0);
});
test('missing package.json -> exit 2', () => {
  const { code, err } = runCli(['--dir', FIX('nope')]);
  assert.strictEqual(code, 2);
  assert.ok(/Error:/.test(err));
});
test('unknown arg -> exit 2', () => assert.strictEqual(runCli(['--bogus']).code, 2));
test('--help -> exit 0', () => {
  const { code, out } = runCli(['--help']);
  assert.strictEqual(code, 0);
  assert.ok(/Usage:/.test(out));
});
test('--version -> exit 0 prints semver', () => {
  const { code, out } = runCli(['--version']);
  assert.strictEqual(code, 0);
  assert.ok(/^\d+\.\d+\.\d+/.test(out.trim()));
});
test('bad --mode -> exit 2', () => assert.strictEqual(runCli(['--mode', 'nope']).code, 2));

// recursive CLI
section('cli --recursive');
test('recursive human report -> exit 1, shows web conflict', () => {
  const { code, out } = runCli(['--dir', FIX('monorepo'), '--recursive']);
  assert.ok(/recursive/.test(out));
  assert.ok(/packages\/web/.test(out));
  assert.ok(/CONFLICT: @astrojs\/language-server/.test(out));
  assert.strictEqual(code, 1);
});
test('recursive --json valid + mode=recursive', () => {
  const { out, code } = runCli(['--dir', FIX('monorepo'), '--recursive', '--json']);
  const j = JSON.parse(out);
  assert.strictEqual(j.mode, 'recursive');
  assert.strictEqual(code, 1);
});
test('recursive -r warn -> exit 0', () =>
  assert.strictEqual(runCli(['--dir', FIX('monorepo'), '-r', '--mode', 'warn']).code, 0));

// sarif CLI
section('cli --sarif');
test('--sarif to stdout is valid SARIF 2.1.0', () => {
  const { out } = runCli(['--dir', FIX('ts7-vue'), '--sarif']);
  const s = JSON.parse(out);
  assert.strictEqual(s.version, '2.1.0');
  assert.ok(s.runs[0].results.length >= 2);
});
test('--sarif-file writes a file', () => {
  const tmp = path.join(__dirname, '.tmp-sarif.json');
  try { fs.unlinkSync(tmp); } catch (_) {}
  const { code } = runCli(['--dir', FIX('ts7-vue'), '--sarif-file', tmp]);
  assert.ok(fs.existsSync(tmp));
  const s = JSON.parse(fs.readFileSync(tmp, 'utf8'));
  assert.strictEqual(s.version, '2.1.0');
  assert.strictEqual(code, 1); // exit still reflects conflict
  fs.unlinkSync(tmp);
});

// -------------------- CLI spawned --------------------
section('cli (spawned child)');
test('spawn AC1 exit 1 + CONFLICT', () => {
  const r = spawnCli(['--dir', FIX('ts7-vue')]);
  assert.strictEqual(r.status, 1);
  assert.ok(/CONFLICT: @vue\/language-tools/.test(r.stdout));
});
test('spawn AC3 clean exit 0', () => assert.strictEqual(spawnCli(['--dir', FIX('ts7-clean')]).status, 0));
test('spawn --json parses, exit 1', () => {
  const r = spawnCli(['--dir', FIX('ts7-vue'), '--json']);
  JSON.parse(r.stdout);
  assert.strictEqual(r.status, 1);
});
test('spawn recursive exit 1', () => assert.strictEqual(spawnCli(['--dir', FIX('monorepo'), '-r']).status, 1));

// -------------------- Action --------------------
section('action (spawned with GitHub env)');
test('action ts7 vue fail -> exit 1 + ::error::', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-vue'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 1);
  assert.ok(/::error::CONFLICT: @vue\/language-tools/.test(r.stdout), r.stdout);
});
test('action ts6 vue -> exit 0 + ::warning::', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts6-vue'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 0);
  assert.ok(/::warning::@vue\/language-tools will break/.test(r.stdout), r.stdout);
});
test('action warn -> exit 0 despite conflict', () =>
  assert.strictEqual(spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-vue'), INPUT_MODE: 'warn' }).status, 0));
test('action clean -> exit 0 + ::notice::', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-clean'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 0);
  assert.ok(/::notice::/.test(r.stdout));
});
test('action recursive -> exit 1 + web error', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('monorepo'), INPUT_RECURSIVE: 'true', INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 1);
  assert.ok(/::error::CONFLICT: @astrojs\/language-server/.test(r.stdout), r.stdout);
});
test('action ignore input suppresses a conflict', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('config-ignore'), INPUT_IGNORE: 'ts-node,@vue/language-tools', INPUT_MODE: 'fail', INPUT_CONFIG: 'false' });
  assert.strictEqual(r.status, 0);
});
test('action outputs written to GITHUB_OUTPUT', () => {
  const outFile = path.join(__dirname, '.tmp-ghout');
  try { fs.unlinkSync(outFile); } catch (_) {}
  fs.writeFileSync(outFile, '');
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-vue'), INPUT_MODE: 'warn', GITHUB_OUTPUT: outFile });
  assert.strictEqual(r.status, 0);
  const outs = fs.readFileSync(outFile, 'utf8');
  assert.ok(/ts7<</.test(outs) && /true/.test(outs));
  assert.ok(/conflict-count<</.test(outs));
  fs.unlinkSync(outFile);
});
test('action sarif-file input writes SARIF', () => {
  const tmp = path.join(__dirname, '.tmp-action-sarif.json');
  try { fs.unlinkSync(tmp); } catch (_) {}
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-vue'), INPUT_MODE: 'warn', 'INPUT_SARIF-FILE': tmp });
  assert.ok(fs.existsSync(tmp), r.stdout);
  assert.strictEqual(JSON.parse(fs.readFileSync(tmp, 'utf8')).version, '2.1.0');
  fs.unlinkSync(tmp);
});

// -------------------- bundled dist --------------------
section('dist/action.js (bundled)');
test('dist/action.js exists (run npm run build)', () => assert.ok(fs.existsSync(DIST)));
if (fs.existsSync(DIST)) {
  test('dist bundle ts7 vue -> exit 1 + ::error::', () => {
    const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-vue'), INPUT_MODE: 'fail' }, DIST);
    assert.strictEqual(r.status, 1);
    assert.ok(/::error::CONFLICT/.test(r.stdout), r.stdout);
  });
  test('dist bundle recursive -> exit 1', () => {
    const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('monorepo'), INPUT_RECURSIVE: 'true' }, DIST);
    assert.strictEqual(r.status, 1);
  });
  test('dist bundle is self-contained (no require of ../src)', () => {
    const src = fs.readFileSync(DIST, 'utf8');
    assert.ok(!/require\(['"]\.\.\/src/.test(src));
  });
}

// ==================== v2: tsconfig readiness ====================
const tsc = require('../src/tsconfig');

section('tsconfig: JSONC parsing');
test('stripComments removes // and /* */ but preserves // inside strings', () => {
  const src = '{\n  // a comment\n  "url": "https://example.com//x", /* blk */\n  "a": 1\n}';
  const parsed = tsc.parseJsonc(src);
  assert.strictEqual(parsed.url, 'https://example.com//x');
  assert.strictEqual(parsed.a, 1);
});
test('removeTrailingCommas drops trailing commas (objects + arrays)', () => {
  const parsed = tsc.parseJsonc('{ "a": [1, 2, ], "b": { "c": 3, }, }');
  assert.deepStrictEqual(parsed.a, [1, 2]);
  assert.strictEqual(parsed.b.c, 3);
});
test('trailing-comma remover does not touch commas inside strings', () => {
  const parsed = tsc.parseJsonc('{ "a": "x, ]", "b": "y, }" }');
  assert.strictEqual(parsed.a, 'x, ]');
  assert.strictEqual(parsed.b, 'y, }');
});
test('locateKey returns 1-based line', () => {
  const raw = '{\n  "compilerOptions": {\n    "baseUrl": "."\n  }\n}';
  assert.strictEqual(tsc.locateKey(raw, 'baseUrl').line, 3);
  assert.strictEqual(tsc.locateKey(raw, 'missing').line, 1);
});

section('tsconfig: removed options (analyze)');
test('ts7 + removed options -> 3 tsconfig conflicts, exit-worthy', () => {
  const r = core.analyzeDir(FIX('ts7-tsconfig'));
  const ids = r.tsconfig.findings.map((f) => f.id).sort();
  assert.deepStrictEqual(ids, ['base-url', 'module-resolution-legacy', 'target-es5']);
  assert.ok(r.tsconfig.findings.every((f) => f.severity === 'conflict'));
  assert.strictEqual(r.hasActiveConflict, true);
  assert.strictEqual(r.activeConflictCount, 3);
});
test('tsconfig findings carry a line number', () => {
  const r = core.analyzeDir(FIX('ts7-tsconfig'));
  const baseUrl = r.tsconfig.findings.find((f) => f.id === 'base-url');
  assert.strictEqual(baseUrl.line, 6);
});
test('ts6 + removed options -> warnings, not active', () => {
  const r = core.analyzeDir(FIX('ts6-tsconfig'));
  assert.ok(r.tsconfig.findings.every((f) => f.severity === 'warning'));
  assert.strictEqual(r.hasActiveConflict, false);
  assert.ok(r.warningCount >= 2);
});
test('clean tsconfig on ts7 -> no findings', () => {
  const r = core.analyzeDir(FIX('tsconfig-clean'));
  assert.strictEqual(r.tsconfig.findings.length, 0);
  assert.strictEqual(r.risks.length, 0);
  assert.strictEqual(r.hasActiveConflict, false);
});
test('extends: options inherited from a relative base are detected', () => {
  const r = core.analyzeDir(FIX('tsconfig-extends'));
  const ids = r.tsconfig.findings.map((f) => f.id).sort();
  assert.ok(ids.includes('base-url'));
  assert.ok(ids.includes('target-es5'));
});
test('JSONC tsconfig parses and finds baseUrl', () => {
  const r = core.analyzeDir(FIX('tsconfig-jsonc'));
  assert.ok(r.tsconfig.findings.some((f) => f.id === 'base-url'));
  assert.strictEqual(r.tsconfig.parseError, null);
});
test('--no-tsconfig disables tsconfig analysis', () => {
  const r = core.analyzeDir(FIX('ts7-tsconfig'), { tsconfig: false });
  assert.strictEqual(r.tsconfig.present, false);
  assert.strictEqual(r.tsconfig.findings.length, 0);
});
test('esModuleInterop:false / alwaysStrict:false detected', () => {
  const r = core.analyze({ devDependencies: { typescript: '^7' } });
  const ev = tsc.evaluateTsconfig(
    { options: { esModuleInterop: false, alwaysStrict: false }, raw: '', references: [] },
    { ts7: true, deps: {} }
  );
  const ids = ev.findings.map((f) => f.id).sort();
  assert.ok(ids.includes('es-module-interop-false'));
  assert.ok(ids.includes('always-strict-false'));
  assert.ok(r.ts7);
});
test('module amd + downlevelIteration + out detected', () => {
  const ev = tsc.evaluateTsconfig(
    { options: { module: 'amd', downlevelIteration: true, out: './b.js' }, raw: '', references: [] },
    { ts7: true, deps: {} }
  );
  const ids = ev.findings.map((f) => f.id).sort();
  assert.deepStrictEqual(ids, ['downlevel-iteration', 'module-legacy', 'out']);
});
test('references[].prepend detected', () => {
  const ev = tsc.evaluateTsconfig(
    { options: {}, raw: '', references: [{ path: '../x', prepend: true }] },
    { ts7: true, deps: {} }
  );
  assert.ok(ev.findings.some((f) => f.id === 'references-prepend'));
});

section('tsconfig: removal versions (scripts/tsc-probe.js holds these against tsc)');
const evalTs = (options, ctx, references = []) =>
  tsc.evaluateTsconfig({ options, raw: '', references }, Object.assign({ deps: {} }, ctx)).findings;
const sev = (findings, id) => (findings.find((f) => f.id === id) || {}).severity;
test('options removed in 5.5 are conflicts on 6.x; 7.0 removals stay warnings', () => {
  const f = evalTs({ charset: 'utf8', keyofStringsOnly: true, out: 'b.js', baseUrl: '.' }, { ts7: false, tsVersion: '6.0.3' });
  assert.strictEqual(sev(f, 'charset'), 'conflict');
  assert.strictEqual(sev(f, 'keyof-strings-only'), 'conflict');
  assert.strictEqual(sev(f, 'out'), 'conflict');
  assert.strictEqual(sev(f, 'base-url'), 'warning');
});
test('target es3 is a 6.x conflict, es5 a 6.x warning', () => {
  assert.strictEqual(sev(evalTs({ target: 'ES3' }, { tsVersion: '6.0.3' }), 'target-es5'), 'conflict');
  assert.strictEqual(sev(evalTs({ target: 'es5' }, { tsVersion: '6.0.3' }), 'target-es5'), 'warning');
});
test('5.5 removals switched off only break on 7.0', () => {
  const f = evalTs({ keyofStringsOnly: false, importsNotUsedAsValues: 'remove' }, { tsVersion: '6.0.3' });
  assert.strictEqual(sev(f, 'keyof-strings-only'), 'warning');
  assert.strictEqual(sev(f, 'imports-not-used-as-values'), 'warning');
  assert.strictEqual(sev(evalTs({ keyofStringsOnly: false }, { ts7: true }), 'keyof-strings-only'), 'conflict');
});
test('below 5.5, or with no known version, 5.5 removals stay warnings', () => {
  assert.strictEqual(sev(evalTs({ charset: 'utf8' }, { tsVersion: '5.4.5' }), 'charset'), 'warning');
  assert.strictEqual(sev(evalTs({ charset: 'utf8' }, {}), 'charset'), 'warning');
});
test('outFile, suppress*Errors and downlevelIteration:false are detected', () => {
  const f = evalTs(
    { outFile: 'b.js', suppressExcessPropertyErrors: false, suppressImplicitAnyIndexErrors: true, downlevelIteration: false },
    { ts7: true }
  );
  assert.deepStrictEqual(f.map((x) => x.id).sort(), [
    'downlevel-iteration',
    'out-file',
    'suppress-excess-property-errors',
    'suppress-implicit-any-index-errors',
  ]);
  assert.ok(f.every((x) => x.severity === 'conflict'));
});
test('prepend: conflict on 6.x, warning on 7.0 (which ignores it)', () => {
  const refs = [{ path: '../x', prepend: true }];
  assert.strictEqual(sev(evalTs({}, { tsVersion: '6.0.3' }, refs), 'references-prepend'), 'conflict');
  const on7 = evalTs({}, { ts7: true, tsVersion: '7.0.2' }, refs).find((f) => f.id === 'references-prepend');
  assert.strictEqual(on7.severity, 'warning');
  assert.ok(/ignores it/.test(on7.reason));
});
test('ts6 project with a 5.5 removal fails the scan, its 7.0 removal does not', () => {
  const r = core.analyzeDir(FIX('ts6-tsconfig-removed'));
  assert.strictEqual(sev(r.tsconfig.findings, 'charset'), 'conflict');
  assert.strictEqual(sev(r.tsconfig.findings, 'target-es5'), 'warning');
  assert.strictEqual(r.hasActiveConflict, true);
  assert.strictEqual(r.activeConflictCount, 1);
});

section('tsconfig: advisories');
test('advisories: strict-default + emitDecoratorMetadata w/ framework context', () => {
  const r = core.analyzeDir(FIX('tsconfig-advisories'));
  const ids = r.risks.map((a) => a.id).sort();
  assert.deepStrictEqual(ids, ['emit-decorator-metadata', 'strict-default']);
  const dec = r.risks.find((a) => a.id === 'emit-decorator-metadata');
  assert.ok(/@nestjs\/core/.test(dec.reason));
  assert.strictEqual(r.hasActiveConflict, false); // advisories never fail
});
test('strict advisory suppressed when strict:true', () => {
  const ev = tsc.evaluateTsconfig(
    { options: { strict: true }, raw: '', references: [] },
    { ts7: true, deps: {} }
  );
  assert.ok(!ev.advisories.some((a) => a.id === 'strict-default'));
});
test('ignoreDeprecations advisory', () => {
  const ev = tsc.evaluateTsconfig(
    { options: { strict: true, ignoreDeprecations: '6.0' }, raw: '', references: [] },
    { ts7: true, deps: {} }
  );
  assert.ok(ev.advisories.some((a) => a.id === 'ignore-deprecations'));
});

section('tsconfig: report + status');
test('status advisory when only advisories present', () => {
  assert.strictEqual(report.jsonReport(core.analyzeDir(FIX('tsconfig-advisories'))).status, 'advisory');
});
test('human report shows [tsconfig.json] + [advisories] sections', () => {
  const conflictText = report.humanReport(core.analyzeDir(FIX('ts7-tsconfig')), { color: false }).join('\n');
  assert.ok(/\[tsconfig\.json\]/.test(conflictText));
  assert.ok(/CONFLICT: baseUrl/.test(conflictText));
  const advText = report.humanReport(core.analyzeDir(FIX('tsconfig-advisories')), { color: false }).join('\n');
  assert.ok(/\[advisories\]/.test(advText));
  assert.ok(/ADVISORY: strict is now on by default/.test(advText));
});
test('json report includes tsconfig + advisories arrays', () => {
  const j = report.jsonReport(core.analyzeDir(FIX('ts7-tsconfig')));
  assert.ok(Array.isArray(j.tsconfig.findings) && j.tsconfig.findings.length === 3);
  assert.ok(j.tsconfig.findings[0].line >= 1);
  assert.strictEqual(j.advisoryCount, j.advisories.length);
});

section('tsconfig: SARIF');
test('SARIF includes tsconfig rule + points at tsconfig line', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('ts7-tsconfig'))], { root: FIX('ts7-tsconfig'), version: '2.0.0' });
  const tsResult = s.runs[0].results.find((x) => x.ruleId.startsWith('ts7-compat/tsconfig/'));
  assert.ok(tsResult, 'has a tsconfig result');
  assert.strictEqual(tsResult.level, 'error');
  const loc = tsResult.locations[0].physicalLocation;
  assert.ok(/tsconfig\.json$/.test(loc.artifactLocation.uri));
  assert.ok(loc.region.startLine >= 3);
});
test('SARIF advisory -> note level', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('tsconfig-advisories'))], { root: FIX('tsconfig-advisories') });
  const notes = s.runs[0].results.filter((x) => x.level === 'note');
  assert.ok(notes.length >= 2);
  assert.ok(notes.every((x) => x.ruleId.startsWith('ts7-compat/risk/')));
});
test('SARIF dep rule id namespaced under dep/', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('ts7-vue'))], { root: FIX('ts7-vue') });
  assert.ok(s.runs[0].results.every((x) => x.ruleId.startsWith('ts7-compat/dep/')));
});

section('tsconfig: CLI');
test('CLI ts7 + removed tsconfig -> CONFLICT + exit 1', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-tsconfig')]);
  assert.ok(/CONFLICT: baseUrl/.test(out));
  assert.strictEqual(code, 1);
});
test('CLI advisories-only -> exit 0, ADVISORY shown', () => {
  const { code, out } = runCli(['--dir', FIX('tsconfig-advisories')]);
  assert.ok(/ADVISORY:/.test(out) && !/CONFLICT:/.test(out));
  assert.strictEqual(code, 0);
});
test('CLI --no-tsconfig ignores tsconfig conflicts -> exit 0', () => {
  const { code } = runCli(['--dir', FIX('ts7-tsconfig'), '--no-tsconfig']);
  assert.strictEqual(code, 0);
});
test('CLI ts6 + removed tsconfig -> WARNING, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('ts6-tsconfig')]);
  assert.ok(/WARNING: baseUrl/.test(out));
  assert.strictEqual(code, 0);
});

section('tsconfig: Action');
test('action tsconfig conflict -> exit 1 + ::error file=', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-tsconfig'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 1);
  assert.ok(/::error file=.*tsconfig\.json,line=\d+/.test(r.stdout), r.stdout);
});
test('action advisories -> exit 0 + ::notice', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('tsconfig-advisories'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 0);
  assert.ok(/::notice.*ADVISORY:/.test(r.stdout), r.stdout);
});
test('action emits tsconfig-count + advisory-count outputs', () => {
  const outFile = path.join(__dirname, '.tmp-ghout2');
  fs.writeFileSync(outFile, '');
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-tsconfig'), INPUT_MODE: 'warn', GITHUB_OUTPUT: outFile });
  const outs = fs.readFileSync(outFile, 'utf8');
  assert.ok(/tsconfig-count<</.test(outs) && /advisory-count<</.test(outs), outs);
  assert.strictEqual(r.status, 0);
  fs.unlinkSync(outFile);
});

// ==================== v3: readiness ledger, shim, aliases ====================
const dbCheck = require('../src/db-check');

section('v3: db schema');
test('shipped db has generatedAt + 25 entries, all with ts7Status', () => {
  const doc = core.dbDoc;
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(doc.generatedAt), 'generatedAt is an ISO date');
  const names = Object.keys(doc.packages);
  assert.strictEqual(names.length, 25);
  for (const n of names) {
    assert.ok(['none', 'partial', 'supported'].includes(doc.packages[n].ts7Status), n);
    assert.ok(typeof doc.packages[n].source === 'string' && /^https:/.test(doc.packages[n].source), n);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(doc.packages[n].checkedAt), n);
  }
});
test('shipped db only sets ts7Ready for bounded ranges admitting 7.x', () => {
  for (const [n, e] of Object.entries(core.builtinDb)) {
    if (n === 'svelte-check') {
      assert.strictEqual(e.ts7Ready, '>=4.8.0');
      assert.strictEqual(e.ts7Status, 'supported');
    } else {
      assert.strictEqual(e.ts7Ready, undefined, `${n} must not invent a ts7Ready`);
    }
  }
});

section('v3: effective version resolution');
const READY_DB = {
  'typescript-eslint': {
    reason: 'r',
    fix: 'f',
    ts7Ready: '>=8.70.0',
    ts7Status: 'supported',
    source: 'https://example.com/releases',
    checkedAt: '2026-07-29',
  },
};
test('resolved version satisfies ts7Ready -> notice, no conflict', () => {
  const r = core.analyze(
    { devDependencies: { typescript: '^7.0.2', 'typescript-eslint': '^8.70.0' } },
    { extraDb: READY_DB }
  );
  assert.strictEqual(r.conflicts.length, 0);
  assert.strictEqual(r.notices.length, 1);
  assert.strictEqual(r.notices[0].pkg, 'typescript-eslint');
  assert.strictEqual(r.notices[0].effectiveVersion, '8.70.0');
  assert.strictEqual(r.notices[0].readySince, '8.70.0');
  assert.strictEqual(r.hasActiveConflict, false);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('resolved version below ts7Ready -> conflict, exit 1', () => {
  const r = core.analyze(
    { devDependencies: { typescript: '^7.0.2', 'typescript-eslint': '^8.60.0' } },
    { extraDb: READY_DB }
  );
  assert.strictEqual(r.notices.length, 0);
  assert.strictEqual(r.conflicts.length, 1);
  assert.strictEqual(r.conflicts[0].severity, 'conflict');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});
test('node_modules version overrides the declared range', () => {
  const dir = FIX('ts7-ready');
  const nm = path.join(dir, 'node_modules', 'typescript-eslint');
  fs.mkdirSync(nm, { recursive: true });
  fs.writeFileSync(
    path.join(nm, 'package.json'),
    JSON.stringify({ name: 'typescript-eslint', version: '8.71.0' })
  );
  try {
    const r = core.analyzeDir(dir, { extraDb: READY_DB });
    assert.strictEqual(r.notices.length, 1);
    assert.strictEqual(r.notices[0].effectiveVersion, '8.71.0');
    assert.strictEqual(r.notices[0].effectiveSource, 'node_modules');
  } finally {
    fs.rmSync(path.join(dir, 'node_modules'), { recursive: true, force: true });
  }
});
test('malformed node_modules manifest falls back to the declared range', () => {
  const dir = FIX('ts7-ready');
  const nm = path.join(dir, 'node_modules', 'typescript-eslint');
  fs.mkdirSync(nm, { recursive: true });
  fs.writeFileSync(path.join(nm, 'package.json'), '{ not json');
  try {
    const r = core.analyzeDir(dir, { extraDb: READY_DB });
    assert.strictEqual(r.notices.length, 1);
    assert.strictEqual(r.notices[0].effectiveVersion, '8.70.0');
    assert.strictEqual(r.notices[0].effectiveSource, 'declared');
  } finally {
    fs.rmSync(path.join(dir, 'node_modules'), { recursive: true, force: true });
  }
});
test('prerelease effective version compared with includePrerelease', () => {
  const r = core.analyze(
    { devDependencies: { typescript: '^7.0.2', 'typescript-eslint': '8.70.1-alpha.1' } },
    { extraDb: READY_DB }
  );
  assert.strictEqual(r.notices.length, 1, JSON.stringify(r.conflicts));
});
test('ts7Status partial -> warning with source, never fails', () => {
  const r = core.analyze(
    { devDependencies: { typescript: '^7.0.2', 'typescript-eslint': '^8.65.0' } },
    {
      extraDb: {
        'typescript-eslint': {
          reason: 'r',
          fix: 'f',
          ts7Status: 'partial',
          source: 'https://example.com/releases',
        },
      },
    }
  );
  assert.strictEqual(r.conflicts[0].severity, 'warning');
  assert.strictEqual(r.conflicts[0].partial, true);
  assert.strictEqual(r.conflicts[0].source, 'https://example.com/releases');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});

section('v3: shim detection');
test('plain @typescript/typescript6 dependency detected', () => {
  const s = core.detectShim({ '@typescript/typescript6': '^6.0.2' });
  assert.deepStrictEqual(s, { present: true, layout: 'dependency', key: '@typescript/typescript6', range: '^6.0.2' });
});
test('npm: alias to the shim detected (any key)', () => {
  const s = core.detectShim({ typescript: 'npm:@typescript/typescript6@^6.0.2' });
  assert.strictEqual(s.present, true);
  assert.strictEqual(s.layout, 'alias');
  assert.strictEqual(s.range, '^6.0.2');
});
test('shim downgrades API conflicts to warnings -> exit 0', () => {
  const r = core.analyzeDir(FIX('ts7-shim'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.shim.present, true);
  assert.strictEqual(r.conflicts[0].pkg, 'ts-morph');
  assert.strictEqual(r.conflicts[0].severity, 'warning');
  assert.strictEqual(r.conflicts[0].downgradedByShim, true);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('shim does NOT downgrade removed-tsconfig conflicts -> exit 1', () => {
  const r = core.analyzeDir(FIX('ts7-shim-tsconfig'));
  assert.strictEqual(r.shim.present, true);
  assert.strictEqual(r.conflicts[0].severity, 'warning'); // dep downgraded
  const baseUrl = r.tsconfig.findings.find((f) => f.id === 'base-url');
  assert.strictEqual(baseUrl.severity, 'conflict'); // tsconfig NOT downgraded
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});

section('v3: alias layouts (the announcement side-by-side)');
test('analyzeTypescriptVersion keeps the alias target', () => {
  const r = core.analyzeTypescriptVersion('npm:@typescript/typescript6@^6.0.2');
  assert.strictEqual(r.aliasTarget, '@typescript/typescript6');
  assert.strictEqual(r.ts7, false);
});
test('npm:typescript@^7 alias still reads as TS7', () => {
  const r = core.analyzeTypescriptVersion('npm:typescript@^7.0.2');
  assert.strictEqual(r.aliasTarget, 'typescript');
  assert.strictEqual(r.ts7, true);
});
test('alias layout -> TS7 present + shim + dep warning + exit 0', () => {
  const r = core.analyzeDir(FIX('ts7-alias'));
  assert.strictEqual(r.ts7, true, 'TS7 must be detected via @typescript/native');
  assert.strictEqual(r.typescript.shimAlias, true);
  assert.strictEqual(r.typescript.ts7Alias.key, '@typescript/native');
  assert.strictEqual(r.shim.present, true);
  assert.strictEqual(r.conflicts[0].pkg, 'ts-morph');
  assert.strictEqual(r.conflicts[0].severity, 'warning');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('alias layout human report names both halves', () => {
  const text = report.humanReport(core.analyzeDir(FIX('ts7-alias')), { color: false }).join('\n');
  assert.ok(/TS6 API shim/.test(text), text);
  assert.ok(/TypeScript 7\.0 detected via "@typescript\/native"/.test(text), text);
});

section('v3: stale db notice');
test('generatedAt older than 60 days -> stale, non-failing', () => {
  const r = core.analyze(
    { devDependencies: { typescript: '^7.0.2' } },
    { db: { generatedAt: '2026-01-01', packages: {} }, now: Date.parse('2026-07-29') }
  );
  assert.strictEqual(r.dbStale.stale, true);
  assert.ok(r.dbStale.days > 60);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
  const text = report.humanReport(r, { color: false }).join('\n');
  assert.ok(/readiness db generated 2026-01-01/.test(text), text);
});
test('fresh generatedAt -> no stale notice', () => {
  const r = core.analyze(
    { devDependencies: { typescript: '^7.0.2' } },
    { db: { generatedAt: '2026-07-29', packages: {} }, now: Date.parse('2026-07-29') }
  );
  assert.strictEqual(r.dbStale.stale, false);
});

section('v3: db --check');
test('bounded range that widens -> supported at the earliest widening version', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(FIX('registry'), 'fake-widens.json'), 'utf8'));
  const a = dbCheck.analyzePackument(doc);
  assert.strictEqual(a.status, 'supported');
  assert.strictEqual(a.firstReady, '1.1.0');
});
test('unbounded range -> unknown, never supported', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(FIX('registry'), 'fake-unbounded.json'), 'utf8'));
  const a = dbCheck.analyzePackument(doc);
  assert.strictEqual(a.status, 'unknown');
  assert.ok(/unbounded/.test(a.detail));
});
test('bounded range that still excludes 7.x -> none (prerelease ignored)', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(FIX('registry'), 'fake-excludes.json'), 'utf8'));
  const a = dbCheck.analyzePackument(doc);
  assert.strictEqual(a.status, 'none');
});
test('checkDb produces the expected patch from fixture packuments', async () => {
  const load = (name) => dbCheck.readPackumentFile(FIX('registry'), name);
  const packages = {
    'fake-widens': { reason: 'r', fix: 'f', ts7Status: 'none' },
    'fake-unbounded': { reason: 'r', fix: 'f', ts7Status: 'none' },
    'fake-excludes': { reason: 'r', fix: 'f', ts7Status: 'none' },
    'fake-missing': { reason: 'r', fix: 'f', ts7Status: 'none' },
  };
  const { results, patch } = await dbCheck.checkDb({ packages, load });
  assert.deepStrictEqual(Object.keys(patch), ['fake-widens']);
  assert.strictEqual(patch['fake-widens'].ts7Ready, '>=1.1.0');
  assert.strictEqual(patch['fake-widens'].ts7Status, 'supported');
  const missing = results.find((r) => r.name === 'fake-missing');
  assert.strictEqual(missing.analysis.status, 'unknown'); // fetch failed -> unknown, no crash
  assert.strictEqual(missing.proposal, null);
});
test('spawned CLI: db --check --from fixtures exits 0 and prints the patch', () => {
  const r = spawnCli(['db', '--check', '--from', FIX('registry')]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(/Proposed db\.json patch|No db\.json changes/.test(r.stdout), r.stdout);
  assert.ok(/unknown/.test(r.stdout));
});
test('spawned CLI: db without --check exits 2', () => {
  const r = spawnCli(['db']);
  assert.strictEqual(r.status, 2);
});
test('isUnbounded/admitsTs7 match the measured registry reality', () => {
  assert.strictEqual(dbCheck.isUnbounded('*'), true);
  assert.strictEqual(dbCheck.isUnbounded('>=2.7'), true);
  assert.strictEqual(dbCheck.isUnbounded('>=4.8.4 <6.1.0'), false);
  assert.strictEqual(dbCheck.admitsTs7('>=4.8.4 <6.1.0'), false);
  assert.strictEqual(dbCheck.admitsTs7('>=4.8.4 <8.0.0'), true);
});

section('v3: CLI acceptance fixtures');
test('AC: ts7-ready -> NOTICE naming the supporting version, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-ready')]);
  assert.ok(/NOTICE: typescript-eslint 8\.70\.0 — TS7 supported since 8\.70\.0/.test(out), out);
  assert.ok(/source: https:\/\/github\.com\/typescript-eslint/.test(out), out);
  assert.strictEqual(code, 0);
});
test('AC: ts7-shim -> shim advisory, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-shim')]);
  assert.ok(/TS6 API shim present/.test(out), out);
  assert.ok(/WARNING: ts-morph/.test(out), out);
  assert.strictEqual(code, 0);
});
test('AC: ts7-broken -> CONFLICT, exit 1', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-broken')]);
  assert.ok(/CONFLICT: ts-morph/.test(out), out);
  assert.strictEqual(code, 1);
});
test('AC: ts7-alias -> TS7 + shim advisory, exit 0 (v2 got this wrong)', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-alias')]);
  assert.ok(/TypeScript 7\.0 detected via "@typescript\/native"/.test(out), out);
  assert.ok(/TS6 API shim present/.test(out), out);
  assert.strictEqual(code, 0);
});
test('summary line counts notices', () => {
  const { out } = runCli(['--dir', FIX('ts7-ready')]);
  assert.ok(/1 notice\(s\)/.test(out), out);
});
test('mixed ready + broken -> conflict AND notice, exit 1', () => {
  const r = core.analyze(
    {
      devDependencies: {
        typescript: '^7.0.2',
        'typescript-eslint': '^8.70.0',
        'ts-morph': '^22.0.0',
      },
    },
    { extraDb: READY_DB }
  );
  assert.strictEqual(r.activeConflictCount, 1);
  assert.strictEqual(r.noticeCount, 1);
  const text = report.humanReport(r, { color: false }).join('\n');
  assert.ok(/1 conflict\(s\) · 1 notice\(s\)/.test(text), text);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});

section('v3: SARIF notice level');
test('SARIF carries the notice level for TS7-ready deps', () => {
  const r = core.analyzeDir(FIX('ts7-ready'), {
    extraDb: READY_DB,
  });
  const s = sarif.buildSarif([r], { root: FIX('ts7-ready'), version: '3.0.0' });
  const ready = s.runs[0].results.find((x) => x.ruleId === 'ts7-compat/ready/typescript-eslint');
  assert.ok(ready, JSON.stringify(s.runs[0].results));
  assert.strictEqual(ready.level, 'note');
  assert.ok(/TS7 supported since 8\.70\.0/.test(ready.message.text));
});
test('SARIF shim-downgraded dep -> warning level', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('ts7-shim'))], { root: FIX('ts7-shim') });
  const dep = s.runs[0].results.find((x) => x.ruleId === 'ts7-compat/dep/ts-morph');
  assert.strictEqual(dep.level, 'warning');
  assert.ok(/TS6 API shim/.test(dep.message.text));
});

section('v3: Action');
test('action ts7-ready -> exit 0, notice-count + shim outputs', () => {
  const outFile = path.join(__dirname, '.tmp-ghout3');
  fs.writeFileSync(outFile, '');
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-ready'), INPUT_MODE: 'fail', GITHUB_OUTPUT: outFile });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.ok(/::notice::NOTICE: typescript-eslint/.test(r.stdout), r.stdout);
  const outs = fs.readFileSync(outFile, 'utf8');
  assert.ok(/notice-count<</.test(outs), outs);
  assert.ok(/shim-detected<</.test(outs), outs);
  fs.unlinkSync(outFile);
});
test('action ts7-shim -> exit 0 + shim notice annotation', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-shim'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.ok(/::notice::TS6 API shim present/.test(r.stdout), r.stdout);
  assert.ok(/::warning::ts-morph/.test(r.stdout), r.stdout);
});
test('action ts7-alias -> exit 0 (v2 exited reading TS6)', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-alias'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.ok(/TS6 API shim/.test(r.stdout), r.stdout);
});
test('action ts7-broken -> still exit 1', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-broken'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 1);
});

// ==================== v3.1: installed-tree peer scan ====================
section('v3.1: scanInstalledPeers (core)');
test('worked example: bounded + compound || ranges -> 2 findings', () => {
  const s = core.scanInstalledPeers([FIX('peer-worked')], '7.0.2');
  assert.strictEqual(s.ran, true);
  assert.strictEqual(s.findings.length, 2);
  assert.deepStrictEqual(
    s.findings.map((f) => [f.pkg, f.version, f.range]),
    [
      ['@typescript-eslint/parser', '8.67.0', '>=4.8.4 <6.1.0'],
      ['svelte-check', '4.7.5', '^5.0.0 || ^6.0.0'],
    ]
  );
});
test('unbounded ranges are silent; typescript itself excluded', () => {
  const s = core.scanInstalledPeers([FIX('peer-unbounded')], '7.0.2');
  assert.strictEqual(s.ran, true);
  assert.strictEqual(s.findings.length, 0);
  assert.strictEqual(s.packagesWithTsPeer, 2, 'loose-star + loose-floor inspected');
});
test('optional peer flagged with optional: true', () => {
  const s = core.scanInstalledPeers([FIX('peer-optional')], '7.0.2');
  assert.strictEqual(s.findings.length, 1);
  assert.strictEqual(s.findings[0].optional, true);
});
test('nested node_modules found; same name@version deduped', () => {
  const s = core.scanInstalledPeers([FIX('peer-nested')], '7.0.2');
  assert.deepStrictEqual(s.findings.map((f) => f.pkg), ['inner-tool']);
});
test('pnpm .pnpm store traversed', () => {
  const s = core.scanInstalledPeers([FIX('peer-pnpm')], '7.0.2');
  assert.deepStrictEqual(s.findings.map((f) => f.pkg), ['pnpm-tool']);
});
test('malformed manifest skipped and counted', () => {
  const s = core.scanInstalledPeers([FIX('peer-malformed')], '7.0.2');
  assert.strictEqual(s.skipped, 1);
  assert.deepStrictEqual(s.findings.map((f) => f.pkg), ['good-tool']);
});
test('no node_modules -> ran: false', () => {
  const s = core.scanInstalledPeers([FIX('ts7-clean')], '7.0.2');
  assert.strictEqual(s.ran, false);
  assert.strictEqual(s.treesScanned, 0);
});
test('target satisfied by all ranges -> no findings', () => {
  const s = core.scanInstalledPeers([FIX('peer-worked')], '5.4.5');
  assert.strictEqual(s.findings.length, 0);
});
test('invalid target throws EBADTARGET', () => {
  assert.throws(() => core.scanInstalledPeers([FIX('peer-worked')], 'nope'), /EBADTARGET|invalid target/);
});

section('v3.1: peer findings in analyzeDir');
test('transitive ledger packages are NOT suppressed (per-finding precedence)', () => {
  // parser + svelte-check are both in db.json, but only as transitive installs
  // here — the curated pillar never sees them, so the generic one must report.
  const r = core.analyzeDir(FIX('peer-worked'));
  assert.strictEqual(r.conflicts.length, 0);
  assert.strictEqual(r.peerFindings.length, 2);
  assert.strictEqual(r.warningCount, 2);
  assert.strictEqual(r.hasActiveConflict, false);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('curated finding suppresses the generic duplicate for the same package', () => {
  const r = core.analyzeDir(FIX('peer-ledger-direct'));
  assert.strictEqual(r.conflicts.length, 1);
  assert.strictEqual(r.conflicts[0].pkg, 'ts-morph');
  assert.strictEqual(r.peerFindings.length, 0, JSON.stringify(r.peerFindings));
});
test('strictPeers promotes to conflict -> fails --mode fail', () => {
  const r = core.analyzeDir(FIX('peer-worked'), { strictPeers: true });
  assert.strictEqual(r.peerFindings.every((p) => p.severity === 'conflict'), true);
  assert.strictEqual(r.hasActiveConflict, true);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});
test('peers: false disables the scan', () => {
  const r = core.analyzeDir(FIX('peer-worked'), { peers: false });
  assert.strictEqual(r.peerFindings.length, 0);
  assert.strictEqual(r.peerScan.disabled, true);
});
test('--ignore also silences a peer finding', () => {
  const r = core.analyzeDir(FIX('peer-worked'), { ignore: ['svelte-check'] });
  assert.deepStrictEqual(r.peerFindings.map((p) => p.pkg), ['@typescript-eslint/parser']);
});

section('v3.1: CLI');
test('worked example prints exactly the two WARNING lines, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('peer-worked')]);
  assert.strictEqual(code, 0);
  assert.ok(/\[installed tree\]\s+\(target: typescript 7\.1\.2\)/.test(out), out);
  const warnings = out.split('\n').filter((l) => /^\s*WARNING:/.test(l));
  assert.deepStrictEqual(warnings.map((l) => l.trim()), [
    'WARNING: @typescript-eslint/parser 8.67.0 — declares peerDependencies.typescript ">=4.8.4 <6.1.0", which excludes 7.1.2',
    'WARNING: svelte-check 4.7.5 — declares peerDependencies.typescript "^5.0.0 || ^6.0.0", which excludes 7.1.2',
  ]);
  assert.ok(/2 warning\(s\) — these will not resolve against TypeScript 7\./.test(out), out);
});
test('--target-ts 7.0.2 overrides the 7.1.2 default for peer scans', () => {
  const { code, out } = runCli(['--dir', FIX('peer-worked'), '--target-ts', '7.0.2']);
  assert.strictEqual(code, 0);
  assert.ok(/\[installed tree\]\s+\(target: typescript 7\.0\.2\)/.test(out), out);
  assert.ok(/excludes 7\.0\.2/.test(out), out);
});
test('--strict-peers -> CONFLICT lines, exit 1', () => {
  const { code, out } = runCli(['--dir', FIX('peer-worked'), '--strict-peers']);
  assert.strictEqual(code, 1);
  assert.ok(/CONFLICT: @typescript-eslint\/parser/.test(out), out);
});
test('--strict-peers --mode warn -> still exit 0', () =>
  assert.strictEqual(runCli(['--dir', FIX('peer-worked'), '--strict-peers', '--mode', 'warn']).code, 0));
test('unbounded fixture prints no peer section, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('peer-unbounded')]);
  assert.strictEqual(code, 0);
  assert.ok(!/installed tree/.test(out), out);
  assert.ok(!/WARNING/.test(out), out);
});
test('optional peer says so in the message', () => {
  const { out } = runCli(['--dir', FIX('peer-optional')]);
  assert.ok(/opt-peer-tool 2\.0\.0 — declares peerDependencies\.typescript "\^5\.0\.0", which excludes 7\.1\.2 \(optional peer — lower confidence; an optional peer does not always block an install\)/.test(out), out);
});
test('--target-ts changes the target (5.4.5 satisfies both ranges)', () => {
  const { code, out } = runCli(['--dir', FIX('peer-worked'), '--target-ts', '5.4.5']);
  assert.strictEqual(code, 0);
  assert.ok(!/installed tree/.test(out), out);
});
test('invalid --target-ts -> exit 2', () => {
  const { code, err } = runCli(['--dir', FIX('peer-worked'), '--target-ts', 'seven']);
  assert.strictEqual(code, 2);
  assert.ok(/--target-ts must be an exact semver version/.test(err), err);
});
test('--no-peers hides the section', () => {
  const { code, out } = runCli(['--dir', FIX('peer-worked'), '--no-peers']);
  assert.strictEqual(code, 0);
  assert.ok(!/installed tree/.test(out), out);
});
test('no node_modules -> "not run" note, never an empty pass', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-clean')]);
  assert.strictEqual(code, 0);
  assert.ok(/\[installed tree\]\s+not run — no node_modules found; run npm install for full coverage/.test(out), out);
});
test('--json carries peerFindings + peerFindingCount + peerScan', () => {
  const { out } = runCli(['--dir', FIX('peer-worked'), '--json']);
  const j = JSON.parse(out);
  assert.strictEqual(j.peerFindingCount, 2);
  assert.strictEqual(j.peerFindings[0].pkg, '@typescript-eslint/parser');
  assert.strictEqual(j.peerFindings[0].range, '>=4.8.4 <6.1.0');
  assert.strictEqual(j.peerFindings[1].severity, 'warning');
  assert.strictEqual(j.peerScan.ran, true);
  assert.ok(j.peerScan.packagesInspected >= 2);
  assert.strictEqual(j.status, 'warning');
});

section('v3.1: SARIF peer rules');
test('SARIF rule ids under ts7-compat/peer/<pkg>, level warning', () => {
  const r = core.analyzeDir(FIX('peer-worked'));
  const s = sarif.buildSarif([r], { root: FIX('peer-worked') });
  const peerResults = s.runs[0].results.filter((x) => x.ruleId.startsWith('ts7-compat/peer/'));
  assert.strictEqual(peerResults.length, 2);
  assert.ok(peerResults.every((x) => x.level === 'warning'));
  assert.ok(s.runs[0].tool.driver.rules.some((x) => x.id === 'ts7-compat/peer/@typescript-eslint/parser'));
});
test('SARIF strict-peers -> level error', () => {
  const r = core.analyzeDir(FIX('peer-worked'), { strictPeers: true });
  const s = sarif.buildSarif([r], { root: FIX('peer-worked') });
  assert.ok(s.runs[0].results.filter((x) => x.ruleId.startsWith('ts7-compat/peer/')).every((x) => x.level === 'error'));
});

section('v3.1: Action');
test('action peer findings -> ::warning:: + peer-count output, exit 0', () => {
  const outFile = path.join(__dirname, '.tmp-ghout3');
  fs.writeFileSync(outFile, '');
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('peer-worked'), INPUT_MODE: 'fail', GITHUB_OUTPUT: outFile });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.ok(/::warning::WARNING: @typescript-eslint\/parser 8\.67\.0/.test(r.stdout), r.stdout);
  const outs = fs.readFileSync(outFile, 'utf8');
  assert.ok(/peer-count<<[\s\S]*?2/.test(outs), outs);
  fs.unlinkSync(outFile);
});
test('action strict-peers input -> ::error:: + exit 1', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('peer-worked'), INPUT_MODE: 'fail', 'INPUT_STRICT-PEERS': 'true' });
  assert.strictEqual(r.status, 1, r.stdout);
  assert.ok(/::error::CONFLICT: @typescript-eslint\/parser/.test(r.stdout), r.stdout);
});
test('action peers=false disables the scan', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('peer-worked'), INPUT_MODE: 'fail', INPUT_PEERS: 'false' });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.ok(!/installed tree/.test(r.stdout), r.stdout);
});
test('action invalid target-ts -> exit 1 + ::error::', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('peer-worked'), 'INPUT_TARGET-TS': 'seven' });
  assert.strictEqual(r.status, 1);
  assert.ok(/::error::ts7-compat-guard: target-ts must be an exact semver version/.test(r.stdout), r.stdout);
});
test('action no node_modules -> not-run notice', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts7-clean'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 0);
  assert.ok(/::notice::ts7-compat-guard: installed-tree peer scan not run/.test(r.stdout), r.stdout);
});

if (fs.existsSync(DIST)) {
  section('v3.1: bundled dist');
  test('dist bundle peer findings -> ::warning:: + exit 0; strict -> exit 1', () => {
    const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('peer-worked'), INPUT_MODE: 'fail' }, DIST);
    assert.strictEqual(r.status, 0, r.stdout);
    assert.ok(/::warning::WARNING: @typescript-eslint\/parser/.test(r.stdout), r.stdout);
    const strict = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('peer-worked'), INPUT_MODE: 'fail', 'INPUT_STRICT-PEERS': 'true' }, DIST);
    assert.strictEqual(strict.status, 1, strict.stdout);
  });
}

// ==================== v3.2: effective TypeScript resolution ====================
const TMP = (name) => path.join(__dirname, name);
function writeTree(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(root, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
}

section('v3.2: helpers');
test('isTs7Version: 7.0.2 / 7.1.0-dev prerelease are TS7, 6.9.0 is not', () => {
  assert.strictEqual(core.isTs7Version('7.0.2'), true);
  assert.strictEqual(core.isTs7Version('7.1.0-dev.20260828.1'), true);
  assert.strictEqual(core.isTs7Version('6.9.0'), false);
});
test('classifyUnresolvableSpec names the spec family', () => {
  assert.strictEqual(core.classifyUnresolvableSpec('latest'), 'dist-tag spec');
  assert.strictEqual(core.classifyUnresolvableSpec('*'), 'wildcard spec');
  assert.strictEqual(core.classifyUnresolvableSpec('git+https://github.com/microsoft/TypeScript.git'), 'git/url spec');
  assert.strictEqual(core.classifyUnresolvableSpec('workspace:*'), 'workspace protocol spec');
  assert.strictEqual(core.classifyUnresolvableSpec('catalog:'), 'catalog spec');
  assert.strictEqual(core.classifyUnresolvableSpec('file:../ts'), 'file spec');
  assert.strictEqual(core.classifyUnresolvableSpec('npm:typescript@latest'), 'dist-tag spec');
});
test('package.json with a UTF-8 BOM parses (npm tolerates it, so do we)', () => {
  const dir = TMP('.tmp-bom');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    '﻿' + JSON.stringify({ devDependencies: { typescript: '^7.0.2' } })
  );
  try {
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.ts7, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('readInstalledTypescript rejects the shim manifest under the typescript key', () => {
  // ts7-alias-installed has node_modules/typescript = the SHIM's manifest.
  assert.strictEqual(core.readInstalledTypescript('typescript', [FIX('ts7-alias-installed')]), null);
  assert.deepStrictEqual(
    core.readInstalledTypescript('@typescript/native', [FIX('ts7-alias-installed')]),
    { version: '7.0.2' }
  );
  assert.deepStrictEqual(core.readInstalledTypescript('typescript', [FIX('ts-installed-latest')]), {
    version: '7.0.2',
  });
});

section('v3.2: installed version wins (core)');
test('worked example: "latest" + installed 7.0.2 -> TS7, conflict, exit 1', () => {
  const r = core.analyzeDir(FIX('ts-installed-latest'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
  assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
  assert.strictEqual(r.typescript.raw, 'latest');
  assert.strictEqual(r.typescript.undetermined, null);
  assert.strictEqual(r.conflicts[0].pkg, 'typescript-eslint');
  assert.strictEqual(r.conflicts[0].severity, 'conflict');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});
test('installed 7.0.2 wins over a declared ^6.2.0 range', () => {
  const r = core.analyzeDir(FIX('ts-installed-wins'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
  assert.strictEqual(r.conflicts[0].severity, 'conflict');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});
test('typescript installed but not declared -> TS7 via node_modules, no declared spec', () => {
  const r = core.analyzeDir(FIX('ts-installed-only'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.raw, null);
  assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
  assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});
test('installed 6.5.1 under "latest" -> NOT TS7 (installed wins both ways)', () => {
  const dir = TMP('.tmp-inst6');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'latest', 'ts-morph': '^22.0.0' } }),
    'node_modules/typescript/package.json': JSON.stringify({ name: 'typescript', version: '6.5.1' }),
  });
  try {
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.ts7, false);
    assert.strictEqual(r.typescript.effectiveVersion, '6.5.1');
    assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
    assert.strictEqual(r.typescript.undetermined, null);
    assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('prerelease installed 7.1.0-dev.x -> TS7 (includePrerelease)', () => {
  const dir = TMP('.tmp-instpre');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'next', 'ts-morph': '^22.0.0' } }),
    'node_modules/typescript/package.json': JSON.stringify({ name: 'typescript', version: '7.1.0-dev.20260828.1' }),
  });
  try {
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.typescript.effectiveVersion, '7.1.0-dev.20260828.1');
    assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('malformed / empty installed manifest falls back to the declared range', () => {
  const dir = TMP('.tmp-instbad');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: '^7.0.2', 'ts-morph': '^22.0.0' } }),
    'node_modules/typescript/package.json': '{ not json',
  });
  try {
    let r = core.analyzeDir(dir);
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.typescript.effectiveSource, 'declared');
    fs.writeFileSync(path.join(dir, 'node_modules', 'typescript', 'package.json'), '{}');
    r = core.analyzeDir(dir);
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.typescript.effectiveSource, 'declared');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('hoisted monorepo: package dir empty, repo root carries node_modules/typescript', () => {
  const root = TMP('.tmp-hoist');
  writeTree(root, {
    'package.json': JSON.stringify({ name: 'root', workspaces: ['packages/*'] }),
    'node_modules/typescript/package.json': JSON.stringify({ name: 'typescript', version: '7.0.2' }),
    'packages/a/package.json': JSON.stringify({ devDependencies: { typescript: 'latest', 'ts-morph': '^22.0.0' } }),
  });
  try {
    const r = core.analyzeDir(path.join(root, 'packages', 'a'), { root });
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
    assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test('pnpm-style symlinked node_modules/typescript resolves through the link', () => {
  const dir = TMP('.tmp-instlink');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'latest' } }),
    'node_modules/.pnpm/typescript@7.0.2/node_modules/typescript/package.json': JSON.stringify({
      name: 'typescript',
      version: '7.0.2',
    }),
  });
  const link = path.join(dir, 'node_modules', 'typescript');
  const target = path.join(dir, 'node_modules', '.pnpm', 'typescript@7.0.2', 'node_modules', 'typescript');
  try {
    fs.symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir');
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('override still wins over a declared range when nothing is installed', () => {
  const r = core.analyzeDir(FIX('overrides-pin'));
  assert.strictEqual(r.ts7, false);
  assert.strictEqual(r.typescript.effectiveSource, 'override');
  const r2 = core.analyze({
    devDependencies: { typescript: '^7.0.2' },
    overrides: { typescript: '^6.5.0' },
  });
  assert.strictEqual(r2.ts7, false);
  assert.strictEqual(r2.typescript.effectiveVersion, '6.5.0');
  assert.strictEqual(r2.typescript.effectiveSource, 'override');
});
test('plain declared range resolves with effectiveSource declared', () => {
  const r = core.analyze({ devDependencies: { typescript: '^7.0.2' } });
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
  assert.strictEqual(r.typescript.effectiveSource, 'declared');
});

section('v3.2: the undetermined third state (core)');
test('"latest" + no node_modules -> undetermined, warnings only, exit 0', () => {
  const r = core.analyzeDir(FIX('ts-undet-latest'));
  assert.strictEqual(r.ts7, false);
  assert.strictEqual(r.typescript.effectiveVersion, null);
  assert.strictEqual(r.typescript.effectiveSource, null);
  assert.deepStrictEqual(r.typescript.undetermined, {
    spec: 'latest',
    reason: 'dist-tag spec and no installed typescript',
  });
  assert.strictEqual(r.conflicts[0].severity, 'warning');
  assert.strictEqual(r.hasActiveConflict, false);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('star / git / workspace / catalog specs -> undetermined with the right reason', () => {
  const reasons = {
    '*': 'wildcard spec and no installed typescript',
    'git+https://github.com/microsoft/TypeScript.git': 'git/url spec and no installed typescript',
    'workspace:*': 'workspace protocol spec and no installed typescript',
    'catalog:': 'catalog spec and no installed typescript',
  };
  for (const [spec, reason] of Object.entries(reasons)) {
    const r = core.analyze({ devDependencies: { typescript: spec } });
    assert.strictEqual(r.ts7, false, spec);
    assert.ok(r.typescript.undetermined, spec);
    assert.strictEqual(r.typescript.undetermined.reason, reason, spec);
    assert.strictEqual(core.exitCodeFor(r, 'fail'), 0, spec);
  }
});
test('resolvable specs are never undetermined; absent typescript is not either', () => {
  assert.strictEqual(core.analyze({ devDependencies: { typescript: '^6.2.0' } }).typescript.undetermined, null);
  assert.strictEqual(core.analyze({}).typescript.undetermined, null);
});

section('v3.2: shim layouts under installed resolution');
test('layout A installed: TS7 via node_modules + shim downgrade holds, exit 0', () => {
  const r = core.analyzeDir(FIX('ts7-shim-installed'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
  assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
  assert.strictEqual(r.shim.present, true);
  assert.strictEqual(r.conflicts[0].pkg, 'ts-morph');
  assert.strictEqual(r.conflicts[0].severity, 'warning');
  assert.strictEqual(r.conflicts[0].downgradedByShim, true);
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('layout B installed: shim under the typescript key never reads as the compiler', () => {
  const r = core.analyzeDir(FIX('ts7-alias-installed'));
  assert.strictEqual(r.typescript.shimAlias, true);
  assert.strictEqual(r.typescript.effectiveVersion, null);
  assert.strictEqual(r.typescript.undetermined, null);
  assert.strictEqual(r.ts7, true, 'TS7 via the installed @typescript/native alias');
  assert.strictEqual(r.typescript.ts7Alias.key, '@typescript/native');
  assert.strictEqual(r.typescript.ts7Alias.resolved, '7.0.2');
  assert.strictEqual(r.typescript.ts7Alias.source, 'node_modules');
  assert.strictEqual(r.shim.present, true);
  assert.strictEqual(r.conflicts[0].severity, 'warning');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('layout B without node_modules keeps the declared reading (no regression)', () => {
  const r = core.analyzeDir(FIX('ts7-alias'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.ts7Alias.source, 'declared');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
});
test('aliased npm:typescript@latest becomes TS7 once 7.x is installed at that key', () => {
  const r = core.analyze(
    { devDependencies: { '@typescript/native': 'npm:typescript@latest' } },
    { nodeModulesDirs: [FIX('ts7-alias-installed')] }
  );
  assert.ok(r.typescript.ts7Alias);
  assert.strictEqual(r.typescript.ts7Alias.resolved, '7.0.2');
  assert.strictEqual(r.typescript.ts7Alias.source, 'node_modules');
  assert.strictEqual(r.ts7, true);
});

section('v3.2: report text');
test('worked example line: TypeScript 7.0.2 detected (installed, via devDependencies)', () => {
  const { code, out } = runCli(['--dir', FIX('ts-installed-latest')]);
  assert.ok(
    out.includes('typescript latest → TypeScript 7.0.2 detected (installed, via devDependencies)'),
    out
  );
  assert.ok(/CONFLICT: typescript-eslint — .*reads types via the TypeScript Compiler API/.test(out), out);
  assert.strictEqual(code, 1);
});
test('undetermined line matches the stated posture, exit 0', () => {
  const { code, out } = runCli(['--dir', FIX('ts-undet-latest')]);
  assert.ok(
    out.includes(
      'typescript latest → undetermined: dist-tag spec and no installed typescript; run npm install for a definite answer'
    ),
    out
  );
  assert.ok(!/CONFLICT:/.test(out), out);
  assert.ok(/not run — no node_modules found/.test(out), out);
  assert.ok(/1 warning\(s\) — the TypeScript version is undetermined/.test(out), out);
  assert.strictEqual(code, 0);
});
test('installed-but-undeclared line says (not declared) … (installed)', () => {
  const { code, out } = runCli(['--dir', FIX('ts-installed-only')]);
  assert.ok(out.includes('typescript (not declared) → TypeScript 7.0.2 detected (installed)'), out);
  assert.strictEqual(code, 1);
});
test('installed pre-7 line names the exact version', () => {
  const dir = TMP('.tmp-inst6b');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'latest' } }),
    'node_modules/typescript/package.json': JSON.stringify({ name: 'typescript', version: '6.5.1' }),
  });
  try {
    const { out } = runCli(['--dir', dir]);
    assert.ok(out.includes('typescript latest → TypeScript 6.5.1 (pre-7.0) (installed, via devDependencies)'), out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('alias line appends the installed version in layout B', () => {
  const { code, out } = runCli(['--dir', FIX('ts7-alias-installed')]);
  assert.ok(
    /TypeScript 7\.0 detected via "@typescript\/native": npm:typescript@\^7\.0\.2 \(installed 7\.0\.2\)/.test(out),
    out
  );
  assert.strictEqual(code, 0);
});
test('recursive per-package label carries — undetermined', () => {
  const agg = core.analyzeMany([FIX('ts-undet-latest')]);
  const text = report.humanReportMany(agg, { color: false, root: FIX('ts-undet-latest') }).join('\n');
  assert.ok(/typescript latest — undetermined/.test(text), text);
});

section('v3.2: JSON + SARIF');
test('--json carries effectiveVersion/effectiveSource/undetermined', () => {
  const undet = JSON.parse(runCli(['--dir', FIX('ts-undet-latest'), '--json']).out);
  assert.strictEqual(undet.ts7, false);
  assert.strictEqual(undet.typescript.effectiveVersion, null);
  assert.strictEqual(undet.typescript.undetermined.reason, 'dist-tag spec and no installed typescript');
  assert.strictEqual(undet.status, 'warning');
  const inst = JSON.parse(runCli(['--dir', FIX('ts-installed-latest'), '--json']).out);
  assert.strictEqual(inst.ts7, true);
  assert.strictEqual(inst.typescript.effectiveVersion, '7.0.2');
  assert.strictEqual(inst.typescript.effectiveSource, 'node_modules');
  assert.strictEqual(inst.typescript.undetermined, null);
  assert.strictEqual(inst.status, 'conflict');
});
test('SARIF carries the undetermined note (and only when undetermined)', () => {
  const s = sarif.buildSarif([core.analyzeDir(FIX('ts-undet-latest'))], { root: FIX('ts-undet-latest') });
  const und = s.runs[0].results.find((x) => x.ruleId === 'ts7-compat/ts/undetermined');
  assert.ok(und, JSON.stringify(s.runs[0].results));
  assert.strictEqual(und.level, 'note');
  assert.ok(
    /typescript "latest" → undetermined: dist-tag spec and no installed typescript; run npm install for a definite answer/.test(
      und.message.text
    ),
    und.message.text
  );
  const s2 = sarif.buildSarif([core.analyzeDir(FIX('ts-installed-latest'))], { root: FIX('ts-installed-latest') });
  assert.ok(!s2.runs[0].results.some((x) => x.ruleId === 'ts7-compat/ts/undetermined'));
  assert.ok(s2.runs[0].results.some((x) => x.ruleId === 'ts7-compat/dep/typescript-eslint' && x.level === 'error'));
});

section('v3.2: Action');
test('action undetermined -> exit 0 + ::notice:: undetermined', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts-undet-latest'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 0, r.stdout);
  assert.ok(
    /::notice::ts7-compat-guard: typescript "latest" → undetermined: dist-tag spec and no installed typescript/.test(
      r.stdout
    ),
    r.stdout
  );
});
test('action installed 7.0.2 under "latest" -> exit 1 + ::error::', () => {
  const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts-installed-latest'), INPUT_MODE: 'fail' });
  assert.strictEqual(r.status, 1, r.stdout);
  assert.ok(/::error::CONFLICT: typescript-eslint/.test(r.stdout), r.stdout);
});

if (fs.existsSync(DIST)) {
  section('v3.2: bundled dist');
  test('dist bundle: installed wins (exit 1) and undetermined stays exit 0', () => {
    const r = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts-installed-latest'), INPUT_MODE: 'fail' }, DIST);
    assert.strictEqual(r.status, 1, r.stdout);
    const u = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts-undet-latest'), INPUT_MODE: 'fail' }, DIST);
    assert.strictEqual(u.status, 0, u.stdout);
    assert.ok(/undetermined/.test(u.stdout), u.stdout);
  });
}

// ==================== v3.2: lockfile resolution ====================
section('v3.2: lockfile resolution');
test('npm lockfile v3 resolves typescript for a bare clone -> TS7, exit 1', () => {
  const r = core.analyzeDir(FIX('ts-lock-npm'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
  assert.strictEqual(r.typescript.effectiveSource, 'lockfile');
  assert.strictEqual(r.typescript.lockfile, 'package-lock.json');
  assert.strictEqual(r.typescript.undetermined, null);
  assert.strictEqual(r.conflicts[0].severity, 'conflict');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});
test('pnpm lockfile importer entry resolves typescript', () => {
  const r = core.analyzeDir(FIX('ts-lock-pnpm'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.effectiveSource, 'lockfile');
  assert.strictEqual(r.typescript.lockfile, 'pnpm-lock.yaml');
});
test('yarn classic lockfile resolves typescript from a multi-spec header', () => {
  const r = core.analyzeDir(FIX('ts-lock-yarn'));
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
  assert.strictEqual(r.typescript.lockfile, 'yarn.lock');
});
test('installed tree still beats the lockfile', () => {
  const dir = TMP('.tmp-lockvsinst');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'latest' } }),
    'package-lock.json': JSON.stringify({
      lockfileVersion: 3,
      packages: { 'node_modules/typescript': { version: '7.0.2' } },
    }),
    'node_modules/typescript/package.json': JSON.stringify({ name: 'typescript', version: '6.5.1' }),
  });
  try {
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.typescript.effectiveVersion, '6.5.1');
    assert.strictEqual(r.typescript.effectiveSource, 'node_modules');
    assert.strictEqual(r.ts7, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('lockfile beats an overrides pin (a pin is intent, a lock already resolved)', () => {
  const dir = TMP('.tmp-lockvspin');
  writeTree(dir, {
    'package.json': JSON.stringify({
      devDependencies: { typescript: 'latest' },
      overrides: { typescript: '^6.5.0' },
    }),
    'package-lock.json': JSON.stringify({
      lockfileVersion: 3,
      packages: { 'node_modules/typescript': { version: '7.0.2' } },
    }),
  });
  try {
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.typescript.effectiveSource, 'lockfile');
    assert.strictEqual(r.ts7, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('lockfile v1 alias form; aliased key resolves, foreign alias rejected', () => {
  const dir = TMP('.tmp-lockv1');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { '@typescript/native': 'npm:typescript@latest' } }),
    'package-lock.json': JSON.stringify({
      lockfileVersion: 1,
      dependencies: { '@typescript/native': { version: 'npm:typescript@7.0.2' } },
    }),
  });
  try {
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.typescript.ts7Alias.resolved, '7.0.2');
    assert.strictEqual(r.typescript.ts7Alias.source, 'lockfile');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.strictEqual(
    core.readLockfileTypescript('typescript', [FIX('ts7-alias-installed')]),
    null,
    'no lockfile there'
  );
});
test('the shim locked under the typescript key never reads as the compiler', () => {
  const dir = TMP('.tmp-lockshim');
  writeTree(dir, {
    'package.json': JSON.stringify({
      devDependencies: { typescript: 'npm:@typescript/typescript6@^6.0.2', 'ts-morph': '^22.0.0' },
    }),
    'package-lock.json': JSON.stringify({
      lockfileVersion: 3,
      packages: {
        'node_modules/typescript': {
          name: '@typescript/typescript6',
          version: '6.0.2',
          resolved: 'https://registry.npmjs.org/@typescript/typescript6/-/typescript6-6.0.2.tgz',
        },
      },
    }),
  });
  try {
    assert.strictEqual(core.readLockfileTypescript('typescript', [dir]), null);
    const r = core.analyzeDir(dir);
    assert.strictEqual(r.typescript.shimAlias, true);
    assert.strictEqual(r.typescript.effectiveVersion, null);
    assert.strictEqual(r.shim.present, true);
    assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('malformed / ambiguous lockfiles stay undetermined, never throw', () => {
  const dir = TMP('.tmp-lockbad');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'latest' } }),
    'package-lock.json': '{ not json',
  });
  try {
    assert.strictEqual(core.analyzeDir(dir).typescript.undetermined.spec, 'latest');
    fs.writeFileSync(
      path.join(dir, 'yarn.lock'),
      'typescript@^6:\n  version "6.5.1"\n\ntypescript@^7:\n  version "7.0.2"\n'
    );
    fs.rmSync(path.join(dir, 'package-lock.json'));
    assert.ok(core.analyzeDir(dir).typescript.undetermined, 'two versions is ambiguous');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

section('v3.2: --strict-undetermined');
test('promotes undetermined ledger warnings to conflicts, exit 1', () => {
  const r = core.analyzeDir(FIX('ts-undet-latest'), { strictUndetermined: true });
  assert.strictEqual(r.ts7, false);
  assert.strictEqual(r.typescript.assumedTs7, true);
  assert.strictEqual(r.conflicts[0].severity, 'conflict');
  assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
});
test('off by default, and never fires when the version IS determined', () => {
  assert.strictEqual(core.analyzeDir(FIX('ts-undet-latest')).typescript.assumedTs7, false);
  const r = core.analyzeDir(FIX('ts-installed-wins'), { strictUndetermined: true });
  assert.strictEqual(r.typescript.assumedTs7, false);
});
test('CLI --strict-undetermined -> CONFLICT + exit 1, warn mode still 0', () => {
  const { code, out } = runCli(['--dir', FIX('ts-undet-latest'), '--strict-undetermined']);
  assert.ok(/CONFLICT: typescript-eslint/.test(out), out);
  assert.ok(/--strict-undetermined: treated as TypeScript 7\.0/.test(out), out);
  assert.strictEqual(code, 1);
  assert.strictEqual(
    runCli(['--dir', FIX('ts-undet-latest'), '--strict-undetermined', '--mode', 'warn']).code,
    0
  );
});
test('action strict-undetermined input -> ::error:: + exit 1', () => {
  const r = spawnAction({
    'INPUT_PACKAGE-DIR': FIX('ts-undet-latest'),
    INPUT_MODE: 'fail',
    'INPUT_STRICT-UNDETERMINED': 'true',
  });
  assert.strictEqual(r.status, 1, r.stdout);
  assert.ok(/::error::CONFLICT: typescript-eslint/.test(r.stdout), r.stdout);
});

test('removed tsconfig options follow it too', () => {
  const dir = TMP('.tmp-undettsconfig');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'latest' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { baseUrl: '.' } }),
  });
  try {
    assert.strictEqual(sev(core.analyzeDir(dir).tsconfig.findings, 'base-url'), 'warning');
    const r = core.analyzeDir(dir, { strictUndetermined: true });
    assert.strictEqual(sev(r.tsconfig.findings, 'base-url'), 'conflict');
    assert.strictEqual(core.exitCodeFor(r, 'fail'), 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

section('v3.2: undetermined status + monorepo inheritance');
test('an undetermined scan with zero findings is not reported clean', () => {
  const dir = TMP('.tmp-undetclean');
  writeTree(dir, { 'package.json': JSON.stringify({ devDependencies: { typescript: 'latest' } }) });
  try {
    const r = core.analyzeDir(dir);
    assert.strictEqual(report.statusOf(r), 'undetermined');
    assert.strictEqual(report.jsonReport(r).status, 'undetermined');
    const text = report.humanReport(r, { color: false }).join('\n');
    assert.ok(/found in what could be checked/.test(text), text);
    assert.strictEqual(core.exitCodeFor(r, 'fail'), 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('determined + no findings is still plain clean', () => {
  assert.strictEqual(report.jsonReport(core.analyzeDir(FIX('ts7-clean'))).status, 'clean');
});
test('workspace package inherits the root declared spec when nothing is installed', () => {
  const root = TMP('.tmp-inherit');
  writeTree(root, {
    'package.json': JSON.stringify({ name: 'root', devDependencies: { typescript: '^7.0.2' } }),
    'packages/a/package.json': JSON.stringify({ name: 'a', devDependencies: { 'ts-morph': '^22.0.0' } }),
  });
  try {
    const r = core.analyzeDir(path.join(root, 'packages', 'a'), { root });
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.typescript.inherited, true);
    assert.strictEqual(r.typescript.effectiveVersion, '7.0.2');
    assert.strictEqual(r.conflicts[0].severity, 'conflict');
    const text = report.humanReport(r, { color: false }).join('\n');
    assert.ok(/inherited from the repo root/.test(text), text);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test('a package declaring its own typescript never inherits', () => {
  const root = TMP('.tmp-noinherit');
  writeTree(root, {
    'package.json': JSON.stringify({ name: 'root', devDependencies: { typescript: '^7.0.2' } }),
    'packages/a/package.json': JSON.stringify({ devDependencies: { typescript: '^6.2.0' } }),
  });
  try {
    const r = core.analyzeDir(path.join(root, 'packages', 'a'), { root });
    assert.strictEqual(r.ts7, false);
    assert.strictEqual(r.typescript.inherited, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test('recursive summary counts undetermined packages + JSON/Action surfaces', () => {
  const agg = core.analyzeMany([FIX('ts-undet-latest'), FIX('ts-installed-latest')]);
  assert.strictEqual(agg.summary.undeterminedPackages, 1);
  const text = report.humanReportMany(agg, { color: false, root: FIX('ts-undet-latest') }).join('\n');
  assert.ok(/1 undetermined/.test(text), text);
});
test('action emits ts-version / ts-source / undetermined-count outputs', () => {
  const outFile = path.join(__dirname, '.tmp-ghout4');
  fs.writeFileSync(outFile, '');
  const r = spawnAction({
    'INPUT_PACKAGE-DIR': FIX('ts-installed-latest'),
    INPUT_MODE: 'warn',
    GITHUB_OUTPUT: outFile,
  });
  assert.strictEqual(r.status, 0, r.stdout);
  const outs = fs.readFileSync(outFile, 'utf8');
  assert.ok(/ts-version<<[\s\S]*?7\.0\.2/.test(outs), outs);
  assert.ok(/ts-source<<[\s\S]*?node_modules/.test(outs), outs);
  assert.ok(/undetermined-count<<[\s\S]*?0/.test(outs), outs);
  fs.unlinkSync(outFile);
});

section('v3.3: action.yml runtime');
// GitHub removes Node 20 from the runners on 2026-09-23. An action.yml still
// declaring it does not launch that day: the runner cannot find the
// interpreter, so the step fails before any of this code runs. These assertions
// are the alarm, and they fire while there is still time to cut a release.
{
  const runtime = require('../scripts/action-runtime');
  const ACTION_YML = path.join(__dirname, '..', 'action.yml');
  const VALIDATE = path.join(__dirname, '..', 'scripts', 'validate-action.js');

  test('action.yml declares a runtime GitHub still runs', () => {
    const r = runtime.checkRuntime(runtime.readUsing(ACTION_YML));
    assert.ok(r.ok, r.reason);
  });

  test('a removed runtime, and one inside the lead window, are both rejected', () => {
    assert.strictEqual(runtime.checkRuntime('node16').ok, false);
    assert.strictEqual(runtime.checkRuntime('node20', new Date('2026-09-24T00:00:00Z')).ok, false);
    const early = runtime.checkRuntime('node20', new Date('2026-09-01T00:00:00Z'));
    assert.strictEqual(early.ok, false, 'node20 still launches on 2026-09-01, and we still want to have moved');
    assert.ok(/2026-09-23/.test(early.reason), early.reason);
  });

  test('a runtime with no announced removal passes, an unknown one does not', () => {
    // Read the open runtimes out of the table rather than naming node24, and do
    // not use `node26` as the unknown: both would fail here the day GitHub
    // moves, which is what the first assertion is for.
    // Node runtimes only: composite and docker are not interpreters and never
    // get a removal date, so including them makes the guard below unfailable.
    const open = Object.keys(runtime.RUNTIMES).filter((k) => /^node/.test(k) && runtime.RUNTIMES[k].removedOn === null);
    assert.ok(open.length, 'every Node runtime in the table has a removal date; there is nothing left to move to');
    for (const k of open) assert.strictEqual(runtime.checkRuntime(k).ok, true, k);
    assert.strictEqual(runtime.checkRuntime('nodejs-latest').ok, false);
    assert.strictEqual(runtime.checkRuntime(null).ok, false);
    assert.strictEqual(runtime.checkRuntime('').ok, false);
    assert.ok(runtime.LEAD_DAYS >= 90, 'less than a quarter is not enough warning to ship a release');
  });

  test('readUsing handles quotes, comments and an absent key', () => {
    const dir = TMP('.tmp-using');
    try {
      const write = (body) => {
        writeTree(dir, { 'action.yml': body });
        return path.join(dir, 'action.yml');
      };
      assert.strictEqual(runtime.readUsing(write(`runs:
  using: 'node24'
  main: x.js
`)), 'node24');
      assert.strictEqual(runtime.readUsing(write(`runs:
  using: node24 # pinned
  main: x.js
`)), 'node24');
      // A comment or blank line at column 0 belongs to no block, so it must not
      // end `runs:`. action-validator accepts such a file, and we used to read
      // it as declaring no runtime at all and hard-fail on a valid action.
      assert.strictEqual(runtime.readUsing(write(`runs:
# note

  using: node24
  main: x.js
`)), 'node24');
      assert.strictEqual(runtime.readUsing(write(`inputs:
  using:
    default: node20
`)), null);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('withRuntime rewrites runs.using and nothing else', () => {
    const decoy = `inputs:
  using:
    default: node20
runs:
  using: 'node24'
  main: dist/index.js
`;
    const swapped = runtime.withRuntime(decoy, 'node20');
    // The decoy input keeps its own default: only the line under `runs:` moves.
    assert.ok(swapped.includes('    default: node20'));
    assert.ok(swapped.includes("  using: 'node20'"), 'the original quote style survives');
    assert.strictEqual(runtime.withRuntime('name: x', 'node20'), 'name: x');
    assert.strictEqual(runtime.withRuntime('runs:\n# note\n  using: node24\n', 'node20'), 'runs:\n# note\n  using: node20\n');
  });

  test('validate:action passes action.yml despite the stale runs.using enum', () => {
    const r = spawnSync(process.execPath, [VALIDATE], { encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  });

  test('validate:action does not narrow a runtime the schema already accepts', () => {
    // `using: composite` with `main:` and no `steps:` is genuinely invalid, and
    // composite is in the 0.6.0 enum. Probing it as node20 makes it validate
    // clean, so the wrapper used to pass it and blame the runtime enum.
    const dir = TMP('.tmp-composite');
    try {
      const run = (body) => {
        writeTree(dir, { 'action.yml': body });
        return spawnSync(process.execPath, [VALIDATE, path.join(dir, 'action.yml')], { encoding: 'utf8' });
      };
      const bad = run('name: x\ndescription: y\nruns:\n  using: composite\n  main: dist/index.js\n');
      assert.strictEqual(bad.status, 1, bad.stdout + bad.stderr);

      // And what it reports is the file's own error, not the oneOf spray the
      // probe produces by rewriting a valid composite action into a node20 one.
      const noisy = run([
        'bogus-top-level: 1', 'name: x', 'description: y', 'runs:', '  using: composite',
        '  steps:', '    - run: echo hi', '      shell: bash', '',
      ].join('\n'));
      assert.strictEqual(noisy.status, 1);
      assert.ok(/bogus-top-level/.test(noisy.stderr), noisy.stderr);
      assert.ok(!/one_of/.test(noisy.stderr), 'the probe invented errors from another branch of the runs oneOf');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('validate:action still fails on a schema error that is not the runtime', () => {
    const dir = TMP('.tmp-badaction');
    try {
      const yml = fs.readFileSync(ACTION_YML, 'utf8').replace(/^runs:$/m, 'bogus-top-level: 1\nruns:');
      writeTree(dir, { 'action.yml': yml });
      const r = spawnSync(process.execPath, [VALIDATE, path.join(dir, 'action.yml')], { encoding: 'utf8' });
      assert.strictEqual(r.status, 1, 'a real schema error must still fail the build');
      assert.ok(/bogus-top-level/.test(r.stderr), r.stderr);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

// ==================== v3.5: TypeScript 7.1 RC support ====================
section('v3.5: TypeScript 7.1 target-version helpers');
test('DEFAULT_TS_TARGET is 7.1.2', () => {
  assert.strictEqual(core.DEFAULT_TS_TARGET, '7.1.2');
});
test('isTs71Version: 7.1.0-beta.* and 7.1.1-rc are 7.1+, 7.0.2 and 6.x are not', () => {
  assert.strictEqual(core.isTs7Version('7.1.0-beta.1'), true);
  assert.strictEqual(core.isTs7Version('7.1.1-rc'), true);
  assert.strictEqual(core.isTs71Version('7.1.0-beta'), true);
  assert.strictEqual(core.isTs71Version('7.1.0-beta.1'), true);
  assert.strictEqual(core.isTs71Version('7.1.0'), true);
  assert.strictEqual(core.isTs71Version('7.1.1-rc'), true);
  assert.strictEqual(core.isTs71Version('7.2.0-dev.20261205.1'), true);
  assert.strictEqual(core.isTs71Version('8.0.0-alpha.1'), true);
  assert.strictEqual(core.isTs71Version('7.0.2'), false);
  assert.strictEqual(core.isTs71Version('7.0.0'), false);
  assert.strictEqual(core.isTs71Version('6.9.0'), false);
  assert.strictEqual(core.isTs71Version(null), false);
  assert.strictEqual(core.isTs71Version('bogus'), false);
});
test('analyze resolves ts71 and effectiveTs71 for ^7.1.1-rc and installed beta', () => {
  const r = core.analyze({ devDependencies: { typescript: '^7.1.1-rc' } });
  assert.strictEqual(r.ts7, true);
  assert.strictEqual(r.ts71, true);
  assert.strictEqual(r.typescript.effectiveVersion, '7.1.1-rc');
  assert.strictEqual(r.typescript.effectiveTs71, true);

  const dir = TMP('.tmp-inst71');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'beta' } }),
    'node_modules/typescript/package.json': JSON.stringify({ name: 'typescript', version: '7.1.0-beta.1' }),
  });
  try {
    const inst = core.analyzeDir(dir);
    assert.strictEqual(inst.ts7, true);
    assert.strictEqual(inst.ts71, true);
    assert.strictEqual(inst.typescript.effectiveTs71, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

section('v3.5: tsconfig contentMappers & es2026');
test('readTsconfig preserves contentMappers and shallow-inherits via extends', () => {
  const dir = TMP('.tmp-cm-extends');
  writeTree(dir, {
    'base.json': JSON.stringify({
      compilerOptions: { strict: true },
      contentMappers: [{ package: '@vue/content-mapper', extensions: ['.vue'] }],
    }),
    'child.json': JSON.stringify({ extends: './base.json' }),
    'cleared.json': JSON.stringify({ extends: './base.json', contentMappers: [] }),
  });
  try {
    const base = tsc.readTsconfig(path.join(dir, 'base.json'));
    assert.strictEqual(base.contentMappers.length, 1);
    assert.strictEqual(base.contentMappers[0].package, '@vue/content-mapper');
    const child = tsc.readTsconfig(path.join(dir, 'child.json'));
    assert.strictEqual(child.contentMappers.length, 1);
    const cleared = tsc.readTsconfig(path.join(dir, 'cleared.json'));
    assert.deepStrictEqual(cleared.contentMappers, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
test('contentMappers: conflict on 7.0.x, warning on <7.0, advisory on 7.1+', () => {
  const raw = '{\n  "compilerOptions": {\n    "strict": true\n  },\n  "contentMappers": [\n    { "package": "@vue/content-mapper", "extensions": [".vue"] }\n  ]\n}';
  const parsed = {
    options: { strict: true },
    references: [],
    contentMappers: [{ package: '@vue/content-mapper', extensions: ['.vue'] }],
    raw,
  };

  const on70 = tsc.evaluateTsconfig(parsed, { ts7: true, ts71: false, tsVersion: '7.0.2', deps: {} });
  assert.strictEqual(on70.findings.length, 1);
  assert.strictEqual(on70.findings[0].id, 'content-mappers');
  assert.strictEqual(on70.findings[0].severity, 'conflict');
  assert.strictEqual(on70.findings[0].line, 5);
  assert.strictEqual(on70.advisories.length, 0);

  const on6 = tsc.evaluateTsconfig(parsed, { ts7: false, ts71: false, tsVersion: '6.5.0', deps: {} });
  assert.strictEqual(on6.findings.length, 1);
  assert.strictEqual(on6.findings[0].severity, 'warning');
  assert.strictEqual(on6.advisories.length, 0);

  const on71 = tsc.evaluateTsconfig(parsed, { ts7: true, ts71: true, tsVersion: '7.1.1-rc', deps: {} });
  assert.strictEqual(on71.findings.length, 0);
  assert.strictEqual(on71.advisories.length, 1);
  assert.strictEqual(on71.advisories[0].id, 'content-mappers-run-external-code');
  assert.strictEqual(on71.advisories[0].line, 5);
  assert.ok(/--runExternalCode/.test(on71.advisories[0].reason));

  const onBeta = tsc.evaluateTsconfig(parsed, { ts7: true, tsVersion: '7.1.0-beta.1', deps: {} });
  assert.strictEqual(onBeta.findings.length, 0);
  assert.strictEqual(onBeta.advisories.length, 1);

  const empty = tsc.evaluateTsconfig(
    { options: { strict: true }, references: [], contentMappers: [], raw: '' },
    { ts7: true, ts71: false, tsVersion: '7.0.2', deps: {} }
  );
  assert.strictEqual(empty.findings.length, 0);
  assert.strictEqual(empty.advisories.length, 0);
});
test('es2026 target and lib: clean on 7.1+, conflict on 7.0.2 and 6.0.3, warning when unknown', () => {
  const rawTarget = '{\n  "compilerOptions": {\n    "target": "es2026",\n    "strict": true\n  }\n}';
  const rawLib = '{\n  "compilerOptions": {\n    "lib": ["es2026", "dom"],\n    "strict": true\n  }\n}';

  assert.strictEqual(
    tsc.evaluateTsconfig({ options: { target: 'es2026', strict: true }, raw: rawTarget }, { ts7: true, tsVersion: '7.1.1-rc' }).findings.length,
    0
  );
  assert.strictEqual(
    tsc.evaluateTsconfig({ options: { lib: ['ES2026', 'DOM'], strict: true }, raw: rawLib }, { ts7: true, tsVersion: '7.1.0-beta' }).findings.length,
    0
  );

  const on70Target = tsc.evaluateTsconfig({ options: { target: 'es2026', strict: true }, raw: rawTarget }, { ts7: true, tsVersion: '7.0.2' });
  assert.strictEqual(on70Target.findings.length, 1);
  assert.strictEqual(on70Target.findings[0].id, 'es2026');
  assert.strictEqual(on70Target.findings[0].severity, 'conflict');
  assert.strictEqual(on70Target.findings[0].line, 3);

  const on70Lib = tsc.evaluateTsconfig({ options: { lib: ['es2026', 'dom'], strict: true }, raw: rawLib }, { ts7: true, tsVersion: '7.0.2' });
  assert.strictEqual(on70Lib.findings.length, 1);
  assert.strictEqual(on70Lib.findings[0].id, 'es2026');
  assert.strictEqual(on70Lib.findings[0].option, 'lib');
  assert.strictEqual(on70Lib.findings[0].line, 3);

  const on6Target = tsc.evaluateTsconfig({ options: { target: 'es2026', strict: true }, raw: rawTarget }, { ts7: false, tsVersion: '6.0.3' });
  assert.strictEqual(on6Target.findings[0].severity, 'conflict');

  const onUnknown = tsc.evaluateTsconfig({ options: { target: 'es2026', strict: true }, raw: rawTarget }, {});
  assert.strictEqual(onUnknown.findings[0].severity, 'warning');
});

section('v3.5: worked example (Vue 3.5+ @vue/content-mapper)');
test('worked example: --target-ts 7.0.2 reports conflict; 7.1.1-rc reports 0 conflicts + --runExternalCode advisory', () => {
  const on702 = runCli(['--dir', FIX('ts71-vue-mapper'), '--target-ts', '7.0.2']);
  assert.strictEqual(on702.code, 1, on702.out);
  assert.ok(/\[tsconfig\.json\]\s+\(target: typescript 7\.0\.2\)/.test(on702.out), on702.out);
  assert.ok(/CONFLICT: contentMappers/.test(on702.out), on702.out);
  assert.ok(/CONFLICT: target — target "es2026" requires TypeScript 7\.1\+/.test(on702.out), on702.out);

  const on711 = runCli(['--dir', FIX('ts71-vue-mapper'), '--target-ts', '7.1.1-rc']);
  assert.strictEqual(on711.code, 0, on711.out);
  assert.ok(!/CONFLICT:/.test(on711.out), on711.out);
  assert.ok(/ADVISORY: contentMappers requires --runExternalCode/.test(on711.out), on711.out);
  assert.ok(/tsc --noEmit --runExternalCode/.test(on711.out), on711.out);
  assert.ok(/1 advisory\(ies\)/.test(on711.out), on711.out);

  const defaultRun = runCli(['--dir', FIX('ts71-vue-mapper'), '--json']);
  assert.strictEqual(defaultRun.code, 0, defaultRun.out);
  const j = JSON.parse(defaultRun.out);
  assert.strictEqual(j.ts71, undefined); // jsonReport stays clean at top level
  assert.strictEqual(j.typescript.effectiveTs71, true);
  assert.strictEqual(j.conflictCount, 0);
  assert.strictEqual(j.advisoryCount, 1);
  assert.strictEqual(j.status, 'advisory');
  assert.strictEqual(j.advisories[0].id, 'content-mappers-run-external-code');
  assert.strictEqual(j.advisories[0].line, 8);
});
test('SARIF for ts71-vue-mapper: error on 7.0.2, note on 7.1.1-rc at exact line', () => {
  const s702 = sarif.buildSarif([core.analyzeDir(FIX('ts71-vue-mapper'), { targetTs: '7.0.2' })], { root: FIX('ts71-vue-mapper') });
  const cmErr = s702.runs[0].results.find((r) => r.ruleId === 'ts7-compat/tsconfig/content-mappers');
  assert.ok(cmErr);
  assert.strictEqual(cmErr.level, 'error');
  assert.strictEqual(cmErr.locations[0].physicalLocation.region.startLine, 8);

  const s711 = sarif.buildSarif([core.analyzeDir(FIX('ts71-vue-mapper'), { targetTs: '7.1.1-rc' })], { root: FIX('ts71-vue-mapper') });
  assert.strictEqual(s711.runs[0].results.length, 1);
  assert.strictEqual(s711.runs[0].results[0].ruleId, 'ts7-compat/risk/content-mappers-run-external-code');
  assert.strictEqual(s711.runs[0].results[0].level, 'note');
  assert.strictEqual(s711.runs[0].results[0].locations[0].physicalLocation.region.startLine, 8);
});

section('v3.5: db refresh & version labels');
test('db.json refreshed to 2027-01-01 -> dbStaleness stale: false (days: 0)', () => {
  assert.strictEqual(core.dbDoc.generatedAt, '2027-01-01');
  for (const [name, entry] of Object.entries(core.builtinDb)) {
    assert.strictEqual(entry.checkedAt, '2027-01-01', name);
  }
  const stale = core.dbStaleness(core.dbDoc.generatedAt, Date.parse('2027-01-01'));
  assert.deepStrictEqual(stale, { stale: false, generatedAt: '2027-01-01', days: 0 });
  assert.ok(/contentMappers|@vue\/content-mapper/.test(core.builtinDb['vue-tsc'].fix));
  assert.ok(/typescript\/sync/.test(core.builtinDb['typescript-eslint'].reason));
  assert.ok(/8\.79\.0/.test(core.builtinDb['typescript-eslint'].reason));
  assert.ok(/typescript\/sync/.test(core.builtinDb['ts-morph'].reason));
  assert.ok(/typescript\/sync/.test(core.builtinDb.tsup.reason));
  assert.strictEqual(core.builtinDb['svelte-check'].ts7Ready, '>=4.8.0');
  assert.strictEqual(core.builtinDb['svelte-check'].ts7Status, 'supported');
  assert.strictEqual(core.builtinDb['ts-loader'].ts7Ready, undefined);
});
test('report & SARIF labels match 7.1+ vs 7.0', () => {
  const r71 = core.analyze({ devDependencies: { typescript: '^7.1.1-rc', 'ts-morph': '^28.0.0' } });
  const text71 = report.humanReport(r71, { color: false }).join('\n');
  assert.ok(/TypeScript 7\.1 detected/.test(text71), text71);
  assert.ok(/will break under TypeScript 7\./.test(text71), text71);

  const s = sarif.buildSarif([r71], { root: process.cwd() });
  const rule = s.runs[0].tool.driver.rules.find((x) => x.id === 'ts7-compat/dep/ts-morph');
  assert.strictEqual(rule.shortDescription.text, 'ts-morph is incompatible with TypeScript 7');
});
test('Layout B alias and lockfile 7.1.1-rc propagate ts71 to tsconfig; invalid targetTs throws with peers:false', () => {
  const aliasDir = TMP('.tmp-alias71');
  writeTree(aliasDir, {
    'package.json': JSON.stringify({
      devDependencies: {
        typescript: 'npm:@typescript/typescript6@^6.0.2',
        '@typescript/native': 'npm:typescript@^7.1.1-rc',
      },
    }),
    'tsconfig.json': JSON.stringify({
      compilerOptions: { target: 'es2026', strict: true },
      contentMappers: [{ package: '@vue/content-mapper', extensions: ['.vue'] }],
    }),
  });
  try {
    const r = core.analyzeDir(aliasDir);
    assert.strictEqual(r.ts7, true);
    assert.strictEqual(r.ts71, true);
    assert.strictEqual(r.tsconfig.findings.length, 0);
    assert.strictEqual(r.risks.length, 1);
    assert.strictEqual(r.risks[0].id, 'content-mappers-run-external-code');
    const txt = report.humanReport(r, { color: false }).join('\n');
    assert.ok(/TypeScript 7\.1 detected via "@typescript\/native"/.test(txt), txt);
  } finally {
    fs.rmSync(aliasDir, { recursive: true, force: true });
  }

  const lockDir = TMP('.tmp-lock71');
  writeTree(lockDir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: 'rc' } }),
    'package-lock.json': JSON.stringify({
      lockfileVersion: 3,
      packages: { 'node_modules/typescript': { version: '7.1.1-rc' } },
    }),
    'tsconfig.json': JSON.stringify({
      compilerOptions: { target: 'es2026', strict: true },
      contentMappers: [{ package: '@vue/content-mapper', extensions: ['.vue'] }],
    }),
  });
  try {
    const r = core.analyzeDir(lockDir);
    assert.strictEqual(r.ts71, true);
    assert.strictEqual(r.typescript.effectiveSource, 'lockfile');
    assert.strictEqual(r.tsconfig.findings.length, 0);
    assert.strictEqual(r.risks.length, 1);
  } finally {
    fs.rmSync(lockDir, { recursive: true, force: true });
  }

  assert.throws(
    () => core.analyzeDir(FIX('ts71-vue-mapper'), { peers: false, targetTs: 'nope' }),
    /EBADTARGET|invalid target/
  );
});

if (fs.existsSync(DIST)) {
  section('v3.5: bundled dist');
  test('dist bundle worked example: target-ts 7.0.2 fails, 7.1.1-rc passes with advisory', () => {
    const bad = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts71-vue-mapper'), 'INPUT_TARGET-TS': '7.0.2', INPUT_MODE: 'fail' }, DIST);
    assert.strictEqual(bad.status, 1, bad.stdout);
    assert.ok(/::error file=.*tsconfig\.json,line=8.*contentMappers/.test(bad.stdout), bad.stdout);

    const ok = spawnAction({ 'INPUT_PACKAGE-DIR': FIX('ts71-vue-mapper'), 'INPUT_TARGET-TS': '7.1.1-rc', INPUT_MODE: 'fail' }, DIST);
    assert.strictEqual(ok.status, 0, ok.stdout);
    assert.ok(/::notice file=.*tsconfig\.json,line=8.*--runExternalCode/.test(ok.stdout), ok.stdout);
  });
}

// -------------------- v3.6: verified --fix-tsconfig --------------------
section('v3.6: verified --fix-tsconfig (JSONC-preserving baseUrl + paths)');
const tsconfigMod = core.tsconfig;
const probeMod = core.probe;

test('rebasePathEntry handles dots, subdirs, parent hops, configDir, absolute, and backslashes', () => {
  assert.strictEqual(tsconfigMod.rebasePathEntry('.', 'src/*'), './src/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('.', './src/*'), './src/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('./', 'components/*'), './components/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('./src', 'components/*'), './src/components/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('src', '*'), './src/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('./src', '../shared/*'), './shared/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('./src', '../../outside/*'), '../outside/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('../base', 'lib/*'), '../base/lib/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('./src', '${configDir}/custom/*'), '${configDir}/custom/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('${configDir}/src', 'lib/*'), '${configDir}/src/lib/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('./src', '/abs/path/*'), '/abs/path/*');
  assert.strictEqual(tsconfigMod.rebasePathEntry('.\\src', 'utils\\index.ts'), './src/utils/index.ts');
  assert.strictEqual(tsconfigMod.rebasePathEntry('.', '.'), './');
});

test('fixTsconfigText preserves JSONC comments, trailing commas, BOM, and rebases paths', () => {
  const input =
    '\uFEFF{\n' +
    '  // Top-level comment with URL https://example.com/a//b\n' +
    '  "compilerOptions": {\n' +
    '    /* keep block comment */\n' +
    '    "target": "es2022",\n' +
    '    "baseUrl": "./src", // deprecated in TS7\n' +
    '    "paths": {\n' +
    '      // alias comment\n' +
    '      "@/*": ["*", "./fallback/*"],\n' +
    '      "@shared/*": ["../shared/*", "${configDir}/ext/*"],\n' +
    '    },\n' +
    '    "strict": true,\n' +
    '  },\n' +
    '}\n';
  const res = tsconfigMod.fixTsconfigText(input);
  assert.strictEqual(res.changed, true, res.error);
  assert.strictEqual(res.verified, true);
  assert.strictEqual(res.removedBaseUrl, './src');
  assert.strictEqual(res.text.charCodeAt(0), 0xfeff, 'BOM preserved');
  assert.ok(res.text.includes('// Top-level comment with URL https://example.com/a//b'));
  assert.ok(res.text.includes('/* keep block comment */'));
  assert.ok(res.text.includes('// alias comment'));
  assert.ok(!res.text.includes('"baseUrl"'));
  const parsed = tsconfigMod.parseJsonc(res.text.slice(1));
  assert.strictEqual(parsed.compilerOptions.baseUrl, undefined);
  assert.deepStrictEqual(parsed.compilerOptions.paths['@/*'], ['./src/*', './src/fallback/*']);
  assert.deepStrictEqual(parsed.compilerOptions.paths['@shared/*'], ['./shared/*', '${configDir}/ext/*']);
  assert.strictEqual(parsed.compilerOptions.strict, true);
});

test('fixTsconfigText handles last property without trailing comma (strict JSON)', () => {
  const input = JSON.stringify(
    {
      compilerOptions: {
        strict: true,
        paths: { '@app/*': ['app/*'] },
        baseUrl: 'src',
      },
    },
    null,
    2
  ) + '\n';
  const res = tsconfigMod.fixTsconfigText(input);
  assert.strictEqual(res.changed, true, res.error);
  assert.strictEqual(res.verified, true);
  // Must remain strict JSON (JSON.parse without comment/comma stripping).
  const strictParsed = JSON.parse(res.text);
  assert.strictEqual(strictParsed.compilerOptions.baseUrl, undefined);
  assert.deepStrictEqual(strictParsed.compilerOptions.paths['@app/*'], ['./src/app/*']);
});

test('fixTsconfigText handles inline single-line JSONC objects', () => {
  const inline1 = '{ "compilerOptions": { "baseUrl": "./src", "paths": { "@/*": ["*"] } } }';
  const r1 = tsconfigMod.fixTsconfigText(inline1);
  assert.strictEqual(r1.changed, true, r1.error);
  assert.strictEqual(r1.verified, true);
  assert.deepStrictEqual(JSON.parse(r1.text).compilerOptions.paths['@/*'], ['./src/*']);

  const inline2 = '{ "compilerOptions": { "strict": true, "baseUrl": "." } }';
  const r2 = tsconfigMod.fixTsconfigText(inline2);
  assert.strictEqual(r2.changed, true, r2.error);
  assert.deepStrictEqual(JSON.parse(r2.text).compilerOptions, { strict: true });
});

test('verifyTsconfigFix rejects broken JSONC, leftover baseUrl, stale paths, drift, and collateral edits', () => {
  const before = JSON.stringify({
    compilerOptions: { strict: true, baseUrl: './src', paths: { '@/*': ['*'] } },
  });
  assert.strictEqual(tsconfigMod.verifyTsconfigFix(before, '{ broken', './src').ok, false);
  assert.strictEqual(tsconfigMod.verifyTsconfigFix(before, before, './src').ok, false);
  const stale = JSON.stringify({
    compilerOptions: { strict: true, paths: { '@/*': ['src/*'] } },
  });
  assert.strictEqual(tsconfigMod.verifyTsconfigFix(before, stale, './src').ok, false);
  const drifted = JSON.stringify({
    compilerOptions: { strict: true, paths: { '@/*': ['./wrong/*'] } },
  });
  assert.strictEqual(tsconfigMod.verifyTsconfigFix(before, drifted, './src').ok, false);
  const mutated = JSON.stringify({
    compilerOptions: { strict: false, paths: { '@/*': ['./src/*'] } },
  });
  assert.strictEqual(tsconfigMod.verifyTsconfigFix(before, mutated, './src').ok, false);
});

test('fixTsconfigText refuses unsafe duplicate/non-string baseUrl and inherited-paths edge cases', () => {
  const dup = '{ "compilerOptions": { "baseUrl": ".", "baseUrl": "./src" } }';
  const rDup = tsconfigMod.fixTsconfigText(dup);
  assert.strictEqual(rDup.changed, false);
  assert.strictEqual(rDup.verified, false);

  const nonStr = '{ "compilerOptions": { "baseUrl": 42 } }';
  const rNonStr = tsconfigMod.fixTsconfigText(nonStr);
  assert.strictEqual(rNonStr.changed, false);
  assert.strictEqual(rNonStr.verified, false);

  const localBaseInheritedPaths = '{ "extends": "./base.json", "compilerOptions": { "baseUrl": "./src" } }';
  const rInh = tsconfigMod.fixTsconfigText(localBaseInheritedPaths, {
    inheritedOptions: { paths: { '@/*': ['*'] } },
  });
  assert.strictEqual(rInh.changed, false);
  assert.strictEqual(rInh.verified, false);
});

test('CLI --fix-tsconfig --dry-run previews without writing; --fix-tsconfig writes and clears conflict', () => {
  const dir = TMP('.tmp-fix-tsconfig');
  const origTsconfig =
    '{\n' +
    '  // project config\n' +
    '  "compilerOptions": {\n' +
    '    "strict": true,\n' +
    '    "baseUrl": "./src",\n' +
    '    "paths": {\n' +
    '      "@/*": ["components/*"]\n' +
    '    }\n' +
    '  }\n' +
    '}\n';
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: '^7.1.1-rc' } }),
    'tsconfig.json': origTsconfig,
  });
  try {
    const before = runCli(['--dir', dir, '--no-peers']);
    assert.strictEqual(before.code, 1, before.out);

    const dry = runCli(['--dir', dir, '--no-peers', '--fix-tsconfig', '--dry-run', '--json']);
    assert.strictEqual(dry.code, 1, dry.out);
    const dryJson = JSON.parse(dry.out);
    assert.strictEqual(dryJson.tsconfigFix.changed, true);
    assert.strictEqual(dryJson.tsconfigFix.verified, true);
    assert.strictEqual(dryJson.tsconfigFix.wrote, false);
    assert.strictEqual(fs.readFileSync(path.join(dir, 'tsconfig.json'), 'utf8'), origTsconfig);

    const applied = runCli(['--dir', dir, '--no-peers', '--fix-tsconfig']);
    assert.strictEqual(applied.code, 0, applied.out);
    assert.ok(/fixed and verified/.test(applied.out), applied.out);
    const afterDisk = fs.readFileSync(path.join(dir, 'tsconfig.json'), 'utf8');
    assert.ok(afterDisk.includes('// project config'));
    assert.ok(!afterDisk.includes('"baseUrl"'));
    assert.ok(afterDisk.includes('./src/components/*'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// -------------------- v3.6: opt-in --probe (tsgo delta diagnostics) --------------------
section('v3.6: opt-in --probe (zero-emit TS 7.x delta diagnostics)');

test('parseTscDiagnostics and diffDiagnostics compute multiset deltas cleanly', () => {
  const baseOut = [
    'src/a.ts(4,1): error TS2322: Shared error.',
    'src/old.ts:10:2 - warning TS6133: Resolved warning.',
  ].join('\n');
  const targetOut = [
    'src/a.ts(4,1): error TS2322: Shared error.',
    'src/b.ts(8,3): error TS2591: Cannot find name process.',
    'error TS5107: Option baseUrl is removed.',
  ].join('\n');
  const base = probeMod.parseTscDiagnostics(baseOut, '/proj');
  const target = probeMod.parseTscDiagnostics(targetOut, '/proj');
  assert.strictEqual(base.length, 2);
  assert.strictEqual(target.length, 3);
  const diff = probeMod.diffDiagnostics(base, target);
  assert.strictEqual(diff.unchanged.length, 1);
  assert.strictEqual(diff.resolved.length, 1);
  assert.strictEqual(diff.added.length, 2);
  assert.strictEqual(diff.added[0].code, 'TS2591');
  assert.strictEqual(diff.added[1].code, 'TS5107');
});

test('probeProject runs typescript/sync zero-emit API and enforces noEmit: true', () => {
  const dir = TMP('.tmp-probe-sync');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: '^7.1.1-rc' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
  });
  let sawNoEmit = false;
  const fakeSync = {
    version: '7.1.1-rc',
    readConfigFile: () => ({ config: { compilerOptions: { strict: true, noEmit: false } } }),
    parseJsonConfigFileContent: (cfg) => ({ fileNames: ['src/index.ts'], options: cfg.compilerOptions, errors: [] }),
    createProgram: ({ options }) => {
      sawNoEmit = options.noEmit === true;
      return { options };
    },
    getPreEmitDiagnostics: () => [
      {
        file: { fileName: path.join(dir, 'src/index.ts'), getLineAndCharacterOfPosition: () => ({ line: 2, character: 4 }) },
        start: 10,
        category: 1,
        code: 2591,
        messageText: "Cannot find name 'process'.",
      },
    ],
  };
  try {
    const res = core.analyzeDir(dir, { peers: false, probe: true, probeModule: fakeSync, probeNoBaseline: true });
    assert.strictEqual(sawNoEmit, true, 'noEmit: true must be forced');
    assert.strictEqual(res.probe.ran, true);
    assert.strictEqual(res.probe.engine, 'typescript-sync');
    assert.strictEqual(res.probe.deltaDiagnostics.length, 1);
    assert.strictEqual(res.probe.deltaDiagnostics[0].code, 'TS2591');
    assert.strictEqual(res.probe.deltaDiagnostics[0].line, 3);
    assert.strictEqual(res.hasActiveConflict, true);
    const s = sarif.buildSarif([res], { root: dir });
    assert.ok(s.runs[0].results.some((x) => x.ruleId === 'ts7-compat/probe/TS2591'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('probeProject graceful fallback when native tsgo/tsc 7 is not installed', () => {
  const dir = TMP('.tmp-probe-missing');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: '^6.0.3' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
  });
  try {
    const res = core.analyzeDir(dir, { peers: false, probe: true, probeSearchPath: false });
    assert.strictEqual(res.probe.requested, true);
    assert.strictEqual(res.probe.ran, false);
    assert.strictEqual(res.probe.available, false);
    assert.ok(/not found/i.test(res.probe.error), res.probe.error);
    assert.strictEqual(res.hasActiveConflict, false);
    const txt = report.humanReport(res, { color: false }).join('\n');
    assert.ok(/\[tsgo probe\]/.test(txt) && /not run \(unavailable\)/.test(txt), txt);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI --probe-bin + --probe-baseline computes differential zero-emit deltas and rejects bad explicit bin', () => {
  const dir = TMP('.tmp-probe-bins');
  const mockBaseline = path.join(dir, 'mock-tsc6.js');
  const mockTarget = path.join(dir, 'mock-tsgo.js');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: '^6.0.3' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
    'mock-tsc6.js':
      "if (process.argv.includes('--version')) { console.log('Version 6.0.3'); process.exit(0); }\n" +
      "if (!process.argv.includes('--noEmit')) { console.error('missing --noEmit'); process.exit(2); }\n" +
      "console.log('src/app.ts(1,1): error TS2322: Existing error.');\n" +
      'process.exit(1);\n',
    'mock-tsgo.js':
      "if (process.argv.includes('--version')) { console.log('Version 7.1.1-rc'); process.exit(0); }\n" +
      "if (!process.argv.includes('--noEmit')) { console.error('missing --noEmit'); process.exit(2); }\n" +
      "console.log('src/app.ts(1,1): error TS2322: Existing error.');\n" +
      "console.log('src/app.ts(5,2): error TS2591: New TS7 error.');\n" +
      'process.exit(1);\n',
  });
  try {
    const r = runCli([
      '--dir',
      dir,
      '--no-peers',
      '--probe-bin',
      mockTarget,
      '--probe-baseline',
      mockBaseline,
      '--json',
    ]);
    assert.strictEqual(r.code, 1, r.out + r.err);
    const j = JSON.parse(r.out);
    assert.strictEqual(j.probe.ran, true);
    assert.strictEqual(j.probe.deltaMode, 'differential');
    assert.strictEqual(j.probe.diagnostics.length, 2);
    assert.strictEqual(j.probe.deltaDiagnostics.length, 1);
    assert.strictEqual(j.probe.deltaDiagnostics[0].code, 'TS2591');
    assert.strictEqual(j.probe.unchangedCount, 1);

    const warnRun = runCli([
      '--dir',
      dir,
      '--no-peers',
      '--mode',
      'warn',
      '--probe-bin',
      mockTarget,
      '--probe-baseline',
      mockBaseline,
    ]);
    assert.strictEqual(warnRun.code, 0, warnRun.out);
    assert.ok(/differential vs tsc 6\.0\.3/.test(warnRun.out), warnRun.out);
    assert.ok(/TS2591/.test(warnRun.out), warnRun.out);

    const badBin = runCli(['--dir', dir, '--no-peers', '--probe-bin', './does-not-exist-tsgo']);
    assert.strictEqual(badBin.code, 2);
    assert.ok(/not found/i.test(badBin.err), badBin.err);

    // scripts/tsc-probe.js --project mode delegates cleanly to shared probe engine
    const scriptRun = spawnSync(
      process.execPath,
      [
        path.join(__dirname, '..', 'scripts', 'tsc-probe.js'),
        '--project',
        dir,
        '--probe-bin',
        mockTarget,
        '--baseline-bin',
        mockBaseline,
        '--json',
      ],
      { encoding: 'utf8' }
    );
    assert.strictEqual(scriptRun.status, 1, scriptRun.stdout + scriptRun.stderr);
    const scriptJson = JSON.parse(scriptRun.stdout);
    assert.strictEqual(scriptJson.deltaDiagnostics.length, 1);
    assert.strictEqual(scriptJson.deltaDiagnostics[0].code, 'TS2591');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// -------------------- v3.7: TS 7.1 GA, disableDynamicImportExtensionRewriting & Action probe --------------------
section('v3.7: TS 7.1 GA & disableDynamicImportExtensionRewriting');

function parseGhOutputs(text) {
  const out = {};
  const re = /^([^<\r\n]+)<<([^\r\n]+)\r?\n([\s\S]*?)\r?\n\2\r?$/gm;
  let m;
  while ((m = re.exec(text))) out[m[1]] = m[3];
  return out;
}

test('disableDynamicImportExtensionRewriting: clean on 7.1+, conflict on 7.0.2/6.0.3, warning when unknown', () => {
  const raw = '{\n  "compilerOptions": {\n    "strict": true,\n    "disableDynamicImportExtensionRewriting": true\n  }\n}\n';
  const parsed = { options: { strict: true, disableDynamicImportExtensionRewriting: true }, raw };

  assert.strictEqual(
    tsc.evaluateTsconfig(parsed, { ts7: true, tsVersion: '7.1.2' }).findings.length,
    0
  );
  assert.strictEqual(
    tsc.evaluateTsconfig(parsed, { ts7: true, tsVersion: '7.1.0-beta' }).findings.length,
    0
  );

  const on70 = tsc.evaluateTsconfig(parsed, { ts7: true, tsVersion: '7.0.2' }).findings;
  assert.strictEqual(on70.length, 1);
  assert.strictEqual(on70[0].id, 'disable-dynamic-import-extension-rewriting');
  assert.strictEqual(on70[0].option, 'disableDynamicImportExtensionRewriting');
  assert.strictEqual(on70[0].severity, 'conflict');
  assert.strictEqual(on70[0].line, 4);
  assert.strictEqual(on70[0].helpUri, 'https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/');
  assert.ok(/7\.1\.2/.test(on70[0].fix));

  const on70False = tsc.evaluateTsconfig(
    { options: { strict: true, disableDynamicImportExtensionRewriting: false }, raw },
    { ts7: true, tsVersion: '7.0.2' }
  ).findings;
  assert.strictEqual(on70False.length, 1);
  assert.strictEqual(on70False[0].severity, 'conflict');

  const on6 = tsc.evaluateTsconfig(parsed, { ts7: false, tsVersion: '6.0.3' }).findings;
  assert.strictEqual(on6[0].severity, 'conflict');

  const onUnknown = tsc.evaluateTsconfig(parsed, {}).findings;
  assert.strictEqual(onUnknown[0].severity, 'warning');
});

test('CLI worked example: disableDynamicImportExtensionRewriting fails on 7.0.2, passes on 7.1.2', () => {
  const dir = TMP('.tmp-ddier');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: '7.0.2' } }),
    'tsconfig.json': '{\n  "compilerOptions": {\n    "strict": true,\n    "disableDynamicImportExtensionRewriting": true\n  }\n}\n',
  });
  try {
    const r70 = runCli(['--dir', dir, '--no-peers']);
    assert.strictEqual(r70.code, 1, r70.out);
    assert.ok(
      /CONFLICT: disableDynamicImportExtensionRewriting — disableDynamicImportExtensionRewriting requires TypeScript 7\.1\+ \(tsconfig\.json:4\)/.test(r70.out),
      r70.out
    );
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ devDependencies: { typescript: '7.1.2' } })
    );
    const r71 = runCli(['--dir', dir, '--no-peers']);
    assert.strictEqual(r71.code, 0, r71.out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('isTs71Version recognizes 7.1.2 and action.yml description stays under 125 chars', () => {
  assert.strictEqual(core.isTs71Version('7.1.2'), true);
  const actionYml = fs.readFileSync(path.join(__dirname, '..', 'action.yml'), 'utf8');
  const descBlock = actionYml.match(/^description: >-\r?\n((?:  .+\r?\n)+)/m);
  assert.ok(descBlock, 'action.yml description block present');
  const desc = descBlock[1].trim().replace(/\r?\n\s+/g, ' ');
  assert.ok(desc.length < 125, `action.yml description too long (${desc.length} chars): ${desc}`);
});

section('v3.7: Action native --probe wiring');

test('action probe single, warn, probe-bin implicit enable, disabled, unavailable, explicit error, and SARIF', () => {
  const dir = TMP('.tmp-action-probe');
  const outFile = path.join(dir, 'gh-out.txt');
  const sumFile = path.join(dir, 'gh-sum.txt');
  const sarifFile = path.join(dir, 'out.sarif');
  const mockBaseline = path.join(dir, 'fake-tsc6.js');
  const mockTarget = path.join(dir, 'fake-tsgo.js');
  writeTree(dir, {
    'package.json': JSON.stringify({ devDependencies: { typescript: '^7.1.2' } }),
    'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
    'fake-tsc6.js':
      "if (process.argv.includes('--version')) { console.log('Version 6.0.3'); process.exit(0); }\n" +
      "if (!process.argv.includes('--noEmit')) { console.error('missing --noEmit'); process.exit(2); }\n" +
      "console.log('src/old.ts(2,1): error TS6133: Resolved unused var.');\n" +
      'process.exit(1);\n',
    'fake-tsgo.js':
      "if (process.argv.includes('--version')) { console.log('Version 7.1.2'); process.exit(0); }\n" +
      "if (!process.argv.includes('--noEmit')) { console.error('missing --noEmit'); process.exit(2); }\n" +
      "console.log('src/app.ts(10,3): error TS2322: Type string is not assignable to number.');\n" +
      'process.exit(1);\n',
    'gh-out.txt': '',
    'gh-sum.txt': '',
  });
  try {
    // 1. probe: false spawns no compiler and reports disabled.
    const disabled = spawnAction(
      {
        'INPUT_PACKAGE-DIR': '.',
        INPUT_MODE: 'fail',
        INPUT_PEERS: 'false',
        INPUT_PROBE: 'false',
        'INPUT_PROBE-BIN': '',
        GITHUB_OUTPUT: outFile,
        GITHUB_STEP_SUMMARY: sumFile,
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(disabled.status, 0, disabled.stdout + disabled.stderr);
    const disabledOuts = parseGhOutputs(fs.readFileSync(outFile, 'utf8'));
    assert.strictEqual(disabledOuts['probe-status'], 'disabled');
    assert.strictEqual(disabledOuts['probe-added-count'], '0');
    assert.strictEqual(disabledOuts['probe-resolved-count'], '0');

    // 2. Worked example: probe: true with fake-tsgo + fake-tsc6.
    fs.writeFileSync(outFile, '');
    fs.writeFileSync(sumFile, '');
    const ran = spawnAction(
      {
        'INPUT_PACKAGE-DIR': '.',
        INPUT_MODE: 'fail',
        INPUT_PEERS: 'false',
        INPUT_PROBE: 'true',
        'INPUT_PROBE-BIN': './fake-tsgo.js',
        'INPUT_PROBE-BASELINE': './fake-tsc6.js',
        'INPUT_SARIF-FILE': sarifFile,
        GITHUB_OUTPUT: outFile,
        GITHUB_STEP_SUMMARY: sumFile,
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(ran.status, 1, ran.stdout + ran.stderr);
    assert.ok(
      /::error file=src\/app\.ts,line=10,col=3::PROBE DELTA \[TS2322\]: Type string is not assignable to number\./.test(
        ran.stdout
      ),
      ran.stdout
    );
    const ranOuts = parseGhOutputs(fs.readFileSync(outFile, 'utf8'));
    assert.strictEqual(ranOuts['probe-status'], 'ran');
    assert.strictEqual(ranOuts['probe-added-count'], '1');
    assert.strictEqual(ranOuts['probe-resolved-count'], '1');
    const summary = fs.readFileSync(sumFile, 'utf8');
    assert.ok(/Probe: \*\*ran\*\* \(1 added, 1 resolved\)\./.test(summary), summary);
    const sarifDoc = JSON.parse(fs.readFileSync(sarifFile, 'utf8'));
    const probeFinding = sarifDoc.runs[0].results.find((x) => x.ruleId === 'ts7-compat/probe/TS2322');
    assert.ok(probeFinding, JSON.stringify(sarifDoc.runs[0].results));
    assert.strictEqual(probeFinding.locations[0].physicalLocation.artifactLocation.uri, 'src/app.ts');
    assert.strictEqual(probeFinding.locations[0].physicalLocation.region.startLine, 10);
    assert.strictEqual(probeFinding.locations[0].physicalLocation.region.startColumn, 3);

    // 3. mode: warn + implicit probe via probe-bin alone -> ::warning, exit 0.
    fs.writeFileSync(outFile, '');
    const warned = spawnAction(
      {
        'INPUT_PACKAGE-DIR': '.',
        INPUT_MODE: 'warn',
        INPUT_PEERS: 'false',
        'INPUT_PROBE-BIN': mockTarget,
        'INPUT_PROBE-BASELINE': mockBaseline,
        GITHUB_OUTPUT: outFile,
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(warned.status, 0, warned.stdout + warned.stderr);
    assert.ok(
      /::warning file=src\/app\.ts,line=10,col=3::PROBE DELTA \[TS2322\]:/.test(warned.stdout),
      warned.stdout
    );
    assert.strictEqual(parseGhOutputs(fs.readFileSync(outFile, 'utf8'))['probe-status'], 'ran');

    // 4. Missing explicit probe-bin -> probe-status=error, exit 1.
    fs.writeFileSync(outFile, '');
    const bad = spawnAction(
      {
        'INPUT_PACKAGE-DIR': '.',
        INPUT_MODE: 'warn',
        INPUT_PEERS: 'false',
        'INPUT_PROBE-BIN': './does-not-exist-tsgo',
        GITHUB_OUTPUT: outFile,
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(bad.status, 1, bad.stdout + bad.stderr);
    assert.strictEqual(parseGhOutputs(fs.readFileSync(outFile, 'utf8'))['probe-status'], 'error');

    // 5. Missing tsconfig -> non-fatal unavailable notice, exit 0.
    const noTs = path.join(dir, 'no-ts');
    writeTree(noTs, { 'package.json': JSON.stringify({ devDependencies: { typescript: '^7.1.2' } }) });
    fs.writeFileSync(outFile, '');
    const unavail = spawnAction(
      {
        'INPUT_PACKAGE-DIR': 'no-ts',
        INPUT_MODE: 'fail',
        INPUT_PEERS: 'false',
        INPUT_PROBE: 'true',
        GITHUB_OUTPUT: outFile,
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(unavail.status, 0, unavail.stdout + unavail.stderr);
    assert.ok(/::notice::ts7-compat-guard probe not run \(unavailable\):/.test(unavail.stdout), unavail.stdout);
    const unavailOuts = parseGhOutputs(fs.readFileSync(outFile, 'utf8'));
    assert.strictEqual(unavailOuts['probe-status'], 'unavailable');
    assert.strictEqual(unavailOuts['probe-added-count'], '0');
    assert.strictEqual(unavailOuts['probe-resolved-count'], '0');

    // 6. Compiler crashes with no parseable diagnostics -> probe-status=error, fail exits 1, warn exits 0.
    writeTree(dir, {
      'crash-tsgo.js':
        "if (process.argv.includes('--version')) { console.log('Version 7.1.2'); process.exit(0); }\n" +
        "console.error('fatal: unexpected compiler crash');\n" +
        'process.exit(2);\n',
    });
    fs.writeFileSync(outFile, '');
    const crashFail = spawnAction(
      {
        'INPUT_PACKAGE-DIR': '.',
        INPUT_MODE: 'fail',
        INPUT_PEERS: 'false',
        INPUT_PROBE: 'true',
        'INPUT_PROBE-BIN': './crash-tsgo.js',
        GITHUB_OUTPUT: outFile,
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(crashFail.status, 1, crashFail.stdout + crashFail.stderr);
    assert.strictEqual(parseGhOutputs(fs.readFileSync(outFile, 'utf8'))['probe-status'], 'error');
    const crashWarn = spawnAction(
      {
        'INPUT_PACKAGE-DIR': '.',
        INPUT_MODE: 'warn',
        INPUT_PEERS: 'false',
        INPUT_PROBE: 'true',
        'INPUT_PROBE-BIN': './crash-tsgo.js',
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(crashWarn.status, 0, crashWarn.stdout + crashWarn.stderr);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('action recursive probe sums added/resolved counts and writes SARIF for monorepo packages', () => {
  const dir = TMP('.tmp-action-probe-mono');
  const outFile = path.join(dir, 'gh-out.txt');
  const sumFile = path.join(dir, 'gh-sum.txt');
  const sarifFile = path.join(dir, 'mono.sarif');
  const mockTarget = path.join(dir, 'fake-tsgo.js');
  const mockBaseline = path.join(dir, 'fake-tsc6.js');
  writeTree(dir, {
    'package.json': JSON.stringify({ name: 'root', private: true }),
    'packages/a/package.json': JSON.stringify({ name: 'a', devDependencies: { typescript: '^7.1.2' } }),
    'packages/a/tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
    'packages/b/package.json': JSON.stringify({ name: 'b', devDependencies: { typescript: '^7.1.2' } }),
    'packages/b/tsconfig.json': JSON.stringify({ compilerOptions: { strict: true } }),
    'fake-tsc6.js':
      "if (process.argv.includes('--version')) { console.log('Version 6.0.3'); process.exit(0); }\n" +
      "if (process.cwd().endsWith('b')) { console.log('src/old.ts(1,1): error TS6133: Unused.'); process.exit(1); }\n" +
      'process.exit(0);\n',
    'fake-tsgo.js':
      "if (process.argv.includes('--version')) { console.log('Version 7.1.2'); process.exit(0); }\n" +
      "if (process.cwd().endsWith('a')) { console.log('src/a.ts(3,2): error TS2322: Bad A.'); process.exit(1); }\n" +
      "if (process.cwd().endsWith('b')) { console.log('src/b.ts(7,4): error TS2591: Bad B.'); console.log('src/b.ts(8,1): warning TS9999: Warn B.'); process.exit(1); }\n" +
      'process.exit(0);\n',
    'gh-out.txt': '',
    'gh-sum.txt': '',
  });
  try {
    const r = spawnAction(
      {
        'INPUT_PACKAGE-DIR': '.',
        INPUT_RECURSIVE: 'true',
        INPUT_MODE: 'fail',
        INPUT_PEERS: 'false',
        INPUT_PROBE: 'true',
        'INPUT_PROBE-BIN': mockTarget,
        'INPUT_PROBE-BASELINE': mockBaseline,
        'INPUT_SARIF-FILE': sarifFile,
        GITHUB_OUTPUT: outFile,
        GITHUB_STEP_SUMMARY: sumFile,
      },
      ACTION_PATH,
      { cwd: dir }
    );
    assert.strictEqual(r.status, 1, r.stdout + r.stderr);
    assert.ok(/::error file=packages\/a\/src\/a\.ts,line=3,col=2::PROBE DELTA \[TS2322\]: Bad A\./.test(r.stdout), r.stdout);
    assert.ok(/::error file=packages\/b\/src\/b\.ts,line=7,col=4::PROBE DELTA \[TS2591\]: Bad B\./.test(r.stdout), r.stdout);
    assert.ok(/::warning file=packages\/b\/src\/b\.ts,line=8,col=1::PROBE DELTA \[TS9999\]: Warn B\./.test(r.stdout), r.stdout);
    const outs = parseGhOutputs(fs.readFileSync(outFile, 'utf8'));
    assert.strictEqual(outs['probe-status'], 'ran');
    assert.strictEqual(outs['probe-added-count'], '3');
    assert.strictEqual(outs['probe-resolved-count'], '1');
    const summary = fs.readFileSync(sumFile, 'utf8');
    assert.ok(/Probe: \*\*ran\*\* \(3 added, 1 resolved\)\./.test(summary), summary);
    const s = JSON.parse(fs.readFileSync(sarifFile, 'utf8'));
    const uris = s.runs[0].results.filter((x) => x.ruleId.startsWith('ts7-compat/probe/')).map((x) => x.locations[0].physicalLocation.artifactLocation.uri).sort();
    assert.deepStrictEqual(uris, ['packages/a/src/a.ts', 'packages/b/src/b.ts', 'packages/b/src/b.ts']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

if (fs.existsSync(DIST)) {
  section('v3.7: bundled dist');
  test('dist bundle exposes probe inputs/outputs and disableDynamicImportExtensionRewriting', () => {
    const dir = TMP('.tmp-dist-v37');
    const outFile = path.join(dir, 'gh-out.txt');
    const sarifFile = path.join(dir, 'dist.sarif');
    writeTree(dir, {
      'package.json': JSON.stringify({ devDependencies: { typescript: '7.0.2' } }),
      'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true, disableDynamicImportExtensionRewriting: true } }),
      'fake-tsgo.js':
        "if (process.argv.includes('--version')) { console.log('Version 7.1.2'); process.exit(0); }\n" +
        "console.log('src/app.ts(10,3): error TS2322: Dist probe error.');\n" +
        'process.exit(1);\n',
      'gh-out.txt': '',
    });
    try {
      const r = spawnAction(
        {
          'INPUT_PACKAGE-DIR': '.',
          INPUT_MODE: 'fail',
          INPUT_PEERS: 'false',
          INPUT_PROBE: 'true',
          'INPUT_PROBE-BIN': './fake-tsgo.js',
          'INPUT_SARIF-FILE': sarifFile,
          GITHUB_OUTPUT: outFile,
        },
        DIST,
        { cwd: dir }
      );
      assert.strictEqual(r.status, 1, r.stdout + r.stderr);
      assert.ok(/disableDynamicImportExtensionRewriting/.test(r.stdout), r.stdout);
      assert.ok(/::error file=src\/app\.ts,line=10,col=3::PROBE DELTA \[TS2322\]: Dist probe error\./.test(r.stdout), r.stdout);
      const outs = parseGhOutputs(fs.readFileSync(outFile, 'utf8'));
      assert.strictEqual(outs['probe-status'], 'ran');
      assert.strictEqual(outs['probe-added-count'], '1');
      assert.strictEqual(outs['probe-resolved-count'], '0');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

// -------------------- summary --------------------
Promise.all(pending).then(() => {
  process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
});
