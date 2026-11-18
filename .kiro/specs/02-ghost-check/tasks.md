# Implementation plan: 02 ghost-check

Generated from `requirements.md` (revision 2) and `design.md` (revision 1). Task 7.3 follows requirements revision 4 and design revision 3; task 9 follows requirements revision 5 and design revision 4; task 10 follows requirements revision 6 and design revision 5.

How to work through it:

- Order follows `.kiro/steering/testing.md`: inside each task the property tests are written first, run, and seen to fail with `NotImplementedError`; the implementation subtask then makes them pass. Never weaken a property to make it pass.
- Property tests live in `properties/02-ghost-check/`, one file per group, functions named `test_p2_<n>_<slug>`, docstrings starting `P2.<n> | Validates: ...`.
- Criteria are cited as `02:<requirement>.<criterion>`.
- No test touches the network. Task 8 is the only live run, by hand, and its output stays out of git.

- [x] 1. Versioned data and the listing
  - [x] 1.1 Write the property tests for the listing and the taxonomy classes
    - `test_listing.py`: P2.1 (NPI check digit, no request on failure), P2.2 (normalization, nulls with reasons, idempotence).
    - `test_specialty.py`: P2.9 (every NUCC 26.1 code in exactly one class, pinned hashes, byte-for-byte regeneration, the reviewed examples).
    - _Requirements: 02:1.1, 02:1.2, 02:1.3, 02:1.4, 02:1.5, 02:6.2, 02:10.3_
    - _Properties: P2.1, P2.2, P2.9_
  - [x] 1.2 Implement `check/listing.py`, the data files and `scripts/nucc_classes.py`
    - Move the classifier from `reports/tmp/nucc_classify.py` into `scripts/nucc_classes.py`, with the `163W00000X` rule added (design revision 2). The script fetches `nucc_taxonomy_261.csv` from the NUCC URL when it is not already present, checks its SHA-256 against `nppes-verified.md`, writes the gitignored classes file and NUCC-derived synonyms, and checks the classes file's SHA-256 against `nppes-verified.md`. Write `specialty-synonyms.csv`, `credentials.txt` and `address-abbreviations.csv` in `check/data/` with their version strings.
    - Add the integration example over the real file (class counts and hash), and the attribution line to the README and methodology.
    - P2.1, P2.2 and P2.9 pass.
    - _Requirements: 02:1.1, 02:1.2, 02:1.3, 02:1.4, 02:1.5, 02:6.2, 02:10.3_

- [x] 2. Deactivation_Index
  - [x] 2.1 Write the property tests for the Deactivation File
    - `test_deactivation.py`: P2.4 over generated files in the verified layout (title row, header, text NPIs, `MM/DD/YYYY` dates), including malformed rows, a changed header, repeated NPIs and a file that starts after 2005.
    - _Requirements: 02:3.1, 02:3.5, 02:4.3_
    - _Properties: P2.4_
  - [x] 2.2 Implement `check/deactivation.py`
    - Spec 01 archive and workbook checks with the Deactivation File limits, `read_only` reading, the stored sorted index per file SHA-256, `cumulative`, file age at check time.
    - P2.4 passes.
    - _Requirements: 02:3.1, 02:3.5, 02:4.3_

- [x] 3. NPPES_Client, the budget and the registry signals
  - [x] 3.1 Write the property tests for lookups and the registry table
    - `test_registry_signals.py`: P2.3 over every row of the registry table.
    - `test_budget.py`: P2.15 with a scripted transport and a fake clock.
    - Example test for 02:2.1: the exact request URL.
    - _Requirements: 02:2.1, 02:2.2, 02:2.3, 02:2.4, 02:3.2, 02:3.3, 02:3.4, 02:3.6, 02:4.1, 02:4.2, 02:4.3, 02:11.1, 02:11.2, 02:11.3_
    - _Properties: P2.3, P2.15_
  - [x] 3.2 Implement `check/nppes.py` and the registry part of `check/signals.py`
    - `SafeTransport` with `run_with_retries`, the budget-aware judge, the 24 hour pointer, one request at a time, content-addressed bodies, the shape check.
    - P2.3 and P2.15 pass.
    - _Requirements: 02:2.1, 02:2.2, 02:2.3, 02:2.4, 02:2.5, 02:3.2, 02:3.3, 02:3.4, 02:3.6, 02:4.1, 02:4.2, 02:4.3, 02:11.1, 02:11.2, 02:11.3_

