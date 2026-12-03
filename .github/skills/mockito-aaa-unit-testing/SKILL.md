---
name: mockito-aaa-unit-testing
description: "Create or improve Java unit tests using Mockito and Arrange-Act-Assert (AAA). Use when asked to generate unit tests, cover uncovered methods, or reach strictly more than 80% JaCoCo LINE coverage in each reported package in app2."
argument-hint: "Production class/package or JaCoCo report; optional small batch size"
---

# Mockito AAA Unit Testing

## Scope And Guardrails

Operate only in `airnet-BE-external(a2)` unless explicitly redirected. The target
is strictly more than 80% LINE coverage in every package remaining in the current
JaCoCo report under the POM exclusions. Exactly 80% does not pass. Earlier reported
baseline values are historical; inspect current evidence rather than reusing them.
Read [the test rules](../../instructions/java-unit-tests.instructions.md) before
editing tests. Preserve existing user changes and repository conventions.

Do not run Maven, IDE tests, builds, or JaCoCo reporting during test generation
unless the user explicitly asks for execution. `/junit-generate <package>`
authorizes test authoring only, not test execution. If execution is explicitly
requested, run only that package's tests and JaCoCo report in a single focused
Maven invocation; do not run the full repository suite. Do not start the
application or contact live services. Do not change the POM, add dependencies,
modify production behavior, or change report exclusions without approval.

Coverage requires executing the real production subject and the actual operation
being measured. Mock only its external collaborators; do not mock/stub the SUT
operation and then claim its lines are covered. Use test-only framework hooks or
mocked boundary objects to avoid real DB/HTTP/SOAP calls. If no safe boundary is
available under current constraints, document the exact blocker instead of
substituting a mocked subject.

## Default Package And Folder Mapping

When no narrower target is provided, inventory all packages in the current report.
When no report exists, ask for a report or explicit package scope. Map reported
packages to their owning production files under `src/main/java`.
Treat test scope and measurement scope independently. The current POM excludes
models/types from JaCoCo calculations, not from test execution or extension.
Apply explicit generation exclusions only when the user requests them; never
infer them from report exclusions. Preserve existing tests and user changes.

Preserve the exact relative package path when mapping production to test files:

```text
src/main/java/<package-path>/<ClassName>.java
src/test/java/<package-path>/<ClassName>Test.java
```

Example layout; `<ClassName>` represents an actual eligible production class,
not a file to create literally. Create only folders containing meaningful tests.

```text
src/main/java/com/sbn/sss/ais3bb/
   complextype/                         [coverage excluded; tests independent]
   outservice/
   provider/
      CleaningConditionWord.java
   regis/
   service/
   sql/

src/test/java/com/sbn/sss/ais3bb/
   outservice/<ClassName>Test.java
   provider/CleaningConditionWordTest.java
   regis/<ClassName>Test.java
   service/<ClassName>Test.java
   sql/<ClassName>Test.java
```

For example, `provider/CleaningConditionWordTest.java` must declare:

```java
package com.sbn.sss.ais3bb.provider;
```

Mirror deeper subpackages in the same way; do not flatten them or add a `.test`
package segment. Reuse the existing `CleaningConditionWordTest` rather than
creating a duplicate. The generation exclusion does not change the JaCoCo
denominator. If excluded classes remain in its report, disclose their impact on
the per-package target; do not silently remove them from coverage measurement.

## Workflow

### 1. Establish The Local Baseline

Confirm framework versions and active test/coverage configuration in `pom.xml`.
At creation time: Java 8, JUnit 4.13.2, Mockito 1.10.19, Surefire 2.10, JaCoCo 0.8.12.
If the POM has changed, use its effective configuration rather than these defaults.
Use existing effective-POM, classpath, or failure-report evidence when available;
duplicate dependencies can make runtime versions differ from declarations. Do
not execute Maven version/dependency checks without the user's permission.
Ignore `bin`, `target` source copies, and duplicated project folders when selecting
production/test code; `target` may be read solely for relevant report evidence.

