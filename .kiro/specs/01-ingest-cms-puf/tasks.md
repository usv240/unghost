# Implementation plan: 01 ingest-cms-puf

Generated from the approved `requirements.md` and `design.md` (revision 2).

How to work through it:

- Order follows `.kiro/steering/testing.md`: inside each task the property tests are written first, run, and seen to fail with `NotImplementedError`; the implementation subtask then makes them pass. Never weaken a property to make it pass.
- Property tests live in `properties/01-ingest-cms-puf/`, one file per group, functions named `test_p1_<n>_<slug>`, docstrings starting `P1.<n> | Validates: ...`.
- Criteria are cited as `01:<requirement>.<criterion>`. Retired criteria (01:2.1, 01:2.2, 01:2.6, 01:2.7) and retired properties (P1.7, P1.8, P1.11) have no tasks.
- Marking a task done fires the `task-complete-commit` hook, which logs it to `.kiro/EVIDENCE.md` and makes the commit. Property failures that reveal real bugs are logged by `pbt-failure-to-evidence`.
- Tests never read `fixtures/puf/raw/`; only the smoke test in task 18 reads the real downloads.

- [x] 1. Fixture_Script: redacted MR-PUF fixtures for 2026 and 2027
  - [x] 1.1 Set up the Python workspace and test harness
    - Root `pyproject.toml` as a uv workspace with member `services/pipeline`; `services/pipeline/pyproject.toml` for package `unghost` (src layout, Python 3.12). Pin `openpyxl`, `defusedxml`, `pyarrow`, `urllib3` 2.x, `boto3`, `rfc8785`; dev: `pytest`, `hypothesis`, `import-linter`, `moto`. Commit `uv.lock`.
    - pytest: test paths `properties` and `services/pipeline/tests`; `--junitxml=reports/junit/pytest.xml`; marker `smoke` deselected by default. Hypothesis profiles `ci` (200 examples, no deadline) and `dev` (50) registered in the root `conftest.py` (so they also cover `services/pipeline/tests`), chosen by `HYPOTHESIS_PROFILE`.
    - A guard in the root `conftest.py` that fails any test without the `smoke` marker that opens a path under `fixtures/puf/raw/`, with example tests in `services/pipeline/tests/test_raw_fixture_guard.py`.
    - Module skeletons for every component in the design's component table, each public function raising `NotImplementedError`.
    - _Requirements: 01:15.4_
  - [x] 1.2 Write the property tests for the domain rule, redaction and the checksum gate
    - `test_redaction.py`: P1.17 (`tech_poc_domain` never keeps a local part; a bare domain equals the full address at that domain) and P1.58 part one, `test_p1_58_redaction_preserves_cells` (no `@` in any redacted cell; every non-email cell keeps its type and value; the email column holds the domain).
    - `test_fixture_script.py`: P1.59 with a fake transport and a temporary fixtures folder.
    - Run them and confirm they fail with `NotImplementedError`.
    - _Requirements: 01:3.8, 01:15.2, 01:15.3_
    - _Properties: P1.17, P1.58, P1.59_
  - [x] 1.3 Write the SafeTransport property tests
    - `test_transport.py`: P1.24, P1.25, P1.26 and P1.27 against a fake resolver and socket layer that records every connection attempt, including a resolver that answers differently on a second lookup.
    - Run them and confirm they fail.
    - _Requirements: 01:6.2, 01:6.4, 01:6.5, 01:6.6, 01:6.7, 01:6.8_
    - _Properties: P1.24, P1.25, P1.26, P1.27_
  - [x] 1.4 Implement `sha256_hex`, `tech_poc_domain` and SafeTransport
    - `common/hashing.py` `sha256_hex`; `puf/normalize.py` `tech_poc_domain` (text after the last `@`, or the whole value when there is none).
    - `common/http_safe.py` `SafeTransport`: resolve, reject the blocked ranges in the design, connect to the checked address with SNI and host name verification, follow at most 5 redirects by hand, refuse `https` to `http`, cap bodies at 5 MB, timeouts 10, 30 and 60 seconds, no cookies or credentials, the configured `User-Agent`.
    - A lint rule that bans direct use of `urllib3.PoolManager`, `requests` and `httpx` outside `common/http_safe.py`.
    - P1.17, P1.24, P1.25, P1.26 and P1.27 pass.
    - _Requirements: 01:3.8, 01:6.2, 01:6.4, 01:6.5, 01:6.6, 01:6.7, 01:6.8_
  - [x] 1.5 Implement the Fixture_Script
    - `scripts/puf_fixture.py --plan-year {2026,2027}`: download through SafeTransport into `fixtures/puf/raw/`; compare the SHA-256 with the sidecar's `source_sha256` (seeded from `docs/sources/mr-puf-verified.md`); on a mismatch delete the download, report both hashes and write nothing else.
    - Redact per the design (email cell to its domain, nothing else changed), check no cell contains `@`, zip with the original entry name `machine-readable-url-puf.xlsx`, and write `fixtures/puf/<year>/machine-readable-url-puf-<year>-redacted.zip` with its `.source.json` holding every field in the design's Fixture layout.
    - P1.58 part one and P1.59 pass.
    - _Requirements: 01:15.2, 01:15.3_
  - [x] 1.6 Generate the redacted fixtures for both plan years
    - Run the script for 2026 and 2027. The real files land only in the gitignored `fixtures/puf/raw/`.
    - If either SHA-256 differs from the verified hash, stop and report; do not update the config or the verified doc.
    - `python scripts/kiro/fixture_check.py` and `python scripts/kiro/pii_lint.py --all` both pass; `git status` shows nothing under `fixtures/puf/raw/`.
    - _Requirements: 01:15.1, 01:15.2, 01:15.3_
  - [x] 1.7 Add the repository checks for Requirement 15
    - A CI step that fails unless `.gitignore` lists `fixtures/puf/raw/` and `git ls-files fixtures/puf/raw` is empty.
    - A CI step that runs the email check over `fixtures/` (excluding `fixtures/puf/raw/`), reusing the scanner in `scripts/kiro/pii_lint.py`, with example tests: a fixture containing `name@domain` fails, a bare domain passes.
    - _Requirements: 01:15.1, 01:15.5_

