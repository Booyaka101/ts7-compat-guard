# Changelog

All notable changes to `ts7-compat-guard` are documented here. The format is
based on [Keep a Changelog](https://keepachangelog.com/), and the project
follows [Semantic Versioning](https://semver.org/).

## [3.7.0] - 2027-01-01

Promotes TypeScript 7.1 GA (`7.1.2`, released 2026-12-17) as the default target,
adds the 7.1-gated `disableDynamicImportExtensionRewriting` tsconfig rule,
refreshes the readiness ledger from npm metadata, and exposes native `--probe`
delta diagnostics in the GitHub Action.

### Added
- **`disableDynamicImportExtensionRewriting` rule (`src/tsconfig.js`, `scripts/tsc-probe.js`)**:
  clean on TypeScript 7.1+ (`>=7.1.0`), `conflict` on known pre-7.1 versions
  (`6.x`, `7.0.x`), and `warning` when the TypeScript version is unknown.
  Uses `locateKey` and links to the TypeScript 7.1 GA announcement. Verified
  against real `tsc@6.0.3`, `tsc@7.0.2`, and `tsc@7.1.2` in `scripts/tsc-probe.js`.
- **GitHub Action native probe wiring (`action.yml`, `src/action.js`, `dist/action.js`)**:
  added `probe` (default `'false'`), `probe-bin`, and `probe-baseline` inputs
  and `probe-status` (`'ran' | 'unavailable' | 'disabled' | 'error'`),
  `probe-added-count`, and `probe-resolved-count` outputs for both single and
  recursive runs. Emits inline `PROBE DELTA [<code>]: <message>` annotations
  (`::error` in fail mode for error diagnostics, `::warning` in warn mode or
  for non-error diagnostics), appends probe results to `GITHUB_STEP_SUMMARY`,
  fails `mode: fail` on runtime probe errors (and always fails on missing
  explicit `probe-bin`), and serializes delta findings into `sarif-file`.
- **6 new tests** (279 total) covering `DEFAULT_TS_TARGET === '7.1.2'`,
  `disableDynamicImportExtensionRewriting`, the refreshed `src/db.json`, and
  single/recursive/warn/disabled/unavailable/error/crash Action probe runs
  plus the rebuilt `dist/action.js` bundle.

### Changed
- **Default target promoted to `7.1.2`**: updated `DEFAULT_TS_TARGET` in
  `src/core.js`, `TS71_HELP` in `src/tsconfig.js` to the GA post
  (`announcing-typescript-7-1/`), and default-target strings and fix hints across
  `src/cli.js`, `src/probe.js`, `src/action.js`, `action.yml`,
  `src/tsconfig.js`, `scripts/tsc-probe.js`, and `README.md`. Extracted a local
  `pushTs71Finding` helper in `src/tsconfig.js` for the TS 7.1-gated rules.
- **Readiness ledger refreshed to `2027-01-01` (`src/db.json`)**: updated
  `generatedAt` and all 25 `checkedAt` timestamps from live `db --check`
  results. Marked `svelte-check` as `ts7Ready: ">=4.8.0"`,
  `ts7Status: "supported"` (bounded peer range `^5.0.0 || ^6.0.0 || ^7.1.0`,
  experimental TS 7.1 content mapper support; 7.0.x remains excluded). Updated
  notes for `@angular/compiler-cli` (`22.3.4`), `svelte-language-server`
  (`0.19.3`), `ts-morph` (`29.1.1`), `ts-jest` (`29.4.16`),
  `typescript-eslint` family (`8.79.0`, still peering `>=4.8.4 <6.1.0`), and
  `ts-loader` (`10.0.1`, unbounded `>=7.1.2 || >=7.2.0-0`; left without
  `ts7Ready` pending manual check).

## [3.6.0] - 2026-12-20

Adds the verified JSONC-preserving `--fix-tsconfig` codemod and opt-in
zero-emit native `--probe` delta diagnostics.

### Added
- **Verified JSONC-preserving `--fix-tsconfig` (`src/tsconfig.js`, `src/cli.js`, `src/report.js`)**:
  added `parseJsoncAst`, `rebasePathEntry`, `fixTsconfigText`, `fixTsconfigFile`,
  and `verifyTsconfigFix`. Removes deprecated `compilerOptions.baseUrl` and
  rebases `compilerOptions.paths` entries relative to `tsconfig.json` using
  span-level edits that preserve JSONC comments, trailing commas, formatting,
  and UTF-8 BOMs. Every edit passes a closed-loop verification gate (JSONC
  re-parse, `evaluateTsconfig` re-scan clearing `base-url` with zero new
  findings, canonical path resolution parity, and collateral-edit check) before
  writing or reporting under `--dry-run`. Refuses unsafe cases (duplicate keys,
  non-string `baseUrl`, inherited `paths` with local `baseUrl`) without
  modifying disk.
- **Opt-in zero-emit native `--probe` (`src/probe.js`, `src/core.js`, `scripts/tsc-probe.js`, `src/cli.js`, `src/report.js`, `src/sarif.js`)**:
  added `probeProject`, `detectProbeRuntime`, `detectBaselineRuntime`,
  `runCompilerProbe`, `parseTscDiagnostics`, and `diffDiagnostics` (exported via
  `ts7-compat-guard/probe`). Discovers `typescript/sync`, a `tsgo` binary, or a
  TypeScript 7.x `tsc` binary (or explicit `--probe-bin <path>`), always
  enforces `--noEmit` / `noEmit: true`, computes multiset differential delta
  diagnostics against a pre-7 baseline `tsc` (`--probe-baseline <path>` or local
  install) when present, surfaces results in terminal/JSON/SARIF outputs, and
  falls back gracefully when no native compiler is installed.
- **`scripts/tsc-probe.js --project <dir>` mode**: guarded the rule-vs-compiler
  matrix behind `require.main === module` and added `--project` CLI support
  delegating to `src/probe.js`.
- **11 new tests** (273 total) covering JSONC-preserving codemods, closed-loop
  verification rejections, `--dry-run`, `typescript/sync` probing, differential
  `tsgo` vs baseline deltas, graceful fallback, SARIF output, and
  `scripts/tsc-probe.js --project`.

## [3.5.0] - 2026-12-06

TypeScript 7.1 RC (`7.1.1-rc`, released 2026-12-04) restores modular programmatic
Compiler APIs (`typescript/sync`, `typescript/async`, `typescript/fs`,
`typescript/ast`), introduces `contentMappers` (requiring `--runExternalCode`
on the `tsc` CLI), and adds `--target es2026` / `--lib es2026`. This release
updates target-version detection, tsconfig analysis, and the readiness ledger
for 7.1 RC.

### Added
- **TypeScript 7.1+ target awareness (`isTs71Version`)**: `src/core.js` exports
  `isTs71Version(v)` matching `>= 7.1.0` with prerelease inclusion so
  `7.1.0-beta.*` and `7.1.1-rc` count as TypeScript 7.1+ while `7.0.2` and
  `6.x` do not. `analyze` sets `ts71` and `typescript.effectiveTs71`, and
  `analyzeDir` propagates the resolved target version and `ts71` into
  `evaluateTsconfig` / `analyzeTsconfigDir` (honouring explicit `--target-ts`).
- **`contentMappers` support in `src/tsconfig.js`**: `readTsconfig` preserves
  top-level `contentMappers` (including shallow `extends` inheritance) and
  locates it with `locateKey` for exact SARIF and terminal coordinates.
  Non-empty `contentMappers` reports a `conflict` on 7.0.x (`ts7 && !ts71`),
  a `warning` on `< 7.0`, and a non-failing `advisory` on 7.1+ reminding users
  that CLI `tsc` requires `--runExternalCode` (`tsc --noEmit --runExternalCode`).
- **`es2026` target and lib rule**: `target: "es2026"` or `lib` containing
  `es2026` is accepted cleanly on 7.1+ and flagged before 7.1 (`conflict` on
  7.0.x and 6.x, `warning` when version is unknown). Verified against real
  `tsc@6.0.3`, `tsc@7.0.2`, and `tsc@7.1.1-rc` in `scripts/tsc-probe.js`.
- **Worked example fixture (`test/fixtures/ts71-vue-mapper`)** and 13 new tests
  (262 total) covering `7.1.1-rc` prereleases, `contentMappers` on 7.0.2 vs
  7.1.1-rc, `es2026` target/lib rules, `db.json` staleness, Layout B/lockfile
  propagation, and the bundled Action.

### Changed
- **Default target updated to `7.1.1-rc`**: `DEFAULT_TS_TARGET` in `src/core.js`,
  `--target-ts` docs in `src/cli.js` and `action.yml`, and the TS7 fallback in
  `scripts/tsc-probe.js` now default to `7.1.1-rc` (replacing `7.0.2`).
- **Readiness ledger refreshed to `2026-12-05` (`src/db.json`)**: `generatedAt`
  and all 25 `checkedAt` dates move to `2026-12-05` (`dbStaleness` reports
  `stale: false`, `days: 0`). Updated `reason` and `fix` entries (including
  `vue-tsc`, `@vue/language-tools`, `typescript-eslint`, `ts-morph`, and
  `tsup`) to note that TypeScript 7.0 lacked a Compiler API while TypeScript
  7.1 restores modular `typescript/sync`, `typescript/async`, `typescript/fs`,
  and `typescript/ast` APIs, and to recommend `@vue/content-mapper` with
  `contentMappers` as the native TS 7.1 path for `vue-tsc`. `typescript-eslint`
  v8.74.0 (released 2026-11-23; v8.73.0 added experimental TS 7.1 IPC backend
  support) still declares `peerDependencies.typescript` `>=4.8.4 <6.1.0`.
- **Version-specific labels in `src/report.js`, `src/sarif.js`, and
  `src/action.js`**: reports and SARIF rule descriptions distinguish 7.1+
  from 7.0 where version-specific instead of hardcoding `TypeScript 7.0`.

## [3.4.1] - 2026-09-27

### Fixed
- **`--strict-undetermined` now covers removed tsconfig options.** It is meant
  to treat a TypeScript version the guard cannot prove as 7.0 for severity, and
  the report says so, but only Compiler-API dependencies followed it. A
  `baseUrl` in a repo declaring `typescript: "latest"` with nothing installed
  stayed a `warning` and exited 0 under the flag. It is now a `conflict`, and
  the flag's help text in the CLI, `action.yml` and README says what it covers.

## [3.4.0] - 2026-09-27

The removed-tsconfig-option rules, held against the real compilers for the
first time. `scripts/tsc-probe.js` writes a sample of every rule into a
throwaway project, compiles it with `typescript@6.0.3` and `typescript@7.0.2`,
and fails if the guard's verdict disagrees with `tsc`. Run against 3.3.0 it
found 20 disagreements. On TypeScript 7 alone, five were build breakers the
guard did not report at all and one was a conflict on a build that works.

### Fixed
- **`outFile` is flagged.** TypeScript 7.0 removed it, and the guard only knew
  about the older `out`. The `out` finding also stops telling you to switch to
  `outFile`.
- **`suppressExcessPropertyErrors` and `suppressImplicitAnyIndexErrors` are
  flagged.** Both were removed in 5.5 and were missing from the list.
- **`downlevelIteration: false` is flagged.** 7.0 rejects the key whatever its
  value; the rule only matched `true`.
- **`references[].prepend` is a `warning` on 7.0, not a `conflict`.** 7.0
  accepts the key and ignores it, so `tsc -b` succeeds and the guard was failing
  a build that works. It is now a `conflict` on 5.5 through 6.x, which do reject
  it.

### Changed
- **Options TypeScript 5.5 already removed are a `conflict` on 5.5 and later,
  not only on 7.0.** That is `target: es3`, `out`, `charset`,
  `keyofStringsOnly`, `noImplicitUseStrict`, `noStrictGenericChecks`,
  `importsNotUsedAsValues`, `preserveValueImports` and the two `suppress*`
  flags. TypeScript 6 fails to compile with any of them set, even with
  `ignoreDeprecations`, and the guard called them warnings. A TS6 repo carrying
  one now exits 1; its `tsc` already did. Set to `false` (or
  `importsNotUsedAsValues: "remove"`) they still compile on 6.x and stay
  warnings there. The version comes from the same effective-TypeScript
  resolution the dependency checks use; with no known version they stay
  warnings.
- **Ledger re-checked 2026-09-27.** `db --check` proposes no changes: every
  bounded peer range still excludes 7.x (typescript-eslint 8.70.1 is still
  `>=4.8.4 <6.1.0`), and `typescript@7.0.2` still exports no Compiler API, so
  every entry stays `none`. `generatedAt` and each `checkedAt` move to
  2026-09-27.
- The README's `ts7Ready` notice example used typescript-eslint 8.70.0, which
  has since shipped without TS7 support. It now says it is hypothetical.

## [3.3.0] - 2026-09-13

A runtime change with no behaviour change. GitHub removes Node 20 from the
Actions runners on **2026-09-23**, and the
`ACTIONS_ALLOW_USE_UNSECURE_NODE_VERSION` opt-out expires the same day. An
`action.yml` still declaring `node20` does not launch after that: the runner
cannot find the interpreter, so a consumer's
`- uses: Booyaka101/ts7-compat-guard@v3` step fails before the guard runs, with
no fallback.

### Changed
- **`action.yml` declares `runs.using: node24`.** `dist/action.js` is unchanged.
  The bundle was driven end to end against the `peer-worked` fixture under both
  Node 20.20.2 and Node 24.21.0: stdout, the SARIF file, the job summary and all
  twelve step outputs hash identically under each. The full suite passes on both.
  Runners have defaulted to Node 24 since 2026-06-16, so this is a declaration
  catching up with the runner.

- **`validate:action` keeps `@action-validator/cli` but stops it vetoing the
  runtime.** `@action-validator/core` last published 0.6.0 on **2024-02-23** and
  compiles its schema into a wasm blob, so the `runs.using` enum it carries is
  `node12` / `node16` / `node20`, and there is no newer copy to point it at. A
  2024 schema was deciding which 2026 runtime we ship.

  Deleting the check was the wrong fix and hand-patching a schema out of a wasm
  blob is not a thing to maintain. `scripts/validate-action.js` runs the
  validator as before; if it fails, it re-validates the same file with `using`
  swapped for one the schema accepts. If that clears every error, the runtime
  string was the only objection and the file passes. Any other error, at any
  path, still fails, which a test proves by planting an unrelated schema
  violation and asserting a non-zero exit.

  The CI job that ran `npx action-validator` inline now runs this script, and
  `@action-validator/cli` became a devDependency so the check is reproducible
  locally instead of re-downloaded every run.

- **CI tests Node 24.** The matrix was `[18, 20, 22]` while the action itself
  is about to run on 24. A runtime the action declares has to be a tested cell.

### Added
- **Runtime assertions in the suite** (`v3.3: action.yml runtime`, 8 checks,
  233 -> 241). They fail when `runs.using` names a runtime that is gone, or one
  within 180 days of its removal date. Setting `action.yml` back to `node20`
  turns the suite red today. The next runtime deadline arrives as a failing test
  rather than as a broken workflow.

- **README: runner requirements.** Node 24 needs macOS >= 13.5, and Node.js
  publishes no `linux-armv7l` build for 24, so ARM32 self-hosted runners cannot
  run this action. Both are stated rather than glossed.

## [3.2.0] - 2026-08-29

The guard now resolves the **effective** TypeScript version instead of trusting
the declared spec alone. Rationale: on 2026-08-29 the npm registry's
`typescript` dist-tag `latest` is **7.0.2**, so a repo declaring
`"typescript": "latest"` (or `"*"`, or `">=6.0.0"`) installs TypeScript 7 —
its typescript-eslint run is already broken — while v3.1 read those specs as
"not TS7", downgraded the Compiler-API conflicts to warnings and exited 0.
The declared spec is an intent; `node_modules` is a fact.

### Added
- **Installed-version resolution for TypeScript itself**: the version at
  `node_modules/typescript/package.json` (package dir first, then the repo
  root for hoisted monorepos; pnpm symlinks resolve on read) wins over the
  declared spec. Any dependency key aliased `npm:typescript@…` (the
  announcement's `@typescript/native` layout) is resolved to *its* installed
  directory the same way. The manifest-`name` check keeps layout B honest:
  the TS6 shim installed under the `typescript` key never reads as the
  compiler. Prerelease installs (`7.1.0-dev.x`) compare with
  `includePrerelease`; malformed or empty installed manifests fall back to
  the declared spec. Precedence: **installed > override/resolutions pin >
  declared range**.
- **A third state: undetermined.** When the spec is unresolvable (`latest`,
  `*`, git/url, `workspace:`, `catalog:`) AND nothing is installed, the
  report says so instead of guessing:
  `typescript latest → undetermined: dist-tag spec and no installed
  typescript; run npm install for a definite answer` — same posture as the
  peer-scan "not run" note. No conflict is invented from an undetermined
  state; exit stays 0. Surfaced in text, `--json`
  (`typescript.undetermined`), SARIF (`ts7-compat/ts/undetermined`, level
  `note`) and as an Action `::notice::`.
- JSON: `typescript.effectiveVersion`, `typescript.effectiveSource`
  (`node_modules` | `override` | `declared`), `typescript.effectiveTs7`,
  `typescript.undetermined`, and `typescript.ts7Alias.source`. The declared
  spec stays in `typescript.raw`.
- Report: installed detections name the exact version —
  `typescript latest → TypeScript 7.0.2 detected (installed, via
  devDependencies)`; TypeScript installed but not declared reports
  `typescript (not declared) → … (installed)`.
- **Lockfile resolution.** When nothing is installed, a committed
  `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml` or `yarn.lock`
  is read for the resolved typescript version. This is the case installed
  resolution cannot reach and the one CI hits constantly: a bare `git clone`,
  or the guard running before `npm ci`. Alias-aware (npm v1's
  `"npm:typescript@7.0.2"` and v2/v3's `name`/`resolved` fields), so the TS6
  shim locked under the `typescript` key still never reads as the compiler.
  A lockfile beats an override pin: it records a resolution that already
  happened, while a pin only says what a future install would do. Malformed
  lockfiles, and trees holding two different typescript versions, fall through
  to the next source instead of guessing. Still fully offline.
- **`--strict-undetermined`** (CLI) / `strict-undetermined` (Action): treat an
  undetermined version as TypeScript 7 so Compiler-API conflicts fail instead
  of passing. Off by default, symmetrical with `--strict-peers`.
- `status` is no longer `"clean"` for a scan that proved nothing: an
  undetermined version reports the new `"undetermined"` status, so a CI job
  gating on the field cannot mistake an unprovable scan for a green light.
- A workspace package that declares no `typescript` now inherits the repo
  root's declared spec, the same way it already inherited the root's hoisted
  install. Previously two packages in one tree could disagree.
- Action outputs **`ts-version`**, **`ts-source`** and
  **`undetermined-count`**; the recursive summary counts undetermined
  packages (`summary.undeterminedPackages`).
- Measured before shipping on the 15-repo corpus from v3.1 (see the PR):
  verdict flips hand-verified against each repo's actual
  `node_modules/typescript/package.json`.
- 50 new tests (233 total).

### Fixed
- A repo on `"typescript": "latest"` with TS 7.0.2 installed **or locked** now
  reports **TypeScript 7.0.2 detected** and fails `--mode fail` on
  Compiler-API conflicts, instead of "not TS7" + warnings + exit 0.
- `package.json` and `.ts7guardrc.json` with a UTF-8 BOM no longer fail to
  parse. npm accepts one, so the guard does too.

## [3.1.0] - 2026-08-11

A second, **generic** dependency pillar: the installed tree. Until now the
dependency scan was the 25-name curated ledger over **direct** manifest
dependencies only — anything transitive, or simply not in `src/db.json`,
produced a clean scan. That is a false all-clear from a tool whose stated
promise is "accuracy is the point".

### Added
- **Installed-tree peer scan** (`scanInstalledPeers` in `src/core.js`):
  enumerates every `node_modules/<pkg>/package.json` (scoped packages, nested
  `node_modules`, and pnpm's `.pnpm` store — depth-bounded, symlink-loop-safe,
  each package realpath'd once so pnpm's symlinked layout is never reported
  twice), reads `peerDependencies.typescript`, and reports each package whose
  **bounded** range excludes the target TypeScript version (default **7.0.2**,
  the npm `latest` as of 2026-08-11). The bounded-range doctrine from
  `db --check` applies per range: an unbounded range (`*`, `>=4.8.4`) is never
  evidence and never produces a finding. Real shapes verified live on
  2026-08-11: `@typescript-eslint/parser@8.67.0` declares `>=4.8.4 <6.1.0`,
  `svelte-check@4.7.5` declares `^5.0.0 || ^6.0.0` — both excluded 7.0.2 at
  scan time.
- **Per-finding precedence with the curated ledger**: a package the curated
  pillar actually reported (conflict, notice, or ignored) keeps its ledger
  entry and is not repeated. A ledger package that is only installed
  **transitively** never reaches the curated pillar, so the generic pillar
  still reports it — a per-name suppression would have silently reproduced
  the old blind spot.
- `peerDependenciesMeta.typescript.optional: true` lowers confidence and the
  message says so — an optional peer does not always block an install.
- Severity: peer findings are **warnings** and never fail `--mode fail`. New
  **`--strict-peers`** promotes them to `conflict`. Rationale: a bounded peer
  range excluding 7.x proves an install-time peer conflict, not a runtime
  crash — pnpm, yarn and `npm --legacy-peer-deps` install straight through it.
- New CLI flags **`--target-ts <v>`** (exact version the ranges are tested
  against), **`--strict-peers`**, **`--no-peers`**.
- Report: an **`[installed tree]`** section (with the target version); a repo
  with no `node_modules` prints `not run — no node_modules found; run npm
  install for full coverage` — never an empty pass. Malformed manifests are
  skipped and counted (`peerScan.skipped`). `typescript` itself and
  `@typescript/typescript6` are excluded.
- JSON: `peerFindings`, `peerFindingCount`, `peerScan`
  (ran/disabled/target/treesScanned/packagesInspected/packagesWithTsPeer/skipped).
- SARIF: rule ids under **`ts7-compat/peer/<pkg>`** (level `warning`, `error`
  with strict-peers).
- Action: inputs **`target-ts`**, **`strict-peers`**, **`peers`**; output
  **`peer-count`**; warning/error annotations per finding and a notice when
  the scan could not run.
- Measured before shipping on 15 real public TypeScript repos (see README
  "Measured hit-rate") — the pillar's findings are hand-verified against the
  packages' published registry manifests.
- 32 new tests (183 total).

## [3.0.0] - 2026-07-29

The name list becomes a **dated readiness ledger**, and the officially
documented TS6 API shim becomes first-class. Rationale: flagging a CONFLICT on
package *name* alone was correct on GA day (2026-07-08) and gets more wrong
every week — typescript-eslint v8.65.0 (2026-07-20) already ships a "TS 7
detected" warning — while a repo that adopted the announcement's documented
`@typescript/typescript6` escape hatch still got a wall of CONFLICTs (or, in
the alias layout, was misread as plain TypeScript 6).

### Added
- **Readiness ledger**: db entries gain optional `ts7Ready` (semver range),
  `ts7Status` (`"none" | "partial" | "supported"`), `source` (URL) and
  `checkedAt` (ISO date); the db gains a top-level `generatedAt`. For each
  covered dependency the guard resolves the **effective version** — the
  installed `node_modules/<pkg>/package.json` version when present (per package
  dir, falling back to the repo root in monorepos), else the minimum of the
  declared range. Satisfies `ts7Ready` → new **NOTICE** severity (never fails);
  `ts7Status: "partial"` → warning with the source URL; no `ts7Ready` → the
  classic conflict, unchanged. Prereleases compare with `includePrerelease`;
  malformed installed manifests fall back to the declared range.
- **TS6 API shim detection** (`@typescript/typescript6`), both documented
  layouts: a plain dependency, and any `npm:@typescript/typescript6@…` alias —
  including the `typescript` key itself. When present: a "TS6 API shim present"
  advisory, and every Compiler-API dependency conflict is **downgraded to a
  warning** (removed-tsconfig-option conflicts are *not* downgraded — the shim
  restores the API, not the config options).
- **Alias-target resolution**: `"@typescript/native": "npm:typescript@^7.0.2"`
  (any key name) now reports TypeScript 7.0 as installed, and
  `"typescript": "npm:@typescript/typescript6@^6.0.2"` reports the TS6 API
  half explicitly. v2 stripped alias targets (src/core.js) and misread the
  announcement's exact side-by-side layout as plain TypeScript 6.
- **`db --check` subcommand** (opt-in network; never runs during a scan or in
  the Action): fetches each db package's npm registry document, walks the
  versions map, and finds the earliest stable release whose **bounded**
  typescript peer range widens to admit 7.x; prints a proposed db.json patch +
  diff and **writes nothing**. Unbounded ranges (`*`, `>=2.7`, …) are *never*
  proposed as supported — measured 2026-07-29, 7 of the 25 covered packages
  carry unbounded ranges while being known-broken. 404/network/missing-peer
  cases report `unknown` instead of crashing. `--from <dir>` reads local
  packument files; `--json` emits the patch machine-readably.
- **Stale-db notice**: when the bundled ledger's `generatedAt` is older than
  60 days, scans print a non-failing refresh suggestion.
- Action outputs **`notice-count`** and **`shim-detected`**; `status` gains a
  `notice` value; NOTICE annotations for TS7-ready deps; SARIF carries notices
  as `level: note` under `ts7-compat/ready/<pkg>`.
- Seeded readiness data for all 25 packages — truthfully all
  `ts7Status: "none"` as of 2026-07-29 (verified against the registry: not one
  ships a bounded peer range admitting 7.x), each with a real `source` URL and
  `checkedAt`. No invented version numbers.
- 37 new tests (151 total).

### Changed
- **BREAKING (exit codes)**: repos whose flagged dependencies satisfy
  `ts7Ready`, or which have the TS6 shim installed, now exit **0** where v2
  exited 1. Removed tsconfig options on TS7 still exit 1.
- **BREAKING (db shape)**: `src/db.json` is now
  `{ generatedAt, packages: { … } }`. The `ts7-compat-guard` module still
  exports the flat map as `db` / `builtinDb`; `--db` / `.ts7guardrc.json`
  extra entries stay flat and may carry the new fields.
- JSON report: per-entry `severity` (a shim downgrade or partial status can
  differ from the run-level `ts7` flag), plus `notices`, `noticeCount`, `shim`,
  `dbStale`, and `effectiveVersion` fields.

## [2.2.1] - 2026-07-28

### Changed
- Build: the version string is injected via esbuild `define` instead of
  inlining all of `package.json` into `dist/action.js`, so unrelated manifest
  edits no longer change the bundle (kept reddening the CI bundle-drift gate).
  Unbundled `src/action.js` reads the version at runtime via `readFileSync`.

## [2.2.0] - 2026-07-27

### Added
- CI: `allowScripts` allowlist for npm v12 + drift gate.

## [2.1.0] - 2026-07-27

### Added
- New advisory: missing tsconfig `types` field while `@types/*` packages are
  installed — on the native compiler automatic `node_modules/@types` scanning
  did not happen in practice (TS2591/TS2584).
- `tsup` added to the database (25 entries): its `.d.ts` step drives the
  Compiler API and crashes on 7.0.

## [2.0.1] - 2026-07-26

### Changed
- `action.yml`: shortened `description` to 121 characters and set `author` to
  `ts7-compat-guard contributors` (matching `package.json`). GitHub Marketplace
  rejects action descriptions of 125 characters or more, which blocked listing.
  No behavioural change — inputs, outputs and the bundled `dist/action.js` are
  identical to 2.0.0.

## [2.0.0] - 2026-07-25

Repositioned from a package.json-only conflict linter into a full **TypeScript
7.0 / tsgo readiness scanner**, adding two new detection pillars while keeping
the "manifest/config only, no source-file scanning, no false positives" promise.

### Added
- **tsconfig.json analysis**: detects compiler options **removed** in TypeScript
  7.0 — `target: es5/es3`, `downlevelIteration`, legacy `module`
  (`amd`/`umd`/`system`/`none`), legacy `moduleResolution`
  (`node`/`node10`/`classic`), `baseUrl`, `esModuleInterop: false`,
  `allowSyntheticDefaultImports: false`, `alwaysStrict: false`, `out`,
  `importsNotUsedAsValues`, `preserveValueImports`, `keyofStringsOnly`,
  `noImplicitUseStrict`, `noStrictGenericChecks`, `charset`, and
  project-reference `prepend`. Symmetric severity with dependencies: **conflict**
  on TS7, **warning** on TS6. Each finding carries the **exact line/column** in
  `tsconfig.json`, surfaced in the terminal, SARIF, and GitHub file annotations.
- **Behavioural advisories** (never fail the build): `strict` now on by default,
  `emitDecoratorMetadata` parity on the native compiler being unresolved upstream
  (NestJS/TypeORM/Angular/class-transformer context detected from dependencies),
  and `ignoreDeprecations` no longer rescuing removed options.
- **JSONC support**: string-aware comment and trailing-comma handling, plus
  shallow `extends` resolution for relative base configs.
- `--no-tsconfig` CLI flag; Action outputs `tsconfig-count` and `advisory-count`;
  new `advisory` status; `ts7-compat-guard/tsconfig` module export.
- 30 new tests (114 total).

### Changed
- Report title is now `=== TypeScript 7.0 / tsgo Readiness ===` with distinct
  `[dependencies]`, `[tsconfig.json]`, and `[advisories]` sections.
- Exit code `1` (fail mode) now triggers on **any** build-breaking conflict —
  a Compiler-API dependency **or** a removed tsconfig option — while on TS7.
- SARIF rule ids are namespaced: `ts7-compat/dep/*`, `ts7-compat/tsconfig/*`,
  `ts7-compat/risk/*`.

### Migration from 1.x
- The Action's `conflict-count` output now counts build-breaking conflicts
  across both dependencies and tsconfig (previously dependencies only). Use the
  new `tsconfig-count` / `advisory-count` outputs for a breakdown.
- JSON report gains `tsconfig`, `advisories`, `warningCount`, and `advisoryCount`
  fields; `conflictCount` now means *active* (build-breaking) conflicts.

## [1.0.0] - 2026-07-25

Initial release.

### Added
- **Detection core**: reads `package.json`, resolves the effective `typescript`
  version (from `dependencies`/`devDependencies` **or** `overrides` /
  `resolutions` / `pnpm.overrides`), and flags TypeScript 7.0 via
  `semver.minVersion` with a major-version fallback (catches `7.x` prereleases).
- **Curated database** (`src/db.json`) of 24 packages that embed the TypeScript
  programmatic Compiler API and therefore break on TypeScript 7.0 (which ships
  without that API until 7.1) — each with a `reason` and an actionable `fix`.
- **CLI** `npx ts7-compat-guard`: `--dir`, `--recursive`/`-r`, `--json`,
  `--sarif`, `--sarif-file`, `--mode fail|warn`, `--ignore`, `--db`,
  `--no-config`, `--help`, `--version`.
- **GitHub Action** (`action.yml`, `node20`, self-contained `dist/action.js`
  bundle) with inputs `package-dir`, `mode`, `recursive`, `ignore`,
  `sarif-file`, `config`; outputs `ts7`, `conflict-count`, `status`, `json`;
  emits `::error`/`::warning`/`::notice` annotations and a job summary.
- **Monorepo support**: `--recursive` walks the tree (skipping `node_modules`,
  build output and dotfolders) and reports per-package with an aggregate summary.
- **SARIF 2.1.0** output for GitHub code scanning (dependency-free).
- **Config file** `.ts7guardrc.json` (`ignore`, `db`, `mode`).
- **Ignore lists** and **custom database** merging via CLI/config.
- 84 tests covering core, report, SARIF, CLI (in-process + spawned), the Action,
  and the bundled `dist`.

[3.0.0]: https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v3.0.0
[2.2.1]: https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v2.2.1
[2.2.0]: https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v2.2.0
[2.1.0]: https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v2.1.0
[2.0.1]: https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v2.0.1
[2.0.0]: https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v2.0.0
[1.0.0]: https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v1.0.0
