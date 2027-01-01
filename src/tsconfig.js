'use strict';

/**
 * tsconfig.json readiness analysis for TypeScript 7.0 (the native "tsgo" port).
 *
 * TypeScript 7.0 removed a set of long-deprecated compiler options outright —
 * they become hard errors when present. It also changed several defaults
 * (notably `strict`) and left the fate of `emitDecoratorMetadata` unsettled.
 * This module reads a project's tsconfig.json (JSONC + shallow `extends`
 * merge), and reports:
 *
 *   - REMOVED options that are present  -> "conflict" on TS7, "warning" on TS6
 *     (options already removed in 5.5 are "conflict" on 5.5+ as well)
 *   - RISK advisories (behavioural / uncertain) -> always "advisory"
 *
 * Design constraint: **manifest/config only, no source-file scanning.** Every
 * finding is derived from tsconfig.json (or package.json), so there are no
 * heuristic false positives from parsing user source. Accuracy is the point.
 *
 * Sources (verified 2026-07): TypeScript 7.0 GA announcement (Microsoft
 * devblog) and the TypeScript-Go decorators discussion (#741, unresolved).
 * The option list and `removedIn` versions were re-checked 2026-09-27 against
 * `verifyDeprecatedCompilerOptions` in typescript@6.0.3 and by running every
 * rule through typescript@6.0.3 and 7.0.2 (scripts/tsc-probe.js).
 */

const fs = require('node:fs');
const path = require('node:path');
const semver = require('semver');

const HELP_URI = 'https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/';
const TS71_HELP = 'https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/';
const DECORATORS_URI = 'https://github.com/microsoft/typescript-go/discussions/741';

// -------------------------------------------------------------------------
// Rule data
// -------------------------------------------------------------------------

/**
 * Options removed in TypeScript 7.0. Each rule inspects the *effective*
 * compilerOptions and, when it matches, yields a finding. `test` returns the
 * offending value (for the message) or null/undefined for "no match".
 *
 * `key` is the compilerOptions key we locate in the raw text for line/column.
 * `removedIn` maps that value to the first release that rejects it; absent
 * means 7.0.
 */
// 5.5 through 6.x only reject these when switched on (`importsNotUsedAsValues:
// "remove"` is the enum's zero); 7.0 rejects the key whatever its value.
const sinceFiveFive = (v) => (v && String(v).toLowerCase() !== 'remove' ? '5.5' : '7.0');

