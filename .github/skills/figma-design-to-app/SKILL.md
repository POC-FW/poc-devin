---
name: figma-design-to-app
description: "Fetch a Figma design via the figma-remote MCP server and implement it as app code — extract nodes, design tokens, states, and assets, then build screens in the target project (flutter_app by default). Use when the user shares a figma.com/design URL and asks to create/implement/reference the design."
argument-hint: "<figma-url-or-node-id> [target, e.g. flutter_app]"
---

# Figma Design → App Implementation

Turn a Figma design into working app code. Default target is `flutter_app/`
(Flutter/Dart, Riverpod + GoRouter) unless the user redirects.

## Rules

- The Figma file is the visual source of truth; the codebase's existing
  components, tokens, and conventions win on conflicts.
- Never copy generated React/Tailwind literally — translate it into the
  target stack while preserving exact visual design.
- Never use temporary Figma asset URLs at runtime; download assets into the
  project first.
- Do not claim pixel fidelity without verification; list known deviations.
- If the Figma MCP is unavailable or rate-limited, say so and ask for a
  screenshot/export rather than guessing the design.

## Workflow

### 1. Resolve the target node

- Parse the URL: `figma.com/design/<fileKey>/...?node-id=3-12` →
  `fileKey`, `nodeId` `3:12`. Branch URLs use the `branchKey` as fileKey.
- If the user selects a node in Figma desktop, `get_metadata` reports it as
  "Currently selected nodes" — use that.
- For a whole section/page, fetch `get_metadata` first and enumerate the
  child frames (each frame = a screen or state variant). Ask the user which
  screens to implement if the scope is ambiguous.

### 2. Load design-to-code guidance (mandatory)

Before `get_design_context`, load the guidance:

- Prefer the `/figma-design-to-code` skill if installed, otherwise read the
  MCP resource `skill://figma/figma-design-to-code/SKILL.md`.
- Pass `skillNames: "resource:figma-design-to-code"` (plus any other loaded
  skills) on every `get_design_context` call.

### 3. Extract design context

Call `get_design_context` per screen/state frame with
`clientLanguages`/`clientFrameworks` matching the target (e.g. `dart`,
`flutter`). For large sections, fetch representative frames first, then
drill into children if the response is flagged sparse.

Also fetch `get_metadata` for the section to map every frame — designs
encode states as separate frames (Ready / Validation / Loading / Error /
Success, Desktop / Mobile). Implement each state as an explicit phase in
the screen's state machine, not as separate screens.

### 4. Extract design tokens

From the Design System section (or computed styles), record into the app's
theme layer:

- Colors: brand scale, neutrals, semantic feedback (success/warning/danger)
  and their subtle/background variants
- Typography: family, size, weight, line-height per style role
- Spacing: grid unit (usually 8px), component padding/gaps
- Radius, borders, elevation
- Component specs: button hierarchies/sizes/states, field states
  (default/filled/error/disabled), checkbox, alerts, badges

Check the codebase for existing tokens/components first and reuse them;
only add what the design needs.

### 5. Download assets

Any image/SVG URL in the response is temporary (expires ~7 days). Download
each into the project (e.g. `flutter_app/assets/`) with `curl -L`, register
it in the asset manifest, and reference the local file — never the Figma
URL.

### 6. Implement

- Feature-first structure; screens under `lib/features/<feature>/`.
- Responsive: detect the design's breakpoints (e.g. desktop ≥840px) and
  switch layouts, not just scale.
- Interactive elements become real widgets (navigation, dialogs, form
  validation, loading/error/empty states).
- Wire navigation with the project's router; connect data through the
  feature's repository boundary — placeholder implementations must be
  clearly labeled.

### 7. Verify

```powershell
cd flutter_app
flutter analyze   # 0 issues
flutter test      # passing
flutter build web # or target platform
```

Serve `build/web` for a browser preview when no device is attached.
Compare the rendered result against the Figma screenshot; fix mismatches
in scope and note pre-existing/out-of-scope deviations.

## Completion report

- Nodes/screens implemented and their states
- Tokens/components added or reused
- Assets downloaded
- Verification results (analyze/test/build)
- Deviations from the design and why
- Missing pieces (e.g. stub frames, absent API) as blockers, not claims
