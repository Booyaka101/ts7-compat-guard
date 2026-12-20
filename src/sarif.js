'use strict';

/**
 * Build a SARIF 2.1.0 log from one or more analysis results so findings show up
 * in GitHub's Security → Code scanning tab. Dependency-free — the schema is
 * simple enough to construct by hand.
 *
 * Finding families, each a distinct rule namespace so GitHub groups them:
 *   ts7-compat/dep/<pkg>        Compiler-API dependency (package.json)
 *   ts7-compat/ready/<pkg>      TS7-ready dependency notice (package.json)
 *   ts7-compat/peer/<pkg>       installed package whose bounded typescript peer
 *                               range excludes the target (installed tree)
 *   ts7-compat/tsconfig/<id>    removed compiler option (tsconfig.json, exact line)
 *   ts7-compat/risk/<id>        behavioural advisory (tsconfig.json, exact line)
 */

const path = require('node:path');

const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';
const VERSION = '2.1.0';
const DEP_HELP = 'https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/';

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function sanitize(s) {
  return String(s).replace(/[^a-zA-Z0-9]/g, '_');
}

/**
 * @param {Array<object>} results  array of single analysis results (each may have .dir, .pkgPath)
 * @param {object} [opts]
 * @param {string} [opts.root]  repo root for relativizing URIs
 * @param {string} [opts.version] tool version
 */