const REMOVED_OPTIONS = [
  {
    id: 'target-es5',
    key: 'target',
    test: (o) => {
      const v = typeof o.target === 'string' ? o.target.toLowerCase() : null;
      return v === 'es5' || v === 'es3' ? o.target : null;
    },
    removedIn: (v) => (String(v).toLowerCase() === 'es3' ? '5.5' : '7.0'),
    title: 'target "ES5"/"ES3" removed',
    reason:
      'TypeScript 7.0 drops down-level emit below ES2015; `target: "es5"` is no longer supported (`"es3"` already went in 5.5).',
    fix: 'Raise `target` to `es2015` or later (e.g. `es2022`). Down-level to ES5 with a separate tool (esbuild/swc/Babel) if you still need it.',
  },
  {
    id: 'downlevel-iteration',
    key: 'downlevelIteration',
    test: (o) => (o.downlevelIteration != null ? o.downlevelIteration : null),
    title: 'downlevelIteration removed',
    reason:
      '`downlevelIteration` only applied to pre-ES2015 targets, which TypeScript 7.0 no longer supports, so the option is removed. Setting it to `false` is rejected too.',
    fix: 'Remove `downlevelIteration` and target `es2015`+ (native iteration).',
  },
  {
    id: 'module-legacy',
    key: 'module',
    test: (o) => {
      const v = typeof o.module === 'string' ? o.module.toLowerCase() : null;
      return v === 'amd' || v === 'umd' || v === 'system' || v === 'systemjs' || v === 'none'
        ? o.module
        : null;
    },
    title: 'legacy module format removed',
    reason:
      'The `amd`, `umd`, `system` and `none` module formats are removed in TypeScript 7.0.',
    fix: 'Use `esnext` (or `preserve`) and let a bundler produce the legacy format if you still need one.',
  },
  {
    id: 'module-resolution-legacy',
    key: 'moduleResolution',
    test: (o) => {
      const v = typeof o.moduleResolution === 'string' ? o.moduleResolution.toLowerCase() : null;
      return v === 'node' || v === 'node10' || v === 'classic' ? o.moduleResolution : null;
    },
    title: 'moduleResolution "node"/"node10"/"classic" removed',
    reason:
      'The legacy `node` (a.k.a. `node10`) and `classic` resolution modes are removed in TypeScript 7.0.',
    fix: 'Use `moduleResolution: "bundler"` (apps/bundlers) or `"nodenext"` (Node ESM/CJS).',
  },
  {
    id: 'base-url',
    key: 'baseUrl',
    test: (o) => (o.baseUrl != null ? o.baseUrl : null),
    title: 'baseUrl removed',
    reason:
      '`baseUrl` is removed in TypeScript 7.0; path mapping is now resolved relative to the tsconfig.json location.',
    fix: 'Delete `baseUrl` and rewrite `paths` entries relative to the config file (e.g. `"@/*": ["./src/*"]`).',
  },
  {
    id: 'es-module-interop-false',
    key: 'esModuleInterop',
    test: (o) => (o.esModuleInterop === false ? false : null),
    title: 'esModuleInterop cannot be disabled',
    reason:
      'TypeScript 7.0 assumes `esModuleInterop: true`; explicitly setting it to `false` is no longer allowed.',
    fix: 'Remove `"esModuleInterop": false` (the default is now `true`).',
  },
  {
    id: 'allow-synthetic-default-imports-false',
    key: 'allowSyntheticDefaultImports',
    test: (o) => (o.allowSyntheticDefaultImports === false ? false : null),
    title: 'allowSyntheticDefaultImports cannot be disabled',
    reason:
      '`allowSyntheticDefaultImports` is implied by the new interop model and can no longer be set to `false`.',
    fix: 'Remove `"allowSyntheticDefaultImports": false`.',
  },
  {
    id: 'always-strict-false',
    key: 'alwaysStrict',
    test: (o) => (o.alwaysStrict === false ? false : null),
    title: 'alwaysStrict cannot be disabled',
    reason:
      'Emitted modules are always in strict mode in TypeScript 7.0; `alwaysStrict: false` is rejected.',
    fix: 'Remove `"alwaysStrict": false`.',
  },
  {
    id: 'out',
    key: 'out',
    test: (o) => (o.out != null ? o.out : null),
    removedIn: sinceFiveFive,
    title: 'out removed',
    reason:
      'The legacy `out` option was removed in TypeScript 5.5. Its successor `outFile` is itself removed in 7.0.',
    fix: 'Remove `out` and produce a single-file bundle with a bundler.',
  },
  {
    id: 'out-file',
    key: 'outFile',
    test: (o) => (o.outFile != null ? o.outFile : null),
    title: 'outFile removed',
    reason:
      '`outFile` (concatenating the program into one script) is removed in TypeScript 7.0.',
    fix: 'Remove `outFile` and produce a single-file bundle with a bundler.',
  },
  {
    id: 'imports-not-used-as-values',
    key: 'importsNotUsedAsValues',
    test: (o) => (o.importsNotUsedAsValues != null ? o.importsNotUsedAsValues : null),
    removedIn: sinceFiveFive,
    title: 'importsNotUsedAsValues removed',
    reason:
      '`importsNotUsedAsValues` was deprecated in favour of `verbatimModuleSyntax` and was removed in TypeScript 5.5.',
    fix: 'Remove it and set `"verbatimModuleSyntax": true` if you need explicit type-only import elision.',
  },
  {
    id: 'preserve-value-imports',
    key: 'preserveValueImports',
    test: (o) => (o.preserveValueImports != null ? o.preserveValueImports : null),
    removedIn: sinceFiveFive,
    title: 'preserveValueImports removed',
    reason:
      '`preserveValueImports` was folded into `verbatimModuleSyntax` and removed in TypeScript 5.5.',
    fix: 'Remove it and use `"verbatimModuleSyntax": true`.',
  },
  {
    id: 'keyof-strings-only',
    key: 'keyofStringsOnly',
    test: (o) => (o.keyofStringsOnly != null ? o.keyofStringsOnly : null),
    removedIn: sinceFiveFive,
    title: 'keyofStringsOnly removed',
    reason: '`keyofStringsOnly` (a legacy TypeScript 2.9 flag) was removed in TypeScript 5.5.',
    fix: 'Remove `keyofStringsOnly`.',
  },
  {
    id: 'no-implicit-use-strict',
    key: 'noImplicitUseStrict',
    test: (o) => (o.noImplicitUseStrict != null ? o.noImplicitUseStrict : null),
    removedIn: sinceFiveFive,
    title: 'noImplicitUseStrict removed',
    reason: '`noImplicitUseStrict` was removed in TypeScript 5.5.',
    fix: 'Remove `noImplicitUseStrict`.',
  },
  {
    id: 'no-strict-generic-checks',
    key: 'noStrictGenericChecks',
    test: (o) => (o.noStrictGenericChecks != null ? o.noStrictGenericChecks : null),
    removedIn: sinceFiveFive,
    title: 'noStrictGenericChecks removed',
    reason: '`noStrictGenericChecks` was removed in TypeScript 5.5.',
    fix: 'Remove `noStrictGenericChecks` and fix any generic variance errors it was masking.',
  },
  {
    id: 'charset',
    key: 'charset',
    test: (o) => (o.charset != null ? o.charset : null),
    removedIn: sinceFiveFive,
    title: 'charset removed',
    reason: '`charset` had been a no-op since TypeScript 1.8 and was removed in TypeScript 5.5.',
    fix: 'Remove `charset` (source files are read as UTF-8).',
  },
  {
    id: 'suppress-excess-property-errors',
    key: 'suppressExcessPropertyErrors',
    test: (o) => (o.suppressExcessPropertyErrors != null ? o.suppressExcessPropertyErrors : null),
    removedIn: sinceFiveFive,
    title: 'suppressExcessPropertyErrors removed',
    reason: '`suppressExcessPropertyErrors` was removed in TypeScript 5.5.',
    fix: 'Remove it and fix the excess-property errors it was hiding.',
  },
  {
    id: 'suppress-implicit-any-index-errors',
    key: 'suppressImplicitAnyIndexErrors',
    test: (o) => (o.suppressImplicitAnyIndexErrors != null ? o.suppressImplicitAnyIndexErrors : null),
    removedIn: sinceFiveFive,
    title: 'suppressImplicitAnyIndexErrors removed',
    reason: '`suppressImplicitAnyIndexErrors` was removed in TypeScript 5.5.',
    fix: 'Remove it and type the index accesses it was hiding (an index signature, or `Record<string, T>`).',
  },
];

/**
 * Behavioural / uncertain risks. Always "advisory" — never fail a build. These
 * are where we deliberately DON'T overclaim: TS7 changes behaviour here, but
 * whether it breaks *your* project depends on code we don't scan.
 *
 * Each rule receives ({ options, optionsSet, deps }) and returns a finding body
 * (without severity) or null. `optionsSet` is the set of keys explicitly present
 * in the effective compilerOptions (so we can distinguish "false" from "absent").
 */