- [x] 2. Storage, canonical hashing and logging
  - [x] 2.1 Write the property tests for storage and canonical JSON
    - `test_storage.py`: P1.1 against `LocalBlobStore` for archives and index bodies.
    - `test_canonical.py`: P1.44, plus the RFC 8785 published vectors as example tests.
    - _Requirements: 01:1.1, 01:1.2, 01:6.10, 01:11.3_
    - _Properties: P1.1, P1.44_
  - [x] 2.2 Confirm conditional writes in the S3 test double
    - Check whether the pinned `moto` honors `If-None-Match: *` and `If-Match` on `PutObject`. Record the answer in `docs/decisions/0001-s3-conditional-write-tests.md`; if it does not, S3 conditional-write tests run against the dev account and are marked as integration tests.
  - [x] 2.3 Implement BlobStore, canonical JSON and the structured logger
    - `common/storage.py`: `LocalBlobStore` (`O_EXCL` create, ETag file) and `S3BlobStore` (conditional writes); `common/hashing.py` `canonical` via `rfc8785`; `common/clock.py` real and fake clocks; a JSON logger that carries `run_id`, `plan_year`, `component` and refuses fields named like emails, bodies or query strings.
    - Integration test for `S3BlobStore` conditional writes, using the path chosen in 2.2.
    - P1.1 and P1.44 pass.
    - _Requirements: 01:1.1, 01:6.10, 01:11.3, 01:14.1_

