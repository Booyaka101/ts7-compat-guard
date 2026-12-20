'use strict';

const semver = require('semver');

const TITLE = '=== TypeScript 7.0 / tsgo Readiness ===';

function majorMinorLabel(version, fallback = '7.0') {
  const p = version ? semver.coerce(version) : null;
  return p ? `${p.major}.${p.minor}` : fallback;
}

/**
 * Overall status for a single result, across all three pillars.
 * conflict > warning > advisory > clean.
 */
function statusOf(result) {
  if (result.hasActiveConflict) return 'conflict';
  if (result.warningCount > 0) return 'warning';
  if (result.advisoryCount > 0) return 'advisory';
  if (result.noticeCount > 0) return 'notice';
  // Never report a green light for a scan that proved nothing: an unresolvable
  // TypeScript version is a coverage gap, not a clean bill of health.
  if (result.typescript && result.typescript.undetermined) return 'undetermined';
  return 'clean';
}

/** Per-entry severity with the pre-v3 fallback (ts7 → conflict, else warning). */
function depSeverity(conf, result) {
  return conf.severity || (result.ts7 ? 'conflict' : 'warning');
}

/** One finding line for the installed-tree peer scan. */
function peerText(p) {
  const label = p.severity === 'conflict' ? 'CONFLICT' : 'WARNING';
  const opt = p.optional
    ? ' (optional peer — lower confidence; an optional peer does not always block an install)'
    : '';
  return `${label}: ${p.pkg}${p.version ? ` ${p.version}` : ''} — declares peerDependencies.typescript "${p.range}", which excludes ${p.target}${opt}`;
}

const PEER_NOT_RUN =
  '[installed tree]  not run — no node_modules found; run npm install for full coverage';

/** typescript label for the recursive per-package line. */
function tsLabelOf(r) {
  const t = (r && r.typescript) || {};
  if (t.undetermined) return `${t.raw} — undetermined`;
  return t.raw || 'n/a';
}

/** One NOTICE line for a TS7-ready dependency. */
function noticeText(n) {
  const meta = [];
  if (n.source) meta.push(`source: ${n.source}`);
  if (n.checkedAt) meta.push(`checked ${n.checkedAt}`);
  const suffix = meta.length ? ` (${meta.join(', ')})` : '';
  return `NOTICE: ${n.pkg} ${n.effectiveVersion} — TS7 supported since ${n.readySince || n.ts7Ready}${suffix}`;
}

/**
 * Build the human-readable report lines from a single analysis result.
 * Returns an array of strings (no trailing newlines).
 */
