#!/usr/bin/env node
'use strict';

/**
 * report.js — HTML report generator (bundled copy — part of the
 * "network-resilience-scan" skill, see ../SKILL.md)
 *
 * Reads every scan-result JSON in report/ and generates a self-contained
 * HTML report file. Multiple scan-result files that share the same app name
 * are merged together (repos deduped by name, newest scan wins per repo) —
 * running this standalone in a single repo naturally shows just that one
 * repo; run it in an aggregator project's report/ folder (after copying
 * multiple repos' scan-result JSON there) to see the combined big picture.
 *
 * Usage:
 *   node report.js                                   # merges every scan result in report/
 *   node report.js --result report/scan-result-myids-2026-07-01T10-00-00.json
 *   node report.js --app myids
 *
 * Output: report/checklist-report.html  (previous version moved to backup/)
 */

const fs   = require('node:fs');
const path = require('node:path');

const REPORT_DIR = 'report';
const BACKUP_DIR = 'backup';

// ── Helpers ───────────────────────────────────────────────────────────────────
/**
 * Group every scan-result JSON in report/ by app name (parsed from the
 * filename). Multiple files can legitimately share one app: a single
 * multi-repo scan.js run already combines many repos into ONE file, but a
 * standalone per-repo scan (see ../SKILL.md) writes one file per repo —
 * several of those can share the same --app label once copied into an
 * aggregator's report/ folder. ALL files per app are returned here (not
 * just the latest) so buildCombinedData can merge every repo they each
 * contributed, instead of one file silently replacing another.
 */
function findScanResultFiles(appFilter) {
  if (!fs.existsSync(REPORT_DIR)) {
    throw new Error('Report directory not found. Run: node scan.js first.');
  }
  const files = fs.readdirSync(REPORT_DIR)
    .filter((f) => f.startsWith('scan-result-') && f.endsWith('.json'));
  if (files.length === 0) {
    throw new Error('No scan-result files found. Run: node scan.js first.');
  }

  // Filename shape: scan-result-<key>-{YYYY-MM-DDTHH-MM-SS}.json, where
  // <key> is "<app>" (classic multi-repo-per-run output) or "<app>__<repo>"
  // (standalone per-repo output) — split off the optional "__<repo>" suffix
  // to recover the app name for grouping.
  const byApp = new Map();
  for (const f of files) {
    const m = f.match(/^scan-result-(.+)-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/);
    if (!m) continue;
    const appName = m[1].split('__')[0];
    if (!byApp.has(appName)) byApp.set(appName, []);
    byApp.get(appName).push(path.join(REPORT_DIR, f));
  }

  if (appFilter) {
    const appFiles = byApp.get(appFilter);
    if (!appFiles) throw new Error(`No scan result found for app: ${appFilter}`);
    return [{ name: appFilter, files: appFiles }];
  }

  return [...byApp.entries()].map(([name, appFiles]) => ({ name, files: appFiles }));
}

/** Final Verdict tiers surfaced in the app/repo-overview gap summary — the
 *  EA/Ops-ranked subset only (unranked items have no finalVerdict, so they
 *  carry no priority signal and are excluded from this summary). */
const FINAL_VERDICT_TIERS = ['Do First', 'Optional'];
// Only "gaps" (not yet fully compliant) count toward the verdict summary —
// not_applicable items carry no risk, and fully_comply items need no attention.
const GAP_STATUSES = new Set(['not_comply', 'partial_comply']);

/**
 * Count not-fully-compliant items per EA/Ops Final Verdict ("Do First" /
 * "Optional"). Items outside the EA/Ops-ranked subset (finalVerdict is null)
 * are skipped. Returns only tiers with at least one gap, ordered
 * Do First → Optional (most → least urgent).
 */
function computeVerdictGaps(items) {
  const counts = {};
  for (const item of items) {
    if (!GAP_STATUSES.has(item.status)) continue;
    if (!item.finalVerdict) continue;
    counts[item.finalVerdict] = (counts[item.finalVerdict] ?? 0) + 1;
  }
  return FINAL_VERDICT_TIERS
    .filter((tier) => counts[tier] > 0)
    .map((tier) => ({ tier, label: tier, count: counts[tier] }));
}

/** Render Final Verdict gap badges (e.g. "Do First × 3") as an HTML fragment, or '' if there are none. */
function renderVerdictGapBadges(gaps, wrapperClass) {
  if (!gaps || gaps.length === 0) return '';
  const chips = gaps
    .map((g) => {
      const cls = g.tier === 'Do First' ? 'fvb-dofirst' : 'fvb-optional';
      return `<span class="${cls}" title="${esc(g.count)} item(s) not fully compliant — ${esc(g.label)}">${esc(g.tier)} \u00d7 ${esc(g.count)}</span>`;
    })
    .join('');
  return `<div class="${wrapperClass}" title="Not-yet-compliant items in the EA/Ops-ranked subset, grouped by Final Verdict">${chips}</div>`;
}

/** Compute aggregate summary across all repos of one app. */
function computeAppSummary(repos) {
  const s = { fully_comply: 0, partial_comply: 0, not_comply: 0, not_applicable: 0, fileCount: 0 };
  const gapCounts = {};
  for (const r of repos) {
    s.fully_comply   += r.summary.fully_comply   ?? 0;
    s.partial_comply += r.summary.partial_comply ?? 0;
    s.not_comply     += r.summary.not_comply     ?? 0;
    s.not_applicable += r.summary.not_applicable ?? 0;
    s.fileCount      += r.fileCount;
    for (const g of r.verdictGaps ?? []) gapCounts[g.tier] = (gapCounts[g.tier] ?? 0) + g.count;
  }
  const denom = s.fully_comply + s.partial_comply + s.not_comply;
  // No applicable items at all → nothing failed, so treat as fully compliant.
  s.score = denom > 0
    ? Math.round(((s.fully_comply + s.partial_comply * 0.5) / denom) * 100)
    : 100;
  s.verdictGaps = FINAL_VERDICT_TIERS
    .filter((tier) => gapCounts[tier] > 0)
    .map((tier) => ({ tier, label: tier, count: gapCounts[tier] }));
  return s;
}

/** Merge every scan-result file for one app into { repos, latestScanMeta }:
 *  repos are deduped by name, keeping whichever file's scanMeta.scanDate is
 *  newest for that specific repo — so a repeat scan of ONE repo supersedes
 *  only its own prior result, never a sibling repo's still-current one. */
function mergeAppFiles(files) {
  const latestRepoByName = new Map(); // repoName -> { repo, scanDate }
  let latestScanMeta = null;

  for (const file of files) {
    let scanResult;
    try {
      scanResult = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      throw new Error(`Failed to read ${file}: ${err.message}`);
    }
    const { scanMeta, repos: rawRepos } = scanResult;
    if (!latestScanMeta || scanMeta.scanDate > latestScanMeta.scanDate) latestScanMeta = scanMeta;
    for (const r of rawRepos) {
      const existing = latestRepoByName.get(r.name);
      if (!existing || scanMeta.scanDate > existing.scanDate) {
        latestRepoByName.set(r.name, { repo: r, scanDate: scanMeta.scanDate });
      }
    }
  }

  const repos = [...latestRepoByName.values()].map(({ repo }) => ({ ...repo, verdictGaps: computeVerdictGaps(repo.items) }));
  return { repos, latestScanMeta };
}

/**
 * Load every scan-result file for each app (see findScanResultFiles) and
 * merge them into one repos[] list per app — repos sharing the same name
 * across multiple files are deduped, keeping whichever scan is newest, so
 * standalone per-repo scans that share an --app label combine correctly
 * instead of one silently replacing another.
 */
function buildCombinedData(appEntries) {
  const apps = [];
  let reportMeta = null;

  for (const { name, files } of appEntries) {
    const { repos, latestScanMeta } = mergeAppFiles(files);
    if (!reportMeta) {
      reportMeta = {
        generatedAt     : new Date().toISOString(),
        checklistSpec   : latestScanMeta.checklistSpec,
        checklistVersion: latestScanMeta.checklistVersion,
        totalItems      : latestScanMeta.totalItems,
        checklistFile   : latestScanMeta.checklistFile,
      };
    }
    apps.push({ name, scanDate: latestScanMeta.scanDate, repos, summary: computeAppSummary(repos) });
  }

  return { reportMeta, apps };
}

/** Escape a value for safe embedding inside HTML attribute values or text nodes. */
function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;');
}

/** Escape a string so it is safe to embed inside a JS string literal (single-quoted). */
function escJs(s) {
  return String(s ?? '')
    .replaceAll('\\', String.raw`\\`)
    .replaceAll("'", String.raw`\'`)
    .replaceAll('\r', String.raw`\r`)
    .replaceAll('\n', String.raw`\n`);
}

function scoreColor(n) {
  if (n >= 70) return '#3fb950';
  if (n >= 40) return '#d29922';
  return '#f85149';
}

