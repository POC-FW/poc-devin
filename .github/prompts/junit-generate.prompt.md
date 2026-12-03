---
name: junit-generate
description: "Generate or extend all safely isolatable JUnit behavior tests for a Java package and its subpackages, targeting more than 80% LINE coverage per package."
argument-hint: "<fully.qualified.package>"
agent: agent
---

# Generate Package JUnit Tests

Create or extend JUnit tests, not just a plan or empty test scaffolding.
Work only in `airnet-BE-external(a2)` unless explicitly redirected.

## Package Argument

Use the Java package supplied after this slash command in the user's message.
For example:

```text
/junit-generate com.sbn.sss.webservice
```

The package argument is required. If missing, ask for it. Treat it as a Java
package name, not a shell command or arbitrary path. Reject path separators,
traversal, wildcards, and shell syntax. Map dot-separated Java identifiers to
`src/main/java/<package-path>` and confirm that directory exists in this repo.

Include that exact package and all descendant packages, not similarly prefixed
sibling packages or unrelated packages from the coverage report. For the example,
mirror production packages under `src/test/java/com/sbn/sss/webservice`.
Keep the original Java `package` declarations and name test classes `*Test`.

## Required Context

Load [the Mockito AAA skill](../skills/mockito-aaa-unit-testing/SKILL.md) and
[the Java test instructions](../instructions/java-unit-tests.instructions.md).
Use the current `pom.xml`, applicable repository instructions, and existing
working tests to establish framework compatibility and coverage exclusions.
The explicit package argument narrows the skill's default report-wide scope.

For `com.sbn.sss.webservice` or one of its descendant packages, also load
[the webservice coverage skill](../skills/webservice-coverage-80/SKILL.md) and
[the webservice instructions](../instructions/webservice-coverage.instructions.md).
Prioritize missed workflow/DAO behavior. Inspect existing framework hooks and
test-only fixtures before declaring a direct-construction path blocked. Respect
an explicit refusal to edit production without asking again; child-package
coverage cannot compensate for missing root-package coverage.

## Generation Requirements

1. Inventory all production classes and existing tests recursively in the
   requested package. Ignore copied sources in `bin`, `target`, and duplicate
   project folders. Apply explicitly requested test-generation filters separately
   from JaCoCo report exclusions. Report exclusions remove model/type/generated
   classes from coverage measurement; they do not delete, disable, or automatically
   skip their tests. List both scopes and preserve existing tests/user changes.
2. Read each eligible class and its actual collaborators before writing tests.
   Track methods/scenarios as authored-unverified, verified, partial, or blocked.
   Include generated-code packages still in scope; a test file's existence alone
   does not establish behavior coverage.
3. Extend suitable test files first. Generate meaningful happy-path, alternate,
   dependency-error, null/empty, and boundary cases for all safely isolatable
   behavior. Use the real subject with Mockito for external collaborators and
   explicit Arrange, Act, Assert sections. Pure methods need no artificial mocks.
4. Work in small batches and inspect editor diagnostics after each batch, then
   continue through the full inventory. Do not stop after the first batch or
   because one test exists per class. Do not add reflection-only templates,
   blanket exception catching, disabled placeholders, or mocked subjects.
5. Use framework APIs compatible with the current project. For parameterized
   JUnit tests, return `Collection<Object[]>` using
   `Arrays.asList(new Object[][] {...})`, following existing working tests.
6. When direct construction or static/final dependencies prevent isolation,
   document the class, method, dependency, and proposed minimal remedy. Continue
   with other testable classes. Do not call real DB/HTTP/SOAP services, upgrade
   dependencies, add PowerMock, or change POM exclusions without explicit approval.
   Production dependency-injection edits also require explicit approval; preserve
   default construction and business behavior when that approval is granted.

## Coverage And Execution

Read existing JaCoCo XML and Surefire reports when available, recording timestamp
and full/filtered run scope. Existing failures relevant to this work must be
addressed without weakening assertions. Do not assume declared dependencies
match the effective test runner.

Target strictly more than 80% JaCoCo LINE coverage in each package in the
requested scope, independently. For `/junit-generate <package>`, the scope is
that package and its descendants, not unrelated project packages. Use direct
package LINE counters, not HTML
instruction-coverage bars, rounded percentages, or the project average. Preserve
the current POM exclusions. No report or missing package counters means coverage
is unmeasured, not zero or passing. Zero-line packages are not applicable.

Do not run Maven, IDE tests, builds, or JaCoCo reporting during test generation
unless the user explicitly asks for execution. `/junit-generate <package>`
authorizes test authoring only; it does not authorize test execution. If the user
asks to execute tests, run only the selected package and descendants, never the
full repository suite. Never start the application or contact real DB/HTTP/SOAP
endpoints from tests.

Every behavior test must instantiate/use the real production subject and invoke
the operation under test. Mock external collaborators at their boundary; never
mock or stub the operation whose lines are being measured. Only after a
user-authorized Maven run, read the newly generated `target/site/jacoco/jacoco.xml` and inspect the direct
`LINE` counter for each package in the requested scope. Confirm the report is
fresh for this run and the selected tests passed. Maven exit code 0, a test file,
or a JaCoCo report by itself is not proof that package coverage passed. Report
covered/missed/total lines and the exact percentage; if counters are absent or
the report is stale, mark coverage unverified. Keep adding behavior tests for
missed lines using available evidence. Do not run the package command unless the
user explicitly asks. Without fresh user-authorized execution evidence, leave
coverage unverified and the goal incomplete. When execution is authorized, rerun
the same package command until every in-scope package with executable lines is
strictly above 80%.
Do not mark generation complete while any in-scope package is at or below 80%;
if a concrete blocker prevents the threshold, report the work as incomplete.

## Completion

Store inventories, generation histories, coverage snapshots, and blockers in
`.github/histories/<fully.qualified.package>/README.md`, not `src/test/java`.
For this package, use `.github/histories/com.sbn.sss.webservice/README.md`.
Reuse existing history, append dated updates without relabeling old evidence
as current results, and keep file links valid relative to the history folder.

Provide this Windows PowerShell command for the user to run from the selected
repository root, replacing the selector with the requested package path.
Do not execute it unless the user explicitly asks. Surefire 2.10 uses
slash-separated Ant-style test patterns:

```powershell
mvn clean test jacoco:report "-Dtest=com/sbn/sss/webservice/*Test,com/sbn/sss/webservice/**/*Test"
```

This command runs tests selected from the package and descendants, then generates
the JaCoCo report in the same invocation. For root-only tests, omit the descendant
pattern. Do not use `failIfNoTests=false` to disguise a selector that matches no
tests. Honor required settings/profiles when giving the command.

Explain that `-Dtest` selects test execution only; JaCoCo still counts all
instrumented classes allowed by the POM. This is package-selected test execution,
not a package-only JaCoCo denominator. Show package counters and do not present
the project Total as the selected package's coverage.
Do not claim `-Djacoco.includes` narrows report scope without verifying that the
current goal exposes that user property. Never change POM exclusions for this CLI.

Report changed files and behaviors, class/method gaps, exclusions, execution
status, and a per-package LINE coverage table with source timestamp and remaining
gap to exceed 80%. Separate existing evidence from unmeasured post-edit results.
Summarize completed, partial, and blocked work across the entire requested scope.
When no user-authorized run occurred, label new tests authored-unverified and
coverage unverified; do not claim the 80% target was reached.
Never claim all tests are covered or the goal achieved while methods are blocked
or the required fresh passing test and coverage evidence is absent.