function humanReport(result, opts = {}) {
  const c = makeColors(!!opts.color);
  const lines = [];

  lines.push(c.bold(TITLE));

  const ts = result.typescript || {};
  const tsRaw = ts.raw;
  const installed = ts.effectiveSource === 'node_modules';
  const fromLock = ts.effectiveSource === 'lockfile';
  const srcMeta = [];
  if (installed) srcMeta.push('installed');
  if (fromLock) srcMeta.push(`locked in ${ts.lockfile}`);
  if (ts.source && ts.source !== 'dependencies') srcMeta.push(`via ${ts.source}`);
  if (ts.inherited) srcMeta.push('inherited from the repo root');
  const srcNote = srcMeta.length ? c.dim(` (${srcMeta.join(', ')})`) : '';
  const exact = installed || fromLock;
  if (ts.shimAlias) {
    // The announcement's side-by-side layout: `typescript` aliased to the shim.
    lines.push(
      '  ' +
        c.green(`typescript ${tsRaw} → TS6 API shim (@typescript/typescript6)`) +
        c.dim(' — Compiler-API consumers resolve the TypeScript 6 API') +
        srcNote
    );
  } else if (ts.undetermined) {
    // Same posture as the peer-scan "not run" note: an unresolvable spec with
    // nothing installed and no lockfile entry is a stated coverage gap, never a
    // guess either way.
    lines.push(
      '  ' +
        c.yellow(
          `typescript ${tsRaw} → undetermined: ${ts.undetermined.reason}; run npm install for a definite answer`
        )
    );
    if (ts.assumedTs7) {
      lines.push(
        '    ' +
          c.yellow('--strict-undetermined: treated as TypeScript 7.0, so conflicts fail the build')
      );
    }
  } else if (tsRaw == null && ts.effectiveVersion == null) {
    lines.push(c.dim('  typescript: not a direct dependency'));
  } else if (ts.effectiveTs7) {
    const label = exact
      ? `TypeScript ${ts.effectiveVersion} detected`
      : `TypeScript ${majorMinorLabel(ts.effectiveVersion)} detected`;
    lines.push('  ' + c.red(`typescript ${tsRaw == null ? '(not declared)' : tsRaw} → ${label}`) + srcNote);
  } else {
    const label =
      exact && ts.effectiveVersion
        ? `TypeScript ${ts.effectiveVersion} (pre-7.0)`
        : 'TypeScript 6.x (pre-7.0)';
    lines.push('  ' + c.green(`typescript ${tsRaw == null ? '(not declared)' : tsRaw} → ${label}`) + srcNote);
  }
  if (ts.ts7Alias) {
    lines.push(
      '  ' +
        c.red(
          `TypeScript ${majorMinorLabel(ts.ts7Alias.resolved)} detected via "${ts.ts7Alias.key}": ${ts.ts7Alias.raw}` +
            (ts.ts7Alias.source === 'node_modules' ? ` (installed ${ts.ts7Alias.resolved})` : '')
        )
    );
  }
  if (result.shim && result.shim.present) {
    lines.push(
      '  ' +
        c.green(
          `✓ TS6 API shim present (@typescript/typescript6${result.shim.layout === 'alias' ? ', aliased' : ''}) — Compiler-API conflicts downgraded to warnings`
        )
    );
    lines.push('    ' + c.dim(`see ${result.shim.helpUri}`));
  }

  const tsFindings = (result.tsconfig && result.tsconfig.findings) || [];
  const risks = result.risks || [];
  const notices = result.notices || [];
  const peers = result.peerFindings || [];
  const peerScan = result.peerScan || null;
  const peerNotRun = !!(peerScan && !peerScan.disabled && !peerScan.ran);
  const probeRes = result.probe || null;
  const probeDelta = (probeRes && probeRes.ran && probeRes.deltaDiagnostics) || [];
  const nothing =
    result.conflicts.length === 0 &&
    tsFindings.length === 0 &&
    risks.length === 0 &&
    notices.length === 0 &&
    peers.length === 0 &&
    !probeRes &&
    !result.tsconfigFix;

  if (result.tsconfig && result.tsconfig.parseError) {
    lines.push('  ' + c.yellow(`tsconfig.json: could not parse (${result.tsconfig.parseError})`));
  }

  if (result.tsconfigFix) {
    appendTsconfigFix(lines, result.tsconfigFix, c);
  }

  if (nothing) {
    lines.push('');
    lines.push(
      ts.undetermined
        ? c.yellow('  ✓ No TypeScript 7.0 / tsgo readiness issues found in what could be checked.')
        : c.green('  ✓ No TypeScript 7.0 / tsgo readiness issues found.')
    );
    // Never an empty pass: an unscanned installed tree is a coverage gap, not a
    // clean result.
    if (peerNotRun) {
      lines.push('  ' + c.yellow(PEER_NOT_RUN));
    }
    appendStaleDb(lines, result, c);
    appendIgnored(lines, result, c);
    return lines;
  }

  // ---- dependencies ----
  if (result.conflicts.length > 0 || notices.length > 0) {
    lines.push('');
    lines.push(c.bold('  [dependencies]'));
    for (const conf of result.conflicts) {
      const sev = depSeverity(conf, result);
      if (sev === 'conflict') {
        lines.push('  ' + c.red(`CONFLICT: ${conf.pkg} — ${conf.reason}`));
        lines.push('    ' + c.yellow(`Fix: ${conf.fix}`));
      } else if (conf.downgradedByShim) {
        lines.push(
          '  ' +
            c.yellow(
              `WARNING: ${conf.pkg} — ${conf.reason} (downgraded: TS6 API shim present)`
            )
        );
        lines.push('    ' + c.dim(`Fix: ${conf.fix}`));
      } else if (conf.partial) {
        lines.push(
          '  ' +
            c.yellow(
              `WARNING: ${conf.pkg}${conf.effectiveVersion ? ' ' + conf.effectiveVersion : ''} — partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ''}`
            )
        );
        lines.push('    ' + c.dim(`Reason: ${conf.reason}`));
        lines.push('    ' + c.dim(`Fix: ${conf.fix}`));
      } else {
        lines.push(
          '  ' +
            c.yellow(
              `WARNING: ${conf.pkg} will break when typescript is upgraded to ^7 — plan migration now.`
            )
        );
        lines.push('    ' + c.dim(`Reason: ${conf.reason}`));
        lines.push('    ' + c.dim(`Fix: ${conf.fix}`));
      }
    }
    for (const n of notices) {
      lines.push('  ' + c.green(noticeText(n)));
    }
  }

  // ---- installed tree (generic peer pillar) ----
  if (peers.length > 0) {
    lines.push('');
    lines.push(c.bold('  [installed tree]') + c.dim(`  (target: typescript ${peerScan ? peerScan.target : ''})`));
    for (const p of peers) {
      lines.push('  ' + (p.severity === 'conflict' ? c.red(peerText(p)) : c.yellow(peerText(p))));
    }
  } else if (peerNotRun) {
    lines.push('');
    lines.push('  ' + c.yellow(PEER_NOT_RUN));
  }

  // ---- tsconfig ----
  if (tsFindings.length > 0) {
    lines.push('');
    const tsTargetNote =
      result.tsconfig && result.tsconfig.target
        ? c.dim(`  (target: typescript ${result.tsconfig.target})`)
        : '';
    lines.push(c.bold('  [tsconfig.json]') + tsTargetNote);
    for (const f of tsFindings) {
      const loc = c.dim(` (${f.file}:${f.line})`);
      if (f.severity === 'conflict') {
        lines.push('  ' + c.red(`CONFLICT: ${f.option} — ${f.title}`) + loc);
      } else {
        const note = f.warningNote !== undefined ? f.warningNote : ' (breaks on upgrade to ^7)';
        lines.push('  ' + c.yellow(`WARNING: ${f.option} — ${f.title}${note}`) + loc);
      }
      lines.push('    ' + c.dim(`Reason: ${f.reason}`));
      lines.push('    ' + c.yellow(`Fix: ${f.fix}`));
    }
  }

  // ---- advisories ----
  if (risks.length > 0) {
    lines.push('');
    lines.push(c.bold('  [advisories]') + c.dim('  (behavioural risks — do not fail the build)'));
    for (const r of risks) {
      const loc = r.file ? c.dim(` (${r.file}:${r.line})`) : '';
      lines.push('  ' + c.cyan(`ADVISORY: ${r.title}`) + loc);
      lines.push('    ' + c.dim(`${r.reason}`));
      lines.push('    ' + c.dim(`Fix: ${r.fix}`));
    }
  }

  // ---- tsgo probe ----
  if (probeRes) {
    lines.push('');
    if (!probeRes.ran) {
      lines.push(c.bold('  [tsgo probe]'));
      lines.push('  ' + c.yellow(`not run (unavailable): ${probeRes.error}`));
    } else {
      const engineLabel = probeRes.version ? `${probeRes.engine} ${probeRes.version}` : probeRes.engine;
      const modeLabel =
        probeRes.deltaMode === 'differential' && probeRes.baseline && probeRes.baseline.version
          ? `differential vs tsc ${probeRes.baseline.version}`
          : probeRes.deltaMode || 'target-only';
      lines.push(c.bold('  [tsgo probe]') + c.dim(`  (${engineLabel}, ${modeLabel})`));
      if (probeRes.error) {
        lines.push('  ' + c.yellow(`probe warning: ${probeRes.error}`));
      } else if (probeDelta.length === 0) {
        lines.push('  ' + c.green('OK: 0 new TS 7.x delta diagnostics (zero-emit check passed).'));
      } else {
        for (const d of probeDelta) {
          const loc = d.file ? `${d.file}:${d.line}:${d.column}` : 'tsconfig.json';
          const tag = d.category === 'error' ? 'CONFLICT' : 'WARNING';
          const msg = `${tag}: ${d.code} (${loc}) - ${d.message}`;
          lines.push('  ' + (d.category === 'error' ? c.red(msg) : c.yellow(msg)));
        }
      }
    }
  }

  // ---- summary ----
  lines.push('');
  const parts = [];
  if (result.activeConflictCount > 0) parts.push(`${result.activeConflictCount} conflict(s)`);
  if (result.warningCount > 0) parts.push(`${result.warningCount} warning(s)`);
  if (result.noticeCount > 0) parts.push(`${result.noticeCount} notice(s)`);
  if (result.advisoryCount > 0) parts.push(`${result.advisoryCount} advisory(ies)`);
  if (parts.length === 0) {
    lines.push(
      ts.undetermined
        ? c.yellow('  ✓ No TypeScript 7.0 / tsgo readiness issues found in what could be checked.')
        : c.green('  ✓ No TypeScript 7.0 / tsgo readiness issues found.')
    );
    appendStaleDb(lines, result, c);
    appendIgnored(lines, result, c);
    return lines;
  }
  const summary = `  ${parts.join(' · ')}`;
  const peerWarnings = peers.filter((p) => p.severity === 'warning').length;
  if (result.hasActiveConflict) {
    lines.push(c.red(summary + ' — type-checking/builds will break under TypeScript 7.'));
  } else if (peerWarnings > 0 && result.warningCount === peerWarnings) {
    lines.push(c.yellow(summary + ' — these will not resolve against TypeScript 7.'));
  } else if (result.warningCount > 0 && result.shim && result.shim.present) {
    lines.push(
      c.yellow(summary + ' — the TS6 API shim keeps Compiler-API tools working; nothing is build-breaking.')
    );
  } else if (result.warningCount > 0 && result.ts7) {
    lines.push(c.yellow(summary + ' — nothing is build-breaking yet; review the warnings.'));
  } else if (result.warningCount > 0 && ts.undetermined) {
    lines.push(
      c.yellow(
        summary +
          ' — the TypeScript version is undetermined; nothing failed, but these break once TypeScript 7 is installed.'
      )
    );
  } else if (result.warningCount > 0) {
    lines.push(
      c.yellow(summary + ' — you are on TypeScript 6.x today, so nothing is broken yet.')
    );
  } else if (result.advisoryCount > 0) {
    lines.push(c.cyan(summary + ' — no build-breaking issues; review advisories before upgrading.'));
  } else {
    lines.push(c.green(summary + ' — all flagged dependencies have TypeScript 7 support.'));
  }

  appendStaleDb(lines, result, c);
  appendIgnored(lines, result, c);
  return lines;
}

