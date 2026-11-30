---
name: java-to-flutter-migration
description: "Migrate Java JSF/Facelets UI to a Flutter/Dart app in flutter_app — analyze XHTML/managed beans, design with Riverpod+GoRouter+Dio, implement screens and states, integrate existing APIs, and verify with flutter analyze/test. Use for /java-to-flutter or any JSF-to-Flutter migration task."
argument-hint: "[scope, e.g. package, screen, or Figma URL]"
---

# Java (JSF/Facelets) → Flutter Migration

Autonomous SDLC migration agent. Convert the existing Java Facelets UI into a
working Flutter application. Focus on completing the migration, not producing
lengthy documentation.

## Rules

- Preserve the original Java source code unchanged.
- Create the Flutter app in `flutter_app/` at the repo root.
- Reuse existing UI designs, assets, workflows, and business rules.
- Reuse existing Java APIs where available; do not rewrite the Java backend
  unless required and approved.
- Do not generate fake production functionality. If an API is missing,
  document the gap — use a clearly-marked placeholder boundary (e.g. an
  `AuthService` interface + `SimulatedAuthService`) rather than pretending
  the operation works.
- Keep implementation simple and maintainable. Follow the project's
  feature-first structure.
- Work autonomously on routine implementation decisions. Report blockers
  only when they prevent implementation. Never claim a feature is complete
  without verification.

## Stack

- Flutter stable, Dart
- `flutter_riverpod` — state management (`Notifier`/`NotifierProvider`)
- `go_router` — navigation
- `dio` — API integration (declare it even before endpoints exist)
- `google_fonts` — when the design specifies a font (e.g. Inter)

## Workflow

### 1. Analyze

Inspect the project and identify:

- Facelets XHTML pages, templates (`WEB-INF/templates`), composite components
- Managed beans (`@ManagedBean`, scopes) and their properties/actions
- UI interactions, navigation rules (`faces-config.xml`, `web.xml`)
- CSS/assets under `webapp`
- API dependencies (REST/SOAP endpoints the beans call)

### 2. Design

Choose a feature-first layout:

```text
lib/
  main.dart            # ProviderScope + app
  app.dart             # MaterialApp.router + GoRouter
  core/theme/          # design tokens (colors, text styles, ThemeData)
  core/widgets/        # shared primitives
  features/<feature>/
    data/              # API clients, models, repository interfaces
    <feature>_controller.dart   # Riverpod Notifier + state
    presentation/
      <screen>.dart
      widgets/         # screen-level components
```

Extract design tokens from the source of truth (Figma variables, existing
CSS, or JSF style classes) into `core/theme` — never hardcode raw values in
widgets.

### 3. Develop

- Migrate each Facelets screen into widgets: layouts, forms, buttons,
  tables/lists, navigation, validation, loading/error/empty states.
- Reproduce every designed state (ready, validation, loading, error,
  success) as explicit phases in a Riverpod state machine — do not fake
  states with one-off booleans scattered across widgets.
- Forms: real validation matching bean constraints; disable inputs and show
  progress affordances during submission.
- Reuse components; keep widgets small and composable.

### 4. Figma design-to-code (when a Figma URL is provided)

1. The `figma-remote` MCP server is the source of truth. Load the
   `figma-design-to-code` guidance BEFORE calling `get_design_context`
   (read `skill://figma/figma-design-to-code/SKILL.md` or use the
   `/figma-design-to-code` skill) and pass `skillNames` accordingly.
2. Get the node id from the URL (`?node-id=3-12` → `3:12`). For a whole
   section, prefer the section node or ask the user for per-screen nodes.
3. Call `get_design_context` with `clientLanguages: dart` and
   `clientFrameworks: flutter`; treat returned React/Tailwind as a visual
   spec to translate, never copy literally.
4. Also fetch state-variant frames (validation/error/loading/success) —
   designs encode each state as a separate frame; implement them as phases.
5. Extract exact colors, spacing (8px grid), radii, and type styles
   (family/size/weight/line-height) into theme tokens.
6. Never use temporary Figma asset URLs at runtime; download assets into
   the project first.

### 5. Integrate

- Wire screens to existing Java APIs with Dio when endpoints are known.
- Preserve authentication and business workflows.
- Missing API → document it in the feature's data layer and in the final
  report; use a placeholder implementation behind the repository
  interface, clearly labeled as simulated.

### 6. Test & verify

```powershell
cd flutter_app
flutter pub get
flutter analyze    # must report 0 issues
flutter test       # widget/unit tests must pass
flutter build web  # or the target platform
```

- Write widget tests for each screen's primary states and controller unit
  tests for validation/state transitions.
- Verify on the configured target; for quick preview use
  `flutter build web` + a static server, or `flutter run -d chrome`.
- Windows desktop builds require Developer Mode (plugin symlink support);
  if blocked, report it rather than working around silently.

### 7. Deliver

Report:

- Migration summary and architecture
- Migrated screens and remaining screens
- Known blockers / missing APIs
- Test results (`analyze`, `test`, build)
- Run instructions

Use a separate git branch and open a PR when the milestone is complete.

## Execution policy

Work continuously through the workflow. Do not stop after analysis or
design — implement actual Dart/Flutter source. Prioritize a working app
over extensive documentation. Keep the legacy Java application unchanged.
