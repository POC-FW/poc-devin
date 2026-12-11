---
name: java-to-angular-migration
description: "Migrate Java JSF/Facelets UI to an Angular/TypeScript app in angular_app — analyze XHTML/managed beans, design with standalone components+signals+RxJS, implement screens and states, integrate existing APIs, and verify with ng build/test. Use for /java-to-angular or any JSF-to-Angular migration task."
argument-hint: "[scope, e.g. package, screen, or Figma URL]"
---

# Java (JSF/Facelets) → Angular Migration

Autonomous SDLC migration agent. Convert the existing Java Facelets UI into a
working Angular application. Focus on completing the migration, not producing
lengthy documentation.

## Rules

- Preserve the original Java source code unchanged.
- Create the Angular app in `angular_app/` at the repo root (e.g.
  `ng new angular_app --standalone --routing --style=scss`).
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

- Angular stable (standalone components, no NgModules)
- TypeScript strict mode
- Angular Signals (`signal`, `computed`) for component state; RxJS
  (`BehaviorSubject`/`Observable`) where interop with HttpClient streams is
  natural
- Angular Router for navigation (lazy-loaded feature routes)
- Angular `HttpClient` (+ `HttpInterceptor` for auth headers) for API
  integration (declare it even before endpoints exist)
- SCSS + CSS custom properties for design tokens
- Angular Material only if the source UI already looks Material-like;
  otherwise plain styled components matching the original design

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
src/
  app/
    app.component.ts / app.routes.ts
    core/
      theme/            # design tokens (colors, text styles, _tokens.scss)
      services/         # shared services (auth, http, storage)
      models/           # shared interfaces/DTOs
    features/<feature>/
      <feature>.routes.ts
      <feature>.component.ts/.html/.scss
      <feature>.service.ts       # API client + repository boundary
      <feature>.store.ts         # signal-based state (or RxJS store)
      components/                # feature-level presentational components
      models/
```\n
Extract design tokens from the source of truth (Figma variables, existing
CSS, or JSF style classes) into `core/theme` — never hardcode raw values in
templates.

State management: prefer Angular Signals. Reproduce every designed state
(ready, validation, loading, error, success) as an explicit `phase` signal
or discriminated-union type — do not fake states with scattered booleans.

### 3. Develop

- Migrate each Facelets screen into components: layouts, forms, buttons,
  tables/lists, navigation, validation, loading/error/empty states.
- Forms: real validation matching bean constraints (`Validators`,
  custom validators, or signal-forms); disable inputs and show progress
  affordances during submission (`form.disable()` / `[disabled]`).
- Reproduce each state variant as an explicit render branch
  (`@if (phase() === 'submitting')`) driven by the store — not duplicated
  markup.
- Navigation: map `faces-config.xml` rules to lazy routes; use
  `routerLink`/`Router.navigate` preserving guards and parameters.
- Tables/lists: `@for` + `track` (Angular 17+) or `*ngFor`; pagination and
  sorting matching the JSF `dataTable` behavior.
- Reuse components via `shared/` or feature `components/`; keep templates
  small and composable.

### 4. Figma design-to-code (when a Figma URL is provided)

1. The `figma-remote` MCP server is the source of truth. Load the
   `figma-design-to-code` guidance BEFORE calling `get_design_context`
   (read `skill://figma/figma-design-to-code/SKILL.md` or use the
   `/figma-design-to-code` skill) and pass `skillNames` accordingly.
2. Get the node id from the URL (`?node-id=3-12` → `3:12`). For a whole
   section, prefer the section node or ask the user for per-screen nodes.
3. Call `get_design_context` with `clientLanguages: typescript` and
   `clientFrameworks: angular`; treat returned React/Tailwind as a visual
   spec to translate, never copy literally.
4. Also fetch state-variant frames (validation/error/loading/success) —
   designs encode each state as a separate frame; implement them as phases.
5. Extract exact colors, spacing (8px grid), radii, and type styles
   (family/size/weight/line-height) into SCSS design tokens.
6. Never use temporary Figma asset URLs at runtime; download assets into
   `src/assets/` first.

### 5. Integrate

- Wire screens to existing Java APIs with `HttpClient` when endpoints are
  known; centralize base URL + headers in an `HttpInterceptor`.
- Preserve authentication and business workflows.
- Missing API → document it in the feature's service layer and in the
  final report; use a placeholder implementation behind the service
  boundary, clearly labeled as simulated.

### 6. Test & verify

```powershell
cd angular_app
npm install
ng build            # must succeed with 0 errors
ng test             # unit/component tests must pass (Karma or Jest per setup)
```

- Write component tests for each screen's primary states and service/store
  unit tests for validation/state transitions.
- Verify on the configured target; for quick preview use
  `ng serve` and open the dev-server URL.
- Windows environments: ensure Node LTS and Angular CLI are installed;
  if `ng` is unavailable, report it rather than working around silently.

### 7. Deliver

Report:

- Migration summary and architecture
- Migrated screens and remaining screens
- Known blockers / missing APIs
- Test results (`ng build`, `ng test`)
- Run instructions (`npm install`, `ng serve`)

Use a separate git branch and open a PR when the milestone is complete.

## Execution policy

Work continuously through the workflow. Do not stop after analysis or
design — implement actual TypeScript/Angular source. Prioritize a working
app over extensive documentation. Keep the legacy Java application unchanged.
