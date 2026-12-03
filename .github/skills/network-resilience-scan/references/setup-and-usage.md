# Setup & Schema Reference — network-resilience-scan

## `.resilience-scan.json` (optional, at the scanned repo's own root)

```json
{
  "roles": ["E2E", "CALLER", "RECEIVER", "DATABASE"],
  "type": "API"
}
```

- **`roles`** — which checklist item roles this repo should be scanned
  against. Valid values are exactly `E2E`, `CALLER`, `RECEIVER`, `DATABASE`
  (must match a checklist item's `role` field to apply). Omit the file, or
  omit `roles`, and every checklist item is scanned (no role filter) — the
  default, zero-config behavior.
- **`type`** — a free-text display label shown in the report (e.g. `API`,
  `Worker`, `CI/CD`, `Helm`). Purely cosmetic, not used for filtering.
- **`itemIds`** / **`pairedRepo`** — advanced overrides, same meaning as the
  Helm auto-detection fields below.
- CLI flags `--roles a,b,c` / `--type X` override this file, which overrides
  Helm-naming auto-detection, which falls back to "scan every item".
- **DB auto-detect**: even with no `DATABASE` role configured, if scan.js
  detects a DB driver/connection-string signature in the source, the
  `DATABASE` role is auto-added so DB-related items still get scanned.

## Helm chart repo naming convention (auto-detected, no config needed)

If the scanned repo's own name (the `--repo` value, or the folder name by
default) starts with `helm-` or `helm_` (case-insensitive), it's
automatically treated as infra-config-only, even with **no**
`.resilience-scan.json`:

- `type` defaults to `"Helm"`, `roles` defaults to `[]`.
- Scan is restricted to the 5 items actually checkable from chart YAML:
  `CALLER-016`, `CALLER-017`, `CALLER-018`, `CALLER-019`, `CALLER-023`
  (hardcoded IP / DNS-service-discovery / health-probe checks).
- Auto-pairing with a sibling app repo (by name-stem match) does NOT apply
  in standalone mode — each install only ever sees itself, no siblings.
  Set `pairedRepo` explicitly in `.resilience-scan.json` if you want the
  "🔗 deploys: ..." label shown in the report.
- Any of `type` / `roles` / `itemIds` / `pairedRepo` can be overridden
  explicitly in `.resilience-scan.json` if the convention doesn't fit.

## Checklist item schema (`assets/network-resilience-scan-spec.json`)

```json
{
  "id": "E2E-002",
  "role": "E2E",
  "subsection": "Timeout Cascade Compliance",
  "item": "Human-readable requirement text",
  "severity": "critical | high | medium | low",
  "priority": "required | recommended | optional",
  "focus_score": 12,
  "focus_verdict": "P0 - Do First .. P5 - Optional/Later",
  "scannable": "code | partial | doc",
  "scan_hint": "prose describing what to search for; may embed a (regex: ...) pattern",
  "example": "short illustrative compliant code/config snippet",
  "checkType": "violation"
}
```

- **`scannable`** — how much a source-code scan alone can confirm:
  `code` = fully checkable in source, `partial` = code gives signal but a
  human still has to judge, `doc` = needs architecture/ADR review (always
  `not_applicable` from a pure code scan).
- **`scan_hint`** is mined for searchable patterns (quoted strings,
  `X-Http-Headers`, dotted config keys, camelCase/PascalCase identifiers,
  `@Annotations`, parenthetical keyword lists, `SCREAMING_SNAKE_CASE`, an
  embedded `(regex: ...)`). If it yields zero patterns, the item's
  `example` snippet is mined instead (`patternsSource: "example"` is then
  recorded for transparency in the report).
- **`checkType: "violation"`** (present on ~4 items, e.g. hardcoded-IP
  checks) flips the logic to anti-pattern search — see Status values below.
  Omit this field for the normal "look for positive compliance evidence"
  behavior.

### Status values (computed per item, per repo)

Normal items (no `checkType`, or any value other than `"violation"`):

| scannable | patterns found | hits | → status |
| --- | --- | --- | --- |
| `doc` | — | — | `not_applicable` |
| any | 0 | — | `not_applicable` (nothing to search for) |
| `partial` | >0 | 0 | `not_comply` |
| `partial` | >0 | >0 | `partial_comply` |
| `code` | >0 | 0 | `not_comply` |
| `code` | >0 | ratio ≥ 30% | `fully_comply` |
| `code` | >0 | ratio < 30% | `partial_comply` |

`checkType: "violation"` items (anti-pattern search):

| patterns found | hits | → status |
| --- | --- | --- |
| 0 | — | `not_applicable` |
| >0 | 0 | `fully_comply` (no violation evidence found) |
| >0 | >0 | `not_comply` (violation evidence found) |

## `ranking.json` (EA/Ops priority overrides)

Loaded automatically from the same folder as whichever checklist file is
used (`assets/ranking.json` here, colocated next to
`network-resilience-scan-spec.json`).

```json
{
  "description": "...",
  "items": {
    "E2E-002": { "eaPriority": "P0", "opsPriority": null }
  }
}
```

Only a curated subset of item ids needs to appear — anything absent gets
`eaPriority` / `opsPriority` / `finalVerdict` = `null` ("Not Ranked" in the
report). `finalVerdict` is **never stored**, always computed:

> `"Do First"` when `opsPriority === "Required"`, OR when `focus_verdict`
> starts with `"P0"` AND `eaPriority === "P0"`; otherwise `"Optional"`.

