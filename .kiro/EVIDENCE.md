# Kiro evidence log

Append-only. Written by hooks through `scripts/kiro/evidence.py`, never by hand. Kinds: spec, property, hook, crew, pbt-failure, surface, task. This log is about how the project was built with Kiro; the product's own evidence chain lives in S3 (see `.kiro/steering/data-rules.md`).

| Timestamp (UTC) | Kind | Reference | What happened |
|---|---|---|---|
| 2026-11-08T05:27:41Z | pbt-failure | `P1.58 test_p1_58_redaction_preserves_cells` | P1.58 (validates 01:15.3, 01:3.8) failed at 84c8bee+dirty with counterexample AssertionError: ('0', 2, 4) changed from ('#N/A', 'e') to None; no issue opened (no GitHub remote yet). |
| 2026-11-08T05:27:41Z | pbt-failure | `P1.58 test_p1_58_refuses_when_at_sign_is_outside_the_email_column` | P1.58 failed at 84c8bee+dirty with counterexample hypothesis.errors.FailedHealthCheck: It looks like this test is filtering out a lot of inputs. 6 inputs were generated successfully, while 50 inputs were filtered out. ; no issue opened (no GitHub remote yet). |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1` | Task 1 done: Fixture_Script: redacted MR-PUF fixtures for 2026 and 2027 |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.1` | Task 1.1 done: Set up the Python workspace and test harness |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.2` | Task 1.2 done: Write the property tests for the domain rule, redaction and the checksum gate |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.3` | Task 1.3 done: Write the SafeTransport property tests |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.4` | Task 1.4 done: Implement `sha256_hex`, `tech_poc_domain` and SafeTransport |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.5` | Task 1.5 done: Implement the Fixture_Script |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.6` | Task 1.6 done: Generate the redacted fixtures for both plan years |
| 2026-11-08T20:55:26Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.7` | Task 1.7 done: Add the repository checks for Requirement 15 |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1` | Task 1 done: Fixture_Script: redacted MR-PUF fixtures for 2026 and 2027 |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.1` | Task 1.1 done: Set up the Python workspace and test harness |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.2` | Task 1.2 done: Write the property tests for the domain rule, redaction and the checksum gate |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.3` | Task 1.3 done: Write the SafeTransport property tests |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.4` | Task 1.4 done: Implement `sha256_hex`, `tech_poc_domain` and SafeTransport |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.5` | Task 1.5 done: Implement the Fixture_Script |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.6` | Task 1.6 done: Generate the redacted fixtures for both plan years |
| 2026-11-08T20:55:59Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#1.7` | Task 1.7 done: Add the repository checks for Requirement 15 |