const ADVISORY_RULES = [
  {
    id: 'strict-default',
    key: 'strict',
    applies: ({ options, optionsSet }) => !optionsSet.has('strict') || options.strict === false,
    title: 'strict is now on by default',
    reason:
      'TypeScript 7.0 enables `strict` by default. Your tsconfig does not enable it, so the upgrade will turn on all strict-family checks at once — expect new type errors (nulls, implicit any, etc.).',
    fix: 'Set `"strict": true` now and fix the errors incrementally before upgrading, rather than all at once on the jump to 7.0.',
  },
  {
    id: 'emit-decorator-metadata',
    key: 'emitDecoratorMetadata',
    applies: ({ options }) => options.emitDecoratorMetadata === true,
    title: 'emitDecoratorMetadata support on tsgo is unconfirmed',
    reason:
      'You rely on `emitDecoratorMetadata` (reflect-metadata DI — NestJS, TypeORM, Angular, class-transformer). The native Go compiler\'s design-time metadata emit is still unresolved upstream (typescript-go#741); do not assume runtime parity on 7.0.',
    fix: 'Verify your DI/ORM works against the native compiler before upgrading; keep `typescript` on 6.x for the metadata-emitting build until parity is confirmed.',
    helpUri: DECORATORS_URI,
  },
  {
    id: 'implicit-types-inclusion',
    key: 'types',
    applies: ({ optionsSet, deps }) =>
      !optionsSet.has('types') && Object.keys(deps || {}).some((d) => d.startsWith('@types/')),
    title: 'no explicit "types" — @types packages may not be included on 7.0',
    reason:
      'You depend on @types/* packages but your tsconfig has no `types` field, so inclusion relies on TypeScript scanning node_modules/@types automatically. On the native compiler that did not happen in practice: a project with @types/node and no `types` field failed to build with TS2591 "Cannot find name \'process\'" and TS2584 "Cannot find name \'console\'" — tsgo\'s own error text tells you to add \'node\' to the types field.',
    fix: 'Add an explicit `"types": ["node", …]` listing the @types packages this project actually needs. It is a no-op on TypeScript 5/6 — it pins what was already being inferred — and it unblocks the 7.0 upgrade.',
  },
  {
    id: 'ignore-deprecations',
    key: 'ignoreDeprecations',
    applies: ({ optionsSet }) => optionsSet.has('ignoreDeprecations'),
    title: 'ignoreDeprecations no longer rescues removed options',
    reason:
      '`ignoreDeprecations` silenced these options in TypeScript 6.x. In 7.0 the options are *removed*, not deprecated, so the escape hatch stops working and any options it was covering become hard errors.',
    fix: 'Remove `ignoreDeprecations` and migrate the options it was suppressing (see the other tsconfig findings).',
  },
];

/** package.json dep name -> the decorator/metadata frameworks, for advisory context. */
const DECORATOR_FRAMEWORKS = [
  '@nestjs/core',
  '@nestjs/common',
  'typeorm',
  '@mikro-orm/core',
  'class-transformer',
  'class-validator',
  'reflect-metadata',
  '@angular/core',
];

// -------------------------------------------------------------------------
// JSONC parsing (comments + trailing commas), string-aware so URLs in string
// values are never mangled.
// -------------------------------------------------------------------------

