---
name: junit-generate-auto
description: "Like /junit-generate, but compiles and runs the package's existing tests first, fixes every error/failure, then generates tests and verifies them with scoped Maven runs until every package exceeds 80% LINE coverage."
argument-hint: "<fully.qualified.package>"
agent: agent
---

# Generate Package JUnit Tests (Auto: compile, run, fix, verify)

Create or extend JUnit tests, not just a plan or empty test scaffolding.
Work only in `airnet-BE-external(a2)` unless explicitly redirected.

This command behaves exactly like [/junit-generate](junit-generate.prompt.md)
(same package argument rules, scope, required context, generation requirements,
history and reporting rules), with the differences below. Where the two conflict,
this file wins. In particular, invoking `/junit-generate-auto <package>`
**explicitly authorizes** running Maven for the selected package and its
descendants only, so the "do not run Maven" rules of `/junit-generate` do not
apply here.

## Package Argument

Use the Java package supplied after this slash command. It is required; if
missing, ask for it. Treat it as a Java package name, not a shell command or
path. Reject path separators, traversal, wildcards, and shell syntax. Map it to
`src/main/java/<package-path>` and confirm the directory exists. Scope is that
package and all descendants, never sibling packages that merely share a prefix.

## Required Context

Load [the Mockito AAA skill](../skills/mockito-aaa-unit-testing/SKILL.md) and
[the Java test instructions](../instructions/java-unit-tests.instructions.md).
For `com.sbn.sss.webservice` and descendants also load
[the webservice coverage skill](../skills/webservice-coverage-80/SKILL.md) and
[the webservice instructions](../instructions/webservice-coverage.instructions.md).
Also read `/memories/repo/java-test-compatibility.md` for known framework limits.

## Workflow

### Phase 0: Compile and run existing tests first (mandatory, every package)

Before inventing any new test:

1. Inventory existing tests for the package and descendants under
   `src/test/java` (ignore `bin`, `target`, duplicate project folders).
2. Compile and run only those tests, from the repository root, in PowerShell:

   ```powershell
   mvn clean test jacoco:report "-Dtest=<pkg-path>/*Test,<pkg-path>/**/*Test"
   ```

   Omit the descendant pattern when the package has no subpackages. Never run
   the full suite. Never use `failIfNoTests=false` to hide an empty selector.
   Honor required settings/profiles. Use the execution subagent or terminal and
   keep only the relevant output (errors, failed test names, summary).
3. Read `target/surefire-reports` and `target/site/jacoco/jacoco.xml` for this run.
   Record the timestamp and run scope.
4. If there is **any** compile error, test failure, or test error in the selected
   run, fix it before doing anything else:
   - Compile errors: fix the test sources. If the error is in a test of another
     package that blocks compilation, make the smallest fix, and record it in the
     history; ask the user first if the fix is non-trivial.
   - Failures/errors: find the root cause from the stack trace and the production
     code, then fix the test (setup, stubs, expected values derived from the real
     behavior). Do not weaken assertions, delete tests to turn the run green,
     disable tests, add blanket `catch`, or add `@Ignore`. A test that cannot be
     made valid without a production change is reported as blocked with the
     minimal remedy, not silently dropped.
   - If the failure indicates a real production bug, do not change production
     code without approval; report it.
   - Rerun the same scoped command after each round of fixes until the run has
     0 compile errors, 0 failures, and 0 errors. If the same failure persists
     after three different fix attempts, stop and report it as a blocker.
5. Only after Phase 0 is green, record the baseline direct package `LINE`
   counters (covered/missed/total, exact percentage) as the starting evidence.

### Phase 1: Inventory and read

Inventory every production class recursively, then read each eligible class and
its real collaborators. Track each method/scenario as authored-unverified,
verified, partial, or blocked. Apply the JaCoCo exclusions already in the POM as
report exclusions only; they do not delete or skip existing tests.

### Phase 2: Author tests in small batches

Follow the generation requirements of `/junit-generate`: extend suitable test
files first, use the real subject with Mockito for external collaborators, AAA
structure, happy/alternate/error/null/boundary cases, JUnit 4 and
`Collection<Object[]>` parameterization, no reflection-only templates, no mocked
subjects, no real DB/HTTP/SOAP calls, no PowerMock, no dependency upgrades, no
POM or exclusion changes, and no production edits without explicit approval.

After each batch, check editor diagnostics. After each few batches (and always
before finishing), compile and run the scoped command again (Phase 3). Do not
write a large amount of tests without compiling them.

### Phase 3: Verify and iterate (compile, fix, measure)

1. Run the same scoped command as Phase 0.
2. If there is a compile error, failure, or error, fix it first (same rules as
   Phase 0 step 4), including failures in the newly authored tests, then rerun.
   Never proceed to more generation while the selected run is red.
3. When green, read the fresh `jacoco.xml` and compute the direct `LINE` counter
   for each in-scope package (the package and each descendant package with
   executable lines), independently. Do not use HTML bars, rounded values, or the
   project Total. Zero-line packages are not applicable.
4. For every package at or below 80%, read its missed lines from the report,
   author behavior tests for them, and return to step 1.
5. Stop only when every in-scope package with executable lines is strictly above
   80% with a fresh, passing run, or when a concrete blocker prevents it (document
   class, method, dependency, and minimal remedy, then continue with other classes).

Rules for reading the report in PowerShell: use `System.Xml.XmlReader` with
`DtdProcessing = Ignore`, and always `Close()`/`Dispose()` the reader (an open
handle makes the next `mvn clean` fail). Confirm the report timestamp is newer
than the test run start and that Surefire reports show the selected tests passed.
A Maven exit code of 0 or the existence of a report alone is not proof.

## Completion

Store inventories, histories, coverage snapshots, and blockers in
`.github/histories/<fully.qualified.package>/README.md` (not under
`src/test/java`). Append dated updates, keep old evidence labeled as old, and
keep links valid relative to the history folder.

Final answer (short) must contain:

- Phase 0 result: what was broken before (compile errors, failures) and how each
  was fixed.
- Changed files and behaviors; class/method gaps; exclusions.
- Per-package LINE table: covered/missed/total, exact percentage, report
  timestamp, and remaining gap to exceed 80%, with baseline separated from the
  final run.
- Test results of the final run (tests run, failures, errors) and the exact
  command used.
- Explain that `-Dtest` selects test execution only; JaCoCo still counts all
  instrumented classes allowed by the POM, so show package counters, not the
  project Total.

Never claim the goal is achieved while any in-scope package is at or below 80%,
any selected test fails or errors, methods remain blocked, or fresh passing
evidence is missing. If a blocker stops the work, report it as incomplete.
