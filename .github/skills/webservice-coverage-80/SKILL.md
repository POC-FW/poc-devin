---
name: webservice-coverage-80
description: "Drive com.sbn.sss.webservice and its included subpackages toward strictly more than 80% JaCoCo LINE coverage using Mockito AAA tests, JDBC/SOAP isolation, permission-gated dependency injection, and measured package counters. Use for webservice coverage, DAO unit tests, or /junit-generate com.sbn.sss.webservice."
argument-hint: "Optional narrower webservice package; explicitly allow dependency-injection refactoring and/or run tests when desired"
---

# Webservice Coverage Above 80 Percent

## Contract And Permissions

Work only in app2's `com.sbn.sss.webservice` package and descendants. Read
[the base testing skill](../mockito-aaa-unit-testing/SKILL.md) and
[the webservice rules](../../instructions/webservice-coverage.instructions.md).
Use current POM exclusions and framework APIs. Do not change dependencies or
remove difficult production classes from coverage to manufacture a pass.

This skill is a workflow, not evidence or a guarantee of 80% coverage. Acceptance
requires each included package with executable lines to have LINE coverage
strictly greater than 80%, plus fresh successful test evidence. Root package,
descendants, and project totals are different scopes; assess packages separately.
Exactly 80% fails. Instruction bars in HTML are not the agreed LINE metric.

Keep the existing restrictions unless the user explicitly changes them:

- Test files may be created/extended now. Preserve existing user changes.
- Production dependency-injection edits require explicit approval identifying
  the class/dependency boundary. A coverage request alone is not approval.
- Do not run tests, Maven builds, or JaCoCo reports by default. An explicit
  `/junit-generate <package>` invocation authorizes test authoring only. Execute
  the selected package's test-plus-report command only when the user explicitly
  asks; never run the full repository suite.
- Production logic fixes, POM changes, dependency upgrades, and new exclusions
  require their own approval. Never call live DB/HTTP/SOAP services in unit tests.

If existing constraints make the goal unattainable, escalate the controlling
blocker before spending another batch on low-impact models or validation paths.
Ask separately for minimal injection refactoring and test execution only when
approval remains unresolved. After an explicit refusal, do not ask again;
inspect framework hooks and continue useful test-only work. Clearly leave the
coverage goal incomplete where legitimate isolation still cannot reach behavior.

## 1. Establish A Measured Baseline

Read current JaCoCo XML and relevant Surefire failures. Record report timestamp,
scope, skipped/failed tests, and changes since the report. Reuse the existing
[webservice package history](../../histories/com.sbn.sss.webservice/README.md)
as historical context; do not reuse stale percentages. Retain inventories,
generation histories, coverage snapshots, and blockers under
`.github/histories/<fully.qualified.package>/README.md`, not `src/test/java`.
Append dated updates while preserving original evidence and valid relative links.

Run [the read-only package checker](scripts/check-webservice-coverage.ps1) to
inspect existing counters. It does not run Maven, tests, or network calls:

```powershell
& .github/skills/webservice-coverage-80/scripts/check-webservice-coverage.ps1
```

It exits 0 when all matching executable packages exceed 80%, 1 when any does
not, and errors when report evidence is missing or invalid. A pass from an old
report is not proof of current test success or full-suite execution.

Inventory exact package boundaries, source classes, existing tests, methods,
collaborators, and exclusions. Metadata files are not class test targets.
Do not sum nested class/source counters into package counters more than once.

## 2. Choose Work That Moves The Root Package

Rank missed methods by missed executable lines and connected workflow behavior,
then identify the smallest useful test batch. Known large owners are
`PkgAIROR910DAO`, `AIRInterfaceFnAutoVerify`, and `PkgSSSOR905DAO`; re-rank from
current class LINE counters rather than assuming their old ordering is current.

For each batch, specify method, branch/scenario, expected observable result,
external boundary, permission needed, and the focused falsifying test. Include
success and outbound/DB error paths, not only early returns. Do not call a class
complete when only its constructor, getters, or validation have tests.

Maintain a per-package gap table and a method/scenario ledger. Coverage of
`webservice.xml` does not increase root `webservice` package coverage. Once a
package passes, prioritize failing packages rather than more easy model tests.

## 3. Resolve Isolation Before Writing Workflow Tests

Follow the actual call path into the class computing behavior. Prefer existing
constructor/setter collaborators. An account parameter is not sufficient if a
method still constructs `SbnDataSourcePool` internally.

Do not equate Mockito's inability to intercept new with universal impossibility.
Check standard framework hooks and existing fixtures, such as the JDK test-only
URL protocol used by PkgInterfaceWebserviceTest, before marking a path blocked.
Restore properties and registrations and isolate tests with shared configuration.

With explicit production approval, make the smallest reversible injection edit:

- Inject a connection provider into a DAO; obtain connections at the same logical
  point as before. Preserve its default construction and JDBC ownership rules.
- Inject DAO/repository and logging collaborators into service wrappers.
- Inject SOAP/HTTP port or client providers rather than mocking the subject.
- Separate Excel data, file output, and process execution boundaries only when
  explicitly approved; never execute real chmod during a unit test.
- Keep existing public service contracts, annotations, SQL/bind order, response
  codes, connection timing, commit/rollback semantics, and exception behavior.

