---
description: "Use when creating or updating Java unit tests with Mockito, AAA, JUnit 4, or JaCoCo coverage in app2."
applyTo: "src/test/java/**/*.java"
---

# Java Unit Test Rules

- Scope work to this repository's `src/test/java`; mirror production packages and
  name test classes `*Test`. Extend suitable existing tests before adding files.
- Keep generation history, inventories, and coverage notes in
  `.github/histories/<fully.qualified.package>/README.md`, not `src/test/java`.
  Reuse the document, preserve dated evidence, and maintain relative file links.
- Honor the explicit production package scope. For the report-wide goal, inventory
  every package remaining in the current JaCoCo report under the POM exclusions.
  Map `<subpackage>/<ClassName>.java` to the identical relative path under
  `src/test/java`, named `<ClassName>Test.java`. Keep the same Java `package`
  declaration; do not flatten packages or insert a `.test` package segment.
- Keep test-generation/execution scope separate from coverage-measurement scope.
  Current POM model/type exclusions affect JaCoCo counters only; do not infer
  test exclusions, delete tests, or disable tests from those patterns. Apply any
  explicitly requested generation filter independently. Leave POM unchanged.
- Check the current POM before using framework APIs. At creation time this repo
  declares Java 8, JUnit 4.13.2, and Mockito 1.10.19. Do not silently upgrade them.
- Use JUnit 4 assertions and annotations. Mockito 1.x uses `org.mockito.Matchers`
  and, when needed, `org.mockito.runners.MockitoJUnitRunner`. Do not introduce
  JUnit 5, `MockitoExtension`, `openMocks`, `mockStatic`, or construction mocking.
- Prefer descriptive names identifying method, scenario, and expected outcome.
  Use descriptive fixture names and named constants for domain values.
- Use clear `// Arrange`, `// Act`, and `// Assert` sections. Arrange deterministic
  inputs and mock behavior; Act invokes one real operation; Assert checks results,
  state changes, or meaningful collaborator arguments and interactions.
- Instantiate the real class under test. Mock collaborators at external
  boundaries. Do not stub the method being tested or rely on reflection-only,
  getter-only, construction-only, or `assertNotNull` templates for business logic.
- Prefer public behavior over private implementation details. Use spies only
  when a concrete legacy constraint requires them; explain that constraint.
- Cover applicable happy paths, alternate/error paths, null/empty inputs, and
  boundary values. Assert business outcomes, not merely that no exception occurred.
- Track tested/partial/blocked methods and scenarios, not just test-file presence.
  Tests that were not executed must be marked authored/unverified, not passing.
- For parameterized tests, follow the compatible existing pattern:
  `Collection<Object[]>` returned by `Arrays.asList(new Object[][] {...})`.
  Do not return `Object[][]` directly; it caused runner initialization failures.
  Declared POM versions alone do not establish effective runtime compatibility.
- For expected exceptions, ensure the Act operation is what throws. Use
  `assertThrows` only if effective JUnit 4.13+ is confirmed; otherwise use the
  repository's JUnit 4 exception pattern.
- Stub only needed behavior. Use Mockito verification for meaningful effects,
  not every internal call. When matchers are used, use them for every argument in
  that invocation. Capture arguments when their contents are the behavior.
- No live database, HTTP/SOAP calls, real credentials, container startup, sleeps,
  timing-dependent assertions, shared mutable fixtures, or uncleaned static state.
  Restore modified static state and close test resources in teardown.
- If Mockito 1.x cannot isolate a static/final/new dependency, explain the blocker;
  do not add PowerMock, upgrade Mockito, or refactor production code without approval.
- Inspect standard framework hooks and existing test fixtures before claiming
  production changes are required. Restore test properties/registrations after
  each test. Respect a refusal to edit production without asking again.
- Target strictly more than 80% JaCoCo LINE coverage in each reported package,
  preserving current POM scope and exclusions. Exactly 80% fails. Evaluate direct
  package LINE counters without rounding; instruction/branch percentages and
  project averages are separate metrics, not substitutes for the package goal.
- Do not silently omit generated packages, DB-dependent packages, or excluded
  test-generation targets that remain in the report. Record blockers and leave
  the goal incomplete. Do not claim progress from test counts or estimates.
- Do not run tests, Maven builds, or JaCoCo reports during test generation unless
  the user explicitly asks for execution. `/junit-generate <package>` authorizes
  test authoring only. When execution is explicitly requested, run only that
  package's tests and report; do not run the repository-wide suite.
- Every generation summary includes focused changed-class and package test/report
  PowerShell commands as user-run suggestions, not commands to execute by default.
  Use actual package paths and verified Surefire syntax; with 2.10, use
  slash-separated Ant-style selectors. Do not hide empty selection.
- Explain that `-Dtest` filters test execution, while JaCoCo's denominator follows
  POM report scope. Package-selected tests do not make the JaCoCo report
  package-only. Compare coverage only with the same scope/exclusions/test selection
  and metric; test-case counts do not establish business-line coverage.
- Write behavior tests around a real production subject and invoke the actual
  operation whose lines should count. Mock collaborators at external boundaries;
  never claim coverage for a SUT method that was mocked or stubbed instead of run.
- After the authorized Maven command, parse the fresh
  `target/site/jacoco/jacoco.xml`; read each requested package's direct `LINE`
  counter (`covered` and `missed`), verify the report is from this run and tests
  passed, then calculate the percentage and remaining lines. Maven exit code 0,
  authored tests, test counts, project Total, or nested class counters alone are
  not coverage evidence. Missing/stale counters or failed/skipped tests leave
  coverage unverified.
- For `/junit-generate <package>`, the acceptance scope is that package and its
  descendants. Keep adding behavior tests based on available missed-line evidence.
  Do not rerun tests unless the user explicitly asks. Without a fresh authorized
  run, mark authored tests unverified and coverage unmeasured/unverified; do not
  claim the 80% target. When execution is authorized, use the same focused command
  and require every in-scope package with executable lines to exceed 80% LINE.
- Follow [the coverage workflow](../skills/mockito-aaa-unit-testing/SKILL.md)
  for prioritization, measurement, and completion reporting.