// ── CSS ───────────────────────────────────────────────────────────────────────
const CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{font-size:14px;scroll-behavior:smooth}
body{background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;min-height:100vh;line-height:1.5;transition:background .2s,color .2s}
:root{
  --bg:#0d1117;--surface:#161b22;--surface2:#1c2128;--border:#30363d;--border2:#21262d;
  --text:#e6edf3;--muted:#8b949e;--accent:#388bfd;
  --green:#3fb950;--green-bg:#0f2b18;--green-dim:#1a4a26;
  --orange:#d29922;--orange-bg:#2d1f0a;--orange-dim:#5a3a0a;
  --red:#f85149;--red-bg:#2d0f0e;--red-dim:#5a1e1c;
  --gray:#484f58;--r:6px;--rl:10px;
  --th-bg:#0a0f16;--code-bg:#0a0d13;
}
/* ── Light Mode ── */
body.light{
  --bg:#ffffff;--surface:#f6f8fa;--surface2:#eaeef2;--border:#d0d7de;--border2:#eaecef;
  --text:#1f2328;--muted:#656d76;--accent:#0969da;
  --green:#1a7f37;--green-bg:#dafbe1;--green-dim:#aceebb;
  --orange:#9a6700;--orange-bg:#fff8c5;--orange-dim:#e6a817;
  --red:#cf222e;--red-bg:#ffebe9;--red-dim:#ffcecb;
  --gray:#6e7781;--th-bg:#eaeef2;--code-bg:#f6f8fa;
}
body.light .rb-E2E{background:#ddf4ff;color:#0550ae}
body.light .rb-CALLER{background:#fbefff;color:#8250df}
body.light .rb-RECEIVER{background:#dafbe1;color:#1a7f37}
body.light .rb-DATABASE{background:#fff1e5;color:#bc4c00}
body.light .evtext{color:#1f2328}
body.light tbody tr:hover td{background:rgba(9,105,218,.05)}
/* ── Topbar ── */
.topbar{background:var(--surface);border-bottom:1px solid var(--border);padding:12px 24px;display:flex;align-items:center;justify-content:space-between;gap:16px;position:sticky;top:0;z-index:50}
.topbar h1{font-size:.95rem;font-weight:700;display:flex;align-items:center;gap:8px}
.topbar .sub{font-size:.72rem;color:var(--muted);margin-top:2px}
.topbar .meta{font-size:.7rem;color:var(--muted);text-align:right;white-space:nowrap}
.topbar .meta strong{color:var(--text)}
.topbar-actions{display:flex;align-items:center;gap:10px}
/* ── Layout ── */
.main{padding:20px 24px}
.sec-title{font-size:.66rem;font-weight:600;text-transform:uppercase;letter-spacing:.1em;color:var(--muted);margin-bottom:10px}
/* ── Overall Banner ── */
.banner{background:var(--surface);border:1px solid var(--border);border-radius:var(--rl);padding:16px 20px;display:flex;align-items:center;gap:24px;margin-bottom:16px;flex-wrap:wrap}
.ring{flex-shrink:0}
.stats{flex:1;display:flex;flex-wrap:wrap;gap:20px}
.sb{display:flex;flex-direction:column;gap:2px}
.sb .v{font-size:1.5rem;font-weight:700;line-height:1}
.sb .l{font-size:.68rem;color:var(--muted)}
.sb.green .v{color:var(--green)}.sb.orange .v{color:var(--orange)}.sb.red .v{color:var(--red)}.sb.gray .v{color:var(--gray)}
/* ── App Card (collapsible per-app) ── */
.app-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--rl);margin-bottom:10px;overflow:hidden}
.app-card-hdr{width:100%;display:flex;align-items:center;gap:14px;padding:12px 16px;background:none;border:none;color:var(--text);cursor:pointer;text-align:left;transition:background .12s}
.app-card-hdr:hover{background:rgba(56,139,253,.06)}
.app-card-info{flex:1;min-width:0}
.app-card-name{font-size:.85rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.app-card-stats{font-size:.67rem;color:var(--muted);margin-top:2px}
.app-card-meta{font-size:.64rem;color:var(--gray);margin-top:2px}
.app-card-score{font-size:1.3rem;font-weight:700;white-space:nowrap;flex-shrink:0}
.app-card-chevron{font-size:.75rem;color:var(--muted);flex-shrink:0;transition:transform .2s;margin-left:6px}
.app-card.open>.app-card-hdr .app-card-chevron{transform:rotate(90deg)}
.app-card-body{border-top:1px solid var(--border);padding:14px 16px}
.app-card-body[hidden]{display:none}
.app-cards-wrap{max-height:260px;overflow-y:auto;padding-right:4px;margin-bottom:20px}
/* ── Cards ── */
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-bottom:20px}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--rl);padding:14px 16px;transition:opacity .15s}
.card.card-excluded{opacity:.55}
.cn-row{display:flex;align-items:center;gap:8px}
.cn{font-size:.82rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
.repo-exclude-btn{flex-shrink:0;background:none;border:1px solid var(--border);color:var(--muted);border-radius:9999px;font-size:.6rem;padding:2px 8px;cursor:pointer;line-height:1.4;white-space:nowrap;transition:border-color .15s,color .15s,background .15s}
.repo-exclude-btn:hover{border-color:var(--red);color:var(--red)}
.repo-exclude-btn.active{background:var(--red-bg);border-color:var(--red);color:var(--red)}
.cp{font-size:.67rem;color:var(--muted);margin-bottom:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.csr{display:flex;justify-content:space-between;font-size:.68rem;color:var(--muted);margin-bottom:4px}
.csv{font-size:1rem;font-weight:700}
.cbar{height:5px;background:var(--border);border-radius:9999px;overflow:hidden;margin-bottom:10px}
.cbar-f{height:100%;border-radius:9999px}
.cstats{display:flex;gap:10px;font-size:.68rem;flex-wrap:wrap}
.cstat{display:flex;align-items:center;gap:4px;color:var(--muted)}
.dot{width:7px;height:7px;border-radius:50%;flex-shrink:0}
.cfiles{font-size:.66rem;color:var(--muted);margin-top:6px}
/* ── Language bar & repo tags ── */
.lang-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}
.lang-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;display:inline-block;margin-right:2px}
.lang-name{font-size:.63rem;color:var(--muted)}
.tag-row{display:flex;gap:4px;flex-wrap:wrap;margin-top:5px}
.tag{font-size:.61rem;padding:1px 6px;border-radius:9999px;border:1px solid var(--border);color:var(--muted);line-height:1.7;white-space:nowrap}
.tag-role{border-color:rgba(56,139,253,.4);color:var(--accent)}
.tag-db{border-color:rgba(63,185,80,.4);color:var(--green)}
.cpair{font-size:.62rem;color:var(--muted);margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* ── Filter Bar ── */
.fbar{background:var(--surface);border:1px solid var(--border);border-radius:var(--rl);padding:11px 16px;display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;margin-bottom:14px}
.fg{display:flex;flex-direction:column;gap:3px;min-width:130px}
.fg>label{font-size:.64rem;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
select,input[type=search],.repo-filter-btn{background:var(--bg);border:1px solid var(--border);color:var(--text);padding:5px 8px;border-radius:var(--r);font-size:.77rem;font-family:inherit;line-height:1.4;box-sizing:border-box;height:30px;outline:none}
select:focus,input[type=search]:focus,.repo-filter-btn:focus{border-color:var(--accent)}
input[type=search]{min-width:180px}
.repo-filter-wrap{position:relative}
.repo-filter-btn{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:170px;cursor:pointer;text-align:left}
.repo-filter-chevron{display:flex;flex-direction:column;align-items:center;gap:3px;flex-shrink:0}
.repo-filter-chevron span{width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent}
.repo-filter-chevron .chev-up{border-bottom:4px solid var(--muted)}
.repo-filter-chevron .chev-down{border-top:4px solid var(--muted)}
.repo-popover{position:absolute;top:calc(100% + 6px);left:0;background:var(--surface);border:1px solid var(--border);border-radius:var(--r);box-shadow:0 8px 24px rgba(0,0,0,.35);padding:8px;z-index:60;min-width:220px}
.repo-popover[hidden]{display:none}
select.repo-mode{padding:3px 8px;font-size:.68rem;width:100%;margin-bottom:6px}
.repo-checklist{min-width:190px;max-height:180px;overflow-y:auto;background:var(--bg);border:1px solid var(--border);border-radius:var(--r);padding:3px}
.wide-checklist{min-width:320px;max-height:260px}
.repo-check{display:flex;align-items:center;gap:6px;font-size:.73rem;padding:3px 5px;border-radius:4px;cursor:pointer;white-space:nowrap}
.repo-check:hover{background:rgba(56,139,253,.08)}
.repo-check input{margin:0;cursor:pointer;flex-shrink:0}
.btn-reset{padding:5px 12px;background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:var(--r);font-size:.75rem;font-family:inherit;line-height:1.4;box-sizing:border-box;height:30px;display:inline-flex;align-items:center;cursor:pointer}
.btn-reset:hover{border-color:var(--text);color:var(--text)}
.fcount{margin-left:auto;font-size:.75rem;color:var(--muted);align-self:center}
/* ── Table ── */
.twrap{background:var(--surface);border:1px solid var(--border);border-radius:var(--rl);overflow:hidden}
.tscroll{overflow-x:auto;max-height:62vh;overflow-y:auto}
table{width:100%;border-collapse:collapse;font-size:.78rem;table-layout:fixed}
thead th{position:sticky;top:0;z-index:2;background:var(--th-bg);color:var(--muted);font-size:.63rem;font-weight:600;text-transform:uppercase;letter-spacing:.07em;padding:8px 11px;text-align:left;border-bottom:1px solid var(--border);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Freeze the first 4 columns (ID, Role, Item, Final Verdict) so they stay
   visible when scrolling horizontally through the repo status columns.
   Subsection is folded into the Role column (as a small tag) to save frozen width.
   Severity/Priority/Focus Verdict and Scannable are one click away in the item
   details modal rather than dedicated columns, to avoid duplicating Final Verdict. */
thead th:nth-child(-n+4),td:nth-child(-n+4){position:sticky;z-index:1;background:var(--surface)}
thead th:nth-child(-n+4){z-index:3;background:var(--th-bg)}
thead th:nth-child(1),td:nth-child(1){left:0}
thead th:nth-child(2),td:nth-child(2){left:74px}
thead th:nth-child(3),td:nth-child(3){left:204px}
thead th:nth-child(4),td:nth-child(4){left:504px}
tbody tr:hover td:nth-child(-n+4){background:var(--surface)}
tbody tr:hover td{background:rgba(56,139,253,.04)}
td{padding:7px 11px;border-bottom:1px solid var(--border2);vertical-align:top}
tr:last-child td{border-bottom:none}
.c-id{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:'Cascadia Code','Fira Mono',monospace;font-size:.73rem;color:var(--muted);width:74px}
thead th.c-role{white-space:normal;line-height:1.25}
.c-role{width:130px}
.sub-tag{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;text-overflow:ellipsis;width:100%;box-sizing:border-box;margin-top:4px;font-size:.6rem;font-weight:600;padding:2px 7px;border-radius:6px;line-height:1.4;border:1px solid hsl(var(--h) var(--s,60%) 45% / .5);background:hsl(var(--h) var(--s,60%) 45% / .16);color:hsl(var(--h) var(--s,60%) 72%)}
body.light .sub-tag{color:hsl(var(--h) var(--s,65%) 30%);background:hsl(var(--h) var(--s,70%) 93%);border-color:hsl(var(--h) var(--s,55%) 45% / .4)}
.c-item{width:300px;line-height:1.4;font-size:.77rem}
.c-finalverdict{width:110px;line-height:1.5;font-size:.68rem;box-shadow:1px 0 0 var(--border2)}
/* Sticky column-block shadow in light mode (divider between frozen and scrolling columns) */
body.light .c-finalverdict{box-shadow:1px 0 3px rgba(0,0,0,.06)}
/* Repo column headers: skip uppercase, use repo name as-is */
.c-repo{width:115px;text-align:center}
thead th.c-repo{text-transform:none;letter-spacing:0;font-size:.71rem;font-weight:600}
/* ── Badges ── */
.rb{display:inline-block;font-size:.63rem;font-weight:700;padding:2px 7px;border-radius:9999px;letter-spacing:.03em}
.rb-E2E{background:#0c2040;color:#79c0ff}
.rb-CALLER{background:#1a0b40;color:#bc8cff}
.rb-RECEIVER{background:#0b2518;color:#56d364}
.rb-DATABASE{background:#3d1a04;color:#ffa657}
/* Severity / priority / focus-verdict badges. Shown in the item details modal
   (Verdict / Scannable no longer have their own table columns, to avoid
   duplicating the Final Verdict column — click an item for these details). */
.sevb,.prib,.vrb{display:inline-block;font-size:.6rem;font-weight:600;padding:1px 6px;border-radius:9999px;border:1px solid;white-space:nowrap}
.sevb-critical{border-color:#6e1a1a;color:#ff7b72;background:#2a0c0c}
.sevb-high{border-color:#5a2e0a;color:#ffa657;background:#2a1503}
.sevb-medium{border-color:#5c4a05;color:#e3b341;background:#241d02}
.sevb-low{border-color:#30363d;color:#8b949e;background:#0d1117}
.prib-required{border-color:#6e1a1a;color:#ff7b72;background:#2a0c0c}
.prib-recommended{border-color:#1c3a6e;color:#79c0ff;background:#0a1929}
.prib-optional{border-color:#30363d;color:#8b949e;background:#0d1117}
.vrb{color:var(--muted);border-color:var(--border2);background:transparent}
.vrb-p0{border-color:#6e1a1a;color:#ff7b72;background:#2a0c0c}
.vrb-p1{border-color:#5a2e0a;color:#ffa657;background:#2a1503}
.vrb-p2{border-color:#5c4a05;color:#e3b341;background:#241d02}
.vrb-p3{border-color:#1c3a6e;color:#79c0ff;background:#0a1929}
.vrb-p4{border-color:#0d4429;color:#56d364;background:#0d2818}
.vrb-p5{border-color:#30363d;color:#8b949e;background:#0d1117}
/* Final-verdict badges (EA/Ops-ranked subset): colors aligned to existing
   semantics elsewhere in the report — Do First = red (urgent, same as
   vrb-p0 / not-compliant), Optional = blue (lower priority, same as
   vrb-p3 / recommended), Not Ranked = neutral/transparent (no data, same
   as the "N/A" status badge s-na) so all three read consistently at a glance. */
.fvb-dofirst,.fvb-optional,.fvb-notranked{display:inline-block;font-size:.6rem;font-weight:600;padding:1px 6px;border-radius:9999px;border:1px solid;white-space:nowrap}
.fvb-dofirst{border-color:#6e1a1a;color:#ff7b72;background:#2a0c0c}
.fvb-optional{border-color:#1c3a6e;color:#79c0ff;background:#0a1929}
.fvb-notranked{background:transparent;color:var(--gray);border-color:var(--border)}
body.light .fvb-dofirst{border-color:#cf222e;color:#cf222e;background:#fff0ef}
body.light .fvb-optional{border-color:#0969da;color:#0969da;background:#ddf4ff}
body.light .sevb-critical,body.light .prib-required,body.light .vrb-p0{border-color:#cf222e;color:#cf222e;background:#fff0ef}
body.light .sevb-high,body.light .vrb-p1{border-color:#bc4c00;color:#bc4c00;background:#fff1e5}
body.light .sevb-medium,body.light .vrb-p2{border-color:#9a6700;color:#9a6700;background:#fff8c5}
body.light .sevb-low,body.light .prib-optional,body.light .vrb-p5{border-color:#d0d7de;color:#6e7781;background:#f6f8fa}
body.light .prib-recommended,body.light .vrb-p3{border-color:#0969da;color:#0969da;background:#ddf4ff}
body.light .vrb-p4{border-color:#1a7f37;color:#1a7f37;background:#dafbe1}
/* Final-Verdict-gap summary rows on app cards / repo cards (counts of non-fully-compliant items, EA/Ops-ranked subset only) */
.app-card-gaps{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}
.cstats-gaps{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px}
.stb{display:inline-flex;align-items:center;gap:4px;font-size:.67rem;font-weight:600;padding:3px 8px;border-radius:9999px;cursor:pointer;white-space:nowrap;border:1px solid}
.stb:hover{filter:brightness(1.15)}
.s-fully{background:var(--green-bg);color:var(--green);border-color:var(--green-dim)}
.s-partial{background:var(--orange-bg);color:var(--orange);border-color:var(--orange-dim)}
.s-not{background:var(--red-bg);color:var(--red);border-color:var(--red-dim)}
.s-na{background:transparent;color:var(--gray);border-color:var(--border)}
.fbmark{font-size:.72rem;margin-left:3px;cursor:default;opacity:.9;vertical-align:middle}
/* ── Modal ── */
.mbg{display:none;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:200;place-items:center;padding:20px}
.mbg.open{display:grid}
.modal{background:var(--surface2);border:1px solid var(--border);border-radius:var(--rl);max-width:680px;width:100%;max-height:86vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.mhdr{padding:13px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:flex-start}
.mhdr h2{font-size:.88rem;font-weight:700;line-height:1.3}
.mclose{background:none;border:none;color:var(--muted);font-size:1.1rem;cursor:pointer;padding:2px 5px;line-height:1}
.mclose:hover{color:var(--text)}
.mbody{padding:15px;overflow-y:auto;flex:1;font-size:.79rem;line-height:1.5}
.ms{margin-bottom:13px}
.ms h3{font-size:.64rem;font-weight:600;text-transform:uppercase;letter-spacing:.09em;color:var(--muted);margin-bottom:5px}
.hint{background:var(--bg);border-left:3px solid var(--accent);padding:7px 10px;border-radius:0 var(--r) var(--r) 0;font-size:.75rem;color:var(--muted);line-height:1.5}.evlist{list-style:none;display:flex;flex-direction:column;gap:6px}
.example-block{background:var(--code-bg);border-left:3px solid var(--green);padding:7px 10px;border-radius:0 var(--r) var(--r) 0;font-size:.72rem;color:var(--text);line-height:1.5;font-family:'Cascadia Code','Fira Mono',monospace;white-space:pre-wrap;word-break:break-word}
.ms .evfile{margin-bottom:4px}
.evitem{background:var(--bg);border:1px solid var(--border);border-radius:var(--r);padding:7px 10px}
.evfile{font-family:'Cascadia Code','Fira Mono',monospace;font-size:.7rem;color:var(--accent)}
.evmeta{font-size:.66rem;color:var(--muted);margin-top:1px}
.evtext{font-family:'Cascadia Code','Fira Mono',monospace;font-size:.69rem;color:var(--text);margin-top:5px;word-break:break-all;white-space:pre-wrap;background:var(--code-bg);padding:5px 7px;border-radius:4px}
.chips{display:flex;flex-wrap:wrap;gap:5px}
.chip{background:var(--bg);border:1px solid var(--border);padding:2px 7px;border-radius:9999px;font-family:'Cascadia Code','Fira Mono',monospace;font-size:.66rem;color:var(--muted)}
.empty{text-align:center;padding:60px 20px;color:var(--muted);font-size:.83rem}
/* ── Evidence Review Feedback ── */
.fbblock{margin-top:7px}
.fbnote-row{margin-bottom:6px}
.fbnote{width:100%;box-sizing:border-box;background:var(--bg);border:1px solid var(--border);color:var(--text);border-radius:var(--r);font-size:.68rem;font-family:inherit;padding:4px 8px}
.fbnote:focus{outline:none;border-color:var(--accent)}
.evfb{display:flex;align-items:center;gap:6px}
.fbbtn{background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:9999px;font-size:.66rem;padding:3px 9px;cursor:pointer;line-height:1.3;transition:border-color .15s,color .15s,background .15s}
.fbbtn:hover{border-color:var(--text);color:var(--text)}
.fbbtn.active[data-verdict=correct]{background:var(--green-bg);border-color:var(--green);color:var(--green)}
.fbbtn.active[data-verdict=incorrect]{background:var(--red-bg);border-color:var(--red);color:var(--red)}
.fbstate{font-size:.63rem;color:var(--muted)}
/* ── Theme Toggle Button ── */
.btn-mode{background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:var(--r);font-size:.85rem;padding:4px 9px;cursor:pointer;line-height:1;flex-shrink:0;transition:border-color .15s,color .15s}
.btn-mode:hover{border-color:var(--text);color:var(--text)}
/* ── Text-size (zoom) controls ── */
.fontctl{display:flex;gap:4px;flex-shrink:0}
.fontctl .btn-mode{padding:4px 8px;font-size:.72rem;font-weight:600}
/* ── Export feedback button ── */
.btn-mode.btn-feedback{font-size:.7rem;font-weight:600;padding:4px 10px}
.fbmenu-wrap{position:relative;display:inline-block;flex-shrink:0}
.fbmenu{position:absolute;top:calc(100% + 6px);right:0;background:var(--surface);border:1px solid var(--border);border-radius:var(--r);box-shadow:0 8px 24px rgba(0,0,0,.35);min-width:190px;z-index:60;overflow:hidden}
.fbmenu[hidden]{display:none}
.fbmenu button{display:flex;align-items:center;gap:7px;width:100%;text-align:left;background:transparent;border:none;color:var(--text);font-size:.75rem;padding:9px 12px;cursor:pointer}
.fbmenu button:hover{background:var(--bg)}
.fbmenu button.fbmenu-danger{color:var(--red)}
.fbmenu button:not(:last-child){border-bottom:1px solid var(--border2)}
/* ── SVG ring text ── */
.ring-val{font-size:14px;font-weight:700;fill:var(--text)}
.ring-lbl{font-size:9px;fill:var(--muted)}
/* ── Print / PDF export ── */
@media print{
  .topbar-actions,.fbar,.app-cards-wrap,.mbg,.sec-title+.app-cards-wrap{display:none!important}
  body{background:#fff;color:#000}
  .twrap{border:none}
  .tscroll{max-height:none;overflow:visible}
  thead th{position:static;background:#eee!important;color:#000!important}
  td,th{color:#000!important}
  table{font-size:9px}
}
@media(max-width:640px){
  .topbar{flex-direction:column;align-items:flex-start}
  .main{padding:12px}
  .fbar{flex-direction:column}
  .fg{min-width:unset;width:100%}
  input[type=search]{min-width:unset;width:100%}
  .banner{flex-direction:column}
  .topbar-actions{width:100%;justify-content:space-between;flex-wrap:wrap;gap:8px}
}
`;

// ── Client-side JavaScript (no template literals to avoid nesting issues) ─────
function buildClientJS(jsonData) {
  // NOTE: All string building uses concatenation, not template literals,
  // to avoid conflict with the outer HTML template literal in generateHTML().
  return [
    'var DATA=' + jsonData + ';',
    '',
    'var STATUS_LABEL={fully_comply:"Fully Comply",partial_comply:"Partial Comply",not_comply:"Not Comply",not_applicable:"N/A"};',
    'var STATUS_CLASS={fully_comply:"s-fully",partial_comply:"s-partial",not_comply:"s-not",not_applicable:"s-na"};',
    '',
    '// Escape HTML',
    'function E(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}',
    '',
    '// Deterministic hue (0-359) derived from a string, used to color subsection tags',
    'function hueForString(s){',
    '  var h=0;',
    '  for(var i=0;i<s.length;i++){ h=(h*31+s.charCodeAt(i))>>>0; }',
    '  return h%360;',
    '}',
    '',
    '// Shorten an ID like "RECEIVER-028" to "REC-028" (3-letter prefix + number) to save column width',
    'function shortId(id){',
    '  var idx=id.lastIndexOf("-");',
    '  if(idx===-1) return id;',
    '  var prefix=id.substring(0,idx), num=id.substring(idx+1);',
    '  return prefix.substring(0,3).toUpperCase()+"-"+num;',
    '}',
    '',
    '// Base hue per role, matching the .rb-* badge colors, so the subsection tag',
    '// stays in the same color family as its role badge.',
    'var ROLE_HUE={E2E:205,CALLER:265,RECEIVER:130,DATABASE:30};',
    '// Color for a subsection tag: hue is anchored to the role\'s hue with a',
    '// wider deterministic offset, and saturation is independently varied, so',
    '// subsections under the same role are still clearly distinguishable from',
    '// one another while staying in the role\'s color family.',
    'function subsectionColor(role,subsection){',
    '  var base=ROLE_HUE[role];',
    '  if(base==null) return {h:hueForString(subsection),s:60};',
    '  var hOffset=(hueForString(subsection)%57)-28;',
    '  var sat=45+(hueForString(subsection+"::sat")%31);',
    '  return {h:(base+hOffset+360)%360,s:sat};',
    '}',
    '',
    '// Flatten repos across all apps into ALL_REPOS (with appName)',
    'var ALL_REPOS=[];',
    'for(var _ai=0;_ai<DATA.apps.length;_ai++){',
    '  var _app=DATA.apps[_ai];',
    '  for(var _rri=0;_rri<_app.repos.length;_rri++){',
    '    var _r=_app.repos[_rri];',
    '    ALL_REPOS.push({name:_r.name,appName:_app.name,items:_r.items,summary:_r.summary,fileCount:_r.fileCount});',
    '  }',
    '}',
    '',
    '// Build lookup: repoName -> {itemId -> itemResult}',
    'var RL={};',
    'for(var _ri=0;_ri<ALL_REPOS.length;_ri++){',
    '  var _repo=ALL_REPOS[_ri];',
    '  RL[_repo.name]={};',
    '  for(var _ii=0;_ii<_repo.items.length;_ii++){',
    '    var _it=_repo.items[_ii];',
    '    RL[_repo.name][_it.id]=_it;',
    '  }',
    '}',
    '',
    '// Unique ordered checklist items (same across all apps)',
    'var ALL_ITEMS=[];',
    'var _seen={};',
    'for(var _ri2=0;_ri2<ALL_REPOS.length;_ri2++){',
    '  var _rp2=ALL_REPOS[_ri2];',
    '  for(var _ii2=0;_ii2<_rp2.items.length;_ii2++){',
    '    var _it2=_rp2.items[_ii2];',
    '    if(!_seen[_it2.id]){',
    '      _seen[_it2.id]=true;',
    '      ALL_ITEMS.push({id:_it2.id,role:_it2.role,subsection:_it2.subsection,item:_it2.item,example:_it2.example,severity:_it2.severity,priority:_it2.priority,focusScore:_it2.focusScore,focusVerdict:_it2.focusVerdict,eaPriority:_it2.eaPriority,opsPriority:_it2.opsPriority,finalVerdict:_it2.finalVerdict,scannable:_it2.scannable});',
    '    }',
    '  }',
    '}',
    '',
    '// ── Generic multi-select popover filter helpers (App / Repository / Subsection / Item) ──',
    'var POPOVERS=[];',
    'function registerPopover(btnId,popoverId){',
    '  var popEl=document.getElementById(popoverId);',
    '  var btnEl=document.getElementById(btnId);',
    '  function setOpen(open){',
    '    popEl.hidden=!open;',
    '    btnEl.setAttribute("aria-expanded",String(open));',
    '  }',
    '  btnEl.addEventListener("click",function(ev){',
    '    ev.stopPropagation();',
    '    var willOpen=popEl.hidden;',
    '    closeAllPopovers();',
    '    setOpen(willOpen);',
    '  });',
    '  POPOVERS.push({popEl:popEl,btnEl:btnEl,setOpen:setOpen});',
    '}',
    'function closeAllPopovers(){',
    '  for(var _pi=0;_pi<POPOVERS.length;_pi++) POPOVERS[_pi].setOpen(false);',
    '}',
    'document.addEventListener("click",function(ev){',
    '  for(var _pj=0;_pj<POPOVERS.length;_pj++){',
    '    var _p=POPOVERS[_pj];',
    '    if(!_p.popEl.hidden && !_p.popEl.contains(ev.target) && ev.target!==_p.btnEl) _p.setOpen(false);',
    '  }',
    '});',
    '',
    '// Values currently checked inside a checklist container',
    'function getCheckedValues(boxId){',
    '  var cbs=document.querySelectorAll("#"+boxId+" input[type=checkbox]:checked");',
    '  var vals=[];',
    '  for(var _cv=0;_cv<cbs.length;_cv++) vals.push(cbs[_cv].value);',
    '  return vals;',
    '}',
    '',
    '// True when a value passes a multi-select filter (empty selection matches all)',
    'function matchMultiFilter(value,selected,mode){',
    '  if(selected.length===0) return true;',
    '  var inSel=selected.indexOf(value)!==-1;',
    '  return mode==="exclude"?!inSel:inSel;',
    '}',
    '',
    '// Reflect the current selection + mode on a filter trigger button label',
    'function updateFilterBtnLabel(boxId,modeId,labelId,allLabel,singular,plural){',
    '  var n=getCheckedValues(boxId).length;',
    '  var mode=document.getElementById(modeId).value;',
    '  var label=n===0?allLabel:(mode==="exclude"?"Exclude ":"Include ")+n+" "+(n===1?singular:plural);',
    '  document.getElementById(labelId).textContent=label;',
    '}',
    '',
    '// Build a checklist of <label><input type=checkbox>…</label> rows into a container',
    'function buildChecklist(boxId,options,prevChecked){',
    '  var box=document.getElementById(boxId);',
    '  box.innerHTML="";',
    '  for(var _oi=0;_oi<options.length;_oi++){',
    '    var opt=options[_oi];',
    '    var lbl=document.createElement("label");',
    '    lbl.className="repo-check";',
    '    var cb=document.createElement("input");',
    '    cb.type="checkbox"; cb.value=opt.value;',
    '    if(prevChecked&&prevChecked[opt.value]) cb.checked=true;',
    '    lbl.appendChild(cb);',
    '    lbl.appendChild(document.createTextNode(opt.label));',
    '    if(opt.title) lbl.title=opt.title;',
    '    box.appendChild(lbl);',
    '  }',
    '}',
    '',
    '// Previously-checked values in a checklist container — used to preserve',
    '// a selection across a repopulate() call, for whichever options still exist',
    'function getPrevChecked(boxId){',
    '  var prevChecked={};',
    '  var _cbs=document.querySelectorAll("#"+boxId+" input[type=checkbox]:checked");',
    '  for(var _pc=0;_pc<_cbs.length;_pc++) prevChecked[_cbs[_pc].value]=true;',
    '  return prevChecked;',
    '}',
    '',
    '// Fixed display order for the Role facet (options are still narrowed by',
    '// the other facets, but keep a stable ordering rather than sort())',
    'var ROLE_ORDER=["E2E","CALLER","RECEIVER","DATABASE"];',
    '// Fixed display order + labels for the Final Verdict facet (value "not_ranked"',
    '// represents items outside the EA/Ops-ranked subset — displayed as "Not Ranked")',
    'var FINAL_VERDICT_ORDER=["Do First","Optional","not_ranked"];',
    'var FINAL_VERDICT_LABELS={"Do First":"Do First","Optional":"Optional","not_ranked":"Not Ranked"};',
    '',
    '// Faceted cross-filter for Role / Subsection / Item / Final Verdict: each',
    '// one\'s option list is recomputed from the *other three*\' current',
    '// selections, so picking any one narrows the others (and vice versa) —',
    '// same idea as App narrowing Repository below, but four-way and bidirectional.',
    'function refreshFacetedFilters(){',
    '  var roleSel=getCheckedValues("fRole");',
    '  var roleMode=document.getElementById("fRoleMode").value;',
    '  var subSel=getCheckedValues("fSub");',
    '  var subMode=document.getElementById("fSubMode").value;',
    '  var itemSel=getCheckedValues("fItem");',
    '  var itemMode=document.getElementById("fItemMode").value;',
    '  var fvSel=getCheckedValues("fFinalVerdict");',
    '  var fvMode=document.getElementById("fFinalVerdictMode").value;',
    '  var prevRole=getPrevChecked("fRole");',
    '  var prevSub=getPrevChecked("fSub");',
    '  var prevItem=getPrevChecked("fItem");',
    '  var prevFv=getPrevChecked("fFinalVerdict");',
    '',
    '  var _roles={};',
    '  var _subs={};',
    '  var _fvs={};',
    '  var itemOpts=[];',
    '  for(var _ai2=0;_ai2<ALL_ITEMS.length;_ai2++){',
    '    var _it3=ALL_ITEMS[_ai2];',
    '    var _fv3=_it3.finalVerdict||"not_ranked";',
    '    if(matchMultiFilter(_it3.subsection,subSel,subMode)&&matchMultiFilter(_it3.id,itemSel,itemMode)&&matchMultiFilter(_fv3,fvSel,fvMode)) _roles[_it3.role]=true;',
    '    if(matchMultiFilter(_it3.role,roleSel,roleMode)&&matchMultiFilter(_it3.id,itemSel,itemMode)&&matchMultiFilter(_fv3,fvSel,fvMode)) _subs[_it3.subsection]=true;',
    '    if(matchMultiFilter(_it3.role,roleSel,roleMode)&&matchMultiFilter(_it3.subsection,subSel,subMode)&&matchMultiFilter(_it3.id,itemSel,itemMode)) _fvs[_fv3]=true;',
    '    if(matchMultiFilter(_it3.role,roleSel,roleMode)&&matchMultiFilter(_it3.subsection,subSel,subMode)&&matchMultiFilter(_fv3,fvSel,fvMode)){',
    '      itemOpts.push({value:_it3.id,label:shortId(_it3.id)+" \u2014 "+_it3.item,title:_it3.item});',
    '    }',
    '  }',
    '  var roleOpts=ROLE_ORDER.filter(function(r){ return _roles[r]; }).map(function(r){ return {value:r,label:r}; });',
    '  var subArr=Object.keys(_subs).sort();',
    '  var fvOpts=FINAL_VERDICT_ORDER.filter(function(v){ return _fvs[v]; }).map(function(v){ return {value:v,label:FINAL_VERDICT_LABELS[v]}; });',
    '  buildChecklist("fRole",roleOpts,prevRole);',
    '  buildChecklist("fSub",subArr.map(function(s){ return {value:s,label:s}; }),prevSub);',
    '  buildChecklist("fItem",itemOpts,prevItem);',
    '  buildChecklist("fFinalVerdict",fvOpts,prevFv);',
    '}',
    '// Initial population (unfiltered — nothing selected at load time)',
    'refreshFacetedFilters();',
    '',
    '// Repopulate fRepo when the App filter changes',
    'function repopulateRepoFilter(){',
    '  var appSel=getCheckedValues("fApp");',
    '  var appMode=document.getElementById("fAppMode").value;',
    '  var prevChecked=getPrevChecked("fRepo");',
    '  var repoOpts=[];',
    '  for(var _ro=0;_ro<ALL_REPOS.length;_ro++){',
    '    var _r2=ALL_REPOS[_ro];',
    '    if(!matchMultiFilter(_r2.appName,appSel,appMode)) continue;',
    '    if(isRepoExcluded(_r2.appName,_r2.name)) continue;',
    '    repoOpts.push({value:_r2.name,label:_r2.name});',
    '  }',
    '  buildChecklist("fRepo",repoOpts,prevChecked);',
    '}',
    '',
    '// Wire up the App / Repository / Subsection / Item filter popovers',
    '// (collapsed by default, opened via each trigger button)',
    'registerPopover("btnAppFilter","appPopover");',
    'registerPopover("btnRepoFilter","repoPopover");',
    'registerPopover("btnRoleFilter","rolePopover");',
    'registerPopover("btnSubFilter","subPopover");',
    'registerPopover("btnItemFilter","itemPopover");',
    'registerPopover("btnFinalVerdictFilter","finalVerdictPopover");',
    '',
    '// ── Build & Render Table ───────────────────────────────────────────────',
    '// LAST_VIS_ITEMS / LAST_VIS_REPOS mirror the currently rendered (filtered)',
    '// table rows, so the Export menu can reuse the same filter results without',
    '// duplicating the filtering logic.',
    'var LAST_VIS_ITEMS=[];',
    'var LAST_VIS_REPOS=[];',
    'function buildTable(){',
    '  var appSel=getCheckedValues("fApp");',
    '  var appMode=document.getElementById("fAppMode").value;',
    '  var repoSelected=getCheckedValues("fRepo");',
    '  var repoMode=document.getElementById("fRepoMode").value;',
    '  var subSel=getCheckedValues("fSub");',
    '  var subMode=document.getElementById("fSubMode").value;',
    '  var itemSel=getCheckedValues("fItem");',
    '  var itemMode=document.getElementById("fItemMode").value;',
    '  var roleSel=getCheckedValues("fRole");',
    '  var roleMode=document.getElementById("fRoleMode").value;',
    '  var finalVerdictSel=getCheckedValues("fFinalVerdict");',
    '  var finalVerdictMode=document.getElementById("fFinalVerdictMode").value;',
    '  var statF=document.getElementById("fStatus").value;',
    '  var srch=document.getElementById("fSearch").value.toLowerCase().trim();',
    '  var visRepos=ALL_REPOS.filter(function(r){',
    '    if(!matchMultiFilter(r.appName,appSel,appMode)) return false;',
    '    if(!matchMultiFilter(r.name,repoSelected,repoMode)) return false;',
    '    if(isRepoExcluded(r.appName,r.name)) return false;',
    '    return true;',
    '  });',
    '  LAST_VIS_REPOS=visRepos;',
    '  LAST_VIS_ITEMS=[];',
    '',
    '  // Build thead',
    '  var thead=document.getElementById("tHead");',
    '  thead.innerHTML="";',
    '  var htr=document.createElement("tr");',
    '  var fixCols=["ID","Role / Sub","Item","Final Verdict"];',
    '  var fixClasses=["c-id","c-role","c-item","c-finalverdict"];',
    '  var fixTitles=["ID","Role and Subsection","Item","EA/Ops-ranked final verdict (click for severity, priority, focus verdict, scannable)"];',
    '  for(var _fc=0;_fc<fixCols.length;_fc++){',
    '    var th=document.createElement("th");',
    '    th.className=fixClasses[_fc];',
    '    th.textContent=fixCols[_fc]; th.title=fixTitles[_fc]; htr.appendChild(th);',
    '  }',
    '  for(var _rc=0;_rc<visRepos.length;_rc++){',
    '    var _rr=visRepos[_rc];',
    '    var th2=document.createElement("th");',
    '    th2.className="c-repo";',
    '    th2.textContent=_rr.name.length>24?_rr.name.substring(0,22)+"\u2026":_rr.name;',
    '    th2.title=_rr.name+" ("+_rr.appName+")";',
    '    htr.appendChild(th2);',
    '  }',
    '  thead.appendChild(htr);',
    '',
    '  // Build tbody',
    '  var tbody=document.getElementById("tBody");',
    '  tbody.innerHTML="";',
    '  var count=0;',
    '  for(var _i=0;_i<ALL_ITEMS.length;_i++){',
    '    var item=ALL_ITEMS[_i];',
    '    if(!matchMultiFilter(item.role,roleSel,roleMode)) continue;',
    '    if(!matchMultiFilter(item.subsection,subSel,subMode)) continue;',
    '    if(!matchMultiFilter(item.id,itemSel,itemMode)) continue;',
    '    if(!matchMultiFilter(item.finalVerdict||"not_ranked",finalVerdictSel,finalVerdictMode)) continue;',
    '    if(srch){',
    '      var hay=(item.id+" "+item.role+" "+item.subsection+" "+item.item).toLowerCase();',
    '      if(hay.indexOf(srch)===-1) continue;',
    '    }',
    '    if(statF){',
    '      var anyMatch=false;',
    '      for(var _vm=0;_vm<visRepos.length;_vm++){',
    '        var _vr=visRepos[_vm];',
    '        if(RL[_vr.name]&&RL[_vr.name][item.id]&&RL[_vr.name][item.id].status===statF){anyMatch=true;break;}',
    '      }',
    '      if(!anyMatch) continue;',
    '    }',
    '',
    '    LAST_VIS_ITEMS.push(item);',
    '',
    '    var tr=document.createElement("tr");',
    '',
    '    // ID',
    '    var tdId=document.createElement("td");',
    '    tdId.className="c-id"; tdId.textContent=shortId(item.id); tdId.title=item.id; tr.appendChild(tdId);',
    '',
    '    // Role (+ Subsection folded in as a colored tag)',
    '    var tdRole=document.createElement("td");',
    '    tdRole.className="c-role";',
    '    var subColor=subsectionColor(item.role,item.subsection);',
    String.raw`    tdRole.innerHTML="<span class=\"rb rb-"+E(item.role)+"\">" + E(item.role) + "</span><br><span class=\"sub-tag\" style=\"--h:"+subColor.h+";--s:"+subColor.s+"%\" title=\""+E(item.subsection)+"\">" + E(item.subsection) + "</span>";`,
    '    tr.appendChild(tdRole);',
    '',
    '    // Item description (click for full details: example, severity, priority, verdict)',
    '    var tdItem=document.createElement("td");',
    '    tdItem.className="c-item";',
    String.raw`    tdItem.innerHTML="<span style=\"cursor:pointer\" onclick=\"openItemModal('"+E(item.id)+"')\" title=\"Click for details (example, severity, priority, verdict)\">"+E(item.item)+"</span>";`,
    '    tr.appendChild(tdItem);',
    '',
    '    // Final verdict (EA/Ops-ranked subset only; unranked items show a neutral "Not Ranked" badge)',
    '    var tdFinalVerdict=document.createElement("td");',
    '    tdFinalVerdict.className="c-finalverdict";',
    '    var fvVal=item.finalVerdict||"Not Ranked";',
    '    var fvCls=item.finalVerdict==="Do First"?"fvb-dofirst":item.finalVerdict==="Optional"?"fvb-optional":"fvb-notranked";',
    String.raw`    tdFinalVerdict.innerHTML="<span class=\""+fvCls+"\" style=\"cursor:pointer\" onclick=\"openItemModal('"+E(item.id)+"')\" title=\"Computed from Verdict + EA Priority + OPS Priority\">"+E(fvVal)+"</span>";`,
    '    tr.appendChild(tdFinalVerdict);',
    '',
    '  // Repo status columns',
    '  var fbStore=loadFeedbackStore();',
    '  for(var _rv=0;_rv<visRepos.length;_rv++){',
    '    var rv=visRepos[_rv];',
    '    var td=document.createElement("td");',
    '    td.className="c-repo";',
    '    var ir=RL[rv.name]&&RL[rv.name][item.id];',
    '    if(ir){',
    '      var sc=STATUS_CLASS[ir.status]||"s-na";',
    '      var sl=STATUS_LABEL[ir.status]||ir.status;',
    String.raw`      var fbMark=hasFeedback(rv,ir,fbStore)?"<span class=\"fbmark\" title=\"Feedback recorded for this item\">👁</span>":"";`,
    String.raw`      td.innerHTML="<span class=\"stb "+sc+"\" onclick=\"openModal('"+E(rv.name)+"','"+E(item.id)+"')\" title=\"Click to view evidence\">" + sl + "</span>"+fbMark;`,
    '    }',
    '    tr.appendChild(td);',
    '  }',
    '',
    '    tbody.appendChild(tr);',
    '    count++;',
    '  }',
    '',
    '  document.getElementById("fcount").textContent=count+" item"+(count!==1?"s":"");',
    '  var empty=document.getElementById("emptyState");',
    '  var tbl=document.getElementById("mainTable");',
    '  empty.style.display=count===0?"block":"none";',
    '  tbl.style.display=count===0?"none":"";',
    '  updateFilterBtnLabel("fApp","fAppMode","fAppBtnLabel","All Apps","app","apps");',
    '  updateFilterBtnLabel("fRepo","fRepoMode","fRepoBtnLabel","All Repos","repo","repos");',
    '  updateFilterBtnLabel("fRole","fRoleMode","fRoleBtnLabel","All Roles","role","roles");',
    '  updateFilterBtnLabel("fSub","fSubMode","fSubBtnLabel","All Subsections","subsection","subsections");',
    '  updateFilterBtnLabel("fItem","fItemMode","fItemBtnLabel","All Items","item","items");',
    '  updateFilterBtnLabel("fFinalVerdict","fFinalVerdictMode","fFinalVerdictBtnLabel","All Final Verdicts","final verdict","final verdicts");',
    '}',
    '',
    '// ── Toggle app card ─────────────────────────────────────────────────────',
    'function toggleApp(id){',
    '  var card=document.getElementById("app-card-"+id);',
    '  var body=document.getElementById("app-body-"+id);',
    '  var btn=card?card.querySelector(".app-card-hdr"):null;',
    '  if(!card||!body) return;',
    '  var isOpen=card.classList.contains("open");',
    '  card.classList.toggle("open",!isOpen);',
    '  if(isOpen){body.hidden=true;}else{body.removeAttribute("hidden");}',
    '  if(btn) btn.setAttribute("aria-expanded",String(!isOpen));',
    '}',
    '',
    '// ── Modal ──────────────────────────────────────────────────────────────',
    'function openModal(repoName,itemId){',
    '  var repo=null;',
    '  for(var _ri=0;_ri<ALL_REPOS.length;_ri++){if(ALL_REPOS[_ri].name===repoName){repo=ALL_REPOS[_ri];break;}}',
    '  if(!repo) return;',
    '  var item=null;',
    '  for(var _ii=0;_ii<repo.items.length;_ii++){if(repo.items[_ii].id===itemId){item=repo.items[_ii];break;}}',
    '  if(!item) return;',
    '',
    '  document.getElementById("mTitle").textContent=itemId+" \xb7 "+repoName+" ("+repo.appName+")";',
    '',
    '  var sc=STATUS_CLASS[item.status]||"s-na";',
    '  var sl=STATUS_LABEL[item.status]||item.status;',
    '  var fbStore=loadFeedbackStore();',
    '',
    '  var stFbMeta=JSON.stringify({scope:"status",app:repo.appName,repo:repoName,itemId:itemId});',
    '  var stFbKeyV=feedbackKey("status",repo.appName,repoName,itemId);',
    '  var stFbState=fbStore[stFbKeyV]||null;',
    '  var stGoodCls=stFbState&&stFbState.verdict==="correct"?" active":"";',
    '  var stBadCls=stFbState&&stFbState.verdict==="incorrect"?" active":"";',
    '  var stNoteVal=stFbState&&stFbState.note?E(stFbState.note):"";',
    String.raw`  var stFbLabel=stFbState?(stFbState.verdict==="correct"?"\u2713 Marked correct":"\u2717 Marked incorrect"):"";`,
    String.raw`  var stFbHTML="<div class=\"fbblock\"><div class=\"fbnote-row\"><input type=\"text\" class=\"fbnote\" placeholder=\"Why correct/incorrect? (optional)\" value=\""+stNoteVal+"\"></div>"+`,
    String.raw`    "<div class=\"evfb\"><button type=\"button\" class=\"fbbtn"+stGoodCls+"\" data-verdict=\"correct\" data-fb='"+E(stFbMeta)+"'>\uD83D\uDC4D Correct</button>"+`,
    String.raw`    "<button type=\"button\" class=\"fbbtn"+stBadCls+"\" data-verdict=\"incorrect\" data-fb='"+E(stFbMeta)+"'>\uD83D\uDC4E Incorrect</button>"+`,
    String.raw`    "<span class=\"fbstate\">"+E(stFbLabel)+"</span></div></div>";`,
    '',
    '  var evHTML="";',
    '  if(item.evidence&&item.evidence.length>0){',
    '    var rows="";',
    '    for(var _ei=0;_ei<item.evidence.length;_ei++){',
    '      var ev=item.evidence[_ei];',
    '      var fbMeta=JSON.stringify({scope:"evidence",app:repo.appName,repo:repoName,itemId:itemId,file:ev.file,line:ev.line,pattern:ev.pattern});',
    '      var fbKeyV=feedbackKey("evidence",repo.appName,repoName,itemId,ev.file,ev.line,ev.pattern);',
    '      var fbState=fbStore[fbKeyV]||null;',
    '      var goodCls=fbState&&fbState.verdict==="correct"?" active":"";',
    '      var badCls=fbState&&fbState.verdict==="incorrect"?" active":"";',
    '      var evNoteVal=fbState&&fbState.note?E(fbState.note):"";',
    String.raw`      var fbLabel=fbState?(fbState.verdict==="correct"?"\u2713 Marked correct":"\u2717 Marked incorrect"):"";`,
    String.raw`      var evLangHTML=ev.lang?" <span class=\"chip\" title=\"Language of matched file\">"+E(ev.lang)+"</span>":"";`,
    String.raw`      rows+="<li class=\"evitem\">"+`,
    String.raw`        "<div class=\"evfile\">&#128196; "+E(ev.file)+evLangHTML+"</div>"+`,
    String.raw`        "<div class=\"evmeta\">Line "+ev.line+" &nbsp;&middot;&nbsp; pattern: <code>"+E(ev.pattern)+"</code></div>"+`,
    String.raw`        "<div class=\"evtext\">"+E(ev.text)+"</div>"+`,
    String.raw`        "<div class=\"fbblock\"><div class=\"fbnote-row\"><input type=\"text\" class=\"fbnote\" placeholder=\"Why correct/incorrect? (optional)\" value=\""+evNoteVal+"\"></div>"+`,
    String.raw`        "<div class=\"evfb\"><button type=\"button\" class=\"fbbtn"+goodCls+"\" data-verdict=\"correct\" data-fb='"+E(fbMeta)+"'>\uD83D\uDC4D Correct</button>"+`,
    String.raw`        "<button type=\"button\" class=\"fbbtn"+badCls+"\" data-verdict=\"incorrect\" data-fb='"+E(fbMeta)+"'>\uD83D\uDC4E Incorrect</button>"+`,
    String.raw`        "<span class=\"fbstate\">"+E(fbLabel)+"</span></div></div>"+`,
    '        "</li>";',
    '    }',
    String.raw`    evHTML="<div class=\"ms\"><h3>Evidence ("+item.evidence.length+" match"+(item.evidence.length!==1?"es":"")+")</h3><ul class=\"evlist\">"+rows+"</ul></div>";`,
    '  } else {',
    String.raw`    evHTML="<div class=\"ms\"><h3>Evidence</h3><p style=\"color:var(--muted)\">No matching patterns found in this repository.</p></div>";`,
    '  }',
    '',
    '  var ptHTML="";',
    '  if(item.patternsSearched&&item.patternsSearched.length>0){',
    '    var chips="";',
    '    for(var _pi=0;_pi<item.patternsSearched.length;_pi++){',
    String.raw`      chips+="<span class=\"chip\">"+E(item.patternsSearched[_pi])+"</span>";`,
    '    }',
    String.raw`    var ptNote=item.patternsSource==="example"?"<p style=\"color:var(--muted);font-size:.66rem;margin-top:4px\">\u24D8 Scan hint had no extractable keywords \u2014 patterns derived from the Example instead.</p>":"";`,
    String.raw`    ptHTML="<div class=\"ms\"><h3>Patterns Searched ("+item.patternsSearched.length+")</h3><div class=\"chips\">"+chips+"</div>"+ptNote+"</div>";`,
    '  }',
    '',
    '  document.getElementById("mBody").innerHTML=',
    String.raw`    "<div class=\"ms\"><h3>Status</h3><span class=\"stb "+sc+"\" style=\"cursor:default\">"+sl+"</span>"+stFbHTML+"</div>"+`,
    String.raw`    "<div class=\"ms\"><h3>Checklist Item</h3><p>"+E(item.item)+"</p></div>"+`,
    String.raw`    "<div class=\"ms\"><h3>Scan Hint</h3><div class=\"hint\">"+E(item.scanHint||"")+"</div></div>"+`,
    '    evHTML+ptHTML;',
    '',
    '  document.getElementById("modal").classList.add("open");',
    '}',
    '',
    'function openItemModal(itemId){',
    '  var item=null;',
    '  for(var _vi=0;_vi<ALL_ITEMS.length;_vi++){ if(ALL_ITEMS[_vi].id===itemId){ item=ALL_ITEMS[_vi]; break; } }',
    '  if(!item) return;',
    '',
    '  document.getElementById("mTitle").textContent=itemId+" \xb7 Item Details";',
    '',
    String.raw`  var exMatch=item.example?item.example.match(/^(?:\/\/\s*)?([\w.\-\/]+\.(?:md|yml|yaml|json|sql|env|conf|properties|ts|js|py))\s*:\s*(.+)$/):null;`,
    String.raw`  var exFileHTML=exMatch?"<div class=\"evfile\">&#128196; "+E(exMatch[1])+"</div>":"";`,
    '  var exBody=exMatch?exMatch[2]:item.example;',
    String.raw`  var exampleHTML=item.example?"<div class=\"ms\"><h3>Example</h3>"+exFileHTML+"<div class=\"example-block\">"+E(exBody)+"</div></div>":"";`,
    String.raw`  var sevHTML=item.severity?"<span class=\"sevb sevb-"+E(item.severity)+"\">"+E(item.severity)+"</span>":"<span style=\"color:var(--muted)\">\u2014</span>";`,
    String.raw`  var priHTML=item.priority?"<span class=\"prib prib-"+E(item.priority)+"\">"+E(item.priority)+"</span>":"<span style=\"color:var(--muted)\">\u2014</span>";`,
    String.raw`  var vTier=(item.focusVerdict||"").match(/^P(\d)/i);`,
    '  var vTierCls=vTier?"vrb-p"+vTier[1]:"vrb";',
    String.raw`  var vHTML=item.focusVerdict?"<span class=\""+vTierCls+"\">"+E(item.focusVerdict)+"</span>":"<span style=\"color:var(--muted)\">\u2014</span>";`,
    '  var scoreHTML=item.focusScore!=null?" &nbsp;(score "+item.focusScore+")":"";',
    '  var fvVal2=item.finalVerdict||"Not Ranked";',
    '  var fvCls2=item.finalVerdict==="Do First"?"fvb-dofirst":item.finalVerdict==="Optional"?"fvb-optional":"fvb-notranked";',
    String.raw`  var finalVerdictHTML="<div class=\"ms\"><h3>Final Verdict</h3><span class=\""+fvCls2+"\">"+E(fvVal2)+"</span>"+`,
    String.raw`    "<div style=\"margin-top:6px;font-size:.72rem;color:var(--muted)\">EA Priority: "+E(item.eaPriority||"\u2014")+" &nbsp;\u00b7&nbsp; OPS Priority: "+E(item.opsPriority||"\u2014")+"</div></div>";`,
    '',
    '  document.getElementById("mBody").innerHTML=',
    String.raw`    "<div class=\"ms\"><h3>Checklist Item</h3><p>"+E(item.item)+"</p></div>"+`,
    '    exampleHTML+',
    String.raw`    "<div class=\"ms\"><h3>Severity</h3>"+sevHTML+"</div>"+`,
    String.raw`    "<div class=\"ms\"><h3>Priority</h3>"+priHTML+"</div>"+`,
    String.raw`    "<div class=\"ms\"><h3>Focus Verdict</h3>"+vHTML+scoreHTML+"</div>"+`,
    '    finalVerdictHTML;',
    '',
    '  document.getElementById("modal").classList.add("open");',
    '}',
    '',
    'function closeModal(){document.getElementById("modal").classList.remove("open");}',
    'function handleBgClick(ev){if(ev.target===document.getElementById("modal"))closeModal();}',
    'document.addEventListener("keydown",function(ev){if(ev.key==="Escape")closeModal();});',
    '',
    '// Filter listeners',
    '// Role / Subsection / Item / Final Verdict are a 4-way facet: changing any',
    '// one of them recomputes the option lists of the other three via refreshFacetedFilters().',
    '// App narrows Repository options the same (one-directional) way.',
    'document.getElementById("fApp").addEventListener("change",function(){repopulateRepoFilter();buildTable();});',
    'document.getElementById("fAppMode").addEventListener("change",function(){repopulateRepoFilter();buildTable();});',
    'document.getElementById("fRepo").addEventListener("change",buildTable);',
    'document.getElementById("fRepoMode").addEventListener("change",buildTable);',
    'document.getElementById("fRole").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'document.getElementById("fRoleMode").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'document.getElementById("fSub").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'document.getElementById("fSubMode").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'document.getElementById("fItem").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'document.getElementById("fItemMode").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'document.getElementById("fFinalVerdict").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'document.getElementById("fFinalVerdictMode").addEventListener("change",function(){refreshFacetedFilters();buildTable();});',
    'var _fIds=["fStatus"];',
    'for(var _fi=0;_fi<_fIds.length;_fi++){',
    '  document.getElementById(_fIds[_fi]).addEventListener("change",buildTable);',
    '}',
    'document.getElementById("fSearch").addEventListener("input",buildTable);',
    'var _multiFilterBoxIds=["fApp","fRepo","fRole","fSub","fItem","fFinalVerdict"];',
    'var _multiFilterModeIds=["fAppMode","fRepoMode","fRoleMode","fSubMode","fItemMode","fFinalVerdictMode"];',
    'document.getElementById("btnReset").addEventListener("click",function(){',
    '  for(var _ri=0;_ri<_fIds.length;_ri++) document.getElementById(_fIds[_ri]).value="";',
    '  for(var _mb=0;_mb<_multiFilterBoxIds.length;_mb++){',
    '    var _cbEls=document.querySelectorAll("#"+_multiFilterBoxIds[_mb]+" input[type=checkbox]");',
    '    for(var _cbi=0;_cbi<_cbEls.length;_cbi++) _cbEls[_cbi].checked=false;',
    '  }',
    '  for(var _mm=0;_mm<_multiFilterModeIds.length;_mm++) document.getElementById(_multiFilterModeIds[_mm]).value="include";',
    '  document.getElementById("fSearch").value="";',
    '  refreshFacetedFilters();',
    '  repopulateRepoFilter();',
    '  buildTable();',
    '});',
    '',
    'buildTable();',
    '',
    '// ── Dark / Light mode toggle ────────────────────────────────────────────',
    'var _light=localStorage.getItem("theme")?localStorage.getItem("theme")==="light":window.matchMedia("(prefers-color-scheme:light)").matches;',
    'function applyTheme(){',
    '  document.body.classList.toggle("light",_light);',
    '  var btn=document.getElementById("btnMode");',
    String.raw`  if(btn) btn.textContent=_light?"\uD83C\uDF19":"\u2600\uFE0F";`,
    '}',
    'applyTheme();',
    'document.getElementById("btnMode").addEventListener("click",function(){',
    '  _light=!_light;',
    '  localStorage.setItem("theme",_light?"light":"dark");',
    '  applyTheme();',
    '});',
    '',
    '// ── Text-size (zoom) control ─────────────────────────────────────────────',
    'var FONT_MIN=12, FONT_MAX=22, FONT_STEP=2, FONT_DEFAULT=14;',
    'var _fontSize=parseInt(localStorage.getItem("fontSize"),10) || FONT_DEFAULT;',
    'function applyFontSize(){',
    '  document.documentElement.style.fontSize=_fontSize+"px";',
    '}',
    'applyFontSize();',
    'document.getElementById("btnFontDec").addEventListener("click",function(){',
    '  _fontSize=Math.max(FONT_MIN,_fontSize-FONT_STEP);',
    '  localStorage.setItem("fontSize",_fontSize);',
    '  applyFontSize();',
    '});',
    'document.getElementById("btnFontInc").addEventListener("click",function(){',
    '  _fontSize=Math.min(FONT_MAX,_fontSize+FONT_STEP);',
    '  localStorage.setItem("fontSize",_fontSize);',
    '  applyFontSize();',
    '});',
    'document.getElementById("btnFontReset").addEventListener("click",function(){',
    '  _fontSize=FONT_DEFAULT;',
    '  localStorage.setItem("fontSize",_fontSize);',
    '  applyFontSize();',
    '});',
    '',
    '// ── Table data export (Excel / JSON / PDF) ───────────────────────────────',
    '// Reuses whatever rows/columns are currently visible in the table (i.e.',
    '// respects the active filters), captured into LAST_VIS_ITEMS/LAST_VIS_REPOS',
    '// by buildTable().',
    'function downloadBlob(blob,filename){',
    '  var url=URL.createObjectURL(blob);',
    '  var a=document.createElement("a");',
    '  a.href=url; a.download=filename;',
    '  document.body.appendChild(a); a.click(); document.body.removeChild(a);',
    '  URL.revokeObjectURL(url);',
    '}',
    '',
    '// -- Shared table builders (used by both XLSX and JSON export) -----------',
    'function buildSummaryTable(){',
    '  var appSel=getCheckedValues("fApp");',
    '  var appMode=document.getElementById("fAppMode").value;',
    '  var headers=["App","Fully Comply","Partial Comply","Not Comply","N/A","Score (%)","Repos","Files Scanned"];',
    '  var rows=[];',
    '  for(var _si=0;_si<DATA.apps.length;_si++){',
    '    var app=DATA.apps[_si];',
    '    if(!matchMultiFilter(app.name,appSel,appMode)) continue;',
    '    var s=app.summary;',
    '    rows.push([app.name,String(s.fully_comply),String(s.partial_comply),String(s.not_comply),String(s.not_applicable),String(s.score),String(app.repos.length),String(s.fileCount)]);',
    '  }',
    '  return {headers:headers,rows:rows};',
    '}',
    'function buildRepoTable(){',
    '  var headers=["App","Repository","Fully Comply","Partial Comply","Not Comply","N/A","Score (%)","Files Scanned"];',
    '  var rows=[];',
    '  for(var _rti=0;_rti<LAST_VIS_REPOS.length;_rti++){',
    '    var rp=LAST_VIS_REPOS[_rti];',
    '    var rs=rp.summary;',
    '    rows.push([rp.appName,rp.name,String(rs.fully_comply),String(rs.partial_comply),String(rs.not_comply),String(rs.not_applicable),String(rs.score),String(rp.fileCount)]);',
    '  }',
    '  return {headers:headers,rows:rows};',
    '}',
    'function buildChecklistTable(){',
    '  var headers=["ID","Role","Subsection","Item","Severity","Priority","Focus Verdict","EA Priority","OPS Priority","Final Verdict","Scannable"];',
    '  for(var _hr=0;_hr<LAST_VIS_REPOS.length;_hr++) headers.push(LAST_VIS_REPOS[_hr].name);',
    '  var rows=[];',
    '  for(var _ei=0;_ei<LAST_VIS_ITEMS.length;_ei++){',
    '    var it=LAST_VIS_ITEMS[_ei];',
    '    var row=[it.id,it.role,it.subsection,it.item,it.severity,it.priority,it.focusVerdict,it.eaPriority||"",it.opsPriority||"",it.finalVerdict||"Not Ranked",it.scannable];',
    '    for(var _erv=0;_erv<LAST_VIS_REPOS.length;_erv++){',
    '      var rv=LAST_VIS_REPOS[_erv];',
    '      var ir=RL[rv.name]&&RL[rv.name][it.id];',
    '      row.push(ir?(STATUS_LABEL[ir.status]||ir.status):"");',
    '    }',
    '    rows.push(row);',
    '  }',
    '  return {headers:headers,rows:rows};',
    '}',
    '',
    '// -- Minimal dependency-free .xlsx writer (multi-sheet, uncompressed ZIP) --',
    '// Cells are written as inline strings (no shared-strings table needed).',
    '// The ZIP is written with the "store" method (no deflate), which keeps the',
    '// implementation small while remaining a fully valid, Excel-openable file.',
    'function xmlEscape(v){',
    '  return String(v==null?"":v)',
    '    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")',
    String.raw`    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"");`,
    '}',
    'function colLetter(idx){',
    '  var n=idx+1, s="";',
    '  while(n>0){ var rem=(n-1)%26; s=String.fromCharCode(65+rem)+s; n=Math.floor((n-1)/26); }',
    '  return s;',
    '}',
    'function buildSheetXml(table){',
    '  var allRows=[table.headers].concat(table.rows);',
    '  var out=[\'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\',',
    '    \'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>\'];',
    '  for(var r=0;r<allRows.length;r++){',
    '    var rowNum=r+1, cells=[], rowData=allRows[r];',
    '    for(var c=0;c<rowData.length;c++){',
    '      var ref=colLetter(c)+rowNum;',
    '      cells.push(\'<c r="\'+ref+\'" t="inlineStr"><is><t xml:space="preserve">\'+xmlEscape(rowData[c])+\'</t></is></c>\');',
    '    }',
    '    out.push(\'<row r="\'+rowNum+\'">\'+cells.join("")+"</row>");',
    '  }',
    '  out.push("</sheetData></worksheet>");',
    '  return out.join("");',
    '}',
    'function u8FromString(str){ return new TextEncoder().encode(str); }',
    'var _crcTable=null;',
    'function crc32(bytes){',
    '  if(!_crcTable){',
    '    _crcTable=[];',
    '    for(var n=0;n<256;n++){',
    '      var c=n;',
    '      for(var k=0;k<8;k++){ c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1); }',
    '      _crcTable[n]=c>>>0;',
    '    }',
    '  }',
    '  var crc=0^(-1);',
    '  for(var i=0;i<bytes.length;i++){ crc=(crc>>>8)^_crcTable[(crc^bytes[i])&0xFF]; }',
    '  return (crc^(-1))>>>0;',
    '}',
    'function dosDateTime(){',
    '  var d=new Date();',
    '  var time=((d.getHours()&0x1F)<<11)|((d.getMinutes()&0x3F)<<5)|((Math.floor(d.getSeconds()/2))&0x1F);',
    '  var date=(((d.getFullYear()-1980)&0x7F)<<9)|(((d.getMonth()+1)&0xF)<<5)|(d.getDate()&0x1F);',
    '  return {time:time,date:date};',
    '}',
    'function pushU16(arr,v){ arr.push(v&0xFF,(v>>>8)&0xFF); }',
    'function pushU32(arr,v){ arr.push(v&0xFF,(v>>>8)&0xFF,(v>>>16)&0xFF,(v>>>24)&0xFF); }',
    'function pushBytes(arr,bytes){ for(var i=0;i<bytes.length;i++) arr.push(bytes[i]); }',
    'function zipStore(files){',
    '  var body=[], central=[], offset=0, dt=dosDateTime(), entries=[];',
    '  for(var i=0;i<files.length;i++){',
    '    var f=files[i], nameBytes=u8FromString(f.name), data=f.data, crc=crc32(data), localOffset=offset;',
    '    var lh=[];',
    '    pushU32(lh,0x04034b50); pushU16(lh,20); pushU16(lh,0); pushU16(lh,0);',
    '    pushU16(lh,dt.time); pushU16(lh,dt.date); pushU32(lh,crc);',
    '    pushU32(lh,data.length); pushU32(lh,data.length);',
    '    pushU16(lh,nameBytes.length); pushU16(lh,0); pushBytes(lh,nameBytes);',
    '    pushBytes(body,lh); pushBytes(body,data);',
    '    offset += lh.length + data.length;',
    '    entries.push({name:nameBytes,crc:crc,size:data.length,offset:localOffset});',
    '  }',
    '  var centralStart=offset;',
    '  for(var j=0;j<entries.length;j++){',
    '    var e=entries[j], ch=[];',
    '    pushU32(ch,0x02014b50); pushU16(ch,20); pushU16(ch,20); pushU16(ch,0); pushU16(ch,0);',
    '    pushU16(ch,dt.time); pushU16(ch,dt.date); pushU32(ch,e.crc);',
    '    pushU32(ch,e.size); pushU32(ch,e.size);',
    '    pushU16(ch,e.name.length); pushU16(ch,0); pushU16(ch,0); pushU16(ch,0); pushU16(ch,0);',
    '    pushU32(ch,0); pushU32(ch,e.offset); pushBytes(ch,e.name);',
    '    pushBytes(central,ch);',
    '  }',
    '  var end=[];',
    '  pushU32(end,0x06054b50); pushU16(end,0); pushU16(end,0);',
    '  pushU16(end,entries.length); pushU16(end,entries.length);',
    '  pushU32(end,central.length); pushU32(end,centralStart); pushU16(end,0);',
    '  return new Uint8Array(body.concat(central).concat(end));',
    '}',
    'function exportTableAsXlsx(){',
    '  if(LAST_VIS_ITEMS.length===0){ window.alert("No rows to export — adjust filters first."); return; }',
    '  var sheets=[',
    '    {name:"Summary",table:buildSummaryTable()},',
    '    {name:"Repositories",table:buildRepoTable()},',
    '    {name:"Checklist Items",table:buildChecklistTable()}',
    '  ];',
    '  var contentTypes=\'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\'',
    '    +\'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\'',
    '    +\'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\'',
    '    +\'<Default Extension="xml" ContentType="application/xml"/>\'',
    '    +\'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>\'',
    '    +\'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>\'',
    '    +sheets.map(function(_sh,_i){ return \'<Override PartName="/xl/worksheets/sheet\'+(_i+1)+\'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>\'; }).join("")',
    '    +"</Types>";',
    '  var rootRels=\'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\'',
    '    +\'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\'',
    '    +\'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>\'',
    '    +"</Relationships>";',
    '  var workbookRels=\'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\'',
    '    +\'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\'',
    '    +sheets.map(function(_sh,_i){ return \'<Relationship Id="rId\'+(_i+1)+\'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet\'+(_i+1)+\'.xml"/>\'; }).join("")',
    '    +\'<Relationship Id="rId\'+(sheets.length+1)+\'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>\'',
    '    +"</Relationships>";',
    '  var workbookXml=\'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\'',
    '    +\'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>\'',
    '    +sheets.map(function(_sh,_i){ return \'<sheet name="\'+xmlEscape(_sh.name)+\'" sheetId="\'+(_i+1)+\'" r:id="rId\'+(_i+1)+\'"/>\'; }).join("")',
    '    +"</sheets></workbook>";',
    '  var stylesXml=\'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\'',
    '    +\'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">\'',
    '    +\'<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>\'',
    '    +\'<fills count="1"><fill><patternFill patternType="none"/></fill></fills>\'',
    '    +\'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>\'',
    '    +\'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>\'',
    '    +\'<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>\'',
    '    +"</styleSheet>";',
    '  var files=[',
    '    {name:"[Content_Types].xml",data:u8FromString(contentTypes)},',
    '    {name:"_rels/.rels",data:u8FromString(rootRels)},',
    '    {name:"xl/workbook.xml",data:u8FromString(workbookXml)},',
    '    {name:"xl/_rels/workbook.xml.rels",data:u8FromString(workbookRels)},',
    '    {name:"xl/styles.xml",data:u8FromString(stylesXml)}',
    '  ];',
    '  for(var _fi=0;_fi<sheets.length;_fi++){',
    '    files.push({name:"xl/worksheets/sheet"+(_fi+1)+".xml",data:u8FromString(buildSheetXml(sheets[_fi].table))});',
    '  }',
    '  var zipBytes=zipStore(files);',
    '  var blob=new Blob([zipBytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});',
    '  downloadBlob(blob,"checklist-report-"+Date.now()+".xlsx");',
    '}',
    'function exportTableAsJson(){',
    '  if(LAST_VIS_ITEMS.length===0){ window.alert("No rows to export — adjust filters first."); return; }',
    '  var rows=[];',
    '  for(var _ji=0;_ji<LAST_VIS_ITEMS.length;_ji++){',
    '    var jit=LAST_VIS_ITEMS[_ji];',
    '    var statuses={};',
    '    for(var _jrv=0;_jrv<LAST_VIS_REPOS.length;_jrv++){',
    '      var jrv=LAST_VIS_REPOS[_jrv];',
    '      var jir=RL[jrv.name]&&RL[jrv.name][jit.id];',
    '      statuses[jrv.name]=jir?jir.status:null;',
    '    }',
    '    rows.push({id:jit.id,role:jit.role,subsection:jit.subsection,item:jit.item,severity:jit.severity,priority:jit.priority,focusVerdict:jit.focusVerdict,eaPriority:jit.eaPriority,opsPriority:jit.opsPriority,finalVerdict:jit.finalVerdict,scannable:jit.scannable,statuses:statuses});',
    '  }',
    '  var payload={exportedAt:new Date().toISOString(),checklistSpec:DATA.reportMeta.checklistSpec,items:rows};',
    '  var blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});',
    '  downloadBlob(blob,"checklist-report-"+Date.now()+".json");',
    '}',
    'function exportTableAsPdf(){',
    '  if(LAST_VIS_ITEMS.length===0){ window.alert("No rows to export — adjust filters first."); return; }',
    '  window.print();',
    '}',
    'var expMenuEl=document.getElementById("expMenu");',
    'var expMenuBtn=document.getElementById("btnExportMenu");',
    'function setExportMenuOpen(open){',
    '  expMenuEl.hidden=!open;',
    '  expMenuBtn.setAttribute("aria-expanded",String(open));',
    '}',
    'expMenuBtn.addEventListener("click",function(ev){',
    '  ev.stopPropagation();',
    '  setExportMenuOpen(expMenuEl.hidden);',
    '});',
    'document.getElementById("btnExportExcel").addEventListener("click",function(){ setExportMenuOpen(false); exportTableAsXlsx(); });',
    'document.getElementById("btnExportJson").addEventListener("click",function(){ setExportMenuOpen(false); exportTableAsJson(); });',
    'document.getElementById("btnExportPdf").addEventListener("click",function(){ setExportMenuOpen(false); exportTableAsPdf(); });',
    'document.addEventListener("click",function(ev){',
    '  if(!expMenuEl.hidden && !expMenuEl.contains(ev.target) && ev.target!==expMenuBtn) setExportMenuOpen(false);',
    '});',
    '',
    '// ── Evidence review feedback ─────────────────────────────────────────────',
    '// Reviewers mark each evidence snippet correct/incorrect; verdicts stay',
    '// only in localStorage for this browser and can be exported as JSON for a',
    '// human to read/edit \u2014 intentionally NOT read back by scan.js or baked',
    '// into the generated report; feedback stays purely human-editable data.',
    'var FEEDBACK_KEY="reviewFeedback";',
    'function feedbackKey(scope,app,repo,itemId,file,line,pattern){',
    '  return scope==="status"',
    '    ? "status|"+app+"|"+repo+"|"+itemId',
    '    : "evidence|"+app+"|"+repo+"|"+itemId+"|"+file+"|"+line+"|"+pattern;',
    '}',
    'function loadFeedbackStore(){',
    '  try { return JSON.parse(localStorage.getItem(FEEDBACK_KEY)||"{}"); }',
    '  catch(e) { return {}; }',
    '}',
    '// True when ANY feedback (status-level, or any evidence-level) exists for',
    '// this (repo,item) pair, recorded in this browser session. Used to render',
    '// a small indicator on the table cell so reviewed items are visible at a',
    '// glance instead of requiring a click into the modal to find out.',
    'function hasFeedback(rv,ir,fbStore){',
    '  var statusKey=feedbackKey("status",rv.appName,rv.name,ir.id);',
    '  if(fbStore[statusKey]) return true;',
    '  if(ir.evidence){',
    '    for(var _fi=0;_fi<ir.evidence.length;_fi++){',
    '      var _ev=ir.evidence[_fi];',
    '      var evKey=feedbackKey("evidence",rv.appName,rv.name,ir.id,_ev.file,_ev.line,_ev.pattern);',
    '      if(fbStore[evKey]) return true;',
    '    }',
    '  }',
    '  return false;',
    '}',
    'function saveFeedbackStore(store){',
    '  localStorage.setItem(FEEDBACK_KEY,JSON.stringify(store));',
    '  updateFeedbackCount();',
    '  buildTable(); // refresh 👁 markers immediately, same as clearFeedback() below',
    '}',
    'function updateFeedbackCount(){',
    '  var fbStore=loadFeedbackStore();',
    '  var n=Object.keys(fbStore).length;',
    '  var btn=document.getElementById("btnFeedbackMenu");',
    '  if(!btn) return;',
    String.raw`  btn.textContent="\u2B07 Feedback ("+n+")";`,
    '  btn.title="Evidence review feedback";',
    '}',
    'function recordFeedback(scope,app,repo,itemId,file,line,pattern,verdict,note){',
    '  var store=loadFeedbackStore();',
    '  var key=feedbackKey(scope,app,repo,itemId,file,line,pattern);',
    '  store[key]={scope:scope,app:app,repo:repo,itemId:itemId,file:file,line:line,pattern:pattern,verdict:verdict,note:note||null,ts:new Date().toISOString()};',
    '  saveFeedbackStore(store);',
    '}',
    'function exportFeedback(){',
    '  var store=loadFeedbackStore();',
    '  var entries=Object.keys(store).map(function(k){ return store[k]; });',
    '  if(entries.length===0){ window.alert("No evidence feedback recorded yet — click Correct/Incorrect on an evidence item first."); return; }',
    '  var payload={exportedAt:new Date().toISOString(),entries:entries};',
    '  var blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});',
    '  var url=URL.createObjectURL(blob);',
    '  var a=document.createElement("a");',
    '  a.href=url;',
    '  a.download="feedback-"+Date.now()+".json";',
    '  document.body.appendChild(a);',
    '  a.click();',
    '  document.body.removeChild(a);',
    '  URL.revokeObjectURL(url);',
    '}',
    'function clearFeedback(){',
    '  var fbStore=loadFeedbackStore();',
    '  var n=Object.keys(fbStore).length;',
    '  if(n===0){',
    '    window.alert("No evidence feedback recorded yet.");',
    '    return;',
    '  }',
    '  if(!window.confirm("Clear "+n+" recorded feedback entr"+(n===1?"y":"ies")+"? This only affects this browser and does not undo anything already exported.")) return;',
    '  localStorage.removeItem(FEEDBACK_KEY);',
    '  updateFeedbackCount();',
    '  buildTable(); // drop any 👁 marker that was only backed by the now-cleared session store',
    '}',
    'var fbMenuEl=document.getElementById("fbMenu");',
    'var fbMenuBtn=document.getElementById("btnFeedbackMenu");',
    'function setFeedbackMenuOpen(open){',
    '  fbMenuEl.hidden=!open;',
    '  fbMenuBtn.setAttribute("aria-expanded",String(open));',
    '}',
    'fbMenuBtn.addEventListener("click",function(ev){',
    '  ev.stopPropagation();',
    '  setFeedbackMenuOpen(fbMenuEl.hidden);',
    '});',
    'document.getElementById("btnFeedbackDownload").addEventListener("click",function(){',
    '  setFeedbackMenuOpen(false);',
    '  exportFeedback();',
    '});',
    'document.getElementById("btnFeedbackClear").addEventListener("click",function(){',
    '  setFeedbackMenuOpen(false);',
    '  clearFeedback();',
    '});',
    'document.addEventListener("click",function(ev){',
    '  if(!fbMenuEl.hidden && !fbMenuEl.contains(ev.target) && ev.target!==fbMenuBtn) setFeedbackMenuOpen(false);',
    '});',
    'document.addEventListener("keydown",function(ev){ if(ev.key==="Escape"){ setFeedbackMenuOpen(false); setExportMenuOpen(false); setExcludedMenuOpen(false); closeAllPopovers(); } });',
    'document.getElementById("mBody").addEventListener("click",function(ev){',
    '  var btn=ev.target.closest?ev.target.closest(".fbbtn"):null;',
    '  if(!btn) return;',
    '  var meta=JSON.parse(btn.getAttribute("data-fb"));',
    '  var verdict=btn.getAttribute("data-verdict");',
    '  var fbBlock=btn.closest(".fbblock");',
    '  var noteEl=fbBlock?fbBlock.querySelector(".fbnote"):null;',
    '  var noteVal=noteEl?noteEl.value.trim():"";',
    '  recordFeedback(meta.scope,meta.app,meta.repo,meta.itemId,meta.file,meta.line,meta.pattern,verdict,noteVal);',
    '  var group=btn.closest(".evfb");',
    '  if(group){',
    '    var allBtns=group.querySelectorAll(".fbbtn");',
    '    for(var _bi=0;_bi<allBtns.length;_bi++) allBtns[_bi].classList.toggle("active",allBtns[_bi]===btn);',
    '    var state=group.querySelector(".fbstate");',
    String.raw`    if(state) state.textContent=verdict==="correct"?"\u2713 Marked correct":"\u2717 Marked incorrect";`,
    '  }',
    '});',
    'updateFeedbackCount();',
    '',
    '// ── Excluded repos ─────────────────────────────────────────────────',
    '// A repo can be excluded from the Repository filter + table entirely (e.g. an',
    '// archived/deprecated repo). Kept in localStorage (like reviewFeedback) so it',
    '// persists across reloads; overview cards stay visible but dimmed, with a',
    '// per-card toggle button to re-include.',
    'var EXCLUDED_KEY="excludedRepos";',
    'function loadExcludedStore(){',
    '  try { return JSON.parse(localStorage.getItem(EXCLUDED_KEY)||"{}"); }',
    '  catch(e) { return {}; }',
    '}',
    'function saveExcludedStore(store){',
    '  localStorage.setItem(EXCLUDED_KEY,JSON.stringify(store));',
    '}',
    'function isRepoExcluded(app,repo){',
    '  var store=loadExcludedStore();',
    '  return !!(store[app]&&store[app][repo]);',
    '}',
    'function excludedCount(){',
    '  var store=loadExcludedStore(); var n=0;',
    '  for(var a in store){ if(!store.hasOwnProperty(a)) continue; for(var r in store[a]){ if(store[a].hasOwnProperty(r)&&store[a][r]) n++; } }',
    '  return n;',
    '}',
    'function setRepoExcluded(app,repo,excluded){',
    '  var store=loadExcludedStore();',
    '  if(excluded){',
    '    if(!store[app]) store[app]={};',
    '    store[app][repo]={ts:new Date().toISOString()};',
    '  } else if(store[app]){',
    '    delete store[app][repo];',
    '    if(Object.keys(store[app]).length===0) delete store[app];',
    '  }',
    '  saveExcludedStore(store);',
    '  updateExcludedUI();',
    '}',
    'function syncExcludedCardVisuals(){',
    '  var cards=document.querySelectorAll(".card[data-app]");',
    '  for(var _ci=0;_ci<cards.length;_ci++){',
    '    var card=cards[_ci];',
    '    var excluded=isRepoExcluded(card.getAttribute("data-app"),card.getAttribute("data-repo"));',
    '    card.classList.toggle("card-excluded",excluded);',
    '    var xbtn=card.querySelector(".repo-exclude-btn");',
    '    if(xbtn){',
    String.raw`      xbtn.innerHTML=excluded?"\u21A9 Include":"\u26D4 Exclude";`,
    '      xbtn.title=excluded?"Include this repo again in the table and Repository filter":"Exclude this repo from the table and Repository filter";',
    '      xbtn.classList.toggle("active",excluded);',
    '    }',
    '  }',
    '}',
    'function updateExcludedUI(){',
    '  var n=excludedCount();',
    '  var xmBtn=document.getElementById("btnExcludedMenu");',
    String.raw`  if(xmBtn) xmBtn.textContent="\u26D4 Excluded ("+n+")";`,
    '  syncExcludedCardVisuals();',
    '  repopulateRepoFilter();',
    '  buildTable();',
    '}',
    'function clearExcluded(){',
    '  var n=excludedCount();',
    '  if(n===0){ window.alert("No repos excluded yet."); return; }',
    '  if(!window.confirm("Clear "+n+" excluded repo(s)? They will reappear in the table and Repository filter.")) return;',
    '  localStorage.removeItem(EXCLUDED_KEY);',
    '  updateExcludedUI();',
    '}',
    'document.querySelector(".app-cards-wrap").addEventListener("click",function(ev){',
    '  var xbtn=ev.target.closest?ev.target.closest(".repo-exclude-btn"):null;',
    '  if(!xbtn) return;',
    '  ev.stopPropagation();',
    '  var xcard=xbtn.closest(".card");',
    '  if(!xcard) return;',
    '  var xapp=xcard.getAttribute("data-app");',
    '  var xrepo=xcard.getAttribute("data-repo");',
    '  setRepoExcluded(xapp,xrepo,!isRepoExcluded(xapp,xrepo));',
    '});',
    'var excludedMenuEl=document.getElementById("excludedMenu");',
    'var excludedMenuBtn=document.getElementById("btnExcludedMenu");',
    'function setExcludedMenuOpen(open){',
    '  excludedMenuEl.hidden=!open;',
    '  excludedMenuBtn.setAttribute("aria-expanded",String(open));',
    '}',
    'excludedMenuBtn.addEventListener("click",function(ev){',
    '  ev.stopPropagation();',
    '  setExcludedMenuOpen(excludedMenuEl.hidden);',
    '});',
    'document.getElementById("btnExcludedClear").addEventListener("click",function(){',
    '  setExcludedMenuOpen(false);',
    '  clearExcluded();',
    '});',
    'document.addEventListener("click",function(ev){',
    '  if(!excludedMenuEl.hidden && !excludedMenuEl.contains(ev.target) && ev.target!==excludedMenuBtn) setExcludedMenuOpen(false);',
    '});',
    'updateExcludedUI();',
  ].join('\n');
}

// ── HTML Generator ────────────────────────────────────────────────────────────
function generateHTML(combinedData) {
  const { reportMeta, apps } = combinedData;

  const genDate = new Date(reportMeta.generatedAt).toLocaleString('en-GB', {
    dateStyle: 'medium', timeStyle: 'short',
  });
  const appNames = apps.map((a) => esc(a.name)).join(' &nbsp;·&nbsp; ');
  const totalRepos = apps.reduce((s, a) => s + a.repos.length, 0);

  // ── Per-app collapsible cards ────────────────────────────────────────────────
  const ringR   = 20;
  const circumf = (2 * Math.PI * ringR).toFixed(2);
  const appCards = apps.map((app) => {
    const s      = app.summary;
    const col    = scoreColor(s.score);
    const dash   = ((s.score / 100) * 2 * Math.PI * ringR).toFixed(2);
    const date   = new Date(app.scanDate).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
    const safeId = esc(app.name);
    const repoCards = app.repos.map((repo) => {
      const rs       = repo.summary;
      const rc       = scoreColor(rs.score);
      const langDots = (repo.languages ?? []).map((l) =>
        `<span class="lang-dot" style="background:${esc(l.color)}" title="${esc(l.name)} ${l.pct}%"></span><span class="lang-name">${esc(l.name)}</span>`
      ).join(' ');
      const typeTags = (repo.repoType ? `<span class="tag">${esc(repo.repoType)}</span>` : '')
        + (repo.repoRoles ?? []).map((r) => `<span class="tag tag-role">${esc(r)}</span>`).join('')
        + (repo.databases ?? []).map((d) => `<span class="tag tag-db" title="Database engine">&#128451; ${esc(d)}</span>`).join('');
      const pairHTML = repo.pairedRepo
        ? `<div class="cpair" title="${esc(repo.pairedRepo)}">&#128279; deploys: ${esc(repo.pairedRepo)}</div>`
        : '';
      return [
        `<div class="card" data-app="${esc(app.name)}" data-repo="${esc(repo.name)}">`,
        '  <div class="cn-row">',
        `    <div class="cn" title="${esc(repo.name)}">${esc(repo.name)}</div>`,
        '    <button type="button" class="repo-exclude-btn" title="Exclude this repo from the table and Repository filter">&#9940; Exclude</button>',
        '  </div>',
        `  <div class="cp" title="${esc(repo.path)}">${esc(repo.path)}</div>`,
        '  <div class="csr">',
        '    <span>Score</span>',
        `    <span class="csv" style="color:${rc}">${rs.score}%</span>`,
        '  </div>',
        `  <div class="cbar"><div class="cbar-f" style="width:${rs.score}%;background:${rc}"></div></div>`,
        '  <div class="cstats">',
        `    <div class="cstat"><div class="dot" style="background:var(--green)"></div>${rs.fully_comply} Fully</div>`,
        `    <div class="cstat"><div class="dot" style="background:var(--orange)"></div>${rs.partial_comply} Partial</div>`,
        `    <div class="cstat"><div class="dot" style="background:var(--red)"></div>${rs.not_comply} Not</div>`,
        `    <div class="cstat"><div class="dot" style="background:var(--gray)"></div>${rs.not_applicable} N/A</div>`,
        '  </div>',
        renderVerdictGapBadges(repo.verdictGaps, 'cstats-gaps'),
        `  <div class="cfiles">${repo.fileCount} files scanned</div>`,
        langDots ? `  <div class="lang-bar">${langDots}</div>` : '',
        typeTags ? `  <div class="tag-row">${typeTags}</div>` : '',
        pairHTML,
        '</div>',
      ].filter(Boolean).join('\n');
    }).join('\n');

    return [
      `<div class="app-card" id="app-card-${safeId}">`,
      `  <button class="app-card-hdr" type="button" onclick="toggleApp('${safeId}')"`,
      `    aria-expanded="false" aria-controls="app-body-${safeId}">`,
      `    <svg width="50" height="50" viewBox="0 0 50 50" aria-hidden="true">`,
      `      <circle cx="25" cy="25" r="${ringR}" fill="none" stroke="var(--border)" stroke-width="6"/>`,
      `      <circle cx="25" cy="25" r="${ringR}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"`,
      `        stroke-dasharray="${dash} ${circumf}" transform="rotate(-90 25 25)"/>`,
      `      <text x="25" y="23" dominant-baseline="central" text-anchor="middle" class="ring-val" font-size="9">${s.score}%</text>`,
      `      <text x="25" y="33" dominant-baseline="central" text-anchor="middle" class="ring-lbl">score</text>`,
      '    </svg>',
      '    <div class="app-card-info">',
      `      <div class="app-card-name">${esc(app.name)}</div>`,
      '      <div class="app-card-stats">',
      `        <span style="color:var(--green)">${s.fully_comply} Fully</span> &nbsp;`,
      `        <span style="color:var(--orange)">${s.partial_comply} Partial</span> &nbsp;`,
      `        <span style="color:var(--red)">${s.not_comply} Not</span> &nbsp;`,
      `        <span style="color:var(--gray)">${s.not_applicable} N/A</span>`,
      '      </div>',
      renderVerdictGapBadges(s.verdictGaps, 'app-card-gaps'),
      `      <div class="app-card-meta">${app.repos.length} repo${app.repos.length === 1 ? '' : 's'} &nbsp;·&nbsp; ${s.fileCount} files &nbsp;·&nbsp; ${esc(date)}</div>`,
      '    </div>',
      `    <span class="app-card-score" style="color:${col}">${s.score}%</span>`,
      '    <span class="app-card-chevron">&#9654;</span>',
      '  </button>',
      `  <div class="app-card-body" id="app-body-${safeId}" hidden>`,
      `    <div class="cards">${repoCards}</div>`,
      '  </div>',
      '</div>',
    ].filter(Boolean).join('\n');
  }).join('\n');

  // ── App filter options (checkboxes — mirrors the Repository checklist below) ──
  const appOptions = apps
    .map((a) => `<label class="repo-check"><input type="checkbox" value="${esc(a.name)}">${esc(a.name)}</label>`)
    .join('\n        ');

  // All repo checkboxes (used as initial state for fRepo — a plain click-to-toggle
  // checklist rather than a native <select multiple>, which requires Ctrl/Cmd-click
  // and is not discoverable).
  const allRepoOptions = apps.flatMap((a) => a.repos)
    .map((r) => `<label class="repo-check"><input type="checkbox" value="${esc(r.name)}">${esc(r.name)}</label>`)
    .join('\n        ');

  // Sanitise JSON for safe embedding (prevent </script> injection)
  const jsonData = JSON.stringify(combinedData)
    .replaceAll(/<\/script>/gi, String.raw`<\/script>`)
    .replaceAll('<!--', String.raw`<\!--`);

  const clientJS = buildClientJS(jsonData);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${esc(reportMeta.checklistSpec)} · ${appNames}</title>
<style>${CSS}</style>
</head>
<body>

<!-- ── Top Bar ──────────────────────────────────────────────────────────────── -->
<header class="topbar">
  <div>
    <h1>
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M8 1 10 5.5H15L11 8.5 12.5 13 8 10.5 3.5 13 5 8.5 1 5.5H6Z" fill="#d29922"/>
      </svg>
      ${esc(reportMeta.checklistSpec)}
    </h1>
    <div class="sub">
      Checklist v${esc(String(reportMeta.checklistVersion))}
      &nbsp;·&nbsp; ${esc(String(reportMeta.totalItems))} items
      &nbsp;·&nbsp; ${esc(String(apps.length))} app${apps.length === 1 ? '' : 's'}
      &nbsp;·&nbsp; ${esc(String(totalRepos))} repo${totalRepos === 1 ? '' : 's'}
    </div>
  </div>
  <div class="topbar-actions">
    <div class="meta">
      Generated <strong>${esc(genDate)}</strong>
    </div>
    <div class="fontctl" title="Adjust text size">
      <button class="btn-mode" id="btnFontDec" type="button" title="Decrease text size" aria-label="Decrease text size">A&#8722;</button>
      <button class="btn-mode" id="btnFontReset" type="button" title="Reset text size" aria-label="Reset text size">A</button>
      <button class="btn-mode" id="btnFontInc" type="button" title="Increase text size" aria-label="Increase text size">A&#43;</button>
    </div>
    <div class="fbmenu-wrap">
      <button class="btn-mode btn-feedback" id="btnExportMenu" type="button" title="Export report data" aria-haspopup="true" aria-expanded="false">&#11015; Export</button>
      <div class="fbmenu" id="expMenu" hidden>
        <button type="button" id="btnExportExcel">&#128202; Export as Excel (.xlsx)</button>
        <button type="button" id="btnExportJson">&#128190; Export as JSON</button>
        <button type="button" id="btnExportPdf">&#128196; Export as PDF (Print)</button>
      </div>
    </div>
    <div class="fbmenu-wrap">
      <button class="btn-mode btn-feedback" id="btnFeedbackMenu" type="button" title="Evidence review feedback" aria-haspopup="true" aria-expanded="false">&#11015; Feedback (0)</button>
      <div class="fbmenu" id="fbMenu" hidden>
        <button type="button" id="btnFeedbackDownload">&#11015; Download JSON</button>
        <button type="button" id="btnFeedbackClear" class="fbmenu-danger">&#128465; Clear feedback</button>
      </div>
    </div>
    <div class="fbmenu-wrap">
      <button class="btn-mode btn-feedback" id="btnExcludedMenu" type="button" title="Repos excluded from the table and Repository filter" aria-haspopup="true" aria-expanded="false">&#9940; Excluded (0)</button>
      <div class="fbmenu" id="excludedMenu" hidden>
        <button type="button" id="btnExcludedClear" class="fbmenu-danger">&#128465; Clear all exclusions</button>
      </div>
    </div>
    <button class="btn-mode" id="btnMode" type="button" title="Toggle dark / light mode">&#x1F319;</button>
  </div>
</header>

<!-- ── Main Content ──────────────────────────────────────────────────────────── -->
<main class="main">

  <!-- App Overview — collapsible per-app cards -->
  <p class="sec-title">Application Overview</p>
  <div class="app-cards-wrap">
${appCards}
  </div>

  <!-- Filter Bar -->
  <div class="fbar">
    <div class="fg">
      <label id="fAppLabel">App</label>
      <div class="repo-filter-wrap">
        <button type="button" id="btnAppFilter" class="repo-filter-btn" aria-haspopup="true" aria-expanded="false" aria-labelledby="fAppLabel">
          <span id="fAppBtnLabel">All Apps</span><span class="repo-filter-chevron" aria-hidden="true"><span class="chev-up"></span><span class="chev-down"></span></span>
        </button>
        <div class="repo-popover" id="appPopover" hidden>
          <select id="fAppMode" class="repo-mode" title="Include or exclude the apps checked below">
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          <div id="fApp" class="repo-checklist" role="group" aria-labelledby="fAppLabel" title="Check any number of apps. Leave all unchecked for all.">
            ${appOptions}
          </div>
        </div>
      </div>
    </div>
    <div class="fg">
      <label id="fRepoLabel">Repository</label>
      <div class="repo-filter-wrap">
        <button type="button" id="btnRepoFilter" class="repo-filter-btn" aria-haspopup="true" aria-expanded="false" aria-labelledby="fRepoLabel">
          <span id="fRepoBtnLabel">All Repos</span><span class="repo-filter-chevron" aria-hidden="true"><span class="chev-up"></span><span class="chev-down"></span></span>
        </button>
        <div class="repo-popover" id="repoPopover" hidden>
          <select id="fRepoMode" class="repo-mode" title="Include or exclude the repositories checked below">
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          <div id="fRepo" class="repo-checklist" role="group" aria-labelledby="fRepoLabel" title="Check any number of repositories. Leave all unchecked for all.">
            ${allRepoOptions}
          </div>
        </div>
      </div>
    </div>
    <div class="fg">
      <label id="fRoleLabel">Role</label>
      <div class="repo-filter-wrap">
        <button type="button" id="btnRoleFilter" class="repo-filter-btn" aria-haspopup="true" aria-expanded="false" aria-labelledby="fRoleLabel">
          <span id="fRoleBtnLabel">All Roles</span><span class="repo-filter-chevron" aria-hidden="true"><span class="chev-up"></span><span class="chev-down"></span></span>
        </button>
        <div class="repo-popover" id="rolePopover" hidden>
          <select id="fRoleMode" class="repo-mode" title="Include or exclude the roles checked below">
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          <div id="fRole" class="repo-checklist" role="group" aria-labelledby="fRoleLabel" title="Check any number of roles. Leave all unchecked for all."></div>
        </div>
      </div>
    </div>
    <div class="fg">
      <label id="fSubLabel">Subsection</label>
      <div class="repo-filter-wrap">
        <button type="button" id="btnSubFilter" class="repo-filter-btn" aria-haspopup="true" aria-expanded="false" aria-labelledby="fSubLabel">
          <span id="fSubBtnLabel">All Subsections</span><span class="repo-filter-chevron" aria-hidden="true"><span class="chev-up"></span><span class="chev-down"></span></span>
        </button>
        <div class="repo-popover" id="subPopover" hidden>
          <select id="fSubMode" class="repo-mode" title="Include or exclude the subsections checked below">
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          <div id="fSub" class="repo-checklist" role="group" aria-labelledby="fSubLabel" title="Check any number of subsections. Leave all unchecked for all."></div>
        </div>
      </div>
    </div>
    <div class="fg">
      <label id="fItemLabel">Item</label>
      <div class="repo-filter-wrap">
        <button type="button" id="btnItemFilter" class="repo-filter-btn" aria-haspopup="true" aria-expanded="false" aria-labelledby="fItemLabel">
          <span id="fItemBtnLabel">All Items</span><span class="repo-filter-chevron" aria-hidden="true"><span class="chev-up"></span><span class="chev-down"></span></span>
        </button>
        <div class="repo-popover" id="itemPopover" hidden>
          <select id="fItemMode" class="repo-mode" title="Include or exclude the checklist items checked below">
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          <div id="fItem" class="repo-checklist wide-checklist" role="group" aria-labelledby="fItemLabel" title="Check any number of checklist items. Leave all unchecked for all."></div>
        </div>
      </div>
    </div>
    <div class="fg">
      <label id="fFinalVerdictLabel" title="EA/Ops-ranked subset only: computed from Verdict + EA Priority + OPS Priority">Final Verdict</label>
      <div class="repo-filter-wrap">
        <button type="button" id="btnFinalVerdictFilter" class="repo-filter-btn" aria-haspopup="true" aria-expanded="false" aria-labelledby="fFinalVerdictLabel">
          <span id="fFinalVerdictBtnLabel">All Final Verdicts</span><span class="repo-filter-chevron" aria-hidden="true"><span class="chev-up"></span><span class="chev-down"></span></span>
        </button>
        <div class="repo-popover" id="finalVerdictPopover" hidden>
          <select id="fFinalVerdictMode" class="repo-mode" title="Include or exclude the final verdicts checked below">
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          <div id="fFinalVerdict" class="repo-checklist" role="group" aria-labelledby="fFinalVerdictLabel" title="Check any number of final verdicts. Leave all unchecked for all."></div>
        </div>
      </div>
    </div>
    <div class="fg">
      <label for="fStatus">Status</label>
      <select id="fStatus">
        <option value="">All Status</option>
        <option value="fully_comply">Fully Comply</option>
        <option value="partial_comply">Partial Comply</option>
        <option value="not_comply">Not Comply</option>
        <option value="not_applicable">Not Applicable</option>
      </select>
    </div>
    <div class="fg">
      <label for="fSearch">Search</label>
      <input type="search" id="fSearch" placeholder="ID, item, subsection…" autocomplete="off">
    </div>
    <button class="btn-reset" id="btnReset" type="button">Reset</button>
    <div class="fcount" id="fcount"></div>
  </div>

  <!-- Results Table -->
  <div class="twrap">
    <div class="tscroll">
      <table id="mainTable">
        <thead id="tHead"></thead>
        <tbody id="tBody"></tbody>
      </table>
      <div class="empty" id="emptyState" style="display:none">
        No items match the current filters.
      </div>
    </div>
  </div>

</main>

<!-- ── Evidence Modal ────────────────────────────────────────────────────────── -->
<div class="mbg" id="modal" onclick="handleBgClick(event)">
  <div class="modal">
    <div class="mhdr">
      <h2 id="mTitle"></h2>
      <button class="mclose" type="button" onclick="closeModal()">&#x2715;</button>
    </div>
    <div class="mbody" id="mBody"></div>
  </div>
</div>

<script>
${clientJS}
</script>
</body>
</html>`;
}

// ── Main ──────────────────────────────────────────────────────────────────────
function main() {
  const args = process.argv.slice(2);
  let resultFile = null;
  let appFilter  = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--result' && args[i + 1]) resultFile = args[++i];
    if (args[i] === '--app'    && args[i + 1]) appFilter  = args[++i];
  }

  let combinedData;
  if (resultFile) {
    // Single specific file (backwards compat)
    let scanResult;
    try {
      scanResult = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
    } catch (err) {
      console.error(`Failed to read result file: ${resultFile}\n${err.message}`);
      process.exit(1);
    }
    combinedData = buildCombinedData([{ name: scanResult.scanMeta.app, files: [resultFile] }]);
  } else {
    const entries = findScanResultFiles(appFilter);
    const names   = entries.map((e) => e.name).join(', ');
    console.log(`Using: ${names}`);
    combinedData = buildCombinedData(entries);
  }

  const html    = generateHTML(combinedData);
  const outFile = path.join(REPORT_DIR, 'checklist-report.html');

  // Archive existing report to backup/ with a timestamp
  if (fs.existsSync(outFile)) {
    if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const ts         = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
    const backupFile = path.join(BACKUP_DIR, `checklist-report-${ts}.html`);
    fs.renameSync(outFile, backupFile);
    console.log(`Archived old : ${backupFile}`);
  }

  fs.writeFileSync(outFile, html, 'utf8');
  console.log(`Report saved : ${outFile}`);
  console.log(`Open with   : open "${outFile}"`);
}

main();
