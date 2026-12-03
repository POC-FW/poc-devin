---
name: junit-solved-exception
description: "Remove exception, stack-trace, and ERROR/WARN log noise from mvn clean test package in app2 by editing only existing unit-test files. Use when test output shows lines such as '[main] ERROR ... |@@| null', printed stack traces, or when asked to make the test run clean. Covers log scanning per test class, root-cause fixes, and an inline class-level rule for deliberate negative-path tests."
argument-hint: "Optional package to scope; Maven runs are authorized when /junit-solved-exception is invoked"
---

# Solve Exception Noise In Test Runs

Target: zero failures, zero errors, and zero ERROR/WARN/exception text in the
output of `mvn clean test package`. This is a workflow, not evidence: a clean
result needs a fresh scan that exits 0.

## Scope

Change only **existing unit-test files** under `src/test/java`. Do not create
new files of any kind (no shared helper or support classes, no
`src/test/resources`, no config), and do not touch production code, POM, or
logging configuration. Everything a test class needs goes inside that test class.

## Facts About This Repo

- Production code logs through `org.apache.log4j.Logger` (1.2 API). The jar is a
  bridge to log4j 2.17.2, and there is no log4j2 configuration, so log4j 2 prints
  ERROR-level lines to the console in the default format
  `HH:mm:ss.SSS [main] ERROR <logger> - <message>`. `src/main/resources/log4j.properties`
  is a log4j 1.x file and is not what controls this output.
- Many production methods catch exceptions, log them (`logger.error("|@@| " + e...)`)
  and call `e.printStackTrace()`. Tests that drive those catch blocks produce the
  noise. Tests that pass `null` or leave a collaborator unstubbed often hit them by
  accident.
- Surefire is 2.10; JUnit 4; Mockito inline 4.11; Java 8.
- log4j 2's console appender keeps the `System.out` stream it saw at start-up, so
  redirecting `System.out` alone does not hide its lines. Turning the logger OFF
  does. `printStackTrace()` writes to `System.err`, which is looked up each time, so
  redirecting `System.err` works.
- Appender-based log capture does not work through the bridge (four such tests
  were removed earlier). Do not use it.

## 1. Measure

```powershell
$log = Join-Path $env:TEMP 'junit-noise.log'
mvn clean test package 2>&1 | Out-File -FilePath $log -Encoding utf8
& .github/skills/junit-solved-exception/scripts/scan-test-noise.ps1 -LogPath $log
```

The script never runs Maven. It attributes noise to the Surefire block
`Running <class>` it appears in, prints a per-class table (log lines, exception
headers, stack frames), the most frequent messages, the Surefire totals, and exits
1 if any noise, failure, or build error remains. For a package scope run
`mvn clean test "-Dtest=<pkg-path>/*Test,<pkg-path>/**/*Test"` instead.
Noise printed by a class that is not under a `Running` line (for example during
static initialization of another thread) is attributed to whichever class was
running; check for background threads if the attribution looks wrong.

## 2. Fix In This Order

1. **Real failures and errors.** Fix the cause (setup, stubs, expected values,
   fixtures). Never weaken assertions, delete, disable, or `@Ignore` a test. A
   genuine production bug is reported, not changed, without approval.
2. **Accidental error path.** Read the test and the production method. If the test
   did not intend to exercise the catch block (null input, missing stub, empty
   fixture, wrong call order), fix the arrangement so the intended path runs and
   keep the assertions that describe the intended behavior.
3. **Deliberate negative path.** The test asserts error handling on purpose
   (invalid XML, SQL exception, IO failure, null parameter returning a default).
   Keep the test and its assertions, and silence logging inside the same test
   class with the inline rule from section 3.
4. **Class-level vs per-method.** If every test in the class is a negative path (the
   usual case when the scan shows the class mostly logging `db down`, `Unit SQL
   failure`, and similar test-chosen messages), use the class-level rule. If only a
   few methods are, use the method-level form in section 3 so the rest of the class
   still shows real errors.
5. **Out-of-test output.** Threads, executors, shutdown hooks, and static
   initializers that log after the test returns cannot be wrapped. Make the test
   wait for the thread, or use the class-level rule. If that is impossible, record
   a blocker with the class and line.
6. **Global option (needs approval).** A `src/test/resources/log4j2-test.xml` with
   root level OFF would silence all logging, but it is a new file outside the unit
   tests. Do not create it; mention it as an option only if the above cannot finish
   the job.

## 3. Inline Rule (Copy Into The Test Class)

Add to the test class, below the class declaration (this uses fully qualified
names so no import edits other than `org.junit.ClassRule` are needed):

```java
    // Error-path tests log on purpose; silence logging for this class only.
    @ClassRule
    public static final org.junit.rules.ExternalResource QUIET_LOGS = new org.junit.rules.ExternalResource() {
        private java.io.PrintStream originalOut;
        private java.io.PrintStream originalErr;
        private org.apache.logging.log4j.Level originalRootLevel;

        @Override
        protected void before() {
            originalOut = System.out;
            originalErr = System.err;
            originalRootLevel = org.apache.logging.log4j.LogManager.getRootLogger().getLevel();
            org.apache.logging.log4j.core.config.Configurator.setRootLevel(org.apache.logging.log4j.Level.OFF);
            java.io.PrintStream sink = new java.io.PrintStream(new java.io.ByteArrayOutputStream(), true);
            System.setOut(sink);
            System.setErr(sink);
        }

        @Override
        protected void after() {
            System.setOut(originalOut);
            System.setErr(originalErr);
            org.apache.logging.log4j.core.config.Configurator.setRootLevel(originalRootLevel);
        }
    };
```

Also add `import org.junit.ClassRule;`. The log4j 2 API and core jars are already on
the test classpath. Keep one rule per class; do not copy it into classes the scan
does not list.

Method-level form (only a few methods are negative paths): wrap just the call that
logs, with the same `Configurator`/`System.setErr` calls inside `try { ... } finally {
restore }` in that test method (as `SoapServiceCTUtilTest.suppressStderr` does for
one logger), keeping the Act and Assert sections intact.

## 4. Verify

After each batch run the scoped command for the touched classes
(`mvn clean test "-Dtest=<slash/pattern>/<Class>Test"`) and the scan. After all
noisy classes are clean, run the full `mvn clean test package` and the scan again.
Read the report with a closed handle if you also inspect `jacoco.xml` (an open
reader makes the next `mvn clean` fail). Done only when the scan exits 0 on a
fresh run; otherwise list remaining classes and blockers.

## Do Not

- Hide output with `-q`, `-Dmaven.test.redirectTestOutputToFile`, `-DskipTests`,
  `2>$null`, or a filtered log.
- Edit production logging, POM, Surefire settings, or log configuration without
  explicit approval.
- Create any new file (helper class, support package, test resource, config) or
  edit anything outside the existing unit-test classes the scan lists.
- Use `try { ... } catch (Exception e) {}` in a test to avoid a stack trace.
- Apply the class-level rule to classes that are not noisy, or to hide real errors
  from tests that do not deliberately drive an error path.
