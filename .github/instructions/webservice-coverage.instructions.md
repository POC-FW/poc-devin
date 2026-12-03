---
description: "Use when increasing com.sbn.sss.webservice coverage above 80%, writing DAO/workflow Mockito tests, or preparing approved dependency-injection edits in app2."
applyTo: "src/main/java/com/sbn/sss/webservice/**/*.java,src/test/java/com/sbn/sss/webservice/**/*.java"
---

# Webservice Coverage Rules

- Load [the webservice coverage workflow](../skills/webservice-coverage-80/SKILL.md)
  and preserve the base Java testing rules. Scope is app2 only.
- Aim for strictly more than 80% LINE coverage in the root webservice package and
  each included descendant, separately. A child package or project average
  cannot compensate for a failing root package. Exactly 80% does not pass.
- Read current class/method LINE gaps. Prioritize workflow/DAO owners with many
  missed lines, particularly PkgAIROR910DAO, AIRInterfaceFnAutoVerify, and
  PkgSSSOR905DAO when current evidence still ranks them highly.
- Inspect high-impact dependency boundaries, framework hooks, and existing test
  fixtures first. Model-only tests cannot close root-package workflow gaps.
  Record exact remaining methods/dependencies, not blanket class-wide blockers.
- Creating this instruction or requesting coverage does not authorize production
  edits. Obtain explicit dependency-injection approval before changing a class.
  Do not run tests or JaCoCo by default. An explicit
  `/junit-generate com.sbn.sss.webservice` request authorizes test authoring only,
  not execution. Run only the webservice package tests plus JaCoCo when the user
  explicitly asks; never run the full suite.
- When production edits were explicitly refused, do not ask again. Continue
  legitimate test-only isolation where available; mark untestable paths partial.
- For approved injection, preserve default constructors and service contracts,
  connection acquisition timing, SQL/binds, response codes, exception behavior,
  and commit/rollback/resource ownership. Do not change business logic for coverage.
- Mock connection providers, JDBC statements/result sets, repositories, logging,
  and SOAP/HTTP clients at real boundaries. Exercise the real subject with AAA
  and meaningful output/state/interaction assertions. Never mock the operation
  being tested, manipulate private/static pool state, or use reflection templates.
- After each authorized package Maven run, read fresh direct JaCoCo XML package
  `LINE` counters (`covered`/`missed`), verify report freshness and successful
  tests, and report the exact percentage and remaining lines. Maven exit code 0,
  test-file presence, or test counts do not prove coverage. Missing/stale counters
  or test failures/skips leave coverage unverified.
- For `/junit-generate com.sbn.sss.webservice`, keep generating behavior tests
  using available evidence. Do not rerun tests unless the user explicitly asks.
  Without fresh authorized execution evidence, leave coverage unverified and the
  80% goal incomplete. When execution is authorized, use the focused command
  until every webservice package/descendant with executable lines is strictly
  above 80% LINE. Blockers mean incomplete, not passed.
- DAO suites must address success, empty/multiple results, applicable null fields,
  SQL failures, and cleanup. Workflow suites must address success, controlling
  decisions, rejected/duplicate operations, absent responses, and dependency
  failures. Test actual transaction ownership, not invented rollback behavior.
- An account constructor is not an injectable connection when the method still
  calls new SbnDataSourcePool. Mockito 1.x cannot intercept that construction.
- That limitation is not proof that every new expression needs production edits.
  Standard URL protocol hooks, offline WSDLs, and existing collaborator APIs may
  support isolated tests. Restore shared properties and isolate affected tests.
- Stay compatible with the effective JUnit/Mockito runtime. Parameterized factories
  return Collection<Object[]> via Arrays.asList, not raw Object[][].
- Use offline WSDL/serialization fixtures for generated clients where feasible.
  Never download live WSDLs or execute real DB, HTTP, SOAP, or chmod commands.
- Preserve current POM exclusions and existing tests. No dependency upgrades,
  PowerMock, test-only runtime switches, or production exclusions without approval.
- Coverage exclusions omit models/types from measurement, not test execution.
  Additional model test cases can coexist with lower business-only coverage.
- Provide package CLI and a focused changed-class CLI for the user to run. Do not
  execute them by default. For this package and descendants with Surefire 2.10:
  `mvn clean test jacoco:report "-Dtest=com/sbn/sss/webservice/*Test,com/sbn/sss/webservice/**/*Test"`.
  Root-only uses `com/sbn/sss/webservice/*Test`. Run from app2's repository root.
- -Dtest does not restrict JaCoCo report classes. Preserve POM exclusions, inspect
  the exact package report/counters, and label the result a filtered test run.
  Do not claim the project Total represents only the selected package.
- Validate immediately after each small batch. Editor diagnostics are not proof
  that tests compile/pass. Record authored-unverified/partial/blocked methods.
- Read-only coverage checking is available at
  [check-webservice-coverage.ps1](../skills/webservice-coverage-80/scripts/check-webservice-coverage.ps1).
  Its counters are report evidence only; verify fresh successful execution before
  claiming completion. An exit code of 1 means at least one package is at/below 80%.