function appendTsconfigFix(lines, fix, c) {
  lines.push('');
  lines.push(c.bold('  [tsconfig fix]'));
  if (!fix.verified && fix.error) {
    lines.push('  ' + c.red(`REJECTED (${fix.path}): ${fix.error}`));
    return;
  }
  if (!fix.changed) {
    lines.push('  ' + c.dim(`unchanged (${fix.path}): ${fix.reason || 'no changes needed'}`));
    return;
  }
  const action = fix.dryRun ? 'dry-run verified' : 'fixed and verified';
  lines.push(
    '  ' +
      c.green(
        `${action} (${fix.path}): removed baseUrl "${fix.removedBaseUrl}", rebased ${fix.rebasedPaths.length} path target(s)`
      )
  );
  for (const p of fix.rebasedPaths) {
    lines.push('    ' + c.dim(`${p.alias}: "${p.from}" -> "${p.to}"`));
  }
}

function appendStaleDb(lines, result, c) {
  if (result.dbStale && result.dbStale.stale) {
    lines.push('');
    lines.push(
      c.dim(
        `  Note: readiness db generated ${result.dbStale.generatedAt} (${result.dbStale.days} days ago) — entries may be stale; refresh with \`ts7-compat-guard db --check\`.`
      )
    );
  }
}