- [x] 3. Evidence_Writer
  - [x] 3.1 Write the evidence chain property tests
    - `test_evidence.py`: P1.43 (integrity and tamper detection) and P1.45 (a stateful test with up to 8 writers, conditional-write conflicts and stale head hints).
    - _Requirements: 01:11.1, 01:11.2, 01:11.4, 01:11.5_
    - _Properties: P1.43, P1.45_
  - [x] 3.2 Implement append and verify
    - `evidence/writer.py` per the design's append algorithm: probe forward from the head hint, write-once slots at `evidence/chain/<seq>.json`, give up after 10 conflicts; `verify()` reports the first broken sequence number. Lines carry hashes and references only.
    - P1.43 and P1.45 pass.
    - _Requirements: 01:11.1, 01:11.2, 01:11.4, 01:11.5, 01:11.7_
  - [x] 3.3 Enforce that only the coordinator appends
    - An `import-linter` contract: inside `unghost`, only `unghost.puf.coordinator` may import `unghost.evidence.writer`. Add it to CI and show it failing on a deliberate violation in a throwaway branch, then remove the violation.
    - _Requirements: 01:11.8_

  - [x] 3.4 Publish evidence anchors (added in revision 4)
    - Test first, `test_evidence_anchor.py`: P1.62 over generated runs across UTC dates (including a run that ends after midnight), a change to the final line caught with the head hint missing or stale, an older anchor leaving the chain intact, an anchor beyond the chain reporting the removed tail, and anchors never changed.
    - Then `chain.anchor_key`, `chain.latest_anchor` and `EvidenceWriter.publish_anchor()` per the design (Evidence anchor). `verify(anchor=...)` already accepts an anchor.
    - _Requirements: 01:11.9, 01:11.5_
    - _Properties: P1.62_
- [x] 4. Archive and workbook safety checks
  - [x] 4.1 Write the property tests for archive and workbook limits
    - `test_archive.py`: P1.5 over generated zips (entry counts, `..` names, declared versus real sizes, compression ratios).
    - `test_workbook_limits.py`: P1.56, using a second generator that writes raw XLSX zip parts directly (oversized parts, DTD and entity declarations, lying sheet dimensions), because `openpyxl` will not produce them.
    - _Requirements: 01:1.7, 01:1.8_
    - _Properties: P1.5, P1.56_
  - [x] 4.2 Implement the checks
    - `puf/archive.py`: central-directory checks, exactly one `.xlsx` entry, `EXTRA_ENTRIES`, streamed extraction capped at 50 MB.
    - `puf/workbook.py`: 20 MB parts cap (declared and real), DTD and entity scan before parsing, `defusedxml` installed, row and column limits counted while iterating.
    - P1.5 and P1.56 pass.
    - _Requirements: 01:1.7, 01:1.8_

- [x] 5. Worksheet reading and cell typing
  - [x] 5.1 Write the property tests for reading the worksheet
    - `test_worksheet.py`: P1.51 (first worksheet whatever its name), P1.52 (header row and row numbers), P1.53 (workbook round trip), P1.54 (unsupported cell types affect only their row; `True` is never 1), P1.9 (header order, case, spacing, aliases, extras), P1.10 (missing headers named exactly), P1.12 (raw values and types kept).
    - _Requirements: 01:2.3, 01:2.4, 01:2.5, 01:2.8, 01:2.9, 01:2.10, 01:2.11, 01:3.1_
    - _Properties: P1.9, P1.10, P1.12, P1.51, P1.52, P1.53, P1.54_
  - [x] 5.2 Implement reading in `puf/parse.py`
    - Load with `data_only=True, keep_links=False`; read `worksheets[0]` and warn `EXTRA_WORKSHEETS`; header is the first non-empty row; map headers with the configured aliases; skip empty rows; type cells in the design's order (empty, error, boolean, date, number, text); keep `RawCell` text and type; identify rows by worksheet row number; formulas read by cached result.
    - P1.9, P1.10, P1.12, P1.51, P1.52, P1.53 and P1.54 pass.
    - _Requirements: 01:2.3, 01:2.4, 01:2.5, 01:2.8, 01:2.9, 01:2.10, 01:2.11, 01:3.1_

