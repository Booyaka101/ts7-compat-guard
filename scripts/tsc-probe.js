#!/usr/bin/env node
'use strict';
/**
 * Hold the removed-option rules against the real compilers.
 *
 * Every sample below is written into a throwaway project and compiled with
 * TypeScript 6 and TypeScript 7. The guard's severity for the same tsconfig
 * must agree with the compiler: `conflict` exactly when tsc rejects the config.
 * On 6.x the sample also sets `ignoreDeprecations: "6.0"`, so an option that is
 * only deprecated there (and a warning in the guard) compiles, and one that is
 * already removed still fails.
 *
 *   node scripts/tsc-probe.js [ts6-version] [ts7-version]
 */
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { isTs71Version } = require('../src/core');
const { REMOVED_OPTIONS, evaluateTsconfig } = require('../src/tsconfig');
const probe = require('../src/probe');

const DEFAULT_TS6 = '6.0.3';
const DEFAULT_TS7 = '7.1.2';

// One or more samples per rule, so a rule nobody probes fails the run. A
// sample names every rule it trips: 6.x only takes `outFile` alongside amd/system.
const SAMPLES = [
  ['target-es5', { target: 'es5' }],
  ['target-es5', { target: 'es3' }],
  ['downlevel-iteration', { downlevelIteration: true }],
  ['downlevel-iteration', { downlevelIteration: false }],
  ['module-legacy', { module: 'amd' }],
  ['module-legacy', { module: 'umd' }],
  ['module-legacy', { module: 'system' }],
  ['module-legacy', { module: 'none' }],
  ['module-resolution-legacy', { module: 'commonjs', moduleResolution: 'node' }],
  ['module-resolution-legacy', { module: 'commonjs', moduleResolution: 'node10' }],
  ['module-resolution-legacy', { moduleResolution: 'classic' }],
  ['base-url', { baseUrl: '.' }],
  ['es-module-interop-false', { esModuleInterop: false }],
  ['allow-synthetic-default-imports-false', { allowSyntheticDefaultImports: false }],
  ['always-strict-false', { alwaysStrict: false }],
  ['out', { out: 'out.js' }],
  [['out-file', 'module-legacy'], { module: 'amd', outFile: 'out.js' }],
  ['imports-not-used-as-values', { importsNotUsedAsValues: 'preserve' }],
  ['imports-not-used-as-values', { importsNotUsedAsValues: 'remove' }],
  ['preserve-value-imports', { preserveValueImports: true }],
  ['keyof-strings-only', { keyofStringsOnly: true }],
  ['keyof-strings-only', { keyofStringsOnly: false }],
  ['no-implicit-use-strict', { noImplicitUseStrict: true }],
  ['no-strict-generic-checks', { noStrictGenericChecks: true }],
  ['charset', { charset: 'utf8' }],
  ['suppress-excess-property-errors', { suppressExcessPropertyErrors: true }],
  ['suppress-excess-property-errors', { suppressExcessPropertyErrors: false }],
  ['suppress-implicit-any-index-errors', { suppressImplicitAnyIndexErrors: true }],
  ['references-prepend', {}, [{ path: './lib', prepend: true }]],
  [(v) => (isTs71Version(v) ? null : 'es2026'), { target: 'es2026' }],
  [(v) => (isTs71Version(v) ? null : 'es2026'), { lib: ['es2026'] }],
  [(v) => (isTs71Version(v) ? null : 'disable-dynamic-import-extension-rewriting'), { disableDynamicImportExtensionRewriting: true }],
  [null, { strict: true }],
];

function install(version) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `tsc-probe-${version}-`));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"private":true}');
  cp.execSync(`npm install --no-audit --no-fund --silent typescript@${version}`, { cwd: dir, stdio: 'inherit' });
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'node_modules/typescript/package.json'), 'utf8'));
  return { version: pkg.version, tsc: path.join(dir, 'node_modules/typescript/bin/tsc') };
}