- [x] 4. Names and the NPI_Resolver
  - [x] 4.1 Write the property tests for names and resolution
    - `test_names.py`: P2.6 (the true split is tried, credentials never taken as names), P2.7 (generous match, Jaro-Winkler laws and Winkler's examples).
    - `test_resolve.py`: P2.5 against a fake API that caps at 1,200 and repeats pages past `skip=1000`.
    - _Requirements: 02:5.1, 02:5.2, 02:5.3, 02:5.4, 02:5.5, 02:5.6, 02:5.7, 02:7.4_
    - _Properties: P2.5, P2.6, P2.7_
  - [x] 4.2 Implement `check/names.py` and `check/resolve.py`
    - P2.5, P2.6 and P2.7 pass.
    - _Requirements: 02:5.1, 02:5.2, 02:5.3, 02:5.4, 02:5.5, 02:5.6, 02:5.7, 02:7.4_

- [x] 5. Specialty and soft signals
  - [x] 5.1 Write the property tests for the specialty and soft signals
    - `test_specialty.py`: P2.8 (a record with any `mental_health`, `unclear` or unknown code never gets `specialty_mismatch`).
    - `test_soft_signals.py`: P2.10 (address key, phone digits, the 90 day and 1,096 day boundaries, nulls not checked).
    - _Requirements: 02:6.1, 02:6.2, 02:6.3, 02:6.4, 02:7.1, 02:7.2, 02:7.3, 02:7.5, 02:7.6_
    - _Properties: P2.8, P2.10_
  - [x] 5.2 Implement `check/taxonomy.py` and the rest of `check/signals.py`
    - P2.8 and P2.10 pass.
    - _Requirements: 02:6.1, 02:6.2, 02:6.3, 02:6.4, 02:7.1, 02:7.2, 02:7.3, 02:7.4, 02:7.5, 02:7.6_

- [x] 6. Scorer
  - [x] 6.1 Write the property tests for the score and label
    - `test_score.py`: P2.11 (formula, labels, `RECORDS_MATCH` iff, never "verified", points sum), P2.12 (monotone).
    - _Requirements: 02:8.2, 02:8.3, 02:8.4, 02:8.5, 02:8.6, 02:9.3_
    - _Properties: P2.11, P2.12_
  - [x] 6.2 Implement `check/score.py`
    - P2.11 and P2.12 pass.
    - _Requirements: 02:8.1, 02:8.2, 02:8.3, 02:8.4, 02:8.5, 02:8.6, 02:9.3_

- [x] 7. Check_Coordinator and Check_CLI
  - [x] 7.1 Write the property and example tests for a whole check
    - `test_check.py`: P2.13 (one cited reason per signal, references resolve, no fields outside the listing schema), P2.14 (byte-identical results).
    - Example tests: the evidence lines a check appends (02:10.2), the stored-response timing (02:11.3), the CLI arguments, sentence, JSON and exit codes (02:12.1 to 02:12.3).
    - _Requirements: 02:2.5, 02:8.1, 02:9.1, 02:9.2, 02:9.4, 02:9.5, 02:10.1, 02:10.2, 02:11.3, 02:12.1, 02:12.2, 02:12.3_
    - _Properties: P2.13, P2.14_
  - [x] 7.2 Implement `check/coordinator.py` and the `check` command in `cli/main.py`
    - Budget start, components in order, `checks/<check_id>/result.json`, evidence lines `nppes-response`, `deactivation-file` and `ghost-check`, `publish_anchor()` at the end, `anchor_error` in the run record.
    - P2.13 and P2.14 pass; `lint-imports`, `pii_lint` and `copy_lint` pass.
    - _Requirements: 02:2.5, 02:8.1, 02:9.1, 02:9.2, 02:9.4, 02:9.5, 02:10.1, 02:10.2, 02:10.3, 02:11.3, 02:12.1, 02:12.2, 02:12.3_
  - [x] 7.3 NPI check digit falls back to name resolution; `--nucc-dir` from the repository root; the no-claim specialty sentence
    - Added in requirements revision 4 and design revision 3.
    - Review answers (Nov 15, 2026), to add to design revision 3 in this task:
      - `notes` as its own ordered field is accepted. Every listed NPI that cannot be used gets a note, so a malformed one gets "The NPI shown is not a 10-digit NPI, so we searched by name."
      - Typing error comparison. When a listed NPI failed the check digit and name resolution found exactly one NPI, compare the two. If they differ in exactly one digit, add the note "The NPI found by name differs from the one shown in one digit, which looks like a typing error." If they differ only by two adjacent digits swapped, add "The NPI found by name differs from the one shown by two swapped adjacent digits, which looks like a typing error." Otherwise add no note. The comparison adds no points and changes no signal.
    - Test first, each test seen failing before its code changes:
      - `test_check.py`: P2.1 for a whole check. A listing whose NPI fails the check digit sends no request naming that NPI, is resolved by name, carries the note "The NPI shown fails the NPI check digit, so we searched by name." in `notes`, and has the same score and reasons as the same listing with the NPI removed. This replaces `test_p2_1_a_refused_npi_sends_no_request`, which expected `GHOST`.
      - `test_registry_signals.py`: P2.3 without the failed-check-digit row; a failing NPI with no resolved record takes the last row, and `no_such_provider` never fires from a failed check digit.
      - `test_specialty.py`: a listing that claims no mental health specialty gets `not_applicable` with "The listed specialty is not a mental health specialty, so it was not compared with the record."; the missing-classes reason names the absolute path looked in.
      - `test_check.py` (CLI example): with no `--nucc-dir`, the default is `<repository root>/docs/sources/nucc`, found from the module's own path, whatever the working directory.
      - `test_listing.py`, part of P2.1: for any accepted NPI, changing one digit gives the one-digit note, swapping two adjacent different digits gives the swap note, and the same NPI or any other change gives no note; the comparison is symmetric. `test_check.py`: a malformed listed NPI carries its note.
    - Then change `check/listing.py` (no change to the field rule), `check/signals.py` (no check-digit row; the no-claim sentence; the path in the missing-classes reason), `check/coordinator.py` (resolve a check-digit failure by name; `notes`), `check/taxonomy.py` and `cli/main.py` (the repository-root default).
    - Run one pytest per shell command, so the property-failure hook reads every report. Before this task is marked done: `HYPOTHESIS_PROFILE=ci uv run pytest -n 6` (default) and `HYPOTHESIS_PROFILE=ci uv run pytest -m slow -n 6` both pass, and `uv run lint-imports` and `python scripts/kiro/pii_lint.py --all` are clean.
    - _Requirements: 02:1.3, 02:3.3, 02:4.1, 02:4.2, 02:5.1, 02:6.3, 02:6.4_
    - _Properties: P2.1, P2.3, P2.8_

- [x] 8. Live check of one real listing
  - Before starting: task 7.3 is done, and the default and slow suites pass at `HYPOTHESIS_PROFILE=ci`.
  - Everything this task downloads or writes stays in `reports/tmp/task8/`, which is gitignored: the directory PDF, the listing JSON, the Deactivation File, the `--out` directory and every stored NPPES body. Nothing from it is committed.
  - Source directory: Aetna Better Health of Michigan, "2026 Provider and Pharmacy Directory", volume 1, https://www.aetnabetterhealth.com/content/dam/aetna/medicaid/pdfs/provider-directories/Vol1_Aetna_MI06_Accessible_PaperDirectory.pdf. Download it into `reports/tmp/task8/` and read it there without adding a project dependency (a tool already on the machine, or a throwaway script in `reports/tmp/`). If it cannot be downloaded or read, use CareSource MyCare Ohio volume 1, https://www.caresource.com/documents/2026-mycare-medicare-and-medicaid-provider-directory-vol-1-of-3.pdf, and say why.
  - The listing: in the behavioral health section, the first individual clinician (a person, not a group or facility) printed with an NPI, a specialty, a street address and a phone. Copy `name`, `npi`, `specialty`, `address`, `phone` and `state` as printed. `last_updated_on` is the directory's printed date only if it is a full date, otherwise absent. `accepting` as printed (one of the schema values), otherwise absent.
  - Deactivation File: download the current one from https://download.cms.gov/nppes/NPI_Files.html and confirm its SHA-256, row count and date range. If it is the file in `docs/sources/nppes-verified.md`, say so; if it is newer, add a dated entry there with the same facts.
  - Run 1: `unghost check --listing reports/tmp/task8/listing.json --deactivation-file <that file> --out reports/tmp/task8/out --json` against the live NPPES API.
  - Run 2: the same listing with `npi` removed, so it goes through name resolution, with its own `--out` directory. Say whether it resolved to the same NPI as run 1.
  - Report for each run, without any name, NPI, address or phone: the label, the score, each signal with its status, the elapsed time against the 30 second budget, and the number of NPPES requests. Flag any signal that looks wrong, for example an address or phone mismatch that differs only in formatting, and say what in the code would explain it.
  - _Requirements: 02:2.1, 02:3.1, 02:3.5, 02:5.1, 02:5.5, 02:11.2, 02:12.1, 02:12.2_
  - Notes from the run (commit 2d14828; no name, NPI, address or phone recorded):
    - The Aetna Better Health of Michigan directory returned HTTP 403, so the CareSource MyCare Ohio volume 1 directory was used.
    - The CareSource volume 1 cover says 2027, and the volume has no behavioral health section.
    - The listing was therefore the first clinician in volume 1 with a mental health specialty and a printed NPI.
    - The first tries ran out of the 30 second budget while indexing the Deactivation File (46 to 98 seconds for a first check into a new `--out` directory), so no NPPES request was sent. When the name search failed, all ten signals carried the same "NPPES search failed" reason with source `nppes-api`, including `listing_stale`, `licence_expired` and `many_addresses`. The listed specialty "Clinical Counseling - CANS Assessor" was not on the synonyms list, so `specialty_mismatch` was not_checked. Task 9 fixes these.

- [x] 9. Fix findings from the live check
  - From requirements revision 5 and design revision 4. Order follows `.kiro/steering/testing.md`: each test is written first and seen failing before its code changes. Never weaken a property to make it pass.
  - [x] 9.1 Write the failing test for the Deactivation load and the budget
    - `test_check.py` (example, 02:11.2, 02:11.4): with the injected clock and a store whose writes advance it, a Deactivation load that takes longer than the 30 second budget still leaves the check its full 30 seconds: the NPPES lookup is sent, `budget_exhausted` is false, `checked_at` is after the load, and `run.json` holds `deactivation_load_ms` equal to the time the load took on that clock and `deactivation_index_built` true. A second check with the same file reads the stored index, has `deactivation_index_built` false, and returns the same Deactivation File source version (same `fetched_at`).
    - CLI example (02:12.4): the stderr line "Built the Deactivation File index in {seconds} seconds; later checks read the stored index." on a first load, and no such line when the stored index is read.
    - Run them and see them fail against the current `run_check`, which starts the budget before `load_deactivation()`.
    - _Requirements: 02:11.2, 02:11.4, 02:12.4_
  - [x] 9.2 Load the Deactivation File before the budget starts
    - In `check/coordinator.py`, call `load_deactivation()` before taking the check time and creating `Budget`; measure it on the injected clock's monotonic time; write `deactivation_load_ms` and `deactivation_index_built` to `run.json`, never to the result.
    - In `check/deactivation.py`, store the source version (with `fetched_at` the time of this first load) in the index file and return the stored one on later loads. Stores written before this change are not migrated; task 9.8 uses new `--out` directories.
    - In `cli/main.py`, print the stderr line when the index was built.
    - Measure, for the report and without changing the parser: how long building the index from the real Deactivation File takes, and how long reading its stored index takes. Run each from a throwaway script in `reports/tmp/` and report both numbers in seconds. Do not optimize the parser.
    - The tests of 9.1, P2.14 and P2.15 pass.
    - _Requirements: 02:3.5, 02:10.1, 02:11.2, 02:11.4, 02:12.4_
  - [x] 9.3 Write the example tests for reasons when no NPI is resolved
    - `test_check.py`: one example per resolution status (`none`, `ambiguous`, `too_broad`, `failed`, `no_name`). Each gives `listing_stale` as computed from the listing (fired for a `last_updated_on` more than 90 days before the check time, clear for one within 90 days, not_checked when absent) with source `listing`, `licence_expired` and `many_addresses` with their usual not_checked reasons, and the other seven signals not_checked with source `nppes-api` and that status's sentence.
    - Run them and see them fail against `_unresolved_reasons`.
    - _Requirements: 02:5.6, 02:5.8_
  - [x] 9.4 Compute the listing-only signals when no NPI is resolved
    - Replace `_unresolved_reasons(why)` in `check/coordinator.py` with the pure `unresolved_reasons(listing, listing_ref, why, check_time)` in `check/signals.py`, as in the design section "Reasons when no NPI is resolved".
    - The tests of 9.3 pass, and P2.1 and P2.13 still pass unchanged.
    - _Requirements: 02:5.6, 02:5.8, 02:9.1, 02:9.2_
    - _Properties: P2.1, P2.13_
  - [x] 9.5 Write the property test for the specialty split
    - `test_specialty.py`: `test_p2_16_specialty_split`, docstring starting `P2.16 | Validates: 02:6.1, 02:6.6`. For any `yes` synonym and any suffix, "<synonym> - <suffix>" (and with ";", "," or "/") claims mental health; two `no` synonyms joined do not; no part `yes` and some part not on the list gives not on the list; a whole-text entry wins over its parts.
    - Example test (02:6.5): the four new synonyms are each `yes`, and "Clinical Counseling - CANS Assessor" claims mental health.
    - Run them and see them fail.
    - _Requirements: 02:6.1, 02:6.5, 02:6.6_
    - _Properties: P2.16_
  - [x] 9.6 Add the four synonyms and the specialty split
    - Add "clinical counseling", "clinical counselor", "professional clinical counselor" and "licensed professional clinical counselor" as `yes` to `check/data/specialty-synonyms.csv` (its version string changes with its bytes).
    - Implement the split in `claims_mental_health` in `check/taxonomy.py`, as in the design section "Specialty": split before punctuation is stripped, at " - ", ";", "," and "/", whole text first.
    - P2.16, the 02:6.5 example and P2.8 pass.
    - _Requirements: 02:6.1, 02:6.5, 02:6.6_
    - _Properties: P2.8, P2.16_
  - [x] 9.7 Run the suites and the lints
    - Each as its own shell command, so the property-failure hook reads every report: `HYPOTHESIS_PROFILE=ci uv run pytest -n 6` (default suite), `HYPOTHESIS_PROFILE=ci uv run pytest -m slow -n 6` (slow suite), `uv run lint-imports`, `python scripts/kiro/pii_lint.py --all`, `copy_lint` and `fixture_check`.
    - All pass. Fix the code, not a property, if one fails.
    - _Requirements: 02:9.5, 02:10.2_
  - [x] 9.8 Repeat the live check
    - Repeat task 8's two runs with the listing at `reports/tmp/task8/` and the same Deactivation File: run 1 by NPI, run 2 with `npi` removed so it goes through name resolution, each into a new `--out` directory under `reports/tmp/task8/`.
    - Report for each run the same table as task 8, without any name, NPI, address or phone: the label, the score, each signal's status, the elapsed time against the 30 second budget, the number of NPPES requests, and the Deactivation load time (`deactivation_load_ms`) separately. Say whether run 2 resolved to the same NPI as run 1.
    - Also report how many lines `.cache/kiro-hooks/trace.log` has and which hooks they name.
    - Nothing from `reports/tmp/` is committed. Do not commit.
    - _Requirements: 02:2.1, 02:5.1, 02:5.5, 02:6.6, 02:11.2, 02:11.4, 02:12.1, 02:12.2, 02:12.4_

- [x] 10. Checkpoint and traceability
  - Before starting: task 9 is done, and requirements revision 6 and design revision 5 are approved.
  - Run each as its own shell command, so the property-failure hook reads every report:
    - `HYPOTHESIS_PROFILE=ci uv run pytest -n 6` (default suite)
    - `HYPOTHESIS_PROFILE=ci uv run pytest -m slow -n 6 --junitxml=reports/junit/pytest-slow.xml` (slow suite; its own report, so it does not overwrite the default suite's `pytest.xml`)
    - If a command's output does not come back, check its effects (the JUnit report's timestamp and counts) before calling it failed, and say which you checked.
    - `uv run lint-imports`
    - `uv run python scripts/kiro/pii_lint.py --all`
    - `uv run python scripts/kiro/copy_lint.py` (no arguments: it checks every file in scope; it has no `--all` option)
    - `uv run python scripts/kiro/fixture_check.py`
  - All pass. If one fails, fix the code, not a property, and report what changed.
  - Add a traceability table under this task with one row for each of the 61 criteria of spec 02 (02:1.1 to 02:12.4) and one row for each property P2.1 to P2.16. Each row names the passing tests that cover it, as `<file>::<test function>`, taken from the test docstrings and the JUnit reports in `reports/junit/` of the runs above. A criterion listed under "Not property tested" in `design.md` names its example test. A row with no passing test is a gap: list it after the table, and do not mark this task done.
  - Then stop and ask the user to review the results and the table before spec 03 starts. Do not start spec 03 and do not commit.
  - _Requirements: every criterion of spec 02_
  - _Properties: P2.1 to P2.16_
  - Results of the runs (Nov 18, 2026, working directory the repository root, which holds the pytest configuration):
    - Default suite: 522 passed, 0 failed, 0 errors, 0 skipped, in 156 seconds. `reports/junit/pytest.xml`, timestamp 2026-11-18T17:13:53-05:00.
    - Slow suite: 19 passed, 0 failed, 0 errors, 0 skipped, in 206 seconds. `reports/junit/pytest-slow.xml`, timestamp 2026-11-18T17:16:35-05:00. The default report was not overwritten.
    - `lint-imports`: 1 contract kept, 0 broken. `pii_lint.py --all`: no secrets or personal data found. `copy_lint.py`: exit 0, no findings. `fixture_check.py`: 4 fixture files, no problems.
    - No code changed.
  - Traceability. Spec 02 has 61 criteria, counted from `requirements.md`: 5, 5, 6, 3, 8, 6, 6, 6, 5, 3, 4 and 4 in requirements 1 to 12. Each test below cites the row in the first paragraph of its docstring and passed in `reports/junit/pytest.xml` or `reports/junit/pytest-slow.xml`. The criteria under "Not property tested" in `design.md` (02:2.1, 02:5.8, 02:6.5, 02:10.2, 02:11.3, 02:11.4, 02:12.1 to 02:12.4) name their example tests; 02:10.2 is also held by the `lint-imports` contract.

  | Criterion | Passing tests |
  |---|---|
  | 02:1.1 | `properties/02-ghost-check/test_listing.py::test_p2_2_every_field_keeps_its_raw_value_and_a_missing_value_has_a_reason` |
  | 02:1.2 | `properties/02-ghost-check/test_listing.py::test_p2_1_a_correct_check_digit_is_accepted`; `properties/02-ghost-check/test_listing.py::test_p2_1_anything_but_ten_ascii_digits_is_not_an_npi`; `properties/02-ghost-check/test_listing.py::test_p2_1_changing_any_one_digit_is_refused` |
  | 02:1.3 | `properties/02-ghost-check/test_check.py::test_p2_1_a_failed_check_digit_is_resolved_by_name_and_adds_nothing`; `properties/02-ghost-check/test_listing.py::test_p2_1_changing_any_one_digit_is_refused`; `properties/02-ghost-check/test_listing.py::test_p2_1_the_typing_error_comparison` |
  | 02:1.4 | `properties/02-ghost-check/test_listing.py::test_p2_2_a_usps_code_is_accepted_in_any_case`; `properties/02-ghost-check/test_listing.py::test_p2_2_anything_else_is_not_a_state` |
  | 02:1.5 | `properties/02-ghost-check/test_listing.py::test_p2_2_every_field_keeps_its_raw_value_and_a_missing_value_has_a_reason`; `properties/02-ghost-check/test_listing.py::test_p2_2_normalizing_a_normalized_listing_changes_nothing` |
  | 02:2.1 | `properties/02-ghost-check/test_budget.py::test_the_lookup_request_url_is_the_documented_form` |
  | 02:2.2 | `properties/02-ghost-check/test_budget.py::test_p2_15_a_lookup_never_runs_past_the_budget` |
  | 02:2.3 | `properties/02-ghost-check/test_budget.py::test_p2_15_a_stored_answer_younger_than_24_hours_is_reused`; `properties/02-ghost-check/test_budget.py::test_p2_15_one_request_in_flight_across_threads`; `properties/02-ghost-check/test_budget.py::test_p2_15_two_different_requests_start_at_least_a_second_apart` |
  | 02:2.4 | `properties/02-ghost-check/test_budget.py::test_an_unexpected_body_is_a_failed_lookup_but_is_still_stored`; `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:2.5 | `properties/02-ghost-check/test_budget.py::test_a_body_is_stored_content_addressed_and_listed_as_new`; `properties/02-ghost-check/test_budget.py::test_an_unexpected_body_is_a_failed_lookup_but_is_still_stored`; `properties/02-ghost-check/test_check.py::test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept` |
  | 02:3.1 | `properties/02-ghost-check/test_deactivation.py::test_p2_4_a_malformed_row_stops_the_load_and_names_its_row`; `properties/02-ghost-check/test_deactivation.py::test_p2_4_the_index_maps_exactly_the_npis_written_to_their_latest_dates`; `properties/02-ghost-check/test_deactivation.py::test_p2_4_the_stored_index_answers_like_the_parsed_one` |
  | 02:3.2 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:3.3 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:3.4 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:3.5 | `properties/02-ghost-check/test_deactivation.py::test_p2_4_the_index_maps_exactly_the_npis_written_to_their_latest_dates` |
  | 02:3.6 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_a_live_active_record_is_never_contradicted_by_a_hard_signal`; `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:4.1 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:4.2 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:4.3 | `properties/02-ghost-check/test_deactivation.py::test_p2_4_cumulative_iff_the_file_reaches_back_to_2005`; `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:5.1 | `properties/02-ghost-check/test_resolve.py::test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses` |
  | 02:5.2 | `properties/02-ghost-check/test_resolve.py::test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses` |
  | 02:5.3 | `properties/02-ghost-check/test_resolve.py::test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses` |
  | 02:5.4 | `properties/02-ghost-check/test_resolve.py::test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses` |
  | 02:5.5 | `properties/02-ghost-check/test_resolve.py::test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses` |
  | 02:5.6 | `properties/02-ghost-check/test_check.py::test_an_unresolved_listing_computes_the_listing_signals_and_gives_the_record_signals_the_resolution_reason`; `properties/02-ghost-check/test_resolve.py::test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses` |
  | 02:5.7 | `properties/02-ghost-check/test_names.py::test_p2_6_the_true_split_is_always_tried_and_credentials_are_never_names` |
  | 02:5.8 | `properties/02-ghost-check/test_check.py::test_an_unresolved_listing_computes_the_listing_signals_and_gives_the_record_signals_the_resolution_reason` |
  | 02:6.1 | `properties/02-ghost-check/test_specialty.py::test_p2_16_specialty_split`; `properties/02-ghost-check/test_specialty.py::test_p2_8_specialty_mismatch_never_fires_on_a_record_with_a_mental_health_or_unclear_code`; `properties/02-ghost-check/test_specialty.py::test_p2_9_derived_synonyms_never_hold_a_bare_therapist_or_counselor` |
  | 02:6.2 | `properties/02-ghost-check/test_specialty.py::test_p2_8_specialty_mismatch_never_fires_on_a_record_with_a_mental_health_or_unclear_code`; `properties/02-ghost-check/test_specialty.py::test_p2_9_every_code_gets_exactly_one_class_by_the_rules`; `properties/02-ghost-check/test_specialty.py::test_p2_9_no_specialization_codes_are_unclear` |
  | 02:6.3 | `properties/02-ghost-check/test_specialty.py::test_p2_8_a_listing_that_claims_no_mental_health_specialty_is_not_compared`; `properties/02-ghost-check/test_specialty.py::test_p2_8_specialty_mismatch_never_fires_on_a_record_with_a_mental_health_or_unclear_code` |
  | 02:6.4 | `properties/02-ghost-check/test_specialty.py::test_p2_8_specialty_mismatch_never_fires_on_a_record_with_a_mental_health_or_unclear_code` |
  | 02:6.5 | `properties/02-ghost-check/test_specialty.py::test_02_6_5_the_clinical_counseling_synonyms_claim_mental_health` |
  | 02:6.6 | `properties/02-ghost-check/test_specialty.py::test_p2_16_specialty_split` |
  | 02:7.1 | `properties/02-ghost-check/test_soft_signals.py::test_p2_10_a_record_address_has_the_same_key_as_the_listing`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_address_fires_iff_no_location_on_the_record_has_the_same_key`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_an_address_that_cannot_be_split_has_no_key`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_any_rendering_of_an_address_gives_the_same_key` |
  | 02:7.2 | `properties/02-ghost-check/test_soft_signals.py::test_p2_10_a_phone_is_ten_digits_or_nothing`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_any_rendering_of_a_phone_gives_its_ten_digits`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_phone_fires_iff_no_phone_on_the_record_has_the_same_digits` |
  | 02:7.3 | `properties/02-ghost-check/test_soft_signals.py::test_p2_10_stale_fires_iff_more_than_90_days` |
  | 02:7.4 | `properties/02-ghost-check/test_names.py::test_p2_7_a_former_name_on_the_record_matches`; `properties/02-ghost-check/test_names.py::test_p2_7_a_last_name_that_is_not_on_the_record_does_not_match`; `properties/02-ghost-check/test_names.py::test_p2_7_an_initial_or_a_prefix_of_the_first_name_matches`; `properties/02-ghost-check/test_names.py::test_p2_7_case_accents_and_punctuation_do_not_matter`; `properties/02-ghost-check/test_names.py::test_p2_7_jaro_winkler_laws` |
  | 02:7.5 | `properties/02-ghost-check/test_soft_signals.py::test_p2_10_a_missing_field_or_record_is_not_checked_with_no_points`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_a_phone_is_ten_digits_or_nothing` |
  | 02:7.6 | `properties/02-ghost-check/test_soft_signals.py::test_p2_10_accepting_with_an_old_record_fires_iff_accepting_and_more_than_1096_days` |
  | 02:8.1 | `properties/02-ghost-check/test_check.py::test_p2_14_the_same_records_give_the_same_bytes` |
  | 02:8.2 | `properties/02-ghost-check/test_score.py::test_p2_11_score_and_label_follow_the_formula` |
  | 02:8.3 | `properties/02-ghost-check/test_score.py::test_p2_11_score_and_label_follow_the_formula` |
  | 02:8.4 | `properties/02-ghost-check/test_score.py::test_p2_11_records_match_needs_every_one_of_the_six_signals_clear`; `properties/02-ghost-check/test_score.py::test_p2_11_score_and_label_follow_the_formula` |
  | 02:8.5 | `properties/02-ghost-check/test_score.py::test_p2_11_score_and_label_follow_the_formula` |
  | 02:8.6 | `properties/02-ghost-check/test_score.py::test_p2_12_the_score_is_monotone` |
  | 02:9.1 | `properties/02-ghost-check/test_check.py::test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept` |
  | 02:9.2 | `properties/02-ghost-check/test_check.py::test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept` |
  | 02:9.3 | `properties/02-ghost-check/test_score.py::test_p2_11_score_and_label_follow_the_formula` |
  | 02:9.4 | `properties/02-ghost-check/test_check.py::test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept` |
  | 02:9.5 | `properties/02-ghost-check/test_check.py::test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept` |
  | 02:10.1 | `properties/02-ghost-check/test_check.py::test_p2_14_the_same_records_give_the_same_bytes` |
  | 02:10.2 | `properties/02-ghost-check/test_check.py::test_a_check_appends_its_evidence_lines_and_publishes_an_anchor` |
  | 02:10.3 | `properties/02-ghost-check/test_specialty.py::test_p2_9_every_code_gets_exactly_one_class_by_the_rules` |
  | 02:11.1 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | 02:11.2 | `properties/02-ghost-check/test_budget.py::test_p2_15_a_lookup_never_runs_past_the_budget`; `properties/02-ghost-check/test_check.py::test_the_deactivation_load_is_outside_the_budget_and_its_source_version_is_stored` |
  | 02:11.3 | `properties/02-ghost-check/test_budget.py::test_p2_15_a_lookup_never_runs_past_the_budget`; `properties/02-ghost-check/test_check.py::test_a_check_from_stored_responses_takes_under_a_second` |
  | 02:11.4 | `properties/02-ghost-check/test_check.py::test_the_deactivation_load_is_outside_the_budget_and_its_source_version_is_stored` |
  | 02:12.1 | `properties/02-ghost-check/test_check.py::test_the_cli_prints_the_sentence_and_json_and_uses_the_exit_codes` |
  | 02:12.2 | `properties/02-ghost-check/test_check.py::test_the_cli_prints_the_sentence_and_json_and_uses_the_exit_codes` |
  | 02:12.3 | `properties/02-ghost-check/test_check.py::test_the_cli_prints_the_sentence_and_json_and_uses_the_exit_codes` |
  | 02:12.4 | `properties/02-ghost-check/test_check.py::test_the_cli_says_on_stderr_when_it_built_the_deactivation_index` |

  | Property | Passing tests |
  |---|---|
  | P2.1 | `properties/02-ghost-check/test_check.py::test_p2_1_a_failed_check_digit_is_resolved_by_name_and_adds_nothing`; `properties/02-ghost-check/test_listing.py::test_p2_1_a_correct_check_digit_is_accepted`; `properties/02-ghost-check/test_listing.py::test_p2_1_anything_but_ten_ascii_digits_is_not_an_npi`; `properties/02-ghost-check/test_listing.py::test_p2_1_changing_any_one_digit_is_refused`; `properties/02-ghost-check/test_listing.py::test_p2_1_the_typing_error_comparison` |
  | P2.2 | `properties/02-ghost-check/test_listing.py::test_p2_2_a_usps_code_is_accepted_in_any_case`; `properties/02-ghost-check/test_listing.py::test_p2_2_anything_else_is_not_a_state`; `properties/02-ghost-check/test_listing.py::test_p2_2_every_field_keeps_its_raw_value_and_a_missing_value_has_a_reason`; `properties/02-ghost-check/test_listing.py::test_p2_2_normalizing_a_normalized_listing_changes_nothing` |
  | P2.3 | `properties/02-ghost-check/test_registry_signals.py::test_p2_3_a_live_active_record_is_never_contradicted_by_a_hard_signal`; `properties/02-ghost-check/test_registry_signals.py::test_p2_3_the_registry_signals_follow_the_table` |
  | P2.4 | `properties/02-ghost-check/test_deactivation.py::test_p2_4_a_malformed_row_stops_the_load_and_names_its_row`; `properties/02-ghost-check/test_deactivation.py::test_p2_4_cumulative_iff_the_file_reaches_back_to_2005`; `properties/02-ghost-check/test_deactivation.py::test_p2_4_the_index_maps_exactly_the_npis_written_to_their_latest_dates`; `properties/02-ghost-check/test_deactivation.py::test_p2_4_the_stored_index_answers_like_the_parsed_one` |
  | P2.5 | `properties/02-ghost-check/test_resolve.py::test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses` |
  | P2.6 | `properties/02-ghost-check/test_names.py::test_p2_6_the_true_split_is_always_tried_and_credentials_are_never_names` |
  | P2.7 | `properties/02-ghost-check/test_names.py::test_p2_7_a_former_name_on_the_record_matches`; `properties/02-ghost-check/test_names.py::test_p2_7_a_last_name_that_is_not_on_the_record_does_not_match`; `properties/02-ghost-check/test_names.py::test_p2_7_an_initial_or_a_prefix_of_the_first_name_matches`; `properties/02-ghost-check/test_names.py::test_p2_7_case_accents_and_punctuation_do_not_matter`; `properties/02-ghost-check/test_names.py::test_p2_7_jaro_winkler_laws` |
  | P2.8 | `properties/02-ghost-check/test_specialty.py::test_p2_8_a_listing_that_claims_no_mental_health_specialty_is_not_compared`; `properties/02-ghost-check/test_specialty.py::test_p2_8_specialty_mismatch_never_fires_on_a_record_with_a_mental_health_or_unclear_code` |
  | P2.9 | `properties/02-ghost-check/test_specialty.py::test_p2_9_derived_synonyms_never_hold_a_bare_therapist_or_counselor`; `properties/02-ghost-check/test_specialty.py::test_p2_9_every_code_gets_exactly_one_class_by_the_rules`; `properties/02-ghost-check/test_specialty.py::test_p2_9_no_specialization_codes_are_unclear` |
  | P2.10 | `properties/02-ghost-check/test_soft_signals.py::test_p2_10_a_missing_field_or_record_is_not_checked_with_no_points`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_a_phone_is_ten_digits_or_nothing`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_a_record_address_has_the_same_key_as_the_listing`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_accepting_with_an_old_record_fires_iff_accepting_and_more_than_1096_days`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_address_fires_iff_no_location_on_the_record_has_the_same_key`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_an_address_that_cannot_be_split_has_no_key`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_any_rendering_of_a_phone_gives_its_ten_digits`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_any_rendering_of_an_address_gives_the_same_key`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_phone_fires_iff_no_phone_on_the_record_has_the_same_digits`; `properties/02-ghost-check/test_soft_signals.py::test_p2_10_stale_fires_iff_more_than_90_days` |
  | P2.11 | `properties/02-ghost-check/test_score.py::test_p2_11_records_match_needs_every_one_of_the_six_signals_clear`; `properties/02-ghost-check/test_score.py::test_p2_11_score_and_label_follow_the_formula` |
  | P2.12 | `properties/02-ghost-check/test_score.py::test_p2_12_the_score_is_monotone` |
  | P2.13 | `properties/02-ghost-check/test_check.py::test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept` |
  | P2.14 | `properties/02-ghost-check/test_check.py::test_p2_14_the_same_records_give_the_same_bytes` |
  | P2.15 | `properties/02-ghost-check/test_budget.py::test_p2_15_a_lookup_never_runs_past_the_budget`; `properties/02-ghost-check/test_budget.py::test_p2_15_a_stored_answer_younger_than_24_hours_is_reused`; `properties/02-ghost-check/test_budget.py::test_p2_15_one_request_in_flight_across_threads`; `properties/02-ghost-check/test_budget.py::test_p2_15_two_different_requests_start_at_least_a_second_apart` |
  | P2.16 | `properties/02-ghost-check/test_specialty.py::test_p2_16_specialty_split` |

  - Gaps: none. Every one of the 61 criteria and the 16 properties has at least one passing test.

## Task Dependency Graph

Only the open task 10 is scheduled; tasks 1 to 9 are done.

```json
{
  "waves": [
    { "id": 0, "tasks": ["10"] }
  ]
}
```
