---
name: create-mockito-unit-tests
description: "Create Mockito AAA unit tests toward strictly more than 80% JaCoCo LINE coverage in every reported package."
argument-hint: "Class/package or coverage report path; optional batch size"
agent: agent
---

# Create Mockito Unit Tests

Work only in `airnet-BE-external(a2)` unless the user explicitly changes scope.
Use the user's class/package selection or coverage report as the starting point.
If no target is supplied, inventory every package in the current JaCoCo report;
if no report exists, ask for the report or an explicit package scope.
Apply explicit test-generation exclusions independently from coverage exclusions.
JaCoCo model/type exclusions affect measurement only, not whether existing tests
run or may be extended. Mirror production packages under `src/test/java`;
do not flatten subpackages.
Use a current JaCoCo report when available to select a small high-value batch.
Do not change JaCoCo exclusions or infer test filters from them.

Load and follow [the Mockito AAA skill](../skills/mockito-aaa-unit-testing/SKILL.md)
and [the test instructions](../instructions/java-unit-tests.instructions.md).

Create or extend behavior-focused unit tests using the project's existing Java 8,
JUnit 4, and Mockito APIs. Each test must clearly separate Arrange, Act, and Assert,
exercise the real method under test, and assert an observable outcome.
Mock external collaborators, not the class under test. Invoke every production
operation whose coverage is claimed; a mocked/stubbed SUT method contributes no
execution of its production lines. Do not call live DB/HTTP/SOAP endpoints: mock
the boundary while keeping the production subject and operation real.

For a package request, the goal is strictly more than 80% JaCoCo LINE coverage
in EACH package in that package's scope (the selected package and descendants)
under current POM exclusions. Do not require unrelated project packages for this
invocation. Exactly 80% does not pass; a high project average cannot compensate
for a failing in-scope package. Read package counters,
not the instruction-coverage bars in the HTML screenshot. Treat earlier baseline
percentages as historical; use current reports and record their timestamps.

Inventory all reported packages, including generated-code packages still in the
report, and list their coverage gaps and tested/partial/blocked methods. Generate
meaningful success, alternate/error, null/empty, and boundary scenarios in small
batches. Do not execute tests by default. After a user-authorized focused run,
add tests for missed behavior and repeat the same package test/report/check cycle
until every in-scope package with executable lines is strictly above 80%. Without
fresh user-authorized execution evidence, label coverage unverified and the goal
incomplete. Do not call the request complete while any is at or below 80%; if a
concrete blocker prevents the threshold, report it as incomplete.

Do not run tests, Maven builds, or JaCoCo reports during generation unless the
user explicitly asks for execution. A test-generation request authorizes test
authoring only. If execution is explicitly requested, run only the requested
package's tests and JaCoCo report in one focused Maven invocation; do not run the
full repository suite. Do not upgrade dependencies, change production behavior,
or alter coverage exclusions to reach the target. Report blockers requiring
separate approval.

Finish with changed test files, behaviors covered, execution status, a per-package
LINE coverage/gap table, packages above and at/below 80%, blockers, and suggested
commands. Separate existing-report evidence from unmeasured post-edit coverage.
Include the package `clean test jacoco:report` command as user-run guidance, using
slash-separated Surefire-compatible selectors. Do not execute it unless the user
explicitly asks. Example for a package and descendants:

```powershell
mvn clean test jacoco:report "-Dtest=com/sbn/sss/webservice/*Test,com/sbn/sss/webservice/**/*Test"
```

After a user-authorized command, parse the freshly generated `target/site/jacoco/jacoco.xml`.
For every package in the requested scope, read its direct `counter type="LINE"`
values (`covered` and `missed`); do not infer coverage from test count, Maven's
exit code, the project Total, or nested class counters. Verify the report timestamp
and successful selected tests. State the percentage and remaining lines to exceed
80%; missing/stale report data or failed/skipped tests means coverage is not
verified, not passing.

`-Dtest` selects tests, not the JaCoCo report denominator. Preserve POM exclusions
and label package-selected tests separately from full-suite/project coverage.