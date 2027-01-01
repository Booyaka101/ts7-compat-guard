<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/banner-light.svg" />
  <img alt="ts7-compat-guard: TypeScript 7 and tsgo readiness scanner" src=".github/assets/banner-light.svg" width="100%" />
</picture>

<p align="center">
  <a href="#quick-start"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/btn-1-dark.svg" /><source media="(prefers-color-scheme: light)" srcset=".github/assets/btn-1-light.svg" /><img alt="Quick Start" src=".github/assets/btn-1-light.svg" height="34" /></picture></a>&nbsp;&nbsp;
  <a href="https://github.com/Booyaka101/ts7-compat-guard/releases/tag/v3.7.0"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/btn-2-dark.svg" /><source media="(prefers-color-scheme: light)" srcset=".github/assets/btn-2-light.svg" /><img alt="Release v3.7.0" src=".github/assets/btn-2-light.svg" height="34" /></picture></a>&nbsp;&nbsp;
  <a href="https://www.npmjs.com/package/ts7-compat-guard"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/btn-3-dark.svg" /><source media="(prefers-color-scheme: light)" srcset=".github/assets/btn-3-light.svg" /><img alt="npm Package" src=".github/assets/btn-3-light.svg" height="34" /></picture></a>
</p>

<p align="center">
  <a href="https://github.com/Booyaka101/ts7-compat-guard/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Booyaka101/ts7-compat-guard?style=flat-square&label=release&labelColor=181816&color=c24d2c" /></a>
  <a href="https://github.com/Booyaka101/ts7-compat-guard/actions/workflows/ci.yml"><img alt="CI status" src="https://img.shields.io/github/actions/workflow/status/Booyaka101/ts7-compat-guard/ci.yml?branch=main&style=flat-square&label=ci&labelColor=181816&color=1f6f4a" /></a>
  <a href="https://www.npmjs.com/package/ts7-compat-guard"><img alt="npm version" src="https://img.shields.io/npm/v/ts7-compat-guard?style=flat-square&label=npm&labelColor=181816&color=c24d2c" /></a>
  <img alt="Node >=18" src="https://img.shields.io/badge/node-%3E%3D18-5c5a54?style=flat-square&labelColor=181816" />
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/github/license/Booyaka101/ts7-compat-guard?style=flat-square&label=license&labelColor=181816&color=5c5a54" /></a>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a>&nbsp;&middot;&nbsp;<a href="#pipeline">Pipeline</a>&nbsp;&middot;&nbsp;<a href="#tsconfig-fix-preview">Fix Preview</a>&nbsp;&middot;&nbsp;<a href="#telemetry">Telemetry</a>&nbsp;&middot;&nbsp;<a href="#reference">Reference</a>
</p>

**TypeScript 7 (7.0 & 7.1) / tsgo readiness scanner.** Tells you what in your repo will break when you move to the native Go compiler, **before** it breaks your build, from `package.json`, lockfiles, `node_modules/*/package.json`, and `tsconfig.json` alone.

TypeScript 7.0 shipped GA on **2026-07-08** (the native Go rewrite, "tsgo", ~10x faster, without a programmatic Compiler API). TypeScript 7.1 GA (`7.1.2`, **2026-12-17**) restores modular Compiler APIs (`typescript/sync`, `typescript/async`, `typescript/fs`, `typescript/ast`), introduces native `contentMappers` (requiring `tsc --runExternalCode`), adds `--disableDynamicImportExtensionRewriting`, and stabilizes `--target es2026`. `ts7-compat-guard` runs completely offline during normal scans, never parses `.ts` source files, and ships as an **`npx` CLI**, a **fail-the-build GitHub Action**, and **SARIF 2.1.0** output. The only command that touches the network is the opt-in `db --check`.