function stripComments(text) {
  let out = '';
  let i = 0;
  const n = text.length;
  let inStr = false;
  let quote = '';
  let inLine = false;
  let inBlock = false;
  while (i < n) {
    const c = text[i];
    const next = i + 1 < n ? text[i + 1] : '';
    if (inLine) {
      if (c === '\n') {
        inLine = false;
        out += c;
      }
      i++;
      continue;
    }
    if (inBlock) {
      if (c === '*' && next === '/') {
        inBlock = false;
        i += 2;
      } else {
        if (c === '\n') out += c; // preserve line count
        i++;
      }
      continue;
    }
    if (inStr) {
      out += c;
      if (c === '\\') {
        out += next;
        i += 2;
        continue;
      }
      if (c === quote) inStr = false;
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = true;
      quote = c;
      out += c;
      i++;
      continue;
    }
    if (c === '/' && next === '/') {
      inLine = true;
      i += 2;
      continue;
    }
    if (c === '/' && next === '*') {
      inBlock = true;
      i += 2;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function removeTrailingCommas(text) {
  let out = '';
  let i = 0;
  const n = text.length;
  let inStr = false;
  let quote = '';
  while (i < n) {
    const c = text[i];
    if (inStr) {
      out += c;
      if (c === '\\') {
        out += i + 1 < n ? text[i + 1] : '';
        i += 2;
        continue;
      }
      if (c === quote) inStr = false;
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = true;
      quote = c;
      out += c;
      i++;
      continue;
    }
    if (c === ',') {
      let j = i + 1;
      while (j < n && /\s/.test(text[j])) j++;
      if (j < n && (text[j] === '}' || text[j] === ']')) {
        i++; // drop the trailing comma
        continue;
      }
    }
    out += c;
    i++;
  }
  return out;
}

function parseJsonc(text) {
  return JSON.parse(removeTrailingCommas(stripComments(text)));
}

/**
 * Locate the first `"key"` occurrence in raw text, returning 1-based line/column
 * of the key. String-aware only at a coarse level — good enough for pointing a
 * SARIF alert at the offending option. Returns {line:1,column:1} if not found.
 */
function locateKey(raw, key) {
  if (!raw || !key) return { line: 1, column: 1 };
  const needle = '"' + key + '"';
  const idx = raw.indexOf(needle);
  if (idx === -1) return { line: 1, column: 1 };
  let line = 1;
  let last = -1;
  for (let i = 0; i < idx; i++) {
    if (raw[i] === '\n') {
      line++;
      last = i;
    }
  }
  return { line, column: idx - last };
}

// -------------------------------------------------------------------------
// tsconfig discovery + shallow `extends` merge
// -------------------------------------------------------------------------

function findTsconfig(dir) {
  const p = path.join(dir, 'tsconfig.json');
  return fs.existsSync(p) ? p : null;
}

/**
 * Read a tsconfig.json and shallow-merge its `extends` chain (relative extends
 * only; bare-specifier extends are noted but not resolved — no node_modules
 * resolution, keeping this deterministic and dependency-free). Child options
 * win over parent options.
 *
 * @returns {{ path, raw, options, references, contentMappers, unresolvedExtends: string[], parseError: string|null }}
 */
function readTsconfig(tsconfigPath) {
  const seen = new Set();
  const unresolvedExtends = [];
  let leafRaw = '';

  function load(p, depth) {
    if (depth > 8 || seen.has(p)) return { options: {}, references: [], contentMappers: null };
    seen.add(p);
    let text;
    try {
      text = fs.readFileSync(p, 'utf8');
      if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    } catch (e) {
      throw Object.assign(new Error(`Could not read ${p}: ${e.message}`), { code: 'EREADTSCONFIG' });
    }
    if (depth === 0) leafRaw = text;
    let json;
    try {
      json = parseJsonc(text);
    } catch (e) {
      throw Object.assign(new Error(`Invalid JSON in ${p}: ${e.message}`), { code: 'EBADTSCONFIG' });
    }
    let base = { options: {}, references: [], contentMappers: null };
    const ext = json.extends;
    const extList = Array.isArray(ext) ? ext : ext != null ? [ext] : [];
    for (const e of extList) {
      if (typeof e === 'string' && (e.startsWith('./') || e.startsWith('../') || e.startsWith('/'))) {
        let resolved = path.resolve(path.dirname(p), e);
        if (!/\.json$/i.test(resolved)) resolved += '.json';
        if (fs.existsSync(resolved)) {
          const parent = load(resolved, depth + 1);
          base = {
            options: Object.assign({}, base.options, parent.options),
            references: parent.references,
            contentMappers:
              parent.contentMappers !== null ? parent.contentMappers : base.contentMappers,
          };
        } else {
          unresolvedExtends.push(e);
        }
      } else if (e != null) {
        unresolvedExtends.push(String(e)); // bare specifier — not resolved
      }
    }
    const options = Object.assign({}, base.options, json.compilerOptions || {});
    const references = Array.isArray(json.references) ? json.references : base.references;
    const contentMappers = Array.isArray(json.contentMappers)
      ? json.contentMappers
      : base.contentMappers;
    return { options, references, contentMappers };
  }

  try {
    const { options, references, contentMappers } = load(tsconfigPath, 0);
    return {
      path: tsconfigPath,
      raw: leafRaw,
      options,
      references,
      contentMappers: contentMappers || [],
      unresolvedExtends,
      parseError: null,
    };
  } catch (e) {
    return {
      path: tsconfigPath,
      raw: leafRaw,
      options: {},
      references: [],
      contentMappers: [],
      unresolvedExtends,
      parseError: e.message,
    };
  }
}

// -------------------------------------------------------------------------
// Evaluation
// -------------------------------------------------------------------------

/**
 * Evaluate parsed tsconfig data into findings.
 *
 * @param {object} parsed result of readTsconfig
 * @param {object} ctx { ts7: boolean, ts71?: boolean, tsVersion: string|null, deps: object }
 *   tsVersion = the TypeScript version analysed, deps = merged package.json deps
 * @returns {{ findings: Array, advisories: Array }}
 */
function evaluateTsconfig(parsed, ctx = {}) {
  const tsVersion = ctx.tsVersion ? semver.coerce(ctx.tsVersion) : null;
  const ts71 =
    ctx.ts71 != null
      ? Boolean(ctx.ts71)
      : !!tsVersion && (tsVersion.major > 7 || (tsVersion.major === 7 && tsVersion.minor >= 1));
  const ts7 = ctx.ts7 != null ? !!ctx.ts7 : (!!tsVersion && tsVersion.major >= 7) || ts71;
  const rejectedBy = (since) => ts7 || (!!tsVersion && semver.gte(tsVersion, `${since}.0`));
  const options = parsed.options || {};
  const optionsSet = new Set(Object.keys(options));
  const findings = [];
  const advisories = [];
  const raw = parsed.raw || '';
  const rel = parsed.relPath || 'tsconfig.json';

  // Removed options.
  for (const rule of REMOVED_OPTIONS) {
    const hit = rule.test(options);
    if (hit === null || hit === undefined) continue;
    const loc = locateKey(raw, rule.key);
    const since = typeof rule.removedIn === 'function' ? rule.removedIn(hit) : rule.removedIn || '7.0';
    findings.push({
      category: 'tsconfig',
      id: rule.id,
      option: rule.key,
      value: hit,
      title: rule.title,
      reason: rule.reason,
      fix: rule.fix,
      severity: rejectedBy(since) ? 'conflict' : 'warning',
      file: rel,
      line: loc.line,
      column: loc.column,
      helpUri: HELP_URI,
    });
  }

  // references[].prepend: rejected by 5.5 through 6.x, but 7.0 accepts the key
  // and ignores it, so there it is dead config rather than a failing build.
  if (Array.isArray(parsed.references) && parsed.references.some((r) => r && r.prepend)) {
    const loc = locateKey(raw, 'prepend');
    findings.push({
      category: 'tsconfig',
      id: 'references-prepend',
      option: 'references[].prepend',
      value: true,
      title: 'project-reference prepend removed',
      reason: ts7
        ? '`prepend` on project references was removed in TypeScript 5.5. TypeScript 7.0 no longer rejects the key but ignores it, and `outFile`, which it concatenated into, is gone.'
        : '`prepend` on project references (concatenated `outFile` output) was removed in TypeScript 5.5.',
      fix: 'Drop `prepend` and concatenate build output with a bundler if needed.',
      severity: !ts7 && rejectedBy('5.5') ? 'conflict' : 'warning',
      file: rel,
      line: loc.line,
      column: loc.column,
      helpUri: HELP_URI,
    });
  }

  const pushTs71Finding = (id, option, value, title, reason, fix, severity) => {
    const loc = locateKey(raw, option);
    findings.push({
      category: 'tsconfig',
      id,
      option,
      value,
      title,
      reason,
      fix,
      severity,
      warningNote: '',
      file: rel,
      line: loc.line,
      column: loc.column,
      helpUri: TS71_HELP,
    });
  };

  // target/lib "es2026": introduced in TypeScript 7.1; rejected by 7.0.x and earlier.
  const targetEs2026 =
    typeof options.target === 'string' && options.target.trim().toLowerCase() === 'es2026';
  const libEs2026 = Array.isArray(options.lib)
    ? options.lib.find((l) => typeof l === 'string' && /^es2026(\.|$)/i.test(l.trim()))
    : null;
  if (!ts71 && (targetEs2026 || libEs2026)) {
    const key = targetEs2026 ? 'target' : 'lib';
    pushTs71Finding(
      'es2026',
      key,
      targetEs2026 ? options.target : libEs2026,
      `${key} "es2026" requires TypeScript 7.1+`,
      'TypeScript 7.1 added stable `"es2026"` target and lib support. TypeScript 7.0.x and earlier reject `"es2026"` with TS6046.',
      'Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.2`), or use `"es2025"` / `"esnext"` until you move past 7.0.x.',
      ts7 || tsVersion ? 'conflict' : 'warning'
    );
  }

  // disableDynamicImportExtensionRewriting: introduced in TypeScript 7.1; rejected by 7.0.x and earlier.
  if (!ts71 && options.disableDynamicImportExtensionRewriting != null) {
    pushTs71Finding(
      'disable-dynamic-import-extension-rewriting',
      'disableDynamicImportExtensionRewriting',
      options.disableDynamicImportExtensionRewriting,
      'disableDynamicImportExtensionRewriting requires TypeScript 7.1+',
      'TypeScript 7.1 added `disableDynamicImportExtensionRewriting` to opt out of runtime extension rewriting for dynamic `import()` and `require()` calls. TypeScript 7.0.x and earlier reject it as an unknown compiler option.',
      'Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.2`), or remove `disableDynamicImportExtensionRewriting` until you move past 7.0.x.',
      ts7 || tsVersion ? 'conflict' : 'warning'
    );
  }

  // contentMappers: introduced in TypeScript 7.1 (requires --runExternalCode on CLI).
  if (Array.isArray(parsed.contentMappers) && parsed.contentMappers.length > 0) {
    if (ts71) {
      const loc = locateKey(raw, 'contentMappers');
      advisories.push({
        category: 'risk',
        id: 'content-mappers-run-external-code',
        option: 'contentMappers',
        title: 'contentMappers requires --runExternalCode on the tsc CLI',
        reason:
          'TypeScript 7.1 CLI `tsc` rejects or ignores `contentMappers` unless invoked with `--runExternalCode` (`tsc --noEmit --runExternalCode`), because content mappers execute external code (TS18068). Editors use workspace trust instead.',
        fix: 'Invoke `tsc --noEmit --runExternalCode` in package scripts and CI when using `contentMappers`.',
        severity: 'advisory',
        file: rel,
        line: loc.line,
        column: loc.column,
        helpUri: TS71_HELP,
      });
    } else {
      pushTs71Finding(
        'content-mappers',
        'contentMappers',
        parsed.contentMappers,
        'contentMappers requires TypeScript 7.1+',
        ts7
          ? '`contentMappers` requires TypeScript 7.1+ (with `tsc --runExternalCode`); TypeScript 7.0 ignores top-level `contentMappers` and rejects `--runExternalCode`.'
          : '`contentMappers` requires TypeScript 7.1+ (with `tsc --runExternalCode`); TypeScript <7.0 ignores top-level `contentMappers`.',
        'Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.2`) and run `tsc --noEmit --runExternalCode`, or keep your framework checker until you upgrade.',
        ts7 ? 'conflict' : 'warning'
      );
    }
  }

  // Advisories.
  const deps = ctx.deps || {};
  for (const rule of ADVISORY_RULES) {
    if (!rule.applies({ options, optionsSet, deps })) continue;
    let reason = rule.reason;
    if (rule.id === 'emit-decorator-metadata') {
      const present = DECORATOR_FRAMEWORKS.filter((f) =>
        Object.prototype.hasOwnProperty.call(deps, f)
      );
      if (present.length) {
        reason += ` Detected in your dependencies: ${present.join(', ')}.`;
      }
    }
    const loc = locateKey(raw, rule.key);
    advisories.push({
      category: 'risk',
      id: rule.id,
      option: rule.key,
      title: rule.title,
      reason,
      fix: rule.fix,
      severity: 'advisory',
      file: rel,
      line: loc.line,
      column: loc.column,
      helpUri: rule.helpUri || HELP_URI,
    });
  }

  return { findings, advisories };
}

/**
 * Full tsconfig analysis for a directory. Returns a stable shape even when no
 * tsconfig is present (present:false) so callers don't branch everywhere.
 *
 * @param {string} dir
 * @param {object} ctx { ts7, deps, root }
 */
function analyzeTsconfigDir(dir, ctx = {}) {
  const tsconfigPath = findTsconfig(dir);
  if (!tsconfigPath) {
    return { present: false, path: null, absPath: null, findings: [], advisories: [], parseError: null, unresolvedExtends: [] };
  }
  const parsed = readTsconfig(tsconfigPath);
  const root = ctx.root || dir;
  parsed.relPath = toPosix(path.relative(root, tsconfigPath)) || 'tsconfig.json';
  if (parsed.parseError) {
    return {
      present: true,
      path: parsed.relPath,
      absPath: tsconfigPath,
      findings: [],
      advisories: [],
      parseError: parsed.parseError,
      unresolvedExtends: parsed.unresolvedExtends,
    };
  }
  const { findings, advisories } = evaluateTsconfig(parsed, ctx);
  return {
    present: true,
    path: parsed.relPath,
    absPath: tsconfigPath,
    findings,
    advisories,
    parseError: null,
    unresolvedExtends: parsed.unresolvedExtends,
  };
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

// -------------------------------------------------------------------------
// JSONC span parser & verified --fix-tsconfig codemod (baseUrl + paths)
// -------------------------------------------------------------------------

function skipJsoncTrivia(text, idx) {
  const n = text.length;
  let i = idx;
  while (i < n) {
    const c = text[i];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') {
      i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      i += 2;
      while (i < n && text[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) i++;
      if (i >= n) throw new SyntaxError('Unterminated block comment in JSONC');
      i += 2;
      continue;
    }
    break;
  }
  return i;
}

function readJsoncString(text, start) {
  const quote = text[start];
  const n = text.length;
  let i = start + 1;
  while (i < n) {
    const c = text[i];
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === quote) {
      const end = i + 1;
      const raw = text.slice(start, end);
      let value;
      if (quote === '"') {
        value = JSON.parse(raw);
      } else {
        // Single-quoted JSONC string: normalize to double-quoted for parsing.
        const inner = raw.slice(1, -1).replace(/\\'/g, "'").replace(/(^|[^\\])"/g, '$1\\"');
        value = JSON.parse('"' + inner + '"');
      }
      return { type: 'string', start, end, value };
    }
    i++;
  }
  throw new SyntaxError('Unterminated string literal in JSONC');
}

function readJsoncValue(text, idx) {
  const i = skipJsoncTrivia(text, idx);
  if (i >= text.length) throw new SyntaxError('Unexpected end of JSONC input');
  const c = text[i];
  if (c === '{') return readJsoncObject(text, i);
  if (c === '[') return readJsoncArray(text, i);
  if (c === '"' || c === "'") return readJsoncString(text, i);
  let end = i;
  while (end < text.length && !/[\s,}\]/]/.test(text[end])) end++;
  const raw = text.slice(i, end);
  return { type: 'primitive', start: i, end, value: JSON.parse(raw) };
}

function readJsoncObject(text, start) {
  const properties = [];
  let i = start + 1;
  while (true) {
    i = skipJsoncTrivia(text, i);
    if (i >= text.length) throw new SyntaxError('Unterminated object in JSONC');
    if (text[i] === '}') return { type: 'object', start, end: i + 1, properties };
    if (text[i] !== '"' && text[i] !== "'") {
      throw new SyntaxError(`Expected string key at offset ${i}`);
    }
    const keyNode = readJsoncString(text, i);
    i = skipJsoncTrivia(text, keyNode.end);
    if (text[i] !== ':') throw new SyntaxError(`Expected ":" after key "${keyNode.value}"`);
    const colonIdx = i;
    const valueNode = readJsoncValue(text, colonIdx + 1);
    i = skipJsoncTrivia(text, valueNode.end);
    let commaIdx = -1;
    if (text[i] === ',') {
      commaIdx = i;
      i++;
    } else if (text[i] !== '}') {
      throw new SyntaxError(`Expected "," or "}" after property "${keyNode.value}"`);
    }
    properties.push({
      key: keyNode.value,
      keyStart: keyNode.start,
      keyEnd: keyNode.end,
      colonIdx,
      value: valueNode,
      commaIdx,
    });
  }
}

function readJsoncArray(text, start) {
  const elements = [];
  let i = start + 1;
  while (true) {
    i = skipJsoncTrivia(text, i);
    if (i >= text.length) throw new SyntaxError('Unterminated array in JSONC');
    if (text[i] === ']') return { type: 'array', start, end: i + 1, elements };
    const elem = readJsoncValue(text, i);
    elements.push(elem);
    i = skipJsoncTrivia(text, elem.end);
    if (text[i] === ',') {
      i++;
    } else if (text[i] !== ']') {
      throw new SyntaxError(`Expected "," or "]" in array at offset ${i}`);
    }
  }
}

function parseJsoncAst(text) {
  const root = readJsoncValue(text, 0);
  const rest = skipJsoncTrivia(text, root.end);
  if (rest !== text.length) throw new SyntaxError(`Unexpected trailing token at offset ${rest}`);
  return root;
}

/**
 * Rebase a single `compilerOptions.paths` target entry when removing `baseUrl`.
 * Preserves `${configDir}` and absolute paths untouched; normalizes relative
 * paths to posix `./...` or `../...` relative to the tsconfig directory.
 */
function rebasePathEntry(baseUrl, target) {
  if (typeof target !== 'string') return target;
  const normTarget = target.replace(/\\/g, '/');
  if (
    normTarget.startsWith('${configDir}') ||
    normTarget.startsWith('/') ||
    /^[a-zA-Z]:\//.test(normTarget)
  ) {
    return target;
  }
  const normBase = String(baseUrl).replace(/\\/g, '/').trim();
  const joined = path.posix.join(normBase || '.', normTarget);
  if (joined === '.') return './';
  if (
    joined.startsWith('${configDir}') ||
    joined.startsWith('./') ||
    joined.startsWith('../') ||
    joined.startsWith('/')
  ) {
    return joined;
  }
  return './' + joined;
}

function lineStartOf(text, pos) {
  const nl = text.lastIndexOf('\n', pos - 1);
  return nl === -1 ? 0 : nl + 1;
}

function lineEndOf(text, pos) {
  const nl = text.indexOf('\n', pos);
  return nl === -1 ? text.length : nl + 1;
}

/**
 * Compute minimal span edits to delete `props[idx]` from a JSONC object while
 * keeping surrounding comments, formatting, and JSON/JSONC comma validity.
 */
function buildPropertyRemovalEdits(text, props, idx) {
  const prop = props[idx];
  const lStart = lineStartOf(text, prop.keyStart);
  const endToken = prop.commaIdx !== -1 ? prop.commaIdx + 1 : prop.value.end;
  const lEnd = lineEndOf(text, endToken);
  const beforeOnLine = text.slice(lStart, prop.keyStart);
  const afterOnLine = text.slice(endToken, lEnd);
  const standaloneLine =
    /^[ \t]*$/.test(beforeOnLine) && /^[ \t]*(?:\/\/[^\r\n]*)?\r?\n?$/.test(afterOnLine);

  if (standaloneLine) {
    if (prop.commaIdx !== -1) {
      return [{ start: lStart, end: lEnd, replacement: '' }];
    }
    const edits = [];
    if (idx > 0 && props[idx - 1].commaIdx !== -1) {
      const prevComma = props[idx - 1].commaIdx;
      edits.push({ start: prevComma, end: prevComma + 1, replacement: '' });
    }
    edits.push({ start: lStart, end: lEnd, replacement: '' });
    return edits;
  }

  // Inline / single-line object fallback.
  if (prop.commaIdx !== -1) {
    let delEnd = prop.commaIdx + 1;
    while (delEnd < text.length && (text[delEnd] === ' ' || text[delEnd] === '\t')) delEnd++;
    return [{ start: prop.keyStart, end: delEnd, replacement: '' }];
  }
  if (idx > 0 && props[idx - 1].commaIdx !== -1) {
    const prevComma = props[idx - 1].commaIdx;
    const between = text.slice(prevComma + 1, prop.keyStart);
    if (/^\s*$/.test(between)) {
      return [{ start: prevComma, end: prop.value.end, replacement: '' }];
    }
    return [
      { start: prevComma, end: prevComma + 1, replacement: '' },
      { start: prop.keyStart, end: prop.value.end, replacement: '' },
    ];
  }
  return [{ start: prop.keyStart, end: prop.value.end, replacement: '' }];
}

function applySpanEdits(text, edits) {
  const sorted = edits.slice().sort((a, b) => b.start - a.start || b.end - a.end);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].end > sorted[i - 1].start) {
      throw new Error('Overlapping JSONC span edits detected');
    }
  }
  let out = text;
  for (const e of sorted) {
    out = out.slice(0, e.start) + e.replacement + out.slice(e.end);
  }
  return out;
}

