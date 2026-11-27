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
| 2026-11-08T23:18:26Z | pbt-failure | `P1.43 test_p1_43_single_tampering_is_detected_at_the_earliest_affected_seq` | P1.43 (validates 01:11.5, 01:11.2) failed at 2380636+dirty with counterexample AssertionError: ('insert', (0, ('source', '0', '0000000000000000000000000000000000000000000000000000000000000000')), {'first_broken_seq': 1, 'intact': False, 'length': 2, 'reason': 'line 1 is malformed: seq says 0 but th; no issue opened (no GitHub remote yet). |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#2` | Task 2 done: Storage, canonical hashing and logging |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#2.1` | Task 2.1 done: Write the property tests for storage and canonical JSON |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#2.2` | Task 2.2 done: Confirm conditional writes in the S3 test double |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#2.3` | Task 2.3 done: Implement BlobStore, canonical JSON and the structured logger |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#3` | Task 3 done: Evidence_Writer |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#3.1` | Task 3.1 done: Write the evidence chain property tests |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#3.2` | Task 3.2 done: Implement append and verify |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#3.3` | Task 3.3 done: Enforce that only the coordinator appends |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#4` | Task 4 done: Archive and workbook safety checks |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#4.1` | Task 4.1 done: Write the property tests for archive and workbook limits |
| 2026-11-09T03:33:19Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#4.2` | Task 4.2 done: Implement the checks |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#5` | Task 5 done: Worksheet reading and cell typing |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#5.1` | Task 5.1 done: Write the property tests for reading the worksheet |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#5.2` | Task 5.2 done: Implement reading in `puf/parse.py` |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#6` | Task 6 done: Normalizers |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#6.1` | Task 6.1 done: Write the property tests for normalization |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#6.2` | Task 6.2 done: Implement the normalizers in `puf/normalize.py` |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#7` | Task 7 done: Duplicates, shared index sets and the parquet table |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#7.1` | Task 7.1 done: Write the property tests for the table |
| 2026-11-09T14:23:13Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#7.2` | Task 7.2 done: Implement duplicates, shared sets and the parquet writer |
| 2026-11-09T14:23:14Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#7.3` | Task 7.3 done: Example tests over the redacted fixtures |
| 2026-11-15T03:59:34Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#3` | Task 3 done: Evidence_Writer |
| 2026-11-15T03:59:34Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#3.4` | Task 3.4 done: Publish evidence anchors (added in revision 4) |
| 2026-11-15T03:59:34Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#8` | Task 8 done: Checkpoint |
| 2026-11-15T03:59:34Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#9` | Task 9 done: Retry policy, PUF_Fetcher and the Run_Coordinator ingest path |
| 2026-11-15T03:59:34Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#9.1` | Task 9.1 done: Write the property tests for retries, fetching, the manifest and the lock |
| 2026-11-15T03:59:34Z | task | `.kiro/specs/01-ingest-cms-puf/tasks.md#9.2` | Task 9.2 done: Implement the retry policy, config, fetcher and ingest coordinator |
| 2026-11-15T05:02:56Z | pbt-failure | `P1.58 test_p1_58_redaction_preserves_normalized_output` | P1.58 (validates 01:15.3, 01:3.8) failed at 418798e+dirty with counterexample assert [] == [(2, None, No...e, None, ...)]; no issue opened (no GitHub remote yet). |
| 2026-11-15T16:58:12Z | pbt-failure | `P1.57 test_p1_57_the_cell_text_wins_and_a_different_target_is_a_finding` | P1.57 failed at 1cc68bb+dirty with counterexample AssertionError: the hyperlink target leaked into the normalized output; no issue opened (no GitHub remote yet). |
| 2026-11-15T19:41:51Z | pbt-failure | `P2.9 test_p2_9_the_reviewed_codes_are_named_by_rules` | P2.9 failed at a8552ff+dirty with counterexample AssertionError: assert ('2084P0804X' in {}); no issue opened (no GitHub remote yet). |
| 2026-11-15T19:41:52Z | pbt-failure | `P2.10 test_p2_10_a_different_street_number_gives_a_different_key` | P2.10 failed at a8552ff+dirty with counterexample ExceptionGroup: Hypothesis found 2 distinct failures. (2 sub-exceptions); no issue opened (no GitHub remote yet). |
| 2026-11-15T19:57:40Z | pbt-failure | `P2.7 test_p2_7_an_initial_or_a_prefix_of_the_first_name_matches` | P2.7 failed at a8552ff+dirty with counterexample AssertionError: assert None is True; no issue opened (no GitHub remote yet). |
| 2026-11-15T20:05:09Z | pbt-failure | `P2.13 test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept` | P2.13 failed at a8552ff+dirty with counterexample AssertionError: {'detail': 'The listing does not say it accepts new patients.', 'kind': 'soft', 'points': 0, 'signal': 'accepting_old_record', ...}; no issue opened (no GitHub remote yet). |
| 2026-11-15T20:05:10Z | pbt-failure | `P2.14 test_p2_14_the_same_records_give_the_same_bytes` | P2.14 failed at a8552ff+dirty with counterexample AssertionError('assert b\'{"budget_ex...yms":"test"}}\' == b\'{"budget_ex...yms":"test"}}\'\n \n At index 3317 diff: \x1b[0m\x1b[33mb\x1b[39;49;00m\x1b[33m\'\x1b[39;49;00m\x1b[33m9\x1b[39;49;00m\x1b[33m\'\x1b[39;49;00m\x; no issue opened (no GitHub remote yet). |
| 2026-11-16T18:27:18Z | spec | `02-ghost-check/requirements.md` | Requirements revision 6 re-derived against design revision 4: 0 added, 0 removed, 1 changed (02:11.3, the under 1 second example now measured from the check time, Deactivation load excluded). |
| 2026-11-18T22:22:43Z | task | `.kiro/specs/02-ghost-check/tasks.md#10` | Task 10 done: Checkpoint and traceability |
| 2026-11-22T16:36:39Z | spec | `.kiro/specs/02-ghost-check/requirements.md` | Requirements revision 7 against design: 22 criteria added (02:13.1 to 02:13.22) with no property or test entry yet, 0 properties removed, 0 changed. |
| 2026-11-22T16:41:45Z | spec | `.kiro/specs/02-ghost-check/requirements.md` | Requirements revision 7 against design: 23 criteria added with no property or Not property tested entry (02:13.1 to 02:13.23), 0 properties removed, 0 changed. |
| 2026-11-22T17:53:05Z | pbt-failure | `P1.5 test_p1_5_damaged_archives_never_raise_anything_else` | P1.5 failed at 555f2b7+dirty with counterexample hypothesis.errors.FlakyFailure: Inconsistent results from replaying a test case!; no issue opened (no GitHub remote yet). |
| 2026-11-26T18:33:10Z | spec | `.kiro/specs/02-ghost-check/requirements.md` | Requirements revision 7 review edits: 0 added, 0 removed, 6 changed (02:13.9, 02:13.12, 02:13.13, 02:13.14, 02:13.16 and 02:13.22, all example rows in Not property tested; P2.17 and P2.18 unchanged). |
| 2026-11-26T18:37:29Z | spec | `.kiro/specs/02-ghost-check/requirements.md` | 02:13.14 reworded so only times the Demo_Generator writes itself equal as_of; properties match requirements: 0 added, 0 removed, 0 changed. |
| 2026-11-26T18:52:17Z | task | `.kiro/specs/02-ghost-check/tasks.md#11.1` | Task 11.1 done: Write the failing replay tests and the stubs they import |
| 2026-11-26T18:54:25Z | task | `.kiro/specs/02-ghost-check/tasks.md#11.2` | Task 11.2 done: Implement replay mode |
| 2026-11-26T18:57:04Z | task | `.kiro/specs/02-ghost-check/tasks.md#11.3` | Task 11.3 done: Write the failing demo set tests |
| 2026-11-26T18:59:34Z | task | `.kiro/specs/02-ghost-check/tasks.md#11.4` | Task 11.4 done: Write the Demo_Generator and generate the demo set |
| 2026-11-26T19:01:19Z | task | `.kiro/specs/02-ghost-check/tasks.md#11.5` | Task 11.5 done: Rewrite the root README and check one demo command offline |
| 2026-11-26T19:04:53Z | pbt-failure | `P1.5 test_p1_5_an_lzma_entry_asking_for_a_huge_dictionary_is_corrupt_before_any_allocation` | P1.5 (validates 01:1.7) failed at 28944b6+dirty with counterexample AssertionError: assert 'dictionary' in 'a.xlsx cannot be read from the archive (AssertionError): it is damaged, encrypted or uses a compression method we do not support. Nothing was changed.'; no issue opened (no GitHub remote yet). |
| 2026-11-26T19:13:08Z | task | `.kiro/specs/02-ghost-check/tasks.md#11` | Task 11 done: Replay mode and the offline demo set |
| 2026-11-26T19:13:08Z | task | `.kiro/specs/02-ghost-check/tasks.md#11.6` | Task 11.6 done: Run the suites and the lints, and extend the traceability |
| 2026-11-27T00:10:38Z | spec | `.kiro/specs/04-haunted-directory/requirements.md` | Spec 04 requirements revision 1 (149 criteria) saved before any design.md exists: 149 added (no property and no Not property tested entry yet), 0 removed, 0 changed; design.md not edited. |
| 2026-11-27T00:35:04Z | spec | `.kiro/specs/04-haunted-directory/requirements.md` | Spec 04 requirements revision 2 (198 numbered criteria, 5 retired, 193 active) saved before any design.md exists: 193 added (no property and no Not property tested entry yet), 0 removed, 0 changed; design.md not edited. |
| 2026-11-27T01:09:26Z | spec | `.kiro/specs/04-haunted-directory/requirements.md` | Requirements revision 3 against design revision 1: 7 criteria added with no property or row (04:2.13, 04:2.14, 04:16.8 to 04:16.10, 04:19.15, 04:19.16), 0 properties removed, 1 property changed (P4.1 for 04:2.8). |
| 2026-11-27T01:39:17Z | spec | `.kiro/specs/04-haunted-directory/requirements.md` | Requirements revision 4 compared with design revision 2: 1 added (04:7.11 has no property and no Not property tested row), 0 removed, 1 changed (04:19.7 row still says the build fails on any changed file); design.md left unchanged, both go into design revision 3 in task 1.4. |
| 2026-11-27T01:46:12Z | task | `.kiro/specs/04-haunted-directory/tasks.md#1.1` | Task 1.1 done: Write the command line oracle |
| 2026-11-27T01:55:50Z | task | `.kiro/specs/04-haunted-directory/tasks.md#1.2` | Task 1.2 done: Run one demo command under Pyodide in a headless browser |
| 2026-11-27T02:03:49Z | task | `.kiro/specs/04-haunted-directory/tasks.md#1.3` | Task 1.3 done: Run all six and both picks, and measure |
| 2026-11-27T02:10:10Z | task | `.kiro/specs/04-haunted-directory/tasks.md#1` | Task 1 done: The spike that decides the approach (Needed for Dec 4) |
| 2026-11-27T02:10:10Z | task | `.kiro/specs/04-haunted-directory/tasks.md#1.4` | Task 1.4 done: Record the result in design revision 3, and decide |
| 2026-11-27T02:20:24Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.1` | Task 2.1 done: Scaffold `apps/web` |
| 2026-11-27T02:31:08Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.2` | Task 2.2 done: Build the engine payload into the site |
| 2026-11-27T02:41:28Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.3` | Task 2.3 done: Build gates |
| 2026-11-27T02:54:18Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.4` | Task 2.4 done: Write the failing check engine tests |
| 2026-11-27T03:02:47Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.5` | Task 2.5 done: Implement the check engine worker |
| 2026-11-27T03:13:05Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.6` | Task 2.6 done: Write the failing parity test |
| 2026-11-27T03:17:20Z | pbt-failure | `P4.13 P4.13 / Validates: 04:2.13, 04:2.14 / The origin of a hash comes from the structured result only (dev profile, 50 runs)` | P4.13 failed at 0c5c5f3+dirty with counterexample Counterexample: [{"replayHashes":{"deactivation-synthetic.zip":"f0b2f19d30e3f091eb343831d8307bedc0ce518cb5b095b0b0851f04b344ccd1","replay-synthetic.json":"fd1980ad593ced0204a13ca364a4240a17481872bca319d698305f147d5aca2c"; no issue opened (no GitHub remote yet). |
| 2026-11-27T03:21:05Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.7` | Task 2.7 done: Write the property test P4.13 |
| 2026-11-27T03:23:59Z | task | `.kiro/specs/04-haunted-directory/tasks.md#2.8` | Task 2.8 done: Implement `classifyRef` |