Since **v3**, the database is a **dated readiness ledger**, not a name blacklist: each entry can carry `ts7Ready` (the release range that actually supports TS7), so repos whose tools have caught up get a green **notice** instead of a stale conflict. Both documented [`@typescript/typescript6`](https://www.npmjs.com/package/@typescript/typescript6) shim layouts are first-class and downgrade Compiler-API conflicts to warnings (removed tsconfig options are never downgraded).

Sources: [Announcing TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/) &middot; [Announcing TypeScript 7.1 Beta](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/) &middot; [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) &middot; [TypeScript-Go decorators discussion #741](https://github.com/microsoft/typescript-go/discussions/741)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/demo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/demo-light.svg" />
  <img alt="ts7-compat-guard terminal demo" src=".github/assets/demo-light.svg" width="100%" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/divider-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/divider-light.svg" />
  <img alt="" src=".github/assets/divider-light.svg" width="100%" />
</picture>

## Quick Start

```bash
# scan ./package.json + ./tsconfig.json
npx ts7-compat-guard

# scan a specific directory, machine-readable output
npx ts7-compat-guard --dir ./apps/web --json

# whole monorepo (every package.json + tsconfig under --dir)
npx ts7-compat-guard --recursive

# emit SARIF 2.1.0 for GitHub code scanning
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

### GitHub Action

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

Only `conflict`-severity findings (something that will break under TS7) fail a `--mode fail` run. Warnings ("will break when you upgrade"), notices, and advisories never fail the build.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/divider-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/divider-light.svg" />
  <img alt="" src=".github/assets/divider-light.svg" width="100%" />
</picture>

## Pipeline

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/pipeline-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/pipeline-light.svg" />
  <img alt="ts7-compat-guard five-stage pipeline" src=".github/assets/pipeline-light.svg" width="100%" />
</picture>

| Pillar | Source | Severity |
| --- | --- | --- |
| **Effective TypeScript version** (v3.2): what will actually resolve, not what is declared | installed `node_modules/typescript` -> lockfile -> override pin -> declared range | drives every severity below; `undetermined` when none of the four can answer |
| **Compiler-API dependencies**: 25 packages that embed the removed programmatic API | `package.json` + installed versions | `conflict` on TS7; `warning` on TS6/shim/partial; `notice` when installed version satisfies `ts7Ready` |
| **Installed-tree peer scan** (v3.1): every installed package whose **bounded** `peerDependencies.typescript` range excludes the target TS (default `7.1.2`) | `node_modules/**/package.json` (scoped, nested, pnpm `.pnpm` store) | `warning` (never fails); `conflict` with `--strict-peers` |
| **TS6 API shim**: `@typescript/typescript6`, both documented layouts | `package.json` | advisory line; downgrades Compiler-API conflicts to `warning` |
| **Removed & 7.1-gated tsconfig options**: 20 removed options + `references.prepend`, plus `contentMappers`, `es2026`, and `disableDynamicImportExtensionRewriting` before 7.1, with exact line numbers | `tsconfig.json` | `conflict` on TS7 (or 5.5+ / `<7.1` where `tsc` already rejects); `warning` on `<7.0` for 7.0-only removals and `contentMappers` |
| **Behavioural advisories**: `strict` default, `emitDecoratorMetadata`, `ignoreDeprecations`, `types`, `contentMappers` (`--runExternalCode`) | `tsconfig.json` (+ dep context) | `advisory` (never fails) |

Two areas still bite hardest on upgrade:

1. **Legacy Compiler-API tools.** Every tool that embeds the pre-7.0 monolithic Compiler API (Vue/Volar, `vue-tsc`, Astro, Svelte, Angular template checking, `ts-node`, `ts-morph`, `typescript-eslint`, `ts-jest`, `typedoc`, `tsup`) fails on 7.0 and needs a TS 7.1+ migration (e.g. `@vue/content-mapper` for `vue-tsc`, or updated releases targeting `typescript/sync` and `typescript/async`).
2. **`tsconfig.json` compatibility.** Options removed in 7.0 (`baseUrl`, `target: es5`, legacy `module` / `moduleResolution`, `esModuleInterop: false`, and more) are hard errors, `strict` is on by default, and 7.1 features (`contentMappers`, `target`/`lib: "es2026"`, `disableDynamicImportExtensionRewriting`) break when targeting 7.0.x or fail on CLI `tsc` without `--runExternalCode`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/divider-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/divider-light.svg" />
  <img alt="" src=".github/assets/divider-light.svg" width="100%" />
</picture>

## Tsconfig Fix Preview

`npx ts7-compat-guard --fix-tsconfig` removes deprecated `compilerOptions.baseUrl` and rebases `compilerOptions.paths` entries relative to `tsconfig.json` using span-level JSONC edits so comments, formatting, trailing commas, and UTF-8 BOMs stay intact. Before writing (or printing a preview with `--dry-run`), a closed-loop gate re-parses the rewritten JSONC and proves every rebased path resolves identically without changing unrelated fields.

```diff
 {
   "compilerOptions": {
     // keep existing comments and trailing commas intact
-    "baseUrl": ".",
     "paths": {
-      "@/*": ["src/*"],
+      "@/*": ["./src/*"],
     }
   }
 }
```

Unsafe cases (duplicate keys, inherited `paths` with local `baseUrl`, or non-string `baseUrl`) are rejected without touching disk.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/divider-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/divider-light.svg" />
  <img alt="" src=".github/assets/divider-light.svg" width="100%" />
</picture>

## Telemetry

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/metrics-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/metrics-light.svg" />
  <img alt="ts7-compat-guard measured telemetry" src=".github/assets/metrics-light.svg" width="100%" />
</picture>

A rule written from a spec is a hypothesis, so the installed-tree peer scan was measured before shipping (2026-08-11) across 17 real public TypeScript repos (15 installs succeeded; `zod` and `typeorm` failed on `workspace:` protocol / install errors).

| Metric | Value |
| --- | --- |
| Repos hit | **9 / 15 (60%)** |
| Packages flagged / inspected | **79 / 12,263 (0.64%)** |
| ...of packages declaring a typescript peer at all | 79 / 134 (59%) |
| Unique flagged `name@version` | 26 |
| Manifests skipped (malformed) | 0 |

The 0.64% package-level rate is why the peer scan ships as a default-on **warning**: it is a real signal, not noise. Every sampled hit (8 of 8) matched its published registry manifest verbatim.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/divider-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/divider-light.svg" />
  <img alt="" src=".github/assets/divider-light.svg" width="100%" />
</picture>

## Reference

<details><summary><strong>CLI options &amp; exit codes</strong></summary>

| Flag | Default | Meaning |
| --- | --- | --- |
| `--dir <path>` | `.` (cwd) | Directory containing `package.json` / `tsconfig.json` |
| `--recursive`, `-r` | off | Scan every package under `--dir` (skips `node_modules`, build output, dotfolders) |
| `--json` | off | Emit a JSON report |
| `--sarif` | off | Emit SARIF 2.1.0 to stdout |
| `--sarif-file <p>` | | Write SARIF 2.1.0 to a file |
| `--mode fail\|warn` | `fail` | `fail` -> exit 1 on a build-breaking conflict; `warn` -> always exit 0 |
| `--ignore <list>` | | Comma-separated package names to exclude from conflicts |
| `--db <path>` | | JSON of extra `{ "pkg": { "reason", "fix" } }` entries to merge |
| `--target-ts <v>` | `7.1.2` | Exact TypeScript version for the installed-tree peer scan and target-specific tsconfig checks (`contentMappers`, `es2026`, `disableDynamicImportExtensionRewriting`) |
| `--strict-peers` | off | Promote installed-tree peer findings from `warning` to `conflict` (they then fail `--mode fail`) |
| `--strict-undetermined` | off | Treat an undetermined TypeScript version (unresolvable spec, nothing installed, no lockfile entry) as TypeScript 7, so Compiler-API conflicts and removed tsconfig options fail instead of passing |
| `--no-peers` | | Skip the installed-tree peer scan |
| `--no-tsconfig` | | Skip tsconfig.json analysis (dependencies only) |
| `--no-config` | | Do not read `.ts7guardrc.json` |
| `--fix-tsconfig` | off | Safely remove `baseUrl` and rebase `paths` while preserving JSONC comments (verified by closed-loop re-scan) |
| `--dry-run` | off | Preview `--fix-tsconfig` changes without writing to disk |
| `--probe` | off | Opt-in zero-emit native TS 7.x delta probe (`typescript/sync`, `tsgo`, or TS 7 `tsc`) |
| `--probe-bin <path>` | | Explicit compiler binary for `--probe` |
| `--probe-baseline <path>` | | Explicit pre-7 baseline `tsc` binary for differential delta diagnostics |
| `-h, --help` / `-v, --version` | | Help / version |

### Exit codes

| Code | When |
| --- | --- |
| `0` | No build-breaking conflicts (or `--mode warn`). Warnings, notices, advisories, and installed-tree peer findings (without `--strict-peers`) do **not** fail. |
| `1` | A Compiler-API dependency (not TS7-ready, no shim), or a removed tsconfig option on TS7, or a 7.1-only tsconfig option (`contentMappers`, `es2026`, `disableDynamicImportExtensionRewriting`) before 7.1, or an option TypeScript 5.5 already removed on 5.5 or later, or an installed-tree peer finding under `--strict-peers`, or an undetermined version under `--strict-undetermined` (`--mode fail`). |
| `2` | Usage / runtime error (e.g. no `package.json`, invalid `--target-ts`). |

> **Breaking change in v3:** a repo whose flagged dependencies satisfy their `ts7Ready` range, or which has the `@typescript/typescript6` shim installed, now exits **0** where v2 exited 1. Removed tsconfig options still exit 1.

</details>

<details><summary><strong>Scan output examples (standard, TS6 shim, peer tree, lockfile, contentMappers)</strong></summary>

### Standard conflict & advisory output

```text
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^7.0.2 -> TypeScript 7.0 detected (via devDependencies)

  [dependencies]
  CONFLICT: typescript-eslint - reads types via the TypeScript Compiler API, which TS 7.0 does not export until 7.1
    Fix: Run typescript-eslint against @typescript/typescript6 side-by-side, or pin typescript to ^6.x

  [tsconfig.json]
  CONFLICT: baseUrl - baseUrl removed (tsconfig.json:6)
    Reason: `baseUrl` is removed in TypeScript 7.0; path mapping is now resolved relative to the tsconfig.json location.
    Fix: Delete `baseUrl` and rewrite `paths` entries relative to the config file (e.g. `"@/*": ["./src/*"]`).

  [advisories]  (behavioural risks - do not fail the build)
  ADVISORY: emitDecoratorMetadata support on tsgo is unconfirmed (tsconfig.json:9)
    You rely on `emitDecoratorMetadata` ... Detected in your dependencies: @nestjs/core.
    Fix: Verify your DI/ORM works against the native compiler before upgrading; keep typescript on 6.x for that build.

  2 conflict(s) · 1 advisory(ies) - type-checking/builds will break under TypeScript 7.0.
```

### Side-by-side TS6 shim layout (v3)

A repo following the [7.0 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) alias layout exits 0:

```text
=== TypeScript 7.0 / tsgo Readiness ===
  typescript npm:@typescript/typescript6@^6.0.2 -> TS6 API shim (@typescript/typescript6) - Compiler-API consumers resolve the TypeScript 6 API (via devDependencies)
  TypeScript 7.0 detected via "@typescript/native": npm:typescript@^7.0.2
  ✓ TS6 API shim present (@typescript/typescript6, aliased) - Compiler-API conflicts downgraded to warnings
    see https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/

  [dependencies]
  WARNING: ts-morph - Built entirely on the TypeScript Compiler API (downgraded: TS6 API shim present)
    Fix: Wait for ts-morph TypeScript 7.1 support or pin typescript to ^6.x

  1 warning(s) - the TS6 API shim keeps Compiler-API tools working; nothing is build-breaking.
```

When a dependency entry carries a `ts7Ready` range satisfied by the installed version, it emits a green notice instead of a conflict (hypothetical example, as no entry has a `ts7Ready` range yet):

```text
  [dependencies]
  NOTICE: typescript-eslint 9.0.0 - TS7 supported since 9.0.0 (source: https://github.com/typescript-eslint/typescript-eslint/releases, checked 2026-09-27)

  1 notice(s) - all flagged dependencies have TypeScript 7 support.
```

### Installed-tree peer scan (v3.1)

Transitive deps on `typescript ^6.2.0` that declare bounded peer ranges excluding TS7:

```text
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^6.2.0 -> TypeScript 6.x (pre-7.0) (via devDependencies)

  [installed tree]  (target: typescript 7.0.2)
  WARNING: @typescript-eslint/parser 8.67.0 - declares peerDependencies.typescript ">=4.8.4 <6.1.0", which excludes 7.0.2
  WARNING: svelte-check 4.7.5 - declares peerDependencies.typescript "^5.0.0 || ^6.0.0", which excludes 7.0.2

  2 warning(s) - these will not resolve against TypeScript 7.
```

Exit `0` by default (warnings, not runtime crashes). Add `--strict-peers` to promote them to `conflict`s and exit `1`.

### Effective TypeScript version (v3.2)

For `"typescript": "latest"` (as of 2026-08-29 `latest` points at **7.0.2**), the guard checks `node_modules` first, then the lockfile:

```text
=== TypeScript 7.0 / tsgo Readiness ===
  typescript latest -> TypeScript 7.0.2 detected (installed, via devDependencies)

  [dependencies]
  CONFLICT: typescript-eslint - typescript-eslint reads types via the TypeScript Compiler API, ...
    Fix: Run typescript-eslint against @typescript/typescript6 side-by-side, or pin typescript to ^6.x

  1 conflict(s) - type-checking/builds will break under TypeScript 7.0.
```

Delete `node_modules` and the lockfile still answers it:

```text
  typescript latest -> TypeScript 7.0.2 detected (locked in package-lock.json, via devDependencies)
```

Remove the lockfile too and the repo is honestly `undetermined` (exit `0`, `status: "undetermined"`), or pass `--strict-undetermined` to fail instead:

```text
  typescript latest -> undetermined: dist-tag spec and no installed typescript; run npm install for a definite answer
    --strict-undetermined: treated as TypeScript 7.0, so conflicts fail the build
```

### Vue 3.5+ `contentMappers` migration (v3.5)

Against TypeScript 7.0.2 (`--target-ts 7.0.2`, exit 1):

```text
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^7.1.1-rc -> TypeScript 7.1 detected (via devDependencies)

  [installed tree]  not run - no node_modules found; run npm install for full coverage

  [tsconfig.json]  (target: typescript 7.0.2)
  CONFLICT: contentMappers - contentMappers requires TypeScript 7.1+ (tsconfig.json:8)
    Reason: `contentMappers` requires TypeScript 7.1+ (with `tsc --runExternalCode`); TypeScript 7.0 ignores top-level `contentMappers` and rejects `--runExternalCode`.
    Fix: Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.2`) and run `tsc --noEmit --runExternalCode`, or keep your framework checker until you upgrade.

  1 conflict(s) - type-checking/builds will break under TypeScript 7.
```

Against TypeScript 7.1 GA (`--target-ts 7.1.2`, exit 0):

```text
=== TypeScript 7.0 / tsgo Readiness ===
  typescript ^7.1.1-rc -> TypeScript 7.1 detected (via devDependencies)

  [installed tree]  not run - no node_modules found; run npm install for full coverage

  [advisories]  (behavioural risks - do not fail the build)
  ADVISORY: contentMappers requires --runExternalCode on the tsc CLI (tsconfig.json:8)
    TypeScript 7.1 CLI `tsc` rejects or ignores `contentMappers` unless invoked with `--runExternalCode` (`tsc --noEmit --runExternalCode`), because content mappers execute external code (TS18068). Editors use workspace trust instead.
    Fix: Invoke `tsc --noEmit --runExternalCode` in package scripts and CI when using `contentMappers`.

  1 advisory(ies) - no build-breaking issues; review advisories before upgrading.
```

</details>

<details><summary><strong>The TS6 API shim, peer scan internals &amp; detection order</strong></summary>

### The TS6 API shim (`@typescript/typescript6`)

TypeScript 7.0 ships without a programmatic API (deferred to 7.1). The [announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) documents `@typescript/typescript6`, which re-exports the TypeScript 6 API (and a `tsc6` binary) so Compiler-API tools keep working. v3 recognises both documented layouts:

```jsonc
// Layout A: plain dependency
{ "devDependencies": {
    "typescript": "^7.0.2",
    "@typescript/typescript6": "^6.0.2"
} }

// Layout B: the announcement's alias layout (`tsc` is 7.0, the API is 6.0)
{ "devDependencies": {
    "typescript": "npm:@typescript/typescript6@^6.0.2",
    "@typescript/native": "npm:typescript@^7.0.2"
} }
```

With either layout present, the scan prints `TS6 API shim present`, downgrades every Compiler-API dependency conflict to a warning, and exits 0. Removed-tsconfig-option conflicts are **not** downgraded. In layout B the guard resolves the alias targets, reporting TS 7.0 as installed via the `npm:typescript@^7` alias and the `typescript` key as the TS6 API half.

### Installed-tree peer scan rules (v3.1)

Enumerates every `node_modules/<pkg>/package.json` (scoped packages, depth-bounded nested `node_modules`, and pnpm's `.pnpm` store with realpath deduplication) and reports bounded `peerDependencies.typescript` ranges excluding `--target-ts` (default `7.1.2`):

- `>=4.8.4 <6.1.0` (bounded, excludes 7.0.2) -> finding. Verified: `@typescript-eslint/parser@8.67.0` (2026-08-11).
- `^5.0.0 || ^6.0.0` (bounded compound, excludes 7.0.2) -> finding. Verified: `svelte-check@4.7.5` (2026-08-11).
- `*`, `>=4.8.4` (unbounded) -> silent, always.
- `peerDependenciesMeta.typescript.optional: true` -> marked "optional peer, lower confidence".

`typescript` itself and `@typescript/typescript6` are excluded. Malformed manifests are skipped and counted (`peerScan.skipped` in `--json`). A repo with no `node_modules` prints `not run - no node_modules found; run npm install for full coverage`.

Measured corpus (2026-08-11): hono, ky, got, execa, chalk, fastify, axios, node-fetch, winston, class-validator, immer, zustand, nest, class-transformer, undici (15 succeeded; `zod` and `typeorm` did not install). Findings were dominated by the `@typescript-eslint/*` family (`>=4.8.4 <6.1.0`) plus `@hono/eslint-config` (`^5.0.0 || ^6.0.0`), including transitive packages not in the 25-name curated ledger (`project-service`, `tsconfig-utils`, `eslint-plugin`, `utils`).

### Detection order

1. Resolve the effective `typescript` version: **installed -> lockfile -> override pin -> declared range**.
   - `node_modules/typescript/package.json` (package dir first, then repo root for hoisted monorepos; pnpm symlinks resolve on read; aliased shims whose `name` is not `typescript` never count).
   - Committed lockfile: `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`, or `yarn.lock`.
   - Top-level `overrides` / `resolutions` / `pnpm.overrides` pin, else declared range floor.
   - `npm:` alias targets are resolved the same way; workspace packages without `typescript` inherit the root spec. TS7 is flagged at `>= 7.0.0`.
2. Cross-reference dependencies against `src/db.json` using installed version when present, else minimum of declared range.
3. Satisfies `ts7Ready` -> **notice**; `ts7Status: "partial"` -> **warning**; otherwise **conflict** on TS7 (downgraded to **warning** with TS6 shim) or **warning** on TS6.
4. Scan installed tree for bounded `peerDependencies.typescript` exclusions (default `7.1.2`) -> **warning** (`conflict` with `--strict-peers`). Already-reported curated entries are not repeated.
5. Read `tsconfig.json` (JSONC + relative `extends`); flag removed options, `contentMappers` / `es2026` target mismatches, and derive advisories. Removed options are never downgraded by the shim.

Non-semver specs (`latest`, `*`, git/file URLs, `workspace:`, `catalog:`) resolve from the installed tree or lockfile. When nothing can prove the version, the scan reports `status: "undetermined"` and exits `0` (invert with `--strict-undetermined`). Prerelease installed versions are compared with `includePrerelease`. Ambiguous or malformed lockfiles fall back to the next source down without throwing.

</details>

<details><summary><strong>tsconfig rules, 7.1 options, --probe &amp; db --check</strong></summary>

### Removed tsconfig options

Each reported with its exact line (`conflict` on TS7 / `warning` on TS6):

`target: es5`/`es3` &middot; `downlevelIteration` &middot; `module: amd`/`umd`/`system`/`none` &middot; `moduleResolution: node`/`node10`/`classic` &middot; `baseUrl` &middot; `esModuleInterop: false` &middot; `allowSyntheticDefaultImports: false` &middot; `alwaysStrict: false` &middot; `outFile` &middot; `out` &middot; `importsNotUsedAsValues` &middot; `preserveValueImports` &middot; `keyofStringsOnly` &middot; `noImplicitUseStrict` &middot; `noStrictGenericChecks` &middot; `charset` &middot; `suppressExcessPropertyErrors` &middot; `suppressImplicitAnyIndexErrors` &middot; `references[].prepend`

`target: es3` and everything from `out` onwards were already removed in TypeScript 5.5, so TypeScript 6 rejects them too (`conflict`, not `warning`), except flags set to `false` (or `importsNotUsedAsValues: "remove"`), which 6.x still accepts. `prepend` is rejected by 5.5 through 6.x, while 7.0 accepts and ignores it (`warning`).

`scripts/tsc-probe.js` (`npm run probe:tsc`) verifies every rule against real TypeScript 6 (`6.0.3`) and TypeScript 7 (`7.1.2` by default, or `7.0.2`), failing if the guard's severity ever disagrees with `tsc`.

JSONC (comments + trailing commas) is parsed correctly, and relative `extends` chains are followed so inherited options and `contentMappers` are caught.

### TypeScript 7.1 options (`contentMappers`, `es2026`, and `disableDynamicImportExtensionRewriting`)

- **`contentMappers`**: top-level array preserved across relative `extends` chains. Targeting `7.0.x` emits a `conflict`; targeting `< 7.0` emits a `warning`; targeting `7.1+` (`7.1.0-beta.*`, `7.1.1-rc`, `7.1.2`) emits an **advisory** noting that CLI `tsc` requires `--runExternalCode` (`TS18068`).
- **`target: "es2026"` / `lib: ["es2026"]`**: valid on `7.1+` (zero findings), `conflict` when targeting `7.0.x` or `6.x` (`TS6046`), `warning` when version is unknown.
- **`disableDynamicImportExtensionRewriting`**: valid on `7.1+` (zero findings), `conflict` when targeting `7.0.x` or `6.x` (unknown compiler option), `warning` when version is unknown.

### Advisories (never fail the build)

- **`strict` is now default-on**: omitting it turns on every strict check at once.
- **`emitDecoratorMetadata`**: design-time metadata emit on the native compiler is [unresolved upstream](https://github.com/microsoft/typescript-go/discussions/741); verify NestJS/TypeORM/Angular/class-transformer before upgrading.
- **`ignoreDeprecations`**: the 6.x escape hatch stops working; the options it hid are removed outright.
- **`contentMappers` on 7.1+**: CLI `tsc` rejects or skips content mappers unless invoked with `--runExternalCode`.

### Opt-in native `tsgo` delta probe (`--probe`)

`--probe` (opt-in; never runs during a normal offline scan) discovers `typescript/sync`, a `tsgo` binary, or a TypeScript 7.x `tsc` binary (or `--probe-bin <path>`) and runs `--noEmit`. When a pre-7 baseline `tsc` is installed (or supplied via `--probe-baseline <path>`), it computes differential delta diagnostics so only new TypeScript 7.x errors are flagged. When no native TypeScript 7 compiler is installed, it falls back gracefully with an installation message.

### `db --check` (keeping the ledger honest)

```bash
npx ts7-compat-guard db --check           # against registry.npmjs.org (no auth)
npx ts7-compat-guard db --check --json    # machine-readable proposed patch
```

Fetches each db package's npm registry document, walks versions oldest-to-newest, and finds the earliest **stable** release whose **bounded** `peerDependencies.typescript` range widens to admit TypeScript 7.x. Prints a proposed `db.json` patch without writing to disk.

Measured 2026-07-29, 7 of the 25 covered packages declare unbounded peer ranges that trivially admit `7.0.2` while being known-broken (`ts-loader` `*`, `ts-node` `>=2.7`, `tsup` `>=4.5.0`, `@rollup/plugin-typescript`, `rollup-plugin-typescript2`, `fork-ts-checker-webpack-plugin`, `vue-tsc`). Those report `unknown - manual check`, never `supported`. If the bundled ledger's `generatedAt` is older than 60 days, a scan prints a non-failing staleness note.

</details>

<details><summary><strong>Covered dependencies (25 packages)</strong></summary>

25 packages, each carrying `reason`, `fix`, `ts7Status` (`none` | `partial` | `supported`), optional `ts7Ready` range, `source` URL, and `checkedAt` date. **As of 2027-01-01, `svelte-check` (`>=4.8.0`) is the only entry whose stable bounded typescript peer range admits 7.x** (`^5.0.0 || ^6.0.0 || ^7.1.0`, experimental TS 7.1 content mapper support; 7.0.x remains excluded). `ts-loader` v10 (`10.0.1`) declares `>=7.1.2 || >=7.2.0-0` (unbounded above, so kept without `ts7Ready` pending manual check), and `typescript-eslint` `8.79.0` still peers `>=4.8.4 <6.1.0`.

| Package | TS7 status (checked 2027-01-01) |
| --- | --- |
| `@vue/language-tools`, `volar`, `@volar/typescript`, `vue-tsc` | none (`@vue/content-mapper` alpha targets TS 7.1+) |
| `@astrojs/language-server`, `@astrojs/check` | none |
| `svelte-language-server` | none |
| `svelte-check` | supported (`>=4.8.0`, peer `^5.0.0 \|\| ^6.0.0 \|\| ^7.1.0`, experimental TS 7.1 content mapper) |
| `@angular/compiler-cli` | none |
| `@mdx-js/mdx` | none |
| `ts-node`, `ts-morph` | none |
| `typescript-eslint`, `@typescript-eslint/parser`, `@typescript-eslint/typescript-estree` | none (8.73+ adds experimental IPC backend; 8.79.0 peer range still excludes 7.x) |
| `ts-loader` | none (v10.0.1 targets `>=7.1.2 \|\| >=7.2.0-0`; unbounded upper peer, manual check) |
| `fork-ts-checker-webpack-plugin` | none |
| `rollup-plugin-typescript2`, `@rollup/plugin-typescript` | none |
| `ts-jest` | none |
| `@microsoft/api-extractor`, `typedoc`, `dts-bundle-generator`, `tsd` | none |
| `tsup` | none (declaration step crashes on 7.0) |

Extend via `src/db.json`, `--db`, or `.ts7guardrc.json`. Custom entries may carry `ts7Ready`, `ts7Status`, `source`, and `checkedAt`.

</details>

<details><summary><strong>GitHub Action inputs, outputs &amp; runner requirements</strong></summary>

**Inputs:** `package-dir`, `mode`, `recursive`, `ignore`, `sarif-file`, `config`, `target-ts`, `strict-peers`, `strict-undetermined`, `peers`, `probe`, `probe-bin`, `probe-baseline`.

**Outputs:** `ts7`, `ts-version`, `ts-source`, `conflict-count`, `tsconfig-count`, `advisory-count`, `notice-count`, `peer-count`, `undetermined-count`, `shim-detected`, `status`, `probe-status`, `probe-added-count`, `probe-resolved-count`, `json`.

`ts-version` / `ts-source` let a later step branch on what the guard resolved (`node_modules`, `lockfile`, `override`, or `declared`). Conflicts surface as GitHub **error annotations** pointing at exact `tsconfig.json` lines, with warnings on TS 6, non-failing notices for advisories, and a job-summary line.

### Runner requirements

`action.yml` declares `runs.using: node24`. GitHub removes Node 20 from Actions runners on **2026-09-23**; runners defaulted to Node 24 on 2026-06-16. Two runner setups cannot run Node 24:

- **macOS 13.4 and older** (including unpatched `macos-13`). Node 24 requires macOS >= 13.5 (`macos-14` and later are fine).
- **ARM32 self-hosted runners** (`linux/arm`, armv7l). No `linux-armv7l` Node 24 build is published. ARM64 is unaffected.

On either setup, `ts7-compat-guard@v3.2.0` still declares `node20`, only until 2026-09-23.

</details>

<details><summary><strong>Config file (.ts7guardrc.json), limitations &amp; develop/test</strong></summary>

### Config file (`.ts7guardrc.json`)

```json
{
  "ignore": ["ts-node"],
  "mode": "warn",
  "db": { "my-internal-tool": { "reason": "wraps ts.createProgram", "fix": "pin typescript to ^6.x" } }
}
```

### Limitations

- Scans `package.json`, lockfiles, `node_modules/*/package.json`, and `tsconfig.json` only. Does not parse `.ts` source files or execute `tsc` during normal scans, so behavioral edge cases (`strict`, `emitDecoratorMetadata`) surface as advisories.
- `contentMappers` checks config presence and target compatibility; it does not resolve or run external content-mapper binaries during a scan.
- Bare-specifier `extends` (e.g. `tsconfig` presets inside `node_modules`) are noted as unresolved rather than loaded from disk, keeping scans deterministic when `node_modules` is absent.

### Develop / test

```bash
npm install
npm run build     # bundle src/action.js -> dist/action.js (esbuild; inlines semver + db.json)
npm test          # 279 checks: core, tsconfig (7.0 + 7.1), readiness/shim/alias, peer scan, effective-TS, db --check, report, SARIF, CLI, Action, dist, codemod, --probe
npm run probe:tsc # every removed-option, es2026, and disableDynamicImportExtensionRewriting rule against real TypeScript 6.0.3 and 7.1.2 (installs both)
```

The Action runs from the committed self-contained bundle `dist/action.js`, so **re-run `npm run build` and commit `dist/` before tagging a release** (CI enforces this).

`npm run validate:action` runs `@action-validator/cli` over `action.yml`. Because that package last published `0.6.0` on 2024-02-23 and compiles its schema into a wasm blob whose `runs.using` enum stops at `node20`, `scripts/validate-action.js` re-validates with the runtime swapped for one the schema accepts; any other error still fails.

</details>

## License

MIT