function canonicalResolvePath(base, target) {
  const normBase = String(base || '.')
    .replace(/\\/g, '/')
    .replace(/^\$\{configDir\}/, '/__cfg__');
  const normTarget = String(target)
    .replace(/\\/g, '/')
    .replace(/^\$\{configDir\}/, '/__cfg__');
  return path.posix.resolve('/__root__', normBase, normTarget);
}

function isAnchoredOrRelative(p) {
  const s = String(p).replace(/\\/g, '/');
  return (
    s.startsWith('./') ||
    s.startsWith('../') ||
    s.startsWith('/') ||
    s.startsWith('${configDir}') ||
    /^[a-zA-Z]:\//.test(s)
  );
}

function deepEqualJson(a, b) {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== typeof b) return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqualJson(a[i], b[i])) return false;
    }
    return true;
  }
  if (typeof a === 'object') {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] !== kb[i] || !deepEqualJson(a[ka[i]], b[kb[i]])) return false;
    }
    return true;
  }
  return false;
}

/**
 * Closed-loop verification gate for a rewritten tsconfig.json.
 * Proves:
 *   1. Rewritten text parses cleanly as JSONC.
 *   2. `baseUrl` is removed and the `base-url` finding is cleared with no new findings.
 *   3. Every `paths` target resolves to the exact same canonical path and is no longer bare.
 *   4. All unrelated tsconfig fields are preserved identically.
 */
