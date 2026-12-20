# ts7-compat-guard

> **TypeScript 7 (7.0 & 7.1) / tsgo readiness scanner.** Tells you exactly what in your
> repo will break when you move to the native Go compiler — **before** it breaks
> your build — from `package.json` and `tsconfig.json` alone.

TypeScript 7.0 shipped GA on **2026-07-08** (the native Go rewrite, "tsgo",
~10× faster, without a programmatic Compiler API). TypeScript 7.1 RC
(`7.1.1-rc`, **2026-12-04**) restores modular Compiler APIs (`typescript/sync`,
`typescript/async`, `typescript/fs`, `typescript/ast`), introduces native
`contentMappers` (requiring `tsc --runExternalCode`), and stabilizes
`--target es2026`. Two areas still bite on upgrade:

1. **Legacy Compiler-API tools.** Every tool that embeds the pre-7.0 monolithic
   Compiler API — Vue/Volar, `vue-tsc`, Astro, Svelte, Angular template
   checking, `ts-node`, `ts-morph`, `typescript-eslint`, `ts-jest`, `typedoc`,
   `tsup` — fails on 7.0 and needs a TS 7.1+ migration (e.g. `@vue/content-mapper`
   for `vue-tsc`, or updated releases targeting `typescript/sync` and
   `typescript/async`).
2. **`tsconfig.json` compatibility.** Options removed in 7.0 (`baseUrl`,
   `target: es5`, legacy `module` / `moduleResolution`, `esModuleInterop: false`,
   and more) are **hard errors**, `strict` is on by default, and 7.1 features
   (`contentMappers`, `target`/`lib: "es2026"`) break when targeting 7.0.x or
   fail on CLI `tsc` without `--runExternalCode`.

`ts7-compat-guard` scans both files and reports what breaks, why, and how to fix
it — as a **fail-the-build GitHub Action**, an **`npx` CLI**, or **SARIF** for
code scanning.

