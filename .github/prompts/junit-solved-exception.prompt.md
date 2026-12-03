---
name: junit-solved-exception
description: "Use when mvn clean test package prints ERROR/WARN log lines, printed stack traces or exceptions, or test errors/failures. Runs the build, finds every noisy test class, and fixes it by editing only existing unit-test files, repeating until the output is clean."
argument-hint: "[fully.qualified.package] (omit to run the full mvn clean test package)"
---

# Eliminate Exception And Error Noise In Test Runs

Work only in `airnet-BE-external(a2)`, and change only **existing unit-test files**
under `src/test/java`. Do not create any new file (no helper or support classes, no
test resources, no config). Goal: `mvn clean test package` finishes
with 0 test failures, 0 test errors, and **no** ERROR/WARN log lines, stack
traces, or exception text in the test output.

Example of what must disappear:

```text
Running com.sbn.sss.webservice.xml.UtilsXMLTest
12:39:35.592 [main] ERROR com.sbn.sss.webservice.xml.UtilsXML - |@@| null
12:39:35.613 [main] ERROR com.sbn.sss.webservice.xml.UtilsXML - |@@| obj parameter must not be null
```

## Load Context

Load [the exception-noise skill](../skills/junit-solved-exception/SKILL.md) and
[the exception-noise instructions](../instructions/junit-solved-exception.instructions.md),
plus [the Java test instructions](../instructions/java-unit-tests.instructions.md)
and `/memories/repo/java-test-compatibility.md`.

## Authorization

Invoking `/junit-solved-exception` explicitly authorizes running Maven:

- No argument: the full `mvn clean test package`.
- Package argument: that package and its descendants only, with
  `mvn clean test "-Dtest=<pkg-path>/*Test,<pkg-path>/**/*Test"` (Surefire 2.10
  slash-separated patterns). A scoped run proves only that scope; do not claim the
  whole suite is clean without a full run.

Validate a package argument as a Java package name (no path separators, traversal,
wildcards, or shell syntax) and confirm it exists under `src/test/java`.

## Workflow

1. **Capture.** Run the command from the repository root and save the complete
   output outside the repo:

   ```powershell
   $log = Join-Path $env:TEMP 'junit-noise.log'
   mvn clean test package 2>&1 | Out-File -FilePath $log -Encoding utf8
   & .github/skills/junit-solved-exception/scripts/scan-test-noise.ps1 -LogPath $log
   ```

   Use the execution subagent for long runs; keep only the scan summary, the
   per-class noise table, and the top messages.
2. **Real failures first.** Fix compile errors, failed tests, and errored tests
   before touching noise (same rules as `/junit-generate-auto`: fix the cause, never
   weaken assertions, delete, disable, or `@Ignore` tests).
3. **Fix noise class by class**, largest first, following the skill's decision
   order: fix an accidental error path in the test, otherwise silence a deliberate
   negative path with the skill's inline `@ClassRule` (or the method-level form)
   written inside that test class, otherwise report a blocker. Never add a shared
   helper class or any other new file.
4. **Re-verify.** After each batch, rerun the scoped command for the touched
   classes and the scan. Never move on while a touched class still prints noise
   or fails. After every class in the table is clean, run the full
   `mvn clean test package` again and the scan.
5. **Stop** when the scan exits 0 on a fresh full run (or fresh scoped run when a
   package was given). If the same class stays noisy after three different fixes,
   report it as a blocker with the exact source line and proposed remedy.

## Boundaries

- No production code, POM, logging-configuration, or `src/test/resources` changes
  without explicit approval. Ask once if a global fix (for example a
  `log4j2-test.xml` that turns logging off) is the only remaining option; after a
  refusal continue with test-only fixes.
- Do not hide output with `-q`, `-Dmaven.test.redirectTestOutputToFile`,
  `-DskipTests`, `2>$null`, or by filtering the log before scanning.
- Never call real DB/HTTP/SOAP services while fixing a test.
- Keep every assertion and every behavior the test verified.

## Completion

Append a dated section to `.github/histories/<fully.qualified.package>/README.md`
for a package run, or `.github/histories/test-noise/README.md` for a full run:
before/after noise counts per class, fixes applied, blockers, and the exact
commands. Links must be valid relative to the history folder.

Final answer (short): scan output before and after (Surefire totals, noisy class
count, noise line count), changed test files and what changed in each, blockers,
and the exact command used. Never claim "no noise" without a fresh scan that exits 0.