function verifyTsconfigFix(beforeText, afterText, baseUrlValue, opts = {}) {
  let beforeJson;
  let afterJson;
  try {
    beforeJson = parseJsonc(beforeText);
  } catch (e) {
    return { ok: false, reason: `original tsconfig failed JSONC parse: ${e.message}` };
  }
  try {
    afterJson = parseJsonc(afterText);
  } catch (e) {
    return { ok: false, reason: `rewritten tsconfig failed JSONC syntax check: ${e.message}` };
  }

  const beforeOpts = (beforeJson && beforeJson.compilerOptions) || {};
  const afterOpts = (afterJson && afterJson.compilerOptions) || {};
  if (Object.prototype.hasOwnProperty.call(afterOpts, 'baseUrl')) {
    return { ok: false, reason: 'baseUrl is still present in rewritten compilerOptions' };
  }

  const inheritedOpts = opts.inheritedOptions || {};
  const evalCtx = Object.assign({ ts7: true, ts71: true, tsVersion: '7.1.2' }, opts.ctx || {});
  const beforeEval = evaluateTsconfig(
    {
      options: Object.assign({}, inheritedOpts, beforeOpts),
      references: Array.isArray(beforeJson.references) ? beforeJson.references : [],
      contentMappers: Array.isArray(beforeJson.contentMappers) ? beforeJson.contentMappers : [],
      raw: beforeText,
    },
    evalCtx
  );
  const afterEval = evaluateTsconfig(
    {
      options: Object.assign({}, inheritedOpts, afterOpts),
      references: Array.isArray(afterJson.references) ? afterJson.references : [],
      contentMappers: Array.isArray(afterJson.contentMappers) ? afterJson.contentMappers : [],
      raw: afterText,
    },
    evalCtx
  );

  if (afterEval.findings.some((f) => f.id === 'base-url')) {
    return {
      ok: false,
      reason: 're-scan still reports base-url finding (likely inherited from an extended config)',
    };
  }
  const beforeIds = new Set(beforeEval.findings.map((f) => f.id));
  const introduced = afterEval.findings.filter((f) => !beforeIds.has(f.id));
  if (introduced.length > 0) {
    return {
      ok: false,
      reason: `rewritten tsconfig introduced unexpected finding(s): ${introduced.map((f) => f.id).join(', ')}`,
    };
  }

  // Semantic parity check for paths.
  const beforePaths = beforeOpts.paths;
  const afterPaths = afterOpts.paths;
  if (beforePaths != null) {
    if (!afterPaths || typeof afterPaths !== 'object' || Array.isArray(afterPaths)) {
      return { ok: false, reason: 'rewritten tsconfig lost compilerOptions.paths' };
    }
    const beforeKeys = Object.keys(beforePaths).sort();
    const afterKeys = Object.keys(afterPaths).sort();
    if (!deepEqualJson(beforeKeys, afterKeys)) {
      return { ok: false, reason: 'rewritten compilerOptions.paths keys differ from original' };
    }
    for (const alias of beforeKeys) {
      const bArr = beforePaths[alias];
      const aArr = afterPaths[alias];
      if (!Array.isArray(bArr) || !Array.isArray(aArr) || bArr.length !== aArr.length) {
        return { ok: false, reason: `rewritten paths["${alias}"] length mismatch` };
      }
      for (let i = 0; i < bArr.length; i++) {
        const bt = bArr[i];
        const at = aArr[i];
        if (typeof bt !== 'string' || typeof at !== 'string') {
          if (bt !== at) return { ok: false, reason: `non-string paths["${alias}"][${i}] mutated` };
          continue;
        }
        if (!isAnchoredOrRelative(at)) {
          return {
            ok: false,
            reason: `stale non-relative path "${at}" left in paths["${alias}"] after removing baseUrl`,
          };
        }
        if (canonicalResolvePath(baseUrlValue, bt) !== canonicalResolvePath('.', at)) {
          return {
            ok: false,
            reason: `paths["${alias}"][${i}] resolution drift: "${bt}" with baseUrl "${baseUrlValue}" != "${at}"`,
          };
        }
      }
    }
  } else if (afterPaths != null) {
    return { ok: false, reason: 'unexpected compilerOptions.paths introduced during fix' };
  }

  // Ensure no unrelated keys were modified.
  const stripTarget = (obj) => {
    const clone = JSON.parse(JSON.stringify(obj));
    if (clone && clone.compilerOptions && typeof clone.compilerOptions === 'object') {
      delete clone.compilerOptions.baseUrl;
      delete clone.compilerOptions.paths;
    }
    return clone;
  };
  if (!deepEqualJson(stripTarget(beforeJson), stripTarget(afterJson))) {
    return { ok: false, reason: 'rewritten tsconfig modified unrelated fields' };
  }

  return { ok: true, beforeFindings: beforeEval.findings.length, afterFindings: afterEval.findings.length };
}