- [x] 6. Normalizers
  - [x] 6.1 Write the property tests for normalization
    - `test_normalize.py`: P1.13 (idempotence), P1.14 (text identifiers and state), P1.55 (numeric issuer ids rendered, never padded), P1.15 (index URLs never rewritten), P1.16 (`url_key` equivalence), P1.57 (cell text wins over hyperlink targets).
    - `test_normalize.py`: P1.17 part two, `test_p1_17_an_unreadable_or_missing_email_never_changes_the_row_status` (`row_status` is the same with a valid email, an unreadable one or none; task 1.2 covered the domain function only).
    - `test_redaction.py`: P1.58 part two, `test_p1_58_redaction_preserves_normalized_output` (normalizing the redacted workbook equals normalizing the original in every column and row code).
    - _Requirements: 01:3.2, 01:3.3, 01:3.4, 01:3.5, 01:3.6, 01:3.7, 01:3.9, 01:3.10, 01:4.2, 01:15.3_
    - _Properties: P1.13, P1.14, P1.15, P1.16, P1.17, P1.55, P1.57, P1.58_
  - [x] 6.2 Implement the normalizers in `puf/normalize.py`
    - `state`, `issuer_id` (number rule then `^[0-9]{5}$`, ASCII only), `index_url`, `url_key`, hyperlink comparison, and the `row_status` rule from the design.
    - P1.13, P1.14, P1.15, P1.16, P1.55, P1.57 and both parts of P1.58 pass.
    - _Requirements: 01:3.2, 01:3.3, 01:3.4, 01:3.5, 01:3.6, 01:3.7, 01:3.9, 01:3.10, 01:4.2_

- [x] 7. Duplicates, shared index sets and the parquet table
  - [x] 7.1 Write the property tests for the table
    - `test_table.py`: P1.18 (duplicate flags), P1.19 (shared index sets), P1.20 (row conservation), P1.21 (deterministic, sorted parquet).
    - _Requirements: 01:4.1, 01:4.3, 01:5.1, 01:5.2, 01:5.3_
    - _Properties: P1.18, P1.19, P1.20, P1.21_
  - [x] 7.2 Implement duplicates, shared sets and the parquet writer
    - Explicit `pyarrow` schema with identifier columns as `string`, `zstd` level 3, dictionary encoding on `state` only, one row group, sort by `state`, `issuer_id`, `row_number`.
    - P1.18, P1.19, P1.20 and P1.21 pass.
    - _Requirements: 01:4.1, 01:4.3, 01:5.1, 01:5.2, 01:5.3_
  - [x] 7.3 Example tests over the redacted fixtures
    - 2026: 346 rows, 30 states, 108 distinct `url_key` values, 89 hosts, and zero `http` URLs, empty URLs and duplicate rows. 2027: 317 rows, 29 states, Oregon absent. Sheet names `05.20.2026 MR PUF` and `10.30.2026 MR PUF`.
    - _Requirements: 01:2.8, 01:4.1, 01:4.3, 01:5.3_

- [x] 8. Checkpoint
  - Run the whole property suite with `HYPOTHESIS_PROFILE=ci` and `python scripts/kiro/fixture_check.py`. All pass. Ask the user if anything in tasks 1 to 7 raised a question about the design.