Do not add a test-only production runtime flag, globally replace static pools, call private
methods via reflection, upgrade Mockito, or introduce PowerMock as a shortcut.
Do not combine isolation refactoring with cleanup, security fixes, or changes to
business outcomes. Report discovered defects separately for approval.

If production changes remain forbidden, record exact blocked methods and their
required boundary. Do not repeatedly label the same high-impact path blocked
without presenting a concrete proposed injection change and its validation.

## 4. Author Real Mockito AAA Tests

Use Java 8, the effective JUnit 4 runner, and Mockito 1.x-compatible APIs. Follow
existing parameterized `Collection<Object[]>` factories. Extend existing files.
Use distinct fixture values to detect field/argument swaps, not identical values
for every field. Pure functions and XML contracts do not require artificial mocks.

For DAO methods, mock the provider, Connection, actual callable/prepared statement
interface, and result set. Assert returned business objects and meaningful SQL
binds/out parameters. Cover empty/one/multiple rows, nullable columns where
applicable, SQL failures, and resource cleanup on success/failure. Verify commit
and rollback only where the real method owns those transaction operations.

For service/fraud/order workflows, mock collaborators and exercise the real
orchestration. Cover success, each controlling decision, duplicate/rejected
operations, absent responses, collaborator failures, and required persistence
effects. Do not stub the method whose behavior the test claims to cover.

For generated clients still in scope, prefer offline WSDL and local binding
fixtures when feasible; never download a live WSDL. Contract serialization is
useful but cannot substitute for missing business workflow coverage.

After every small edit batch, immediately check diagnostics. When authorized to
execute, run focused tests before further edits; repair relevant failures and
rerun the same slice. Diagnostics alone do not prove compilation or passing tests.

## 5. Verify, Recalculate, And Continue

Do not execute tests or Maven by default. When the user explicitly requests
execution, run the selected package's focused tests and JaCoCo report together
under existing settings and profiles. Never follow with the full repository
suite. Read fresh counters after successful execution. Check for skips, stale
reports, and changed denominators; do not compare scopes as if they were identical.
Without a user-authorized run, coverage after edits is unverified; report any
existing report only as baseline evidence.

Every test intended to raise coverage must call the real production subject and
the real operation under test. Mock only external boundaries such as the JDBC
pool/connection, statements, result sets, SOAP clients, or URL transport. Never
mock/stub the DAO or workflow operation whose lines are claimed as covered. If
the current construction path blocks safe isolation, use an existing test hook;
otherwise record the precise blocker rather than crediting a mocked SUT.

For each positive package denominator:

```text
total = covered + missed
passes = 5 * covered > 4 * total
additionalCoveredLinesNeeded = max(0, floor(4 * total / 5) + 1 - covered)
```

Continue in batches until the selected package and each descendant package with
executable lines independently exceed 80% LINE. If a concrete environment or
behavior blocker prevents that threshold, report the request as incomplete. This
is not complete merely because every class has a test file. Never claim
unmeasured coverage increased.

## Completion Evidence

### Suggested User-Run Package CLI

Provide the selected package test and JaCoCo command for the user to run from
app2's root. Do not execute it unless the user explicitly asks. For
`com.sbn.sss.webservice` and descendants:

```powershell
mvn clean test jacoco:report "-Dtest=com/sbn/sss/webservice/*Test,com/sbn/sss/webservice/**/*Test"
& .github/skills/webservice-coverage-80/scripts/check-webservice-coverage.ps1 -Package com.sbn.sss.webservice
```

The command includes root and descendants with Surefire 2.10. For only the root,
use `-Dtest=com/sbn/sss/webservice/*Test`. Adapt both patterns to the selected
package and actual test naming conventions. Preserve required settings/profiles
and never conceal an empty selection using failIfNoTests=false.

Test selection and coverage selection are independent. Current POM exclusions
omit model/type/generated production classes from JaCoCo calculation; their
tests may still run. `-Dtest` does not make the report denominator package-only.
Inspect direct counters for the selected package and label this as package-selected
test execution, not full-suite coverage. Do not alter POM includes/excludes or
promise unsupported report properties just to make Total match the selected tests.

After every user-authorized command, parse the fresh
`target/site/jacoco/jacoco.xml` and inspect the direct package
`<counter type="LINE">` entries for the requested package(s).
Verify report freshness, test success, and skipped-test status. Report covered,
missed, total, exact percentage, and lines remaining to exceed 80%. Do not claim
coverage from a green Maven exit alone, test count, HTML instruction bar, project
Total, or nested class counters. Missing/stale package counters or failed/skipped
tests mean coverage is unverified.

When exclusions change, compare like-for-like counters and identify the changed
denominator. More model tests need not increase business-only coverage. Removing
highly covered models can lower the remaining percentage. Never confuse project
Total, root package, descendants, instruction coverage, and LINE coverage.

Provide changed files, approved isolation edits, tested/authored/partial/blocked
methods, actual test outcomes, fresh report timestamp, and covered/missed/total
LINE counters per included package. Keep excluded paths explicit. State all
remaining gaps and blockers. Do not call this workflow complete while included
packages are unmeasured or at/below 80%, or required tests have failed/skipped.