function appendIgnored(lines, result, c) {
  if (result.ignored && result.ignored.length > 0) {
    lines.push('');
    lines.push(
      c.dim(`  Ignored (${result.ignored.length}): ${result.ignored.map((i) => i.pkg).join(', ')}`)
    );
  }
}

/**
 * Aggregate human report for a recursive/multi-package run.
 * @param {{results:Array, summary:object}} agg
 * @param {{root?:string}} [opts]
 */
function humanReportMany(agg, opts = {}) {
  const c = makeColors(!!opts.color);
  const path = require('node:path');
  const root = opts.root || process.cwd();
  const lines = [];
  lines.push(c.bold('=== TypeScript 7.0 / tsgo Readiness (recursive) ==='));
  lines.push(c.dim(`  scanned ${agg.summary.packagesScanned} package(s) under ${root}`));
  lines.push('');

  for (const r of agg.results) {
    const rel = toPosix(path.relative(root, r.dir)) || '.';
    if (r.error) {
      lines.push('  ' + c.red(`✗ ${rel}: ${r.error}`));
      continue;
    }
    const tsFindings = (r.tsconfig && r.tsconfig.findings) || [];
    const risks = r.risks || [];
    const notices = r.notices || [];
    const shimNote = r.shim && r.shim.present ? c.green('  [TS6 shim]') : '';
    if (r.hasActiveConflict) {
      lines.push('  ' + c.red(`● ${rel}`) + c.dim(`  (typescript ${tsLabelOf(r)})`) + shimNote);
      for (const conf of r.conflicts.filter((x) => depSeverity(x, r) === 'conflict')) {
        lines.push('      ' + c.red(`CONFLICT: ${conf.pkg} — ${conf.reason}`));
        lines.push('        ' + c.yellow(`Fix: ${conf.fix}`));
      }
      for (const f of tsFindings.filter((x) => x.severity === 'conflict')) {
        lines.push('      ' + c.red(`CONFLICT: ${f.option} — ${f.title}`) + c.dim(` (${f.file}:${f.line})`));
        lines.push('        ' + c.yellow(`Fix: ${f.fix}`));
      }
      for (const p of (r.peerFindings || []).filter((x) => x.severity === 'conflict')) {
        lines.push('      ' + c.red(peerText(p)));
      }
      const probeErrors = ((r.probe && r.probe.ran && r.probe.deltaDiagnostics) || []).filter(
        (d) => d.category === 'error'
      );
      for (const d of probeErrors) {
        const loc = d.file ? `${d.file}:${d.line}:${d.column}` : 'tsconfig.json';
        lines.push('      ' + c.red(`CONFLICT: ${d.code} (${loc}) - ${d.message}`));
      }
      for (const n of notices) lines.push('      ' + c.green(noticeText(n)));
    } else if (r.warningCount > 0) {
      lines.push('  ' + c.yellow(`○ ${rel}`) + c.dim(`  (typescript ${tsLabelOf(r)})`) + shimNote);
      for (const conf of r.conflicts) {
        if (conf.downgradedByShim) {
          lines.push('      ' + c.yellow(`WARNING: ${conf.pkg} — ${conf.reason} (downgraded: TS6 API shim present)`));
        } else if (conf.partial) {
          lines.push('      ' + c.yellow(`WARNING: ${conf.pkg} — partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ''}`));
        } else {
          lines.push(
            '      ' + c.yellow(`WARNING: ${conf.pkg} will break when typescript is upgraded to ^7.`)
          );
        }
      }
      for (const f of tsFindings.filter((x) => x.severity === 'warning')) {
        const note = f.warningNote !== undefined ? f.warningNote : ' (breaks on upgrade).';
        lines.push('      ' + c.yellow(`WARNING: ${f.option} — ${f.title}${note}`));
      }
      for (const p of r.peerFindings || []) {
        lines.push('      ' + c.yellow(peerText(p)));
      }
      for (const n of notices) lines.push('      ' + c.green(noticeText(n)));
    } else if (risks.length > 0) {
      lines.push('  ' + c.cyan(`◍ ${rel}`) + c.dim(`  (${risks.length} advisory(ies))`) + shimNote);
    } else if (notices.length > 0) {
      lines.push('  ' + c.green(`✓ ${rel}`) + c.dim(`  (${notices.length} TS7-ready dep(s))`) + shimNote);
      for (const n of notices) lines.push('      ' + c.green(noticeText(n)));
    } else {
      const und = r.typescript && r.typescript.undetermined;
      lines.push(
        '  ' +
          c.green(`✓ ${rel}`) +
          c.dim(und ? `  (typescript ${tsLabelOf(r)})` : '  (clean)') +
          shimNote
      );
    }
  }

  lines.push('');
  const s = agg.summary;
  const summaryLine =
    `  ${s.packagesScanned} scanned · ` +
    `${s.activeConflictPackages} with active conflicts · ` +
    `${s.packagesWithConflicts - s.activeConflictPackages} with warnings · ` +
    `${s.undeterminedPackages || 0} undetermined · ` +
    `${s.totalPeerFindings || 0} peer finding(s) · ` +
    `${s.totalNotices || 0} notice(s) · ` +
    `${s.totalAdvisories} advisory(ies) · ` +
    `${s.errors} error(s)`;
  lines.push(s.activeConflictPackages > 0 ? c.red(summaryLine) : c.green(summaryLine));
  const peersEnabled = agg.results.some((r) => r.peerScan && !r.peerScan.disabled);
  if (peersEnabled && !s.peerScanRan) {
    lines.push('  ' + c.yellow(PEER_NOT_RUN));
  }
  return lines;
}