Inspect the requested production class and its closest existing tests. Useful
local conventions include `MyCacheManagerTest` (AAA behavior assertions) and
`CleaningConditionWordTest` (parameterized cases). Reuse existing helpers.

When supplied or already present, read `target/site/jacoco/jacoco.xml` with an XML
parser or inspect `target/site/jacoco/index.html`. Record report scope, freshness,
and whether it came from a full or filtered test run. An old or partial report
must not be presented as current full-suite coverage.

For each direct `/report/package`, read its direct `counter` with `type="LINE"`.
Do not sum nested class/sourcefile counters into the same package. Report the
root counter separately as project-wide context, not as the acceptance gate:

```text
totalLines = coveredLines + missedLines
lineCoveragePercent = 100 * coveredLines / totalLines
passesPackageGoal = 5 * coveredLines > 4 * totalLines
additionalCoveredLinesNeeded = max(0, floor(4 * totalLines / 5) + 1 - coveredLines)
```

Only evaluate this gate when `totalLines` is positive. For zero-line packages,
report "NO_EXECUTABLE_LINES", not 100%. Display rounding must not decide passing.
If no report exists, state "current per-package coverage not measured" and
continue only with an explicit test target. Do not estimate from test counts.

Build a package table with covered/missed/total lines, LINE percentage, remaining
lines to exceed 80%, and blockers. Include every package remaining under the
current POM exclusions, including generated classes and DB-dependent code. Do
not silently skip packages that cannot meet the goal under current constraints.

### 2. Select A Small Batch

From the requested scope or report, prioritize classes with many missed executable
lines in packages at or below 80%, with meaningful behavior that can be isolated
cheaply. Inspect missed methods and branches, not merely missing test files. Start with
a small batch, for example one to three classes, and expand only after reviewing
that batch. Do not create empty tests for every class in the repository.

List method, scenario, expected observable outcome, and collaborator isolation
for each proposed case. Include applicable happy paths, alternate branches,
dependency failures, null/empty inputs, and boundary values. Keep irrelevant
cases out. Generated SOAP stubs and other existing exclusions remain unchanged.
For each class, track methods/scenarios as authored-unverified, verified,
partial, or blocked. A test file with only validation paths does not establish
complete behavior coverage. Generated packages still in the report remain in
the goal; record their constraints rather than adding artificial coverage tests.

### 3. Write Behavior Tests

Extend existing `*Test` files in matching packages, or create one when no suitable
file exists. Use Java 8 and JUnit 4; use Mockito 1.x-compatible APIs only.
Instantiate the real subject and mock its external collaborators. Prefer explicit
constructor/setter wiring available in production code; do not invent APIs.

For each test:

1. **Arrange:** create independent fixtures, initialize mocks, and stub only
   collaborator responses needed for the scenario.
2. **Act:** invoke the actual production operation once.
3. **Assert:** check exact business output, changed state, exception behavior, or
   meaningful collaborator calls and arguments.

Use labeled AAA sections and descriptive names. Parameterize genuinely repeated
input/output cases following existing JUnit 4 conventions. Do not combine a
parameterized runner with a Mockito runner; initialize mocks explicitly instead.
Return `Collection<Object[]>` via `Arrays.asList(new Object[][] {...})` from
parameterized factories. Direct `Object[][]` factories previously failed with
"must return an Iterable of arrays" in this project's runner.
Avoid reflection-based coverage templates, blanket exception catching, disabled
tests, and mocked implementations of the subject. Tests must detect a relevant
behavioral regression, not just execute lines.

If legacy static/final dependencies or direct construction prevent isolation,
report the exact blocker. Do not add PowerMock or widen production changes.

### 4. Validate The Requested Package

Immediately after each edit batch, inspect available editor diagnostics for the
changed files and check imports/API compatibility. Do not execute tests or Maven
by default. If the user explicitly requests execution, inspect Surefire results
and distinguish initialization errors, assertion failures, compilation
problems, and environmental failures. Fix relevant failures without weakening
assertions. Diagnostics are not proof that tests compile or pass.

