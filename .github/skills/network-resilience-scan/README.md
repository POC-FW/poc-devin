# Network Resilience Scan — User Guide

A step-by-step guide to installing and using the **network-resilience-scan**
skill — a self-contained package that scans a single application repo
against a 106-item network-resilience checklist and generates an
interactive HTML compliance report. No npm install, no external services:
just Node.js's built-in `fs`/`path` modules.

**Install this skill directly inside each repo you want to assess** (one
install per repo). Each repo scans only itself; to see many repos together,
copy their result files into one central project and generate a combined
report there — see [Aggregating multiple repos](#aggregating-multiple-repos-the-big-picture)
below.

## What's in this folder

```text
network-resilience-scan/
├── SKILL.md                                # what Copilot Chat reads to discover/use this skill
├── README.md                               # this file
├── scripts/
│   ├── scan.js                             # scans THIS repo → report/scan-result-*.json
│   └── report.js                           # generates report/checklist-report.html
├── assets/
│   ├── network-resilience-scan-spec.json   # the 106-item checklist (v1.4)
│   ├── ranking.json                        # EA/Ops "Do First" priority overrides
│   └── resilience-scan.example.json        # template for .resilience-scan.json
└── references/
    └── setup-and-usage.md                  # full schema reference & troubleshooting
```

## Installing the skill

Install a copy of this folder into **every repo** you want to assess (not
just once in a central place — each install scans only the repo it lives
in).

### If you're already in a repo that has it (e.g. this one)

Nothing to install here — the skill is committed under `.github/skills/`,
so anyone who clones this repo gets it automatically.

### Installing it into another repo

1. Copy the whole `network-resilience-scan` folder into the target repo's
   `.github/skills/` directory (create that directory if it doesn't exist):

   ```bash
   mkdir -p /path/to/the-repo-to-assess/.github/skills
   cp -R .github/skills/network-resilience-scan /path/to/the-repo-to-assess/.github/skills/
   ```

2. Commit it in that repo so teammates get it too:

   ```bash
   cd /path/to/the-repo-to-assess
   git add .github/skills/network-resilience-scan
   git commit -m "Add network-resilience-scan skill"
   ```

3. Repeat for every other repo you want to assess. Open any of them in VS
   Code — Copilot Chat auto-discovers `.github/skills/<name>/SKILL.md`, no
   reload/config needed.

**Requirements**: Node.js >= 16. That's it — no `npm install`, no API keys,
no internet access required to run a scan.

## Using the skill

### Option 1 — Ask Copilot Chat (recommended)

From inside the repo that has the skill installed, just ask in natural
language, e.g.:

- "Scan this repo for network resilience compliance"
- "Run the checklist scanner and generate a compliance report"
- "What Do First priority gaps do we have?"

Copilot always asks you to confirm the app name in chat first (suggesting
the current folder name as a default) before actually running the scan —
it never silently guesses. Then it reads `SKILL.md` and walks through the
steps below for you.

### Option 2 — Run it manually from a terminal

1. From the root of the repo being assessed (the one this skill is
   installed in), run the scan:

   ```bash
   node .github/skills/network-resilience-scan/scripts/scan.js
   ```

   This scans the CURRENT repo (no `app/` folder needed) and writes
   `report/scan-result-<repo-name>-<timestamp>.json` — any previous result
   for this repo is archived to `backup/`, never overwritten.

   Optional flags:

   ```bash
   # Give this repo an explicit name and/or group it under a shared app label
   node .github/skills/network-resilience-scan/scripts/scan.js --repo my-service --app myids

   # Tag roles inline instead of a config file (see step 2 below)
   node .github/skills/network-resilience-scan/scripts/scan.js --roles CALLER,DATABASE --type API
   ```

   `--repo` defaults to the current folder name; `--app` defaults to
   `--repo` (a lone repo is its own "app" unless you group it with others).

2. **(Optional) Tag this repo's role(s)** for more targeted, accurate
   results. Without this, every checklist item is scanned (fine as a
   default). Copy the template and edit it:

   ```bash
   cp .github/skills/network-resilience-scan/assets/resilience-scan.example.json \
      .resilience-scan.json
   ```

   Valid `roles` values are `E2E`, `CALLER`, `RECEIVER`, `DATABASE` (see
   [references/setup-and-usage.md](./references/setup-and-usage.md) for
   the full schema, including automatic Helm-chart-repo detection for
   repos named `helm-*`).

3. **Generate the HTML report**:

   ```bash
   node .github/skills/network-resilience-scan/scripts/report.js
   ```

   This writes `report/checklist-report.html`. Run standalone in one repo,
   it naturally shows just that one repo.

4. **Open `report/checklist-report.html`** in any browser. Click any row
   to see the matched evidence.

5. Re-run steps 1 and 3 any time the source code changes.

## Aggregating multiple repos: the big picture

Each repo scan only knows about itself. To see many repos combined in one
report:

1. Scan each repo standalone (step 1 above). Give repos that belong
   together the SAME `--app <name>` — e.g. every microservice in the
   "myids" application uses `--app myids`.
2. Copy each repo's `report/scan-result-*.json` file into one central
   **aggregator** project's `report/` folder (any repo running the plain
   `scan.js`/`report.js` pair — e.g. this skill's origin repo). Copying the
   files in is all that's needed, no extra command.
3. Run `report.js` in that aggregator project. Files sharing an app name
   are merged together (repos deduped by name, newest scan wins per repo)
   — so multiple repos under one `--app` label all show up on the same app
   card, and nothing gets silently overwritten.

See [Aggregating multiple repos](./references/setup-and-usage.md) in the
reference doc for the exact filename/merge mechanics.

## Reviewing results & giving feedback (optional)

If a reviewer disagrees with a status the scanner picked:

1. Open the item's evidence modal in the HTML report and click 👍 Correct
   or 👎 Incorrect (an optional note field lets you explain why).
2. Click **⬇ Feedback (n)** in the top bar to download everything recorded
   so far as `feedback-<timestamp>.json`.
3. Move that file into a `feedback/` folder at the repo root (create it if
   it doesn't exist).
4. Re-run `scan.js` (step 1 above) — it merges the verdicts back into the
   scan result (shown as a "📝 Reviewed in a prior loop" badge in the next
   report) and permanently archives them to `feedback/history.json`, so
   nothing reviewed is ever lost across rounds.

## Using a different checklist

By default the scan uses the bundled `assets/network-resilience-scan-spec.json`
and `assets/ranking.json`. To scan against your own checklist instead:

```bash
node .github/skills/network-resilience-scan/scripts/scan.js --checklist path/to/your-spec.json
```

Your spec file must follow the same JSON schema (see
[references/setup-and-usage.md](./references/setup-and-usage.md)). If you
want EA/Ops "Do First" ranking too, place a sibling `ranking.json` next to
your spec file — otherwise every item is simply shown as "Not Ranked".

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `Failed to load checklist: ...` | A custom `--checklist` path is wrong or the file was moved. |
| `No scan-result files found. Run: node scan.js first.` | You ran `report.js` before ever running `scan.js`. |
| Report shows only one repo when you expected several | Make sure every related repo's `scan-result-*.json` was copied into the SAME aggregator `report/` folder, and that they were scanned with the same `--app` label. |
| Scan seems to include this skill's own files as "evidence" | It shouldn't — `.github/` (and any dotfolder) is always skipped, along with `report/`/`backup/`/`feedback/`. If you installed the skill somewhere unusual, double-check it still sits under a dot-prefixed folder. |

For the full JSON schemas (`.resilience-scan.json`, checklist items,
`ranking.json`), the Helm-chart-repo auto-detection convention, the
app-merge/aggregation mechanics, and how statuses (`fully_comply` /
`partial_comply` / `not_comply` / `not_applicable`) are computed, see
[references/setup-and-usage.md](./references/setup-and-usage.md).
