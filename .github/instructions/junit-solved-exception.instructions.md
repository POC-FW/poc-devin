---
description: "Use when test runs print ERROR/WARN logs, stack traces, or exception text, or when writing/fixing tests that exercise error paths (invalid input, SQL/IO failures, null arguments) in app2."
applyTo: "src/test/java/**/*.java"
---

# Quiet Test Output Rules

- A passing test must not print ERROR/WARN log lines, `printStackTrace` output, or
  exception text to the console. The target is a clean `mvn clean test package`.
- Load [the exception-noise skill](../skills/junit-solved-exception/SKILL.md) for
  the decision order and the inline rule. Use `/junit-solved-exception` to run
  the build, scan the log, and fix the offenders.
- First ask whether the noise is accidental (null or missing argument, missing
  stub, wrong fixture). If so, fix the arrangement so the intended path runs.
- If the test deliberately drives an error path, keep the test and keep its
  assertions; silence logging inside that same test class with the inline
  class-level `@ClassRule` (or a method-level try/finally) from the skill.
- Edit only existing unit-test files. Never create a shared helper or support class,
  test resource, or config file for this, and do not edit production code.
- Silence by setting the log4j 2 root level to OFF through `Configurator` and
  redirecting `System.out/err` for the duration of the class or call, then restore
  both. Do not capture with log appenders: the log4j 1.2 API here is a bridge to
  log4j 2.17.2 and appender-based capture fails.
- Never silence by weakening, deleting, disabling, or `@Ignore`-ing a test, by
  catching broad exceptions in the test, or by changing production logging.
- Do not add or change `log4j*.xml`, `log4j.properties`, POM, or Surefire output
  settings to hide noise.
- Make background threads finish inside the test (join/await); output printed
  after the test returns cannot be quieted by a per-call scope.
- Never call real DB/HTTP/SOAP services to avoid an error path; mock the boundary.
- Verify with the scoped command for the class first, then the scan script:
  `.github/skills/junit-solved-exception/scripts/scan-test-noise.ps1`.