function buildSarif(results, opts = {}) {
  const root = opts.root || process.cwd();
  const version = opts.version || '0.0.0';

  const rulesById = new Map();
  const sarifResults = [];

  const ensureRule = (rule) => {
    if (!rulesById.has(rule.id)) rulesById.set(rule.id, rule);
  };

  const location = (uri, line, column) => ({
    physicalLocation: {
      artifactLocation: { uri, uriBaseId: '%SRCROOT%' },
      region: { startLine: line || 1, startColumn: column || 1 },
    },
  });

  for (const r of results) {
    if (!r) continue;
    const pkgPath = r.pkgPath || path.join(r.dir || root, 'package.json');
    const pkgUri = toPosix(path.relative(root, pkgPath)) || 'package.json';

    // ---- undetermined TypeScript version ----
    const und = r.typescript && r.typescript.undetermined;
    if (und) {
      const ruleId = 'ts7-compat/ts/undetermined';
      ensureRule({
        id: ruleId,
        name: 'TS7VersionUndetermined',
        shortDescription: { text: 'The effective TypeScript version could not be determined' },
        fullDescription: {
          text: 'The typescript spec cannot be resolved to a version and nothing is installed at node_modules/typescript, so the guard states the gap instead of guessing either way.',
        },
        helpUri: DEP_HELP,
        help: { text: 'Run npm install for a definite answer.' },
        defaultConfiguration: { level: 'note' },
        properties: { tags: ['typescript', 'typescript-7', 'tsgo', 'undetermined'] },
      });
      sarifResults.push({
        ruleId,
        level: 'note',
        message: {
          text: `typescript "${und.spec}" → undetermined: ${und.reason}; run npm install for a definite answer`,
        },
        locations: [location(pkgUri, 1, 1)],
        partialFingerprints: { ts7CompatGuard: `${pkgUri}::ts::undetermined` },
      });
    }

    // ---- dependency conflicts ----
    for (const conf of r.conflicts || []) {
      const ruleId = `ts7-compat/dep/${conf.pkg}`;
      const severity = conf.severity || (r.ts7 ? 'conflict' : 'warning');
      const level = severity === 'conflict' ? 'error' : 'warning';
      ensureRule({
        id: ruleId,
        name: `TS7Dep_${sanitize(conf.pkg)}`,
        shortDescription: { text: `${conf.pkg} is incompatible with TypeScript 7` },
        fullDescription: { text: conf.reason },
        helpUri: DEP_HELP,
        help: { text: `Fix: ${conf.fix}` },
        defaultConfiguration: { level: 'error' },
        properties: { tags: ['typescript', 'typescript-7', 'tsgo', 'dependency'] },
      });
      let text;
      if (severity === 'conflict') {
        text = `CONFLICT: ${conf.pkg} — ${conf.reason} Fix: ${conf.fix}`;
      } else if (conf.downgradedByShim) {
        text = `WARNING: ${conf.pkg} — ${conf.reason} (downgraded: TS6 API shim present, see ${DEP_HELP}) Fix: ${conf.fix}`;
      } else if (conf.partial) {
        text = `WARNING: ${conf.pkg} — partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ''}. ${conf.reason} Fix: ${conf.fix}`;
      } else {
        text = `${conf.pkg} will break when typescript is upgraded to ^7 — plan migration now. Fix: ${conf.fix}`;
      }
      sarifResults.push({
        ruleId,
        level,
        message: { text },
        locations: [location(pkgUri, 1, 1)],
        partialFingerprints: { ts7CompatGuard: `${pkgUri}::dep::${conf.pkg}` },
      });
    }

    // ---- TS7-ready notices ----
    for (const n of r.notices || []) {
      const ruleId = `ts7-compat/ready/${n.pkg}`;
      ensureRule({
        id: ruleId,
        name: `TS7Ready_${sanitize(n.pkg)}`,
        shortDescription: { text: `${n.pkg} supports TypeScript 7` },
        fullDescription: {
          text: `${n.pkg} supports TypeScript 7 since ${n.readySince || n.ts7Ready}.`,
        },
        helpUri: n.source || DEP_HELP,
        help: { text: `Supported since ${n.readySince || n.ts7Ready}.` },
        defaultConfiguration: { level: 'note' },
        properties: { tags: ['typescript', 'typescript-7', 'tsgo', 'dependency', 'ready'] },
      });
      sarifResults.push({
        ruleId,
        level: 'note',
        message: {
          text: `NOTICE: ${n.pkg} ${n.effectiveVersion} — TS7 supported since ${n.readySince || n.ts7Ready}${n.source ? ` (source: ${n.source}${n.checkedAt ? `, checked ${n.checkedAt}` : ''})` : ''}`,
        },
        locations: [location(pkgUri, 1, 1)],
        partialFingerprints: { ts7CompatGuard: `${pkgUri}::ready::${n.pkg}` },
      });
    }

    // ---- installed-tree peer findings ----
    for (const p of r.peerFindings || []) {
      const ruleId = `ts7-compat/peer/${p.pkg}`;
      const level = p.severity === 'conflict' ? 'error' : 'warning';
      ensureRule({
        id: ruleId,
        name: `TS7Peer_${sanitize(p.pkg)}`,
        shortDescription: {
          text: `${p.pkg} declares a typescript peer range that excludes ${p.target}`,
        },
        fullDescription: {
          text: `An installed copy of ${p.pkg} declares peerDependencies.typescript "${p.range}", a bounded range that excludes TypeScript ${p.target} — it will not resolve against TypeScript 7 at install time.`,
        },
        helpUri: DEP_HELP,
        help: {
          text: `Upgrade ${p.pkg} to a release whose typescript peer range admits ${p.target}, or keep typescript pinned below 7 until it exists.`,
        },
        defaultConfiguration: { level: 'warning' },
        properties: { tags: ['typescript', 'typescript-7', 'tsgo', 'peer-dependency', 'installed-tree'] },
      });
      sarifResults.push({
        ruleId,
        level,
        message: {
          text: `${p.severity === 'conflict' ? 'CONFLICT' : 'WARNING'}: ${p.pkg}${p.version ? ` ${p.version}` : ''} — declares peerDependencies.typescript "${p.range}", which excludes ${p.target}${p.optional ? ' (optional peer — lower confidence; an optional peer does not always block an install)' : ''}`,
        },
        locations: [location(pkgUri, 1, 1)],
        partialFingerprints: { ts7CompatGuard: `${pkgUri}::peer::${p.pkg}@${p.version || '?'}` },
      });
    }

    // ---- tsconfig removed options ----
    const tsFindings = (r.tsconfig && r.tsconfig.findings) || [];
    const tsUri = r.tsconfig && r.tsconfig.absPath
      ? toPosix(path.relative(root, r.tsconfig.absPath))
      : toPosix(path.relative(root, path.join(r.dir || root, 'tsconfig.json')));
    for (const f of tsFindings) {
      const ruleId = `ts7-compat/tsconfig/${f.id}`;
      ensureRule({
        id: ruleId,
        name: `TS7Tsconfig_${sanitize(f.id)}`,
        shortDescription: { text: f.title },
        fullDescription: { text: f.reason },
        helpUri: f.helpUri || DEP_HELP,
        help: { text: `Fix: ${f.fix}` },
        defaultConfiguration: { level: 'error' },
        properties: { tags: ['typescript', 'typescript-7', 'tsgo', 'tsconfig'] },
      });
      sarifResults.push({
        ruleId,
        level: f.severity === 'conflict' ? 'error' : 'warning',
        message: { text: `${f.option}: ${f.title}. ${f.reason} Fix: ${f.fix}` },
        locations: [location(tsUri, f.line, f.column)],
        partialFingerprints: { ts7CompatGuard: `${tsUri}::tsconfig::${f.id}` },
      });
    }

    // ---- advisories ----
    for (const a of r.risks || []) {
      const ruleId = `ts7-compat/risk/${a.id}`;
      ensureRule({
        id: ruleId,
        name: `TS7Risk_${sanitize(a.id)}`,
        shortDescription: { text: a.title },
        fullDescription: { text: a.reason },
        helpUri: a.helpUri || DEP_HELP,
        help: { text: `Fix: ${a.fix}` },
        defaultConfiguration: { level: 'note' },
        properties: { tags: ['typescript', 'typescript-7', 'tsgo', 'advisory'] },
      });
      sarifResults.push({
        ruleId,
        level: 'note',
        message: { text: `${a.title}. ${a.reason} Fix: ${a.fix}` },
        locations: [location(tsUri, a.line, a.column)],
        partialFingerprints: { ts7CompatGuard: `${tsUri}::risk::${a.id}` },
      });
    }

    // ---- opt-in tsgo probe delta diagnostics ----
    const probeDelta = (r.probe && r.probe.ran && r.probe.deltaDiagnostics) || [];
    for (const d of probeDelta) {
      const ruleId = `ts7-compat/probe/${d.code || 'TS'}`;
      const diagUri = d.file
        ? toPosix(path.relative(root, path.resolve(r.dir || root, d.file)))
        : tsUri;
      ensureRule({
        id: ruleId,
        name: `TS7Probe_${sanitize(d.code || 'TS')}`,
        shortDescription: { text: `TypeScript 7.x probe delta diagnostic ${d.code}` },
        fullDescription: {
          text: 'Zero-emit TypeScript 7.x compiler probe reported a diagnostic not present in baseline.',
        },
        helpUri: DEP_HELP,
        defaultConfiguration: { level: 'error' },
        properties: { tags: ['typescript', 'typescript-7', 'tsgo', 'probe'] },
      });
      sarifResults.push({
        ruleId,
        level: d.category === 'error' ? 'error' : d.category === 'warning' ? 'warning' : 'note',
        message: { text: `${d.code}: ${d.message}` },
        locations: [location(diagUri, d.line, d.column)],
        partialFingerprints: {
          ts7CompatGuard: `${diagUri}::probe::${d.code}::${d.line}:${d.column}`,
        },
      });
    }
  }

  return {
    $schema: SARIF_SCHEMA,
    version: VERSION,
    runs: [
      {
        tool: {
          driver: {
            name: 'ts7-compat-guard',
            informationUri: 'https://www.npmjs.com/package/ts7-compat-guard',
            version,
            rules: Array.from(rulesById.values()),
          },
        },
        originalUriBaseIds: {
          '%SRCROOT%': { uri: toPosix(root.endsWith(path.sep) ? root : root + path.sep) },
        },
        results: sarifResults,
      },
    ],
  };
}

module.exports = { buildSarif, SARIF_SCHEMA };