- [ ] 9. Retry policy, PUF_Fetcher and the Run_Coordinator ingest path
  - [x] 9.1 Write the property tests for retries, fetching, the manifest and the lock
    - `test_retry.py`: P1.33.
    - `test_fetch.py`: P1.2 (no request for an unconfigured year), P1.3 (unchanged input is a no-op), P1.4 (failures never move the manifest), P1.6 (local file and URL agree), P1.61 (changed-since-verified is a flag).
    - `test_manifest.py`: P1.22 (stateful).
    - `test_lock.py`: P1.49 (stateful).
    - Example test for 01:1.9: the config has 2026 and 2027 with the URLs and hashes in `docs/sources/mr-puf-verified.md`.
    - _Requirements: 01:1.2, 01:1.3, 01:1.4, 01:1.5, 01:1.6, 01:1.7, 01:1.8, 01:1.9, 01:1.10, 01:2.4, 01:5.4, 01:5.5, 01:5.6, 01:8.1, 01:8.2, 01:8.3, 01:12.2, 01:13.1, 01:13.2_
    - _Properties: P1.2, P1.3, P1.4, P1.6, P1.22, P1.33, P1.49, P1.61_
  - [x] 9.2 Implement the retry policy, config, fetcher and ingest coordinator
    - `common/retry.py`: the pure backoff and `Retry-After` policy from the design.
    - `puf/config.py`: the 2026 and 2027 rows, header aliases, limits, `default_plan_year`.
    - `puf/fetch.py`: download through SafeTransport with the retry policy, or read a local file; source versions; verified-hash comparison. Returns artifact references; does not touch the evidence chain.
    - `puf/coordinator.py` ingest path: the lock (DynamoDB conditional put, local `O_EXCL` file), run record, archive and normalized-table evidence lines, manifest compare-and-swap with 3 retries, `UNCHANGED`, `SourceFetchFailed`, `CHANGED_SINCE_VERIFIED`.
    - When the run appended to the evidence chain, end it with `publish_anchor()` (01:11.9, needs task 3.4); an ingest run that is `UNCHANGED` appended nothing and publishes no anchor.
    - P1.2, P1.3, P1.4, P1.6, P1.22, P1.33, P1.49 and P1.61 pass.
    - _Requirements: 01:1.1, 01:1.2, 01:1.3, 01:1.4, 01:1.5, 01:1.6, 01:1.9, 01:1.10, 01:5.4, 01:5.5, 01:5.6, 01:8.1, 01:8.2, 01:8.3, 01:11.9, 01:13.1, 01:13.2_

  - [ ] 9.3 Report a failed anchor publish (added in revision 5, not yet done)
    - Test first: with `publish_anchor` failing, the run keeps its status, `anchor_error` is in `runs/<run_id>.json`, and the run's last log line (through `common/jsonlog.py`) carries `anchor_error`. The coordinator logs nothing yet, so this adds that one end-of-run line only; the rest of observability stays in task 14.
    - _Requirements: 01:11.9_
    - _Properties: none (example tests)_

## Deferred until after submission

The demo needs one issuer, not a probe of every issuer, so tasks 10 to 18 wait until after submission (revisions 5 and 6).

- [ ] 10. Probe classification
  - [ ] 10.1 Write the property tests for classification
    - `test_classify.py`: P1.29 (total and closed), P1.30 (precedence), P1.31 (content oracle, including truncation inside strings, numbers and literals), P1.32 (index round trip).
    - _Requirements: 01:7.1, 01:7.2, 01:7.3, 01:7.4, 01:7.5, 01:7.6, 01:7.7, 01:7.8_
    - _Properties: P1.29, P1.30, P1.31, P1.32_
  - [ ] 10.2 Implement `puf/classify.py` and the prefix scanner
    - The 19-row precedence table, warnings, listed-URL validation, and the JSON viable-prefix scanner (not the parse error position).
    - P1.29, P1.30, P1.31 and P1.32 pass.
    - _Requirements: 01:7.1, 01:7.2, 01:7.3, 01:7.4, 01:7.5, 01:7.6, 01:7.7, 01:7.8_