To scan against a different checklist, pass `--checklist path/to/spec.json`
and put a sibling `ranking.json` next to it (optional — omit it and every
item is simply "Not Ranked").

## Aggregating multiple repos into one big-picture report

Every standalone scan writes its own file:
`report/scan-result-<app>[__<repo>]-<timestamp>.json`. The `__<repo>`
suffix is added only when `--app` differs from `--repo` (i.e. you
explicitly grouped this repo under a shared app label) — a lone repo with
no `--app` override just writes `scan-result-<repo>-<timestamp>.json`.

To combine several repos' results into one report:

1. Scan each repo standalone, optionally passing the SAME `--app <name>`
   to repos that logically belong together (e.g. `--app myids` for every
   microservice in the "myids" application).
2. Copy every repo's `report/scan-result-*.json` into one aggregator
   project's `report/` folder (any repo running the plain `scan.js`/
   `report.js` pair — copying files in is all that's needed, no extra
   command).
3. Run `report.js` there. It groups files by the app portion of the
   filename, then **merges** every file sharing an app: repos are deduped
   by `repo.name`, keeping whichever file has the newest `scanMeta.scanDate`
   for that specific repo. This means:
   - Two different repos sharing one `--app` label both appear together
     under that app's card — neither silently overwrites the other on disk
     (the `__<repo>` suffix keeps their filenames distinct) nor in the
     merged report (they're combined, not replaced).
   - Re-scanning the SAME repo later correctly supersedes only its own
     entry, leaving sibling repos' results untouched.
4. `node report.js --app <name>` still works to view/regenerate just one
   app's merged card; `node report.js --result <specific-file.json>` still
   works to view exactly one file, bypassing merging entirely.

**Filename collision safety**: the character right after the app portion
differs between the two conventions (`-` for a lone app-only file vs `_`
for the `__repo` form), so a plain `startsWith()` prefix check (used when
archiving a repo's own previous result before writing a new one) can never
mistake one repo's file for a completely different repo's file that merely
starts with the same app name.

## File-walk exclusions (`scan.js`)

- **Dotfiles/dot-directories are always skipped** (`.git`, `.github` —
  including this skill's own installation folder wherever it lives —
  `.vscode`, `.idea`, etc.), except `.env`.
- **Additional non-dot directories skipped**: `node_modules`, `dist`,
  `build`, `coverage`, `vendor`, `cert`, `target`, `__pycache__`, `out`,
  `tmp`, `temp`, plus this tool's own output folders `report`, `backup`,
  `feedback` (relevant in standalone mode, since they sit right at the
  scanned repo root — without excluding them, old scan-result JSON /
  report HTML / feedback JSON would get walked as if they were application
  source, causing self-referential false-positive matches).
- **Binary extensions skipped**: images, archives, fonts, media,
  executables, `.db`/`.sqlite`, `.lock`, `.map`, `.log`.
- **Exact-basename exclusions**: `go.sum`, `package-lock.json`,
  `npm-shrinkwrap.json`, `yarn.lock`, `pnpm-lock.yaml`, `composer.lock`,
  `Gemfile.lock`, `Cargo.lock`, `poetry.lock`, `Pipfile.lock`, `mix.lock`,
  `flake.lock` — machine-generated hash blobs that cause false-positive
  substring matches.
- Files over 1 MB are skipped.
- For `checkType: "violation"` items only, doc-only files (`README`,
  `CHANGELOG`, `LICENSE`, `CONTRIBUTING`, etc., or `.md`/`.rst`/`.adoc`/
  `.txt` extensions) are excluded from the search — a hit only inside
  documentation can't be a real code violation. Regular positive-evidence
  checks still search docs (an ADR can legitimately BE the evidence).

## Review feedback loop

1. In the HTML report, each item/evidence row has 👍 Correct / 👎 Incorrect
   buttons plus a free-text note field; verdicts live in the browser's
   `localStorage` until exported.
2. **⬇ Feedback (n)** downloads everything recorded so far as
   `feedback-<timestamp>.json`. Move it into `feedback/` at the repo root.
3. Re-running `scan.js` reads every `feedback/*.json`, merges matching
   entries onto the scan result as `item.review` / `item.evidence[].review`
   (latest-timestamp wins if a batch and the live store disagree), and
   shows a "📝 Reviewed in a prior loop" badge next time the report is
   generated.
4. After a **full** scan (no `--app` flag), processed batch files are
   deleted — but everything is archived into `feedback/history.json`
   first (accumulating, never deleted), so nothing already reviewed is
   ever lost even once its original batch file is gone. Running with
   `--app <name>` never deletes feedback files, since a partial scan can't
   guarantee every app's entries were actually applied yet.

## Troubleshooting

- `Failed to load checklist: ...` — a custom `--checklist` path is wrong,
  or (if relying on the bundled default) `assets/network-resilience-scan-spec.json`
  was moved/renamed relative to `scripts/scan.js`.
- `No scan-result files found. Run: node scan.js first.` (from
  `report.js`) — run `scan.js` at least once before `report.js`.
- Report shows only one repo when you expected several — each standalone
  scan writes its own file; make sure every related repo's
  `scan-result-*.json` was actually copied into the SAME `report/` folder
  before running `report.js` there, and that repos meant to be grouped
  together used the same `--app` label.
- After editing either bundled script (e.g. adding a new checklist field
  end-to-end), run `node --check scripts/scan.js` / `scripts/report.js` —
  both use a generated-code-heavy style (string-array/template-literal
  client JS) where a stray quote can produce a real syntax error that
  linters don't always flag.