/** JSON payload for a single result. */
function jsonReport(result) {
  const tsFindings = (result.tsconfig && result.tsconfig.findings) || [];
  const risks = result.risks || [];
  const doc = {
    tool: 'ts7-compat-guard',
    ts7: result.ts7,
    typescript: result.typescript,
    shim: result.shim || { present: false },
    dbStale: result.dbStale || { stale: false, generatedAt: null, days: null },
    status: statusOf(result),
    conflictCount: result.activeConflictCount,
    warningCount: result.warningCount,
    noticeCount: result.noticeCount || 0,
    advisoryCount: result.advisoryCount,
    conflicts: result.conflicts.map((conf) => ({
      pkg: conf.pkg,
      version: conf.version,
      effectiveVersion: conf.effectiveVersion || null,
      reason: conf.reason,
      fix: conf.fix,
      severity: depSeverity(conf, result),
      downgradedByShim: !!conf.downgradedByShim,
      partial: !!conf.partial,
      source: conf.source || null,
    })),
    notices: (result.notices || []).map((n) => ({
      pkg: n.pkg,
      version: n.version,
      effectiveVersion: n.effectiveVersion,
      ts7Ready: n.ts7Ready,
      readySince: n.readySince,
      source: n.source,
      checkedAt: n.checkedAt,
      severity: 'notice',
    })),
    peerFindingCount: result.peerFindingCount || 0,
    peerFindings: (result.peerFindings || []).map((p) => ({
      pkg: p.pkg,
      version: p.version,
      range: p.range,
      target: p.target,
      optional: !!p.optional,
      severity: p.severity,
    })),
    peerScan: result.peerScan || {
      ran: false,
      disabled: false,
      target: null,
      treesScanned: 0,
      packagesInspected: 0,
      packagesWithTsPeer: 0,
      skipped: 0,
    },
    tsconfig: {
      present: !!(result.tsconfig && result.tsconfig.present),
      path: result.tsconfig ? result.tsconfig.path : null,
      parseError: result.tsconfig ? result.tsconfig.parseError : null,
      findings: tsFindings.map((f) => ({
        id: f.id,
        option: f.option,
        value: f.value,
        title: f.title,
        reason: f.reason,
        fix: f.fix,
        severity: f.severity,
        file: f.file,
        line: f.line,
        column: f.column,
      })),
    },
    advisories: risks.map((r) => ({
      id: r.id,
      option: r.option,
      title: r.title,
      reason: r.reason,
      fix: r.fix,
      file: r.file,
      line: r.line,
    })),
    ignored: (result.ignored || []).map((i) => i.pkg),
  };
  if (result.tsconfigFix) doc.tsconfigFix = result.tsconfigFix;
  if (result.probe) doc.probe = result.probe;
  return doc;
}

/** JSON payload for a recursive run. */
function jsonReportMany(agg, opts = {}) {
  const path = require('node:path');
  const root = opts.root || process.cwd();
  return {
    tool: 'ts7-compat-guard',
    mode: 'recursive',
    root,
    summary: agg.summary,
    packages: agg.results.map((r) => {
      if (r.error) return { dir: toPosix(path.relative(root, r.dir)) || '.', error: r.error };
      const single = jsonReport(r);
      return Object.assign({ dir: toPosix(path.relative(root, r.dir)) || '.' }, single);
    }),
  };
}

function toPosix(p) {
  return require('node:path').sep === '\\' ? p.split('\\').join('/') : p;
}

function makeColors(enabled) {
  if (!enabled) {
    const id = (s) => s;
    return { bold: id, dim: id, red: id, green: id, yellow: id, cyan: id };
  }
  const wrap = (open, close) => (s) => `[${open}m${s}[${close}m`;
  return {
    bold: wrap(1, 22),
    dim: wrap(2, 22),
    red: wrap(31, 39),
    green: wrap(32, 39),
    yellow: wrap(33, 39),
    cyan: wrap(36, 39),
  };
}

module.exports = { humanReport, humanReportMany, jsonReport, jsonReportMany, statusOf, peerText };