- [ ] 11. Index_Prober: scheduling, retries and budgets
  - [ ] 11.1 Write the property tests for the prober
    - `test_probe.py`: P1.23 (one probe per `url_key`, issuer filter), P1.28 (TLS failures are final), P1.34 (politeness under every schedule), P1.35 (host and run budgets drop nothing).
    - _Requirements: 01:6.1, 01:6.9, 01:8.3, 01:8.4, 01:8.5, 01:8.6, 01:10.5_
    - _Properties: P1.23, P1.28, P1.34, P1.35_
  - [ ] 11.2 Implement `puf/schedule.py` and `puf/probe.py`
    - Pure planner (one URL in flight per host, at most 20 hosts active); `probe_all` on a 20-worker pool; host budget 12 minutes, run budget 13 minutes; bodies stored under `raw/index/`; results to the run's `results.jsonl`.
    - P1.23, P1.28, P1.34 and P1.35 pass.
    - _Requirements: 01:6.1, 01:6.9, 01:6.10, 01:8.3, 01:8.4, 01:8.5, 01:8.6, 01:10.5_
  - [ ] 11.3 Integration test for timeouts
    - A local server that stalls on connect and on read; assert the 10, 30 and 60 second limits end in `TIMEOUT` with retries.
    - _Requirements: 01:6.3_

- [ ] 12. Finding_Builder
  - [ ] 12.1 Write the property tests for findings
    - `test_findings.py`: P1.36 (one finding per row, shared outcome), P1.37 (summary conservation and deltas), P1.38 (citations resolve), P1.39 (earlier runs immutable, stateful).
    - _Requirements: 01:9.1, 01:9.2, 01:9.3, 01:9.4, 01:9.5, 01:9.6, 01:9.7_
    - _Properties: P1.36, P1.37, P1.38, P1.39_
  - [ ] 12.2 Implement `puf/findings.py`
    - Findings with `source_evidence_seq`, the summary (including the worksheet name and extra headers), deltas against the previous run.
    - P1.36, P1.37, P1.38 and P1.39 pass.
    - _Requirements: 01:9.1, 01:9.2, 01:9.3, 01:9.4, 01:9.5, 01:9.6, 01:9.7_

- [ ] 13. Handoff_Publisher
  - [ ] 13.1 Write the property tests for the handoff
    - `test_handoff.py`: P1.40 (exact set), P1.41 (idempotency keys, including delimiter-collision tuples), P1.42 (partial publish keeps the record whole).
    - _Requirements: 01:10.1, 01:10.2, 01:10.3, 01:10.4, 01:10.5, 01:10.6, 01:10.7_
    - _Properties: P1.40, P1.41, P1.42_
  - [ ] 13.2 Implement `puf/handoff.py`
    - Messages and keys per the design, `handoff.jsonl` written before sending, SQS batches of 10 with 3 attempts, a local queue file for CLI runs.
    - P1.40, P1.41 and P1.42 pass.
    - _Requirements: 01:10.1, 01:10.2, 01:10.3, 01:10.4, 01:10.6, 01:10.7_

- [ ] 14. Run_Coordinator probe path, plan years and observability
  - [ ] 14.1 Write the property tests for the probe path
    - `test_coordinator.py`: P1.46 (one evidence line per artifact), P1.47 (no personal data in evidence lines or logs, over a full run), P1.50 (reachability alarm), P1.60 (plan years independent, stateful).
    - _Requirements: 01:1.9, 01:11.6, 01:11.7, 01:13.5, 01:14.1, 01:14.3_
    - _Properties: P1.46, P1.47, P1.50, P1.60_
  - [ ] 14.2 Implement the probe path in `puf/coordinator.py`
    - Probe without fetch on the current manifest version; findings, summary, handoff and their evidence lines; manifest `last_probe`; metrics in `Unghost/Pipeline`; `ProbeReachabilityDrop`; one run per configured plan year when none is given.
    - End a probe run that appended with `publish_anchor()`, and publish none when the run appended nothing (01:11.9). Add a coordinator-level test for both cases to `test_coordinator.py`.
    - P1.46, P1.47, P1.50 and P1.60 pass.
    - _Requirements: 01:11.6, 01:11.9, 01:13.3, 01:13.5, 01:14.1, 01:14.2, 01:14.3, 01:14.4_
  - [ ] 14.3 Example tests for metrics and manifest fields
    - A fake metrics sink receives exactly the metric names in the design; the manifest carries `fetched_at`, SHA-256 and `last_probe.completed_at`.
    - _Requirements: 01:14.2, 01:14.4_

