---
name: junit-fix-test
description: "Diagnose and fix Java/JUnit test-suite failures in app2, including compilation errors, failing assertions, runtime errors, parameterized-test or runner incompatibilities, and noisy error-path tests. Use when asked to fix tests or make `mvn clean test jacoco:report` pass; verify with that full command."
argument-hint: "Optional failing test class, package, error output, or JaCoCo target"
---

# Fix Java Tests

Diagnose and resolve test-suite problems in `airnet-BE-external(a2)`. The
acceptance command is `mvn clean test jacoco:report`: it must exit successfully,
all executed tests must pass without errors, and a fresh JaCoCo report must be
generated. Do not claim a coverage percentage unless the user specifies a
threshold and the report evidence proves it.

## Scope and safeguards

- Read `.github/instructions/java-unit-tests.instructions.md` and any other
  applicable test instructions before changing tests. Read the relevant
  existing tests and production code to understand intended behavior.
- Preserve existing user changes. Limit changes to the failing or directly
  affected tests whenever possible. Follow the repository's existing package,
  JUnit, Mockito, and Java conventions.
- Inspect the POM and available failure/classpath evidence before using a test
  framework API. Do not infer the effective runtime version solely from one
  dependency declaration or stale instructions.
- Never weaken or remove meaningful assertions, skip/ignore tests, or catch and
  discard exceptions merely to turn a failure green.
- Do not change production code, the POM, dependency versions, Surefire or
  JaCoCo configuration, logging configuration, or test exclusions without
  explicit user approval. If evidence points to a production defect, explain
  the failing behavior and ask before changing production code.
- Do not contact live databases, HTTP/SOAP services, or external systems to
  make tests pass. Isolate boundaries using existing mocks, fixtures, and
  project-supported test patterns.
- Do not hide test output with quiet flags, test-output redirection, filtered
  logs, or skipped tests.

## Workflow

1. **Establish scope and baseline.** Determine whether the request targets a
   class/package or the whole suite. Check `git status` and preserve unrelated
   changes. Read the relevant POM test/plugin configuration and the failing
   test source. Run the required baseline command:

   ```powershell
   mvn clean test jacoco:report
   ```

   Capture the complete output and exit status. Classify each failure as
   compilation/configuration, test discovery/runner initialization, assertion,
   test runtime/fixture, or output-noise failure. Do not assume a single cause
   when the build reports multiple failures.

2. **Trace each failure to its cause.** Read the test, stack trace, and
   corresponding production behavior. For runner or parameterized-test
   initialization problems, verify the active JUnit/Surefire versions and the
   runner's required constructor and data-provider shape. In this repository,
   use the compatible JUnit 4 parameterized-data pattern documented in the
   unit-test instructions (a `Collection<Object[]>`, commonly returned with
   `Arrays.asList(new Object[][] { ... })`); do not return `Object[][]`
   directly. Do not combine incompatible JUnit runners: use a supported
   initialization pattern for the actual Mockito and JUnit versions in use.
   Treat these as diagnostic examples, not as blanket edits.

3. **Repair surgically.** Correct bad setup, incomplete stubs, incorrect
   fixtures, invalid parameter types/shapes, runner conflicts, and mistaken
   test assumptions while preserving intended behavior and assertions. Reuse
   established helpers. Add or extend behavior tests only when needed to
   express the intended contract; do not create empty or assertion-free tests.
   If the expectation itself is ambiguous, ask before choosing behavior.

4. **Iterate narrowly, then verify the whole suite.** After a coherent fix,
   run the affected test(s) with the repository-supported Surefire selector
   when useful. A focused run is diagnostic only; it is not acceptance.
   Once fixes are complete, always run:

   ```powershell
   mvn clean test jacoco:report
   ```

   Do not add `-Dtest` to the final command: a filtered run is not proof that
   the full suite passes and can produce a partial-coverage report. Do not use
   `-DskipTests` or suppress output.

5. **Validate the report and summarize.** Confirm the final Maven exit status,
   Surefire totals, failures/errors/skips, and that
   `target/site/jacoco/jacoco.xml` (or the configured report output) exists and
   is fresh from the successful run. If a JaCoCo report is required but missing
   or stale, diagnose the report-generation issue rather than claiming success.
   If the user gave a coverage target, measure its specified scope and metric
   from the fresh XML; do not substitute project totals, test counts, rounded
   percentages, or a filtered test run for package-level evidence. Report
   changed files, the final command/result, coverage evidence when requested,
   and any remaining blockers.

## Exception and log noise

If tests pass but print ERROR/WARN lines, stack traces, or exception text,
classify whether the test accidentally reaches an error path or intentionally
tests one. Fix accidental setup issues first. For deliberate negative-path
tests, follow the app2
[junit-solved-exception skill](../junit-solved-exception/SKILL.md) and its
scoped logging rules. Do not silence real failures or apply class-wide logging
suppression to unrelated tests.

## Completion criteria

The task is complete only when the final, unfiltered
`mvn clean test jacoco:report` run succeeds, tests report no failures or errors,
and the JaCoCo report is freshly generated. If this cannot be achieved without
changing production code or project configuration, stop at that boundary and
describe the evidence and required approval.