Since **v3** the database is a **dated readiness ledger**, not a name blacklist:
each entry can carry `ts7Ready` (the release range that actually supports TS7),
so a repo whose tools *have* caught up gets a green **notice** instead of a
stale conflict. v3 also makes the officially documented TS 7.0 escape hatch —
[`@typescript/typescript6`](https://www.npmjs.com/package/@typescript/typescript6),
the TS6 API shim — **first-class**: both documented layouts are detected, and
Compiler-API conflicts are downgraded to warnings when the shim is present
(removed tsconfig options are **not** downgraded — the shim restores the API,
not the config options).

> **Accuracy is the point.** It reads `package.json`, `tsconfig.json`, installed
> `node_modules/*/package.json` versions and your lockfile only — it never
> parses your source, so it never cries wolf. Things that TS7 *changes* but can't be proven
> to break your code (decorator metadata, strict-by-default, `contentMappers`
> `--runExternalCode`) are reported as **advisories**, clearly separated from
> hard conflicts, and never fail your build. A normal scan is fully **offline**;
> the only network command is the opt-in `db --check`.

Sources: [Announcing TypeScript 7.1 RC](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/) · [Announcing TypeScript 7.1 Beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/) · [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TypeScript-Go decorators discussion #741](https://github.com/microsoft/typescript-go/discussions/741)

---

## What it checks

| Pillar | Source | Severity |
|--------|--------|----------|
| **Effective TypeScript version** (v3.2) — what will actually resolve, not what is declared | installed `node_modules/typescript` → lockfile → override pin → declared range | drives every severity below · `undetermined` when none of the four can answer |
| **Compiler-API dependencies** — 25 packages that embed the removed programmatic API | `package.json` + installed versions | `conflict` on TS7 · `warning` on TS6/shim/partial · `notice` when the installed version satisfies `ts7Ready` |
| **Installed-tree peer scan** (v3.1) — every installed package whose **bounded** `peerDependencies.typescript` range excludes the target TS (default `7.1.1-rc`). Catches **transitive** deps and packages the ledger has never heard of | `node_modules/**/package.json` (scoped, nested, pnpm `.pnpm` store) | `warning` (never fails) · `conflict` with `--strict-peers` |
| **TS6 API shim** — `@typescript/typescript6`, both documented layouts | `package.json` | advisory line; downgrades Compiler-API conflicts to `warning` |
| **Removed & 7.1-gated tsconfig options** — 20 removed options + `references.prepend`, plus `contentMappers` and `es2026` before 7.1, with exact line numbers | `tsconfig.json` | `conflict` on TS7 (or 5.5+ / `<7.1` where `tsc` already rejects) · `warning` on `<7.0` for 7.0-only removals and `contentMappers` |
| **Behavioural advisories** — `strict` default, `emitDecoratorMetadata`, `ignoreDeprecations`, `types`, `contentMappers` (`--runExternalCode`) | `tsconfig.json` (+ dep context) | `advisory` (never fails) |

Only `conflict`-severity findings (something that *will* break under TS7) fail a
`--mode fail` run. Warnings ("will break when you upgrade") and advisories never do.

## Quick start (CLI)

```bash
# scan ./package.json + ./tsconfig.json
npx ts7-compat-guard

# scan a specific directory, machine-readable output
npx ts7-compat-guard --dir ./apps/web --json

# whole monorepo (every package.json + tsconfig under --dir)
npx ts7-compat-guard --recursive

# emit SARIF for GitHub code scanning
npx ts7-compat-guard --sarif-file ts7-compat.sarif

# dependencies only (skip tsconfig analysis)
npx ts7-compat-guard --no-tsconfig

# safely remove deprecated baseUrl and rebase paths while preserving JSONC comments
# (verified by closed-loop re-scan before writing; add --dry-run to preview)
npx ts7-compat-guard --fix-tsconfig

# opt-in zero-emit native TS 7.x delta probe (typescript/sync, tsgo, or TS 7 tsc)
npx ts7-compat-guard --probe

# maintainer/curious: propose readiness-db updates from the npm registry
# (opt-in, the ONLY command that touches the network; writes nothing)
npx ts7-compat-guard db --check
```

### Example

```
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^7.0.2 → TypeScript 7.0 detected (via devDependencies)

  [dependencies]
  CONFLICT: typescript-eslint — reads types via the TypeScript Compiler API, which TS 7.0 does not export until 7.1
    Fix: Run typescript-eslint against @typescript/typescript6 side-by-side, or pin typescript to ^6.x

  [tsconfig.json]
  CONFLICT: baseUrl — baseUrl removed (tsconfig.json:6)
    Reason: `baseUrl` is removed in TypeScript 7.0; path mapping is now resolved relative to the tsconfig.json location.
    Fix: Delete `baseUrl` and rewrite `paths` entries relative to the config file (e.g. `"@/*": ["./src/*"]`).

  [advisories]  (behavioural risks — do not fail the build)
  ADVISORY: emitDecoratorMetadata support on tsgo is unconfirmed (tsconfig.json:9)
    You rely on `emitDecoratorMetadata` … Detected in your dependencies: @nestjs/core.
    Fix: Verify your DI/ORM works against the native compiler before upgrading; keep typescript on 6.x for that build.

  2 conflict(s) · 1 advisory(ies) — type-checking/builds will break under TypeScript 7.0.
```

### Example — the announcement's side-by-side layout (new in v3)

A repo that followed the [7.0 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
and aliased `typescript` to the TS6 shim while installing TS7 under
`@typescript/native` — v2 misread this as "plain TypeScript 6"; v3 reports it
correctly and exits 0:

```
=== TypeScript 7.0 / tsgo Readiness ===
  typescript npm:@typescript/typescript6@^6.0.2 → TS6 API shim (@typescript/typescript6) — Compiler-API consumers resolve the TypeScript 6 API (via devDependencies)
  TypeScript 7.0 detected via "@typescript/native": npm:typescript@^7.0.2
  ✓ TS6 API shim present (@typescript/typescript6, aliased) — Compiler-API conflicts downgraded to warnings
    see https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/

  [dependencies]
  WARNING: ts-morph — Built entirely on the TypeScript Compiler API (downgraded: TS6 API shim present)
    Fix: Wait for ts-morph TypeScript 7.1 support or pin typescript to ^6.x

  1 warning(s) — the TS6 API shim keeps Compiler-API tools working; nothing is build-breaking.
```

And a repo whose tooling has already caught up (a db entry with `ts7Ready`
satisfied by the installed version) gets a notice, not a conflict. No entry
has a `ts7Ready` range yet, so this one is hypothetical:

```
  [dependencies]
  NOTICE: typescript-eslint 9.0.0 — TS7 supported since 9.0.0 (source: https://github.com/typescript-eslint/typescript-eslint/releases, checked 2026-09-27)

  1 notice(s) — all flagged dependencies have TypeScript 7 support.
```

### Example — the installed tree (new in v3.1)

A repo on `typescript ^6.2.0` with `@typescript-eslint/parser 8.67.0` and
`svelte-check 4.7.5` installed — **neither declared directly** (both pulled in
transitively). v3.0 reported zero dependency findings here, because the curated
pillar only ever saw the manifest's direct dependencies. v3.1 reads the
installed tree:

```
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^6.2.0 → TypeScript 6.x (pre-7.0) (via devDependencies)

  [installed tree]  (target: typescript 7.0.2)
  WARNING: @typescript-eslint/parser 8.67.0 — declares peerDependencies.typescript ">=4.8.4 <6.1.0", which excludes 7.0.2
  WARNING: svelte-check 4.7.5 — declares peerDependencies.typescript "^5.0.0 || ^6.0.0", which excludes 7.0.2

  2 warning(s) — these will not resolve against TypeScript 7.
```

Exit `0` — these are warnings, because a bounded peer range excluding 7.x
proves an **install-time peer conflict**, not a runtime crash (pnpm, yarn and
`npm --legacy-peer-deps` install straight through it). Add `--strict-peers` to
make them `conflict`s and exit `1`.

### Example — the effective TypeScript version (new in v3.2)

A repo declaring `"typescript": "latest"` with `typescript-eslint`. As of
2026-08-29 the npm dist-tag `latest` points at **7.0.2**, so `npm install`
puts TypeScript 7 on disk and the lint run is already broken — v3.1 read
`latest` as "not TS7" and exited 0. v3.2 reads what is installed:

```
=== TypeScript 7.0 / tsgo Readiness ===
  typescript latest → TypeScript 7.0.2 detected (installed, via devDependencies)

  [dependencies]
  CONFLICT: typescript-eslint — typescript-eslint reads types via the TypeScript Compiler API, …
    Fix: Run typescript-eslint against @typescript/typescript6 side-by-side, or pin typescript to ^6.x

  1 conflict(s) — type-checking/builds will break under TypeScript 7.0.
```

Exit `1`. Delete `node_modules` and the **lockfile still answers it**, which is
what a bare `git clone` or a CI job running before `npm ci` looks like:

```
  typescript latest → TypeScript 7.0.2 detected (locked in package-lock.json, via devDependencies)
```

Remove the lockfile too and the repo is honestly **undetermined** (exit `0`, no
conflict invented, `status: "undetermined"`):

```
  typescript latest → undetermined: dist-tag spec and no installed typescript; run npm install for a definite answer
```

Add `--strict-undetermined` if your CI would rather fail than pass on a version
it cannot prove:

```
  typescript latest → undetermined: dist-tag spec and no installed typescript; run npm install for a definite answer
    --strict-undetermined: treated as TypeScript 7.0, so conflicts fail the build

  [dependencies]
  CONFLICT: typescript-eslint — typescript-eslint reads types via the TypeScript Compiler API …
```

### Example — Vue 3.5+ `contentMappers` migration (new in v3.5)

A Vue 3.5+ project removing `vue-tsc` and configuring `@vue/content-mapper` in
`tsconfig.json` (`"contentMappers": [{ "package": "@vue/content-mapper", "extensions": [".vue"] }]`)
breaks against TypeScript 7.0.2 (`--target-ts 7.0.2`, exit 1):

```
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^7.1.1-rc → TypeScript 7.1 detected (via devDependencies)

  [installed tree]  not run — no node_modules found; run npm install for full coverage

  [tsconfig.json]  (target: typescript 7.0.2)
  CONFLICT: contentMappers — contentMappers requires TypeScript 7.1+ (tsconfig.json:8)
    Reason: `contentMappers` requires TypeScript 7.1+ (with `tsc --runExternalCode`); TypeScript 7.0 ignores top-level `contentMappers` and rejects `--runExternalCode`.
    Fix: Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.1-rc`) and run `tsc --noEmit --runExternalCode`, or keep your framework checker until you upgrade.

  1 conflict(s) — type-checking/builds will break under TypeScript 7.
```

Scanning against TypeScript 7.1 RC (`--target-ts 7.1.1-rc` or default when
declaring `^7.1.1-rc`) emits zero conflicts and a single advisory noting
`--runExternalCode` (exit 0):

```
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^7.1.1-rc → TypeScript 7.1 detected (via devDependencies)

  [installed tree]  not run — no node_modules found; run npm install for full coverage

  [advisories]  (behavioural risks — do not fail the build)
  ADVISORY: contentMappers requires --runExternalCode on the tsc CLI (tsconfig.json:8)
    TypeScript 7.1 CLI `tsc` rejects or ignores `contentMappers` unless invoked with `--runExternalCode` (`tsc --noEmit --runExternalCode`), because content mappers execute external code (TS18068). Editors use workspace trust instead.
    Fix: Invoke `tsc --noEmit --runExternalCode` in package scripts and CI when using `contentMappers`.

  1 advisory(ies) — no build-breaking issues; review advisories before upgrading.
```

### Options

| Flag | Default | Meaning |
|------|---------|---------|
| `--dir <path>` | `.` (cwd) | Directory containing `package.json` / `tsconfig.json` |
| `--recursive`, `-r` | off | Scan every package under `--dir` (skips `node_modules`, build output, dotfolders) |
| `--json` | off | Emit a JSON report |
| `--sarif` | off | Emit SARIF 2.1.0 to stdout |
| `--sarif-file <p>` | | Write SARIF 2.1.0 to a file |
| `--mode fail\|warn` | `fail` | `fail` → exit 1 on a build-breaking conflict; `warn` → always exit 0 |
| `--ignore <list>` | | Comma-separated package names to exclude from conflicts |
| `--db <path>` | | JSON of extra `{ "pkg": { "reason", "fix" } }` entries to merge |
| `--target-ts <v>` | `7.1.1-rc` | Exact TypeScript version for the installed-tree peer scan and target-specific tsconfig checks (`contentMappers`, `es2026`) |
| `--strict-peers` | off | Promote installed-tree peer findings from `warning` to `conflict` (they then fail `--mode fail`) |
| `--strict-undetermined` | off | Treat an undetermined TypeScript version (unresolvable spec, nothing installed, no lockfile entry) as TypeScript 7, so Compiler-API conflicts and removed tsconfig options fail instead of passing |
| `--no-peers` | | Skip the installed-tree peer scan |
| `--no-tsconfig` | | Skip tsconfig.json analysis (dependencies only) |
| `--no-config` | | Do not read `.ts7guardrc.json` |
| `-h, --help` / `-v, --version` | | Help / version |

### Exit codes

| Code | When |
|------|------|
| `0` | No build-breaking conflicts (or `--mode warn`). Warnings, notices, advisories & installed-tree peer findings (without `--strict-peers`) do **not** fail. |
| `1` | A Compiler-API dependency (not TS7-ready, no shim) **or** a removed tsconfig option on TS7 **or** a 7.1-only tsconfig option (`contentMappers`, `es2026`) before 7.1, **or** an option TypeScript 5.5 already removed, on 5.5 or later, **or** an installed-tree peer finding under `--strict-peers`, **or** an undetermined version under `--strict-undetermined` (`--mode fail`) |
| `2` | Usage / runtime error (e.g. no `package.json`, invalid `--target-ts`) |

> **Breaking change in v3:** a repo whose flagged dependencies satisfy their
> `ts7Ready` range, or which has the `@typescript/typescript6` shim installed,
> now exits **0** where v2 exited 1. Removed tsconfig options still exit 1.

## The TS6 API shim (`@typescript/typescript6`)

TypeScript 7.0 ships **without** a programmatic API (deferred to 7.1). The
[announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
documents an official escape hatch — `@typescript/typescript6`, which re-exports
the TypeScript 6 API (and a `tsc6` binary) so Compiler-API tools keep working.
v3 recognises **both documented layouts**:

```jsonc
// Layout A — plain dependency
{ "devDependencies": {
    "typescript": "^7.0.2",
    "@typescript/typescript6": "^6.0.2"
} }

// Layout B — the announcement's alias layout: `tsc` is 7.0, the API is 6.0
{ "devDependencies": {
    "typescript": "npm:@typescript/typescript6@^6.0.2",
    "@typescript/native": "npm:typescript@^7.0.2"
} }
```

With either layout present, the scan prints **`TS6 API shim present`**,
downgrades every Compiler-API dependency conflict to a warning, and exits 0.
Removed-tsconfig-option conflicts are **not** downgraded — the shim restores
the API, not the removed options. In layout B the guard resolves the alias
*targets*: it reports TypeScript 7.0 as installed (via the `npm:typescript@^7`
alias, whatever the key is named) and the `typescript` key as the TS6 API half —
v2 misread this layout as plain TypeScript 6.

## The installed-tree peer scan (v3.1)

The curated ledger is precise but finite: 25 names, direct dependencies only.
The installed-tree scan is the generic second pillar. It enumerates every
`node_modules/<pkg>/package.json` — scoped packages, nested `node_modules`
(depth-bounded), and pnpm's `.pnpm` store (symlink-loop-safe; every package
directory is realpath'd once, so pnpm's symlinked layout is never reported
twice) — reads `peerDependencies.typescript`, and reports each package whose
**bounded** range excludes the target version (`--target-ts`, default `7.1.1-rc`).

The bounded-range doctrine from `db --check` applies per range:

- `>=4.8.4 <6.1.0` (**bounded**, excludes 7.0.2) → finding. Real:
  `@typescript-eslint/parser@8.67.0`, verified 2026-08-11.
- `^5.0.0 || ^6.0.0` (**bounded compound**, excludes 7.0.2) → finding. Real:
  `svelte-check@4.7.5`, verified 2026-08-11.
- `*`, `>=4.8.4` (**unbounded**) → silent, always. An unbounded range admits
  7.x trivially and is never evidence of anything.
- `peerDependenciesMeta.typescript.optional: true` → the finding says
  "optional peer — lower confidence"; an optional peer does not always block
  an install.

`typescript` itself and `@typescript/typescript6` are excluded. Malformed
manifests are skipped and counted (`peerScan.skipped` in `--json`). A repo
with **no `node_modules` at all** reports
`not run — no node_modules found; run npm install for full coverage` —
never an empty pass. A package the curated ledger already reported (conflict,
notice, or ignored) is not repeated; a ledger package that is only installed
*transitively* is exactly what this pillar exists to catch.

### Measured hit-rate

A rule written from a spec is a hypothesis, so this pillar was measured before
shipping (2026-08-11): 17 real public TypeScript repos were cloned and
npm-installed into a scratch directory and scanned — 15 installs succeeded
(`zod` and `typeorm` did not: `workspace:` protocol / install failure). The
corpus: hono, ky, got, execa, chalk, fastify, axios, node-fetch, winston,
class-validator, immer, zustand, nest, class-transformer, undici.

| Metric | Value |
|--------|-------|
| Repos hit | **9 / 15 (60%)** |
| Packages flagged / inspected | **79 / 12,263 (0.64%)** |
| …of packages declaring a typescript peer at all | 79 / 134 (59%) |
| Unique flagged `name@version` | 26 |
| Manifests skipped (malformed) | 0 |

Every sampled hit was hand-verified against the package's actual published
registry manifest — 8 of 8 matched the scanned range exactly. The findings are
dominated by the `@typescript-eslint/*` family (`>=4.8.4 <6.1.0`) plus
`@hono/eslint-config` (`^5.0.0 || ^6.0.0`) — including
`@typescript-eslint/project-service`, `tsconfig-utils`, `eslint-plugin` and
`utils`, none of which are in the 25-name curated ledger and all of which
arrive transitively. The 0.64% package-level rate is why this ships as a
default-on **warning**: it is a real signal, not a tax — and the 60% repo-level
rate is not noise, it is the honest state of the ecosystem (any repo linting
through typescript-eslint today genuinely will not resolve against TS 7).

## `db --check` — keeping the ledger honest

```bash
npx ts7-compat-guard db --check           # against registry.npmjs.org (no auth)
npx ts7-compat-guard db --check --json    # machine-readable proposed patch
```

For every db package it fetches the npm registry document, walks the versions
map oldest-to-newest, reads each version's `peerDependencies.typescript`, and
finds the earliest **stable** release at which a **bounded** range widens to
admit TypeScript 7.x. It prints a proposed `db.json` patch plus a diff against
the committed values — and **writes nothing**; entries are applied by hand after
checking the release notes.

The bounded-range rule is the whole point: an *unbounded* peer range is never
evidence of support. Measured 2026-07-29, 7 of the 25 covered packages declare
ranges that trivially admit `7.0.2` while being known-broken (`ts-loader` `*`,
`ts-node` `>=2.7`, `tsup` `>=4.5.0` — our own db entry documents tsup crashing
on 7.0 — `@rollup/plugin-typescript`, `rollup-plugin-typescript2`,
`fork-ts-checker-webpack-plugin`, `vue-tsc`). Those report
**`unknown — manual check`**, never `supported`. 404s, network failures and
missing peer ranges also report `unknown` instead of crashing.

`db --check` never runs during a normal scan or inside the Action. If the
bundled ledger's `generatedAt` is older than 60 days, a scan prints a
non-failing staleness note suggesting a refresh.

## The tsconfig checks

Removed options detected (each reported with its exact line, `conflict` on TS7 /
`warning` on TS6):

`target: es5`/`es3` · `downlevelIteration` · `module: amd`/`umd`/`system`/`none` ·
`moduleResolution: node`/`node10`/`classic` · `baseUrl` · `esModuleInterop: false` ·
`allowSyntheticDefaultImports: false` · `alwaysStrict: false` · `outFile` · `out` ·
`importsNotUsedAsValues` · `preserveValueImports` · `keyofStringsOnly` ·
`noImplicitUseStrict` · `noStrictGenericChecks` · `charset` ·
`suppressExcessPropertyErrors` · `suppressImplicitAnyIndexErrors` · `references[].prepend`

`target: es3` and everything from `out` onwards were already removed in
TypeScript 5.5, so TypeScript 6 rejects them too and they are `conflict` there,
not `warning`. The exceptions are the flags set to `false` (or
`importsNotUsedAsValues: "remove"`), which 6.x still accepts. `prepend` goes the
other way: 5.5 through 6.x reject it, but 7.0 accepts the key and ignores it, so
on 7.0 it is a `warning` about dead config.

`scripts/tsc-probe.js` (`npm run probe:tsc`) writes a sample of every rule into
a throwaway project and compiles it with the real TypeScript 6 (`6.0.3`) and
TypeScript 7 (`7.1.1-rc` by default, or `7.0.2` when passed), failing if the
guard's severity ever disagrees with what `tsc` does.

JSONC (comments + trailing commas) is parsed correctly, and relative `extends`
chains are followed so inherited options and `contentMappers` are still caught.

### Verified tsconfig codemod (`--fix-tsconfig`)

`--fix-tsconfig` removes deprecated `compilerOptions.baseUrl` and rebases
`compilerOptions.paths` entries relative to `tsconfig.json` using span-level
JSONC edits so comments, formatting, trailing commas, and UTF-8 BOMs stay
intact. Before writing any edit (or reporting a verified preview under
`--dry-run`), a closed-loop verification gate re-parses the rewritten JSONC,
confirms `baseUrl` is cleared without introducing new findings, proves every
rebased path resolves identically, and checks that no unrelated fields changed.
Unsafe cases (duplicate keys, inherited `paths` with local `baseUrl`, or
non-string `baseUrl`) are rejected without touching disk.

### Opt-in native `tsgo` delta probe (`--probe`)

`--probe` (opt-in; never runs during a normal offline scan) discovers
`typescript/sync`, a `tsgo` binary, or a TypeScript 7.x `tsc` binary (or an
explicit `--probe-bin <path>`) and runs a zero-emit check (`--noEmit`). When a
pre-7 baseline `tsc` is installed (or supplied via `--probe-baseline <path>`),
it computes differential delta diagnostics so only new TypeScript 7.x errors are
flagged. When no native TypeScript 7 compiler is installed, it falls back
gracefully with a clear installation message.

### TypeScript 7.1 options (`contentMappers` and `es2026`)

- **`contentMappers`**: top-level array preserved across relative `extends`
  chains. Targeting `7.0.x` emits a `conflict` (7.0 ignores `contentMappers`
  and rejects `--runExternalCode`); targeting `< 7.0` emits a `warning`;
  targeting `7.1+` (`7.1.0-beta.*`, `7.1.1-rc`) emits an **advisory** noting
  that CLI `tsc` requires `--runExternalCode` (`tsc --noEmit --runExternalCode`,
  TS18068).
- **`target: "es2026"` / `lib: ["es2026"]`**: valid on `7.1+` (zero findings),
  and flagged as a `conflict` when targeting `7.0.x` or `6.x` (TS6046) or a
  `warning` when the TypeScript version is unknown.

### Advisories (never fail the build)

- **`strict` is now default-on** — if your tsconfig doesn't set it, the upgrade
  turns on every strict check at once.
- **`emitDecoratorMetadata`** — the native compiler's design-time metadata emit is
  [unresolved upstream](https://github.com/microsoft/typescript-go/discussions/741);
  if you use reflect-metadata DI (NestJS/TypeORM/Angular/class-transformer), verify
  before upgrading.
- **`ignoreDeprecations`** — the 6.x escape hatch stops working; the options it hid
  are now removed outright.
- **`contentMappers` on 7.1+** — CLI `tsc` rejects or skips content mappers unless
  invoked with `--runExternalCode`.

## GitHub Action

```yaml
# .github/workflows/ts7-guard.yml
name: TS7 Readiness
on: [pull_request, push]
jobs:
  ts7-compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: Booyaka101/ts7-compat-guard@v3
        with:
          package-dir: .     # default: .
          mode: fail         # default: fail  ("warn" to annotate without failing)
          recursive: 'false' # 'true' for monorepos
          # sarif-file: ts7-compat.sarif   # upload with github/codeql-action/upload-sarif
```

**Inputs:** `package-dir`, `mode`, `recursive`, `ignore`, `sarif-file`, `config`,
`target-ts`, `strict-peers`, `strict-undetermined`, `peers`.
**Outputs:** `ts7`, `ts-version`, `ts-source`, `conflict-count`,
`tsconfig-count`, `advisory-count`, `notice-count`, `peer-count`,
`undetermined-count`, `shim-detected`, `status`, `json`.

`ts-version` / `ts-source` let a later step branch on what the guard actually
resolved (`node_modules`, `lockfile`, `override` or `declared`) rather than on a
boolean.

Conflicts surface as GitHub **error annotations** — tsconfig ones point at the exact
`tsconfig.json` line — with warnings when you're still on TS 6 and non-failing notices
for advisories, plus a job-summary line.

### Runner requirements

`action.yml` declares `runs.using: node24`. GitHub removes Node 20 from the
Actions runners on **2026-09-23**, and an action still declaring `node20` does
not launch after that: the runner cannot find the interpreter, so the step fails
before any of the guard runs. Runners have defaulted to Node 24 since
2026-06-16, so this changes the declaration and nothing else.

Two runner setups cannot run Node 24:

- **macOS 13.4 and older**, including a `macos-13` runner not patched past 13.4.
  Node 24 requires macOS >= 13.5. `macos-14` and later are fine.
- **ARM32 self-hosted runners** (`linux/arm`, armv7l). Node.js publishes no
  `linux-armv7l` build for 24 at all, and armv7 was downgraded to Experimental
  in Node 24. ARM64 is unaffected.

On either of those, `ts7-compat-guard@v3.2.0` still declares `node20`, but only
until 2026-09-23. After that it stops launching anywhere.

## How detection works

1. Resolve the **effective** `typescript` version, preferring facts over intent
   (v3.2). Precedence: **installed → lockfile → override pin → declared range**.
   - `node_modules/typescript/package.json` (package dir first, then the repo
     root for hoisted monorepos; pnpm symlinks resolve on read; a manifest whose
     `name` is not `typescript`, e.g. the TS6 shim aliased under the
     `typescript` key, never counts).
   - else a committed **lockfile** — `package-lock.json`, `npm-shrinkwrap.json`,
     `pnpm-lock.yaml` or `yarn.lock`. This is what answers a bare `git clone`,
     or CI running the guard before `npm ci`. A lockfile beats an override pin
     because it records a resolution that already happened, while a pin only
     says what a future install would do.
   - else a top-level `overrides` / `resolutions` / `pnpm.overrides` pin, else
     the declared range's floor.

   TS7 is flagged when the effective version is `>= 7.0.0`. `npm:` alias
   **targets** are resolved the same way: any dependency aliased to
   `npm:typescript@…` that resolves to `>= 7` means TS7 *is* present, and
   `typescript` aliased to `npm:@typescript/typescript6@…` means the API half is
   6.x. A workspace package that declares no `typescript` inherits the repo
   root's spec, the same way it already inherits the root's hoisted install.
2. Cross-reference every other dependency against the readiness ledger (`src/db.json`).
   For each match, resolve the **effective version**: the installed
   `node_modules/<pkg>/package.json` version when present (per package dir, falling
   back to the repo root in monorepos), else the minimum of the declared range.
3. If that version satisfies the entry's `ts7Ready` range → **notice** (never fails).
   If `ts7Status` is `"partial"` → **warning** with the source URL. Otherwise the
   classic rule: **conflict** on TS7 (downgraded to **warning** when the TS6 shim is
   present), **warning** on TS6.
4. Scan the **installed tree** (v3.1): every `node_modules/**/package.json`
   whose bounded `peerDependencies.typescript` range excludes the target
   version (default `7.1.1-rc`) → **warning** (`conflict` with `--strict-peers`).
   Unbounded ranges are never evidence. Findings the curated pillar already
   made are not repeated.
5. Read `tsconfig.json` (JSONC + relative `extends`); flag removed options,
   `contentMappers` / `es2026` target mismatches, and derive advisories.
   Removed options are never downgraded by the shim.

Non-semver `typescript` specs (`latest`, `*`, git/file URLs, `workspace:`,
`catalog:`) are resolved from the installed tree or the lockfile —
`"typescript": "latest"` with TS 7.0.2 installed or locked **is** TS7 (as of
2026-08-29 the npm dist-tag `latest` points at 7.0.2, so an unpinned spec
installs TypeScript 7). When such a spec cannot be resolved, nothing is
installed *and* no lockfile entry exists, the scan reports an explicit
**undetermined** state instead of guessing:

```
  typescript latest → undetermined: dist-tag spec and no installed typescript; run npm install for a definite answer
```

No conflict is ever invented from an undetermined state — it exits 0, in the
same posture as the peer-scan "not run" note, and reports `status:
"undetermined"` rather than `"clean"` so a machine consumer cannot mistake it
for a green light. Pass **`--strict-undetermined`** to invert that trade-off and
treat an unprovable version as TypeScript 7, which fails the build instead of
passing it. Prerelease installed versions are compared with `includePrerelease`.
Empty or malformed installed manifests, and malformed or ambiguous lockfiles
(two different typescript versions in the tree), fall back to the next source
down and never throw.

## Covered dependencies

25 packages, each entry carrying `reason`, `fix`, `ts7Status`
(`none` | `partial` | `supported`), an optional `ts7Ready` range, a `source` URL
and a `checkedAt` date. **As of 2026-12-05 not one of them ships a stable
bounded typescript peer range that admits 7.x**: TypeScript 7.0 lacked a
Compiler API, and while TypeScript 7.1 RC (`7.1.1-rc`) restores modular
`typescript/sync`, `typescript/async`, `typescript/fs`, and `typescript/ast`
APIs plus `contentMappers`, tools are still integrating (`typescript-eslint`
8.73.0 added an experimental TS 7.1 IPC backend while 8.74.0 still peers
`>=4.8.4 <6.1.0`; Vue's `@vue/content-mapper` is in alpha for `>=7.1.0-beta`
while `vue-tsc` 3.4.0 remains Volar/Compiler-API based). Every curated entry
truthfully reads `ts7Status: "none"` — no invented version numbers. When the
ecosystem ships stable releases, `db --check` proposes the exact release, and
repos on that release start seeing green notices instead of conflicts.

| Package | TS7 status (checked 2026-12-05) |
|---------|--------------------------------|
| `@vue/language-tools`, `volar`, `@volar/typescript`, `vue-tsc` | none (`@vue/content-mapper` alpha targets TS 7.1+) |
| `@astrojs/language-server`, `@astrojs/check` | none |
| `svelte-language-server`, `svelte-check` | none |
| `@angular/compiler-cli` | none |
| `@mdx-js/mdx` | none |
| `ts-node`, `ts-morph` | none |
| `typescript-eslint`, `@typescript-eslint/parser`, `@typescript-eslint/typescript-estree` | none (8.73+ adds experimental IPC backend; 8.74.0 peer range still excludes 7.x) |
| `ts-loader`, `fork-ts-checker-webpack-plugin` | none |
| `rollup-plugin-typescript2`, `@rollup/plugin-typescript` | none |
| `ts-jest` | none |
| `@microsoft/api-extractor`, `typedoc`, `dts-bundle-generator`, `tsd` | none |
| `tsup` | none (declaration step crashes on 7.0) |

Extend via `src/db.json`, `--db`, or `.ts7guardrc.json` — custom entries may
carry the same `ts7Ready` / `ts7Status` / `source` / `checkedAt` fields.

## Config file (`.ts7guardrc.json`)

```json
{
  "ignore": ["ts-node"],
  "mode": "warn",
  "db": { "my-internal-tool": { "reason": "wraps ts.createProgram", "fix": "pin typescript to ^6.x" } }
}
```

## Limitations

- Scans `package.json`, lockfiles, `node_modules/*/package.json`, and `tsconfig.json` only. It does not parse `.ts` source files or execute `tsc` during normal scans, so behavioral edge cases (like `strict` errors or `emitDecoratorMetadata` parity) are surfaced as advisories rather than pass/fail conflicts.
- `contentMappers` checks config presence and target compatibility; it does not resolve or run external content-mapper binaries during a scan.
- Bare-specifier `extends` (e.g. `tsconfig` presets inside `node_modules`) are noted as unresolved rather than loaded from disk, keeping the scanner deterministic when `node_modules` is absent.

## Develop / test

```bash
npm install
npm run build    # bundle src/action.js -> dist/action.js (esbuild; inlines semver + db.json)
npm test         # 262 checks: core, tsconfig engine (7.0 + 7.1 contentMappers/es2026), readiness/shim/alias, installed-tree peer scan, effective-TS resolution, db --check, report, SARIF, CLI (in-process + spawned), Action, bundled dist
npm run probe:tsc # every removed-option + es2026 rule against real TypeScript 6.0.3 and 7.1.1-rc (installs both)
```

The Action runs from the committed self-contained bundle `dist/action.js`, so
**re-run `npm run build` and commit `dist/` before tagging a release** (CI enforces this).

`npm run validate:action` runs `@action-validator/cli` over `action.yml`, but
does not let it veto the runtime. That package last published 0.6.0 on
2024-02-23 and compiles its schema into a wasm blob, so its `runs.using` enum
stops at `node20` and cannot be pointed at a newer copy. The wrapper in
`scripts/validate-action.js` re-validates the file with the runtime swapped for
one the schema accepts: if that clears every error, the runtime string was the
only objection. Any other error still fails.

## License

MIT