- [ ] 15. Ingest_CLI
  - [ ] 15.1 Write the CLI tests
    - `test_cli.py`: P1.48 (findings never fail the CLI), example tests for each command in 01:12.1, and for the summary sentence and `--json` output.
    - _Requirements: 01:12.1, 01:12.3, 01:12.4_
    - _Properties: P1.48_
  - [ ] 15.2 Implement `cli/main.py` with the `unghost` entry point
    - `unghost puf ingest`, `probe` and `show`, wired to the coordinator with `LocalBlobStore` and a local queue file; `--out` defaults to `./out`; exit codes 0, 1 and 2.
    - P1.48 and the example tests pass.
    - _Requirements: 01:12.1, 01:12.2, 01:12.3, 01:12.4_

- [ ] 16. Checkpoint
  - Run the full suite with `HYPOTHESIS_PROFILE=ci`. Run `unghost puf ingest --plan-year 2026 --file fixtures/puf/2026/machine-readable-url-puf-2026-redacted.zip --out ./out` offline and read the summary. Ask the user before any step that reaches the network or AWS.

- [ ] 17. AWS infrastructure
  - [ ] 17.1 Write the CDK assertion tests
    - `IngestPuf`: an optional plan year leads to a Map over configured plan years; lock, `fetch_puf`, `probe_all`, `summarize_probe`; `release_lock` on every path including the catch; 2.5 hour timeout.
    - IAM: only the `fetch_puf` and `summarize_probe` roles can write `evidence/`; `probe_all` cannot; no role has `DeleteObject`.
    - Bucket policy denies `PutObject` without `If-None-Match` on the write-once prefixes; `raw/puf/` tagged `data-class=sensitive` and not behind CloudFront.
    - Only `evidence/anchors/*` is publicly readable (CloudFront origin access); `evidence/chain/*` and `evidence/head.json` are not; no role can overwrite or delete an anchor (01:11.9).
    - SQS queue with a DLQ; the three alarms with names per `aws.md`; tags per `aws.md`.
    - _Requirements: 01:11.8, 01:11.9, 01:13.3, 01:13.4, 01:13.5, 01:14.2, 01:14.3_
  - [ ] 17.2 Implement the stack and the Lambda handlers
    - `infra/lib/pipeline/ingest-puf-stack.ts`; thin handlers `fetch_puf.py`, `probe_all.py`, `summarize_probe.py`, `lock.py` in `services/pipeline/src/unghost/handlers/`; `probe_all` timeout 15 minutes; CDK Nag clean with reasons for any suppression.
    - The assertion tests pass.
    - _Requirements: 01:11.8, 01:13.3, 01:13.4, 01:13.5_
  - [ ] 17.3 Deploy to the dev account and measure
    - Ask the user before deploying. Run `IngestPuf` once for 2026. Record the measured cost per run in `docs/methodology/cost.md` for the methodology page.
    - _Requirements: 01:13.4, 01:14.2_

- [ ] 18. Captured index files, end-to-end and smoke tests
  - [ ] 18.1 Capture real index files
    - Save two or three real issuer index files into `fixtures/index/<issuer>/` with `.source.json` sidecars, including one that is not valid JSON if the first real probe run finds one. `fixture_check.py` passes.
  - [ ] 18.2 End-to-end integration test
    - The CLI over the redacted 2026 fixture with a local HTTP server serving the captured index files, and the S3, DynamoDB and SQS doubles chosen in 2.2.
    - _Requirements: 01:12.2, 01:13.3_
  - [ ] 18.3 Smoke test against CMS
    - `pytest -m smoke`: runs the Fixture_Script for both plan years, ingests the real downloads, and checks the counts from task 7.3. Never part of unit CI.
    - _Requirements: 01:1.1, 01:1.9, 01:15.4_
  - [ ] 18.4 Final check
    - Every active criterion in the design's traceability table has a passing property or named test. `python scripts/kiro/evidence.py --verify` passes. Report the count of property failures that revealed real bugs, from `.kiro/EVIDENCE.md`.