// Config errors only: the source file is a clean script, so anything tsc
// reports against tsconfig.json is the option under test.
function rejects(ts, options, references) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tsc-probe-case-'));
  fs.writeFileSync(path.join(dir, 'a.ts'), 'const a = 1;\n');
  const config = { compilerOptions: { ...options, noEmit: !references }, files: ['a.ts'] };
  if (references) {
    config.compilerOptions.composite = true;
    config.compilerOptions.outDir = 'out';
    config.references = references;
    fs.mkdirSync(path.join(dir, 'lib'));
    fs.writeFileSync(path.join(dir, 'lib/b.ts'), 'const b = 1;\n');
    fs.writeFileSync(
      path.join(dir, 'lib/tsconfig.json'),
      JSON.stringify({ compilerOptions: { composite: true, outDir: 'out' }, files: ['b.ts'] })
    );
  }
  fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify(config));
  const args = references ? ['-b', dir] : ['-p', dir];
  const run = cp.spawnSync(process.execPath, [ts.tsc, ...args], { encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  const output = `${run.stdout}${run.stderr}`;
  return { rejected: /tsconfig\.json\(\d+,\d+\): error TS/.test(output), output: output.trim() };
}

function guard(options, references, ctx) {
  const parsed = { options, references: references || [], raw: JSON.stringify({ compilerOptions: options }) };
  return evaluateTsconfig(parsed, ctx).findings;
}

function runRuleMatrix(ts6 = DEFAULT_TS6, ts7 = DEFAULT_TS7) {
  const probed = new Set(SAMPLES.flatMap(([id]) => [].concat(typeof id === 'function' ? id('6.0.3') : id)));
  const unprobed = REMOVED_OPTIONS.map((r) => r.id).filter((id) => !probed.has(id));
  if (unprobed.length) {
    console.error(`tsc-probe: no sample for ${unprobed.join(', ')}`);
    return 1;
  }

  const compilers = [
    { ts: install(ts6), ctx: (v) => ({ ts7: false, ts71: false, tsVersion: v }), extra: { ignoreDeprecations: '6.0' } },
    { ts: install(ts7), ctx: (v) => ({ ts7: true, ts71: isTs71Version(v), tsVersion: v }), extra: {} },
  ];

  let failures = 0;
  for (const { ts, ctx, extra } of compilers) {
    console.log(`\ntypescript@${ts.version}`);
    for (const [id, options, references] of SAMPLES) {
      const resolvedId = typeof id === 'function' ? id(ts.version) : id;
      const expected = [].concat(resolvedId || []);
      const findings = guard(options, references, ctx(ts.version));
      const missing = expected.filter((e) => !findings.some((f) => f.id === e));
      const unexpected = findings.filter((f) => !expected.includes(f.id));
      const tsc = rejects(ts, { ...options, ...extra }, references);
      const verdict = findings.some((f) => f.severity === 'conflict') ? 'conflict' : findings.length ? 'warning' : 'clean';
      const label = `${expected.join('+') || 'clean'} ${JSON.stringify(options)}${references ? ' +prepend' : ''}`;
      let problem = null;
      if (missing.length) problem = `guard did not flag ${missing.join(', ')}`;
      else if (unexpected.length) problem = `guard also flagged ${unexpected.map((f) => f.id).join(', ')}`;
      else if ((verdict === 'conflict') !== tsc.rejected) {
        problem = `guard says ${verdict}, tsc ${tsc.rejected ? 'rejects' : 'accepts'} it`;
      }
      if (problem) {
        failures++;
        console.log(`  ✗ ${label}: ${problem}`);
        if (tsc.output) console.log(tsc.output.replace(/^/gm, '      '));
      } else {
        console.log(`  ✓ ${label}: ${verdict}, tsc ${tsc.rejected ? 'rejects' : 'accepts'}`);
      }
    }
  }

  console.log(`\n${failures ? `${failures} mismatch(es)` : 'guard and tsc agree on every sample'}`);
  return failures ? 1 : 0;
}

function runProjectProbeCli(argv) {
  let projectDir = null;
  let probeBin = null;
  let baselineBin = null;
  let json = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--project' || a === '-p') projectDir = argv[++i];
    else if (a.startsWith('--project=')) projectDir = a.slice('--project='.length);
    else if (a === '--probe-bin') probeBin = argv[++i];
    else if (a.startsWith('--probe-bin=')) probeBin = a.slice('--probe-bin='.length);
    else if (a === '--baseline-bin') baselineBin = argv[++i];
    else if (a.startsWith('--baseline-bin=')) baselineBin = a.slice('--baseline-bin='.length);
    else if (a === '--json') json = true;
  }
  const res = probe.probeProject(path.resolve(projectDir || process.cwd()), {
    probeBin: probeBin || undefined,
    baselineBin: baselineBin || undefined,
  });
  if (json) {
    console.log(JSON.stringify(res, null, 2));
  } else if (!res.ran) {
    console.error(`tsgo probe skipped: ${res.error}`);
  } else {
    const engineLabel = res.version ? `${res.engine} (${res.version})` : res.engine;
    console.log(
      `tsgo probe (${engineLabel}, ${res.deltaMode}): ${res.deltaDiagnostics.length} delta diagnostic(s) (${res.diagnostics.length} total)`
    );
    for (const d of res.deltaDiagnostics) {
      const loc = d.file ? `${d.file}:${d.line}:${d.column} ` : '';
      console.log(`  ${loc}${d.category} ${d.code}: ${d.message}`);
    }
  }
  if (res.explicitError) return 2;
  if (res.ran && res.deltaDiagnostics.some((d) => d.category === 'error')) return 1;
  return 0;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  if (argv.some((a) => a === '--project' || a === '-p' || a.startsWith('--project='))) {
    process.exit(runProjectProbeCli(argv));
  }
  process.exit(runRuleMatrix(argv[0] || DEFAULT_TS6, argv[1] || DEFAULT_TS7));
}

module.exports = Object.assign(
  {
    SAMPLES,
    install,
    rejects,
    guard,
    runRuleMatrix,
    runProjectProbeCli,
  },
  probe
);