/**
 * JSONC-preserving codemod: removes deprecated `compilerOptions.baseUrl` and
 * safely rebases all `compilerOptions.paths` entries relative to the tsconfig
 * location. Always runs `verifyTsconfigFix` before returning `changed: true`.
 */
function fixTsconfigText(rawText, opts = {}) {
  const hasBom = rawText.charCodeAt(0) === 0xfeff;
  const text = hasBom ? rawText.slice(1) : rawText;

  let ast;
  try {
    ast = parseJsoncAst(text);
  } catch (e) {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error: `Could not parse JSONC: ${e.message}`,
    };
  }
  if (ast.type !== 'object') {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error: 'tsconfig root must be a JSON object',
    };
  }

  const coProps = ast.properties.filter((p) => p.key === 'compilerOptions');
  if (coProps.length > 1) {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error: 'Duplicate compilerOptions keys found; fix manually',
    };
  }
  const coProp = coProps[0];
  if (!coProp || coProp.value.type !== 'object') {
    return {
      changed: false,
      verified: true,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      skipped: true,
      reason: 'No compilerOptions.baseUrl present',
    };
  }

  const props = coProp.value.properties;
  const baseIndices = [];
  for (let i = 0; i < props.length; i++) {
    if (props[i].key === 'baseUrl') baseIndices.push(i);
  }
  if (baseIndices.length === 0) {
    const inheritedBase =
      opts.inheritedOptions && Object.prototype.hasOwnProperty.call(opts.inheritedOptions, 'baseUrl');
    return {
      changed: false,
      verified: true,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      skipped: true,
      reason: inheritedBase
        ? 'baseUrl is inherited via extends; fix the extended base tsconfig directly'
        : 'No compilerOptions.baseUrl present',
    };
  }
  if (baseIndices.length > 1) {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error: 'Duplicate baseUrl keys in compilerOptions; fix manually',
    };
  }

  const baseIdx = baseIndices[0];
  const baseProp = props[baseIdx];
  if (baseProp.value.type !== 'string') {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error: 'compilerOptions.baseUrl is not a string; cannot safely rebase paths',
    };
  }
  const baseUrlValue = baseProp.value.value;

  const edits = buildPropertyRemovalEdits(text, props, baseIdx);
  const rebasedPaths = [];

  const pathsProp = props.find((p) => p.key === 'paths');
  if (pathsProp) {
    if (pathsProp.value.type !== 'object') {
      return {
        changed: false,
        verified: false,
        removedBaseUrl: null,
        rebasedPaths: [],
        text: rawText,
        error: 'compilerOptions.paths is not an object; cannot safely rebase',
      };
    }
    for (const aliasProp of pathsProp.value.properties) {
      if (aliasProp.value.type !== 'array') {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: `compilerOptions.paths["${aliasProp.key}"] is not an array; cannot safely rebase`,
        };
      }
      for (const el of aliasProp.value.elements) {
        if (el.type !== 'string') continue;
        const rebased = rebasePathEntry(baseUrlValue, el.value);
        if (rebased !== el.value) {
          edits.push({ start: el.start, end: el.end, replacement: JSON.stringify(rebased) });
          rebasedPaths.push({ alias: aliasProp.key, from: el.value, to: rebased });
        }
      }
    }
  } else if (opts.inheritedOptions && opts.inheritedOptions.paths) {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error:
        'compilerOptions.paths is inherited via extends while baseUrl is local; rebase paths in the extended config manually',
    };
  }

  let candidate;
  try {
    candidate = applySpanEdits(text, edits);
  } catch (e) {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error: e.message,
    };
  }

  const verification = verifyTsconfigFix(text, candidate, baseUrlValue, opts);
  if (!verification.ok) {
    return {
      changed: false,
      verified: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      text: rawText,
      error: `Closed-loop verification rejected fix: ${verification.reason}`,
    };
  }

  return {
    changed: true,
    verified: true,
    removedBaseUrl: baseUrlValue,
    rebasedPaths,
    text: (hasBom ? '\uFEFF' : '') + candidate,
    error: null,
  };
}

