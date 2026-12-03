---
name: network-resilience-scan
description: 'Scan a SINGLE application repo for network-resilience compliance (timeout cascades, retries/backoff, circuit breakers, bulkheads, idempotency, health probes, hardcoded IPs, DB connection resilience, DLQ, graceful shutdown, etc.) against a 106-item JSON checklist, then generate a self-contained interactive HTML compliance report with EA/Ops "Do First" priority ranking and a human review-feedback loop. Install this skill directly inside the repo being assessed (one install per repo) — results can later be copied into an aggregator project to see the combined big picture across many repos. Use when asked to: run a network resilience scan, assess/audit a repo against a checklist, generate a compliance report, check timeout/retry/circuit-breaker gaps, or review Do First priority items.'
argument-hint: 'app name (optional — you will be asked to confirm it in chat if omitted)'
---

# Network Resilience Scan

Deterministic, regex/keyword-based scanner — no LLM calls, no code execution,
zero npm dependencies (`node:fs` + `node:path` only). Requires Node.js >= 16.

**Install this skill directly inside each repo you want to assess** (one
install per repo, e.g. `<that-repo>/.github/skills/network-resilience-scan/`)
and run it from that repo's own root. It scans the CURRENT repo — not an
`app/<app>/<repo>/` tree — against the bundled checklist.

## What this does

1. **`scripts/scan.js`** walks the current repo (the one it's installed in),
   extracts searchable patterns from each checklist item's `scan_hint` (or
   falls back to its `example` snippet), and searches every source file.
   Each item is marked `fully_comply` / `partial_comply` / `not_comply` /
   `not_applicable`. Writes `report/scan-result-<app>[__<repo>]-<timestamp>.json`.
2. **`scripts/report.js`** reads every scan-result JSON in `report/` and
   renders `report/checklist-report.html` — a sortable/filterable table,
   per-item evidence modal, repo overview card(s), an EA/Ops-ranked "Do
   First vs Optional" final verdict, and export to Excel/JSON. Run
   standalone in one repo, it naturally shows just that one repo.

## The big picture: aggregating many repos

Each repo scans itself independently and produces its own
`scan-result-*.json`. To see every repo together in one report:

1. Copy each repo's `report/scan-result-*.json` file into one central
   **aggregator** project's `report/` folder (e.g. this skill's origin
   repo, or any repo running the plain `report.js`/`scan.js` pair — see
   [references/setup-and-usage.md](./references/setup-and-usage.md)).
2. Run `report.js` there. Files are merged **by app name**: give related
   repos the same `--app` label when scanning (see below) and their
   results combine into one app card instead of one overwriting another —
   repos are deduped by name, newest scan wins per repo.
3. Repos scanned with no explicit `--app` are their own standalone "app"
   (1:1), so nothing needs to be renamed/grouped unless you want it to be.

## When to use

- "scan this repo for network resilience compliance"
- "run the checklist scanner / compliance scan here"
- "generate a compliance report for this repo"
- "what timeout / retry / circuit-breaker / DB-resilience gaps do we have"
- "show me the Do First priority list"

## Before scanning: always ask for the app name (in chat)

**Before running `scan.js`, ALWAYS ask the user directly in chat what app
name to use** (e.g. with the ask-questions tool) — even though `scan.js`
technically works with zero flags by silently defaulting `--app` to the
current folder name. Never skip this and rely on that silent default when
driving the scan from chat. Suggest the current folder name as the
default/recommended answer, but let the user confirm or override it
before running anything.

If the user says this repo belongs to a larger application together with
other repos (see "The big picture" below), also ask what shared `--app`
label to use, and whether this repo's own name (`--repo`) should differ
from the folder name. Only after getting an answer, run the scan with the
confirmed `--app` (and `--repo` if given).

## Run it

```bash
# From the root of the repo you want to assess (the one this skill is installed in):
# Always confirm the app name with the user in chat first (see above), then:
node .github/skills/network-resilience-scan/scripts/scan.js --app <confirmed-name>

# If this repo's own name should differ from the shared app label:
node .github/skills/network-resilience-scan/scripts/scan.js --repo my-service --app myids

# Generate a single-repo HTML report
node .github/skills/network-resilience-scan/scripts/report.js
```

`--repo` defaults to the current folder name; `--app` defaults to `--repo`
when truly omitted — but when running this skill interactively in chat,
always ask first rather than relying on that default (see above). No
`app/` folder, no `repos.json` list required — the checklist spec and
EA/Ops ranking are bundled under [./assets](./assets) and load
automatically, no `--checklist` flag needed for the default spec.

Open `report/checklist-report.html` in a browser. Re-run the scan any time
source code changes — the previous result for THIS repo is archived to
`backup/`, never lost, and never clobbers a sibling repo's result that
shares the same `--app` label.

## Per-repo role/type config (optional)

By default every checklist item is scanned (no role filter). To tag this
repo's role(s) — for more targeted, accurate results — add a
`.resilience-scan.json` file at the repo root (copy
[assets/resilience-scan.example.json](./assets/resilience-scan.example.json)):

```json
{ "roles": ["CALLER", "RECEIVER", "DATABASE", "E2E"], "type": "API" }
```

Or pass `--roles CALLER,DATABASE --type API` on the command line instead.
Repos named `helm-*`/`helm_*` are auto-detected as Helm chart repos and
automatically restricted to the infra-checkable items — see
[references/setup-and-usage.md](./references/setup-and-usage.md).

## Review feedback loop (optional)

The HTML report lets a human mark each item/evidence 👍 Correct / 👎
Incorrect (with an optional note). Click **⬇ Feedback (n)** to export a
`feedback-<timestamp>.json`, drop it into a `feedback/` folder at the repo
root, then re-run `scan.js` — it merges the verdicts back in (shown as a
"📝 Reviewed in a prior loop" badge) and permanently accumulates them in
`feedback/history.json` so nothing reviewed is ever lost across rounds.
Full mechanics: see "Review feedback loop" in [references/setup-and-usage.md](./references/setup-and-usage.md).

## Reference

- [Setup & schema reference](./references/setup-and-usage.md) — full
  `.resilience-scan.json` / checklist-item / `ranking.json` schemas, roles
  enum, Helm chart auto-detection convention, status/verdict definitions,
  the app-merge/aggregation mechanics, feedback-loop internals,
  troubleshooting.
- [Example .resilience-scan.json](./assets/resilience-scan.example.json)
- Bundled [checklist spec](./assets/network-resilience-scan-spec.json) (106
  items, v1.4) + [EA/Ops ranking](./assets/ranking.json) (30 curated items).
  To scan against a *different* checklist instead, pass
  `--checklist path/to/your-spec.json` (must match the same JSON schema);
  place a sibling `ranking.json` next to it if you want EA/Ops "Do First"
  ranking, otherwise all ranked items are simply omitted.