Provide the package command for the user to run from this repository's root,
substituting the requested package path. Do not execute it unless explicitly
asked:

```powershell
mvn clean test jacoco:report "-Dtest=com/sbn/sss/webservice/*Test,com/sbn/sss/webservice/**/*Test"
```

Adapt slash-separated package patterns to the actual requested package. The
second example includes root and descendant *Test classes with Surefire 2.10;
root-only omits the descendant pattern. Verify other naming/version conventions.
Do not suppress no-tests errors when a selector is wrong. Record the exact
suggested command and mark tests authored-unverified unless the user authorized
and completed an execution.

`-Dtest` filters tests only. JaCoCo report classes and exclusions remain as
configured in the POM, so the Total row may contain other packages. Read exact
package counters or package HTML/checker output for the scoped goal. Do not
promise report-only scope through unsupported `-Djacoco.includes` properties.
Model/type tests may still run even though their production classes are omitted
from coverage. Removing highly covered model lines can lower the remaining
business-only percentage despite more tests. Compare identical scopes/metrics.

Honor required local Maven settings/profiles; do not expose credentials.
The existing JaCoCo report execution is bound to `test`. This focused run does
not establish full-suite aggregate coverage; do not run the full suite as a follow-up.
Report dependency-resolution or compilation blockers separately from test failures.

### 5. Measure And Iterate

After a user-authorized package test run, verify fresh execution data and reports,
test success, instrumentation, exclusions, and any skipped tests before comparing
coverage. Without such a run, inspect only available reports as historical or
baseline evidence, label post-edit coverage unverified, and do not claim the goal
was achieved. Read each package's direct LINE counters and recompute its remaining
gap. Report instruction/branch coverage separately when available; neither is
the agreed LINE gate. A package summary across subpackages is not a substitute
for checking each package independently.

Parse the newly generated `target/site/jacoco/jacoco.xml` after every package run.
For each package in the requested scope, read only its direct `<counter
type="LINE">` values; do not sum nested class/source counters or use the root
Total for the selected package. Verify report freshness against this run and the
Surefire success/skipped-test result. Report covered, missed, total, exact percent,
and additional lines needed to exceed 80%. A successful Maven exit code without
fresh package counters is not a coverage pass; missing/stale counters or failed/
skipped tests leave coverage unverified.

For `/junit-generate <package>`, acceptance applies to the selected package and
its descendants, not unrelated project packages. Continue writing behavior tests
for missed executable lines using available evidence. Do not run the package
command unless the user explicitly requests it. Without fresh user-authorized
execution evidence, leave coverage unverified and the 80% goal incomplete. When
execution is authorized, continue using the same focused command until every
in-scope package with executable lines is strictly above 80% LINE; report
concrete blockers as incomplete work.

Continue with another small batch only within the user's scope. Do not raise the
reported percentage by excluding difficult classes, suppressing failures, or
asserting incorrect behavior. Report-wide work continues in batches until every
eligible package is verified above 80% or concrete blockers prevent completion.
Adding a per-package Maven enforcement gate is a separate approved POM change;
do not interpret this goal as permission to modify the current configuration.

## Completion Report

Retain inventories, generation histories, coverage snapshots, and blockers in
`.github/histories/<fully.qualified.package>/README.md`, not `src/test/java`.
Append dated updates to existing history; preserve historical evidence and
ensure file links resolve correctly from the history directory.

Summarize files and scenarios changed, method-level gaps, execution status,
report timestamp, and a per-package LINE coverage table with remaining line gaps
and blockers. State counts of packages above and at/below 80%, and distinguish
existing evidence from unmeasured post-edit results. Claim completion only when
a fresh full-scope report shows every package with executable lines strictly
above 80% and the relevant tests pass. Partial or blocked packages leave the goal
incomplete. Do not claim completion from test counts, class/file presence, or
the overall project percentage.