/**
 * Load parent options from a tsconfig's relative `extends` chain (if any) so
 * closed-loop verification can detect inherited `baseUrl` or `paths`.
 */
function readInheritedOptions(tsconfigPath, leafJson) {
  const ext = leafJson && leafJson.extends;
  const extList = Array.isArray(ext) ? ext : ext != null ? [ext] : [];
  let inherited = {};
  for (const e of extList) {
    if (typeof e === 'string' && (e.startsWith('./') || e.startsWith('../') || e.startsWith('/'))) {
      let resolved = path.resolve(path.dirname(tsconfigPath), e);
      if (!/\.json$/i.test(resolved)) resolved += '.json';
      if (fs.existsSync(resolved)) {
        const parent = readTsconfig(resolved);
        if (!parent.parseError) inherited = Object.assign({}, inherited, parent.options);
      }
    }
  }
  return inherited;
}

/**
 * Apply the verified JSONC-preserving tsconfig codemod to a file on disk.
 * Never writes if closed-loop verification fails or `opts.write === false`.
 */
function fixTsconfigFile(tsconfigPath, opts = {}) {
  let raw;
  try {
    raw = fs.readFileSync(tsconfigPath, 'utf8');
  } catch (e) {
    return {
      path: tsconfigPath,
      changed: false,
      verified: false,
      wrote: false,
      removedBaseUrl: null,
      rebasedPaths: [],
      error: `Could not read ${tsconfigPath}: ${e.message}`,
    };
  }

  let inheritedOptions = {};
  try {
    const leafJson = parseJsonc(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw);
    inheritedOptions = readInheritedOptions(tsconfigPath, leafJson);
  } catch (_) {
    /* parse errors are reported cleanly by fixTsconfigText */
  }

  const res = fixTsconfigText(raw, Object.assign({}, opts, { inheritedOptions }));
  let wrote = false;
  if (res.changed && res.verified && opts.write !== false) {
    fs.writeFileSync(tsconfigPath, res.text, 'utf8');
    wrote = true;
  }
  return Object.assign({ path: tsconfigPath, wrote }, res);
}

module.exports = {
  REMOVED_OPTIONS,
  ADVISORY_RULES,
  DECORATOR_FRAMEWORKS,
  stripComments,
  removeTrailingCommas,
  parseJsonc,
  parseJsoncAst,
  rebasePathEntry,
  verifyTsconfigFix,
  fixTsconfigText,
  fixTsconfigFile,
  locateKey,
  findTsconfig,
  readTsconfig,
  evaluateTsconfig,
  analyzeTsconfigDir,
  HELP_URI,
  TS71_HELP,
  DECORATORS_URI,
};
