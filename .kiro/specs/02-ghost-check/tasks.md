# Implementation plan: 02 ghost-check

Generated from `requirements.md` (revision 2) and `design.md` (revision 1). Task 7.3 follows requirements revision 4 and design revision 3; task 9 follows requirements revision 5 and design revision 4; task 10 follows requirements revision 6 and design revision 5; task 11 follows requirements revision 7 and design revision 6; task 12 follows requirements revision 8 and design revision 8 (approved as design revision 7, Dec 2, 2026).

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

- [x] 11. Replay mode and the offline demo set
  - From requirements revision 7 (requirement 13, 02:13.1 to 02:13.23) and design revision 6 (section "Replay mode and the demo set", P2.17 and P2.18, "Testing replay mode" and the revision 6 rows of "Not property tested").
  - Before starting: requirements revision 7 and design revision 6 are approved. Both were approved Nov 26, 2026 by the user.
  - Work on 11.1 and 11.2 began on Nov 22, 2026, before the revisions were approved. The review of Nov 26 changed 02:13.9, 02:13.11 to 02:13.14, 02:13.16 and 02:13.22, so 11.1 and 11.2 are brought in line with the approved text, test first, before they are completed.
  - Each finished subtask is marked completed with the task runner, which fires the `task-complete-commit` hook and commits it.
  - Order follows `.kiro/steering/testing.md`: each test is written first and seen failing, with `NotImplementedError` or an assertion, before its code changes. Never weaken a property, raise a tolerance, skip a test or add `xfail` to make it pass. Fix the code, not the property; if a property is wrong, change it in `design.md` first and say why.
  - No test touches the network. The `no_network` fixture is on for every test in `test_replay.py` and `test_demo_set.py`.
  - Run one pytest per shell command, so the property-failure hook reads every report.
  - [x] 11.1 Write the failing replay tests and the stubs they import
    - Stubs first, so the tests import: `check/replay.py` (`load_replay`, `ReplayRejected`, `ReplayTransport`, `ReplayClock`, `ReplayInfo`, `replay_note`), `check/run_kind.py` (`run_kind_refusal`, `write_run_kind`) and `Taxonomy.load_synthetic` in `check/taxonomy.py`. Each callable raises `NotImplementedError`. Add the keywords `NppesClient(reuse_stored=True)` and `run_check(evidence_clock=None, replay=None)` with their defaults, raising `NotImplementedError` only when a non-default value is passed, so P2.1 to P2.16 keep passing. Accept `--replay` in `cli/main.py` and raise `NotImplementedError` when it is given.
    - The `no_network` fixture in `properties/02-ghost-check/conftest.py`: it replaces `socket.socket`, `socket.create_connection` and `socket.getaddrinfo` with functions that record the call and raise, and the tests assert zero recorded calls.
    - Generators in `strategies_02.py`, per the design's "Testing replay mode" note: request URLs built from the prefix `https://npiregistry.cms.hhs.gov/api/?version=2.1&` with odd but legal query text (percent-encoded and plus-encoded values, non-ASCII letters, repeated and reordered parameters); near-miss URLs that differ from a recorded one only in case, parameter order, encoding or a trailing `&`; recorded bodies of any bytes up to 5 MiB, including HTML, invalid UTF-8, truncated JSON and empty bytes; `as_of` and wall clock instants as aware datetimes in `zoneinfo` zones, written as UTC whole seconds, with `@example` instants on the 2026 US DST transitions (Mar 8 and Nov 1, America/New_York and America/Los_Angeles) and on UTC midnight; earlier-run counts 0 to 3. The wall clock is a `FakeClock`; the code under test never reads the system clock.
    - Replay directories for these tests are written into `tmp_path` by a helper in `strategies_02.py`, from listings and replies built in the test with synthetic values only (NPIs starting with 3 that pass the check digit, last names and street lines containing `Synthetic`, phones ending 555-0100 to 555-0199). They cover the six outcome kinds of the design's "Demo listings" table, so P2.18 and the examples pass in 11.2 before the committed demo set exists in 11.4.
    - `properties/02-ghost-check/test_replay.py`, properties:
      - `test_p2_17_replay_answers_only_from_the_recording`, docstring starting `P2.17 | Validates: 02:13.1, 02:13.2, 02:13.3, 02:13.4, 02:13.5, 02:13.6`: the law of P2.17 in `design.md`, through `NppesClient` with a `ReplayTransport`, `reuse_stored=False` and `min_interval_s=0.0`, against a store that may already hold bodies and api-cache pointers for the same URLs with other bytes and any `fetched_at`.
      - `test_p2_18_a_replay_result_does_not_depend_on_when_where_or_how_often_it_runs`, docstring starting `P2.18 | Validates: 02:13.7, 02:13.8, 02:13.21`: the law of P2.18 in `design.md`, through `main([... "--replay", dir, "--json"])`, with the process time zone set through `TZ` and `time.tzset` where the platform has it and restored afterwards. Set on the test with `@settings`: `max_examples=10` under the `ci` profile and 5 under `dev`, `deadline=None`, and marked `slow`, because each example runs a full check.
    - `test_replay.py`, examples (one function per row, named after what it checks, docstring citing the criterion):
      - 02:13.12: one example per row of the design's "Manifest validation" table (no directory or no manifest; not UTF-8 JSON, not an object or over 1 MiB; a missing or wrongly typed field; a bad `as_of`; a repeated `url`; a named file that is missing, not a regular file, absolute, holds a backslash or resolves outside the directory; a SHA-256 mismatch; a reply over 5 MiB; a request URL whose `number=` NPI starts with 1 or 2; a missing classes file; a classes SHA-256 mismatch; a classes code not starting `SYN`; a classes file with the wrong header or class). Each exits 2, the stderr message names the entry, and `--out` does not exist afterwards, or its tree hash is unchanged.
      - 02:13.1 (CLI part): with `--replay`, `SafeTransport` patched to raise on construction is never built; `main` with both a `transport` keyword and `--replay` raises `ValueError`.
      - 02:13.9: a check without `--replay` builds `SafeTransport`, its result has no `replay` key, and it writes `{"kind": "live"}` to `run-kind.json` under `--out`.
      - 02:13.10: with `Taxonomy.load` and `default_nucc_dir` patched to raise, a replay check succeeds; `versions.synonyms` equals the committed-only version; stdout is the same with and without built files in a temporary NUCC folder; `--nucc-dir` with `--replay` exits 2 with the design's message and writes nothing.
      - 02:13.11: `versions.classes` starts with `synthetic/`; a classes file with a code that does not start with `SYN` exits 2.
      - 02:13.22: a replay run succeeds with every `AWS_` variable removed from the environment and `HOME` and `USERPROFILE` pointed at an empty temporary directory, so no credentials file can be found. No repository tree hash is taken, because a hook writing a file during the run would make it flake.
      - 02:13.23: live then replay, replay then live, replay with manifest A then manifest B, and a directory from before revision 6 holding `raw/nppes/` and no marker followed by a replay run. Each exits 2, names a new directory, and leaves the tree hash of `--out` unchanged. Same-kind reruns are allowed.
    - Review changes (Nov 26), test first:
      - The 02:13.9 example also asserts that a live run writes `{"kind": "live"}` to `run-kind.json`.
      - New 02:13.12 examples for a missing classes file, a classes SHA-256 mismatch, a classes code not starting `SYN`, and a request URL whose `number=` NPI starts with 1 or 2. Each exits 2, names the entry, and leaves `--out` absent or unchanged.
      - 02:13.22 becomes: a replay run succeeds with every `AWS_` variable removed and `HOME` and `USERPROFILE` pointed at an empty temporary directory, with no repository tree hash.
      - P2.18 gets `@settings(max_examples=10)` under `ci` (5 under `dev`), `deadline=None`, and is marked `slow`.
      - The strategies' synthetic NPIs pass the check digit: 3000000010 and 3000000020 in `strategies_02.py` fail it and are replaced with valid synthetic NPIs.
    - Run `test_replay.py` and see every new test fail with `NotImplementedError` or an assertion. Run P2.1 to P2.16 and see them still pass.
    - _Requirements: 02:13.1, 02:13.2, 02:13.3, 02:13.4, 02:13.5, 02:13.6, 02:13.7, 02:13.8, 02:13.9, 02:13.10, 02:13.11, 02:13.12, 02:13.21, 02:13.22, 02:13.23_
    - _Properties: P2.17, P2.18_
    - Notes, Nov 26, 2026 (review changes, run with HYPOTHESIS_PROFILE=ci):
      - Red: test_a_request_npi_that_starts_with_1_or_2_is_refused (new) failed with an assertion: the replay run exited 0 instead of 2, because load_replay does not yet check the number= NPI. 11.2 fixes it.
      - Already green when written, so no Red was seen: the 02:13.9 live marker assertion (the Nov 22 test already read run-kind.json); the classes-file rows of 02:13.12 (missing file, SHA-256 mismatch, a code not starting SYN), already covered by the Nov 22 tests; the new 02:13.22 test test_a_replay_run_needs_no_aws_credentials, which replaces the repository fingerprint test; and test_every_synthetic_npi_passes_the_check_digit_and_starts_with_3.
      - P2.18 now uses max_examples=10 under ci and 5 under dev, still marked slow.
      - The bullet above about 3000000010 and 3000000020 was checked: neither string occurs in strategies_02.py or anywhere else in the code. SYN_NPI is built with luhn_npi and gives 3000000018 to 3000000083, all valid, so no NPI was replaced; the new example guards it.
      - Rest of spec 02 at -m "not slow": 138 passed (the one Red test deselected).
  - [x] 11.2 Implement replay mode
    - `check/replay.py`: `load_replay` with every rule of "Manifest validation", reading each named file once; `ReplayTransport.fetch` as a dictionary lookup returning `FetchResult` values, `NOT_RECORDED` for any URL not in the manifest as an exact string; `ReplayClock` (`now()` is `as_of`, `monotonic()` and `sleep()` from the wall clock); `ReplayInfo`; `replay_note(as_of)` with fixed English month abbreviations, never the locale.
    - `check/run_kind.py`: `run_kind_refusal` reading only with `Path` calls, per the design's table, and the suggested directory `{out}-replay` or `{out}-live`, then `-2`, `-3` and so on; `write_run_kind` with `put_if_absent`, re-reading the marker and refusing on a lost race.
    - `Taxonomy.load_synthetic(path, sha256)`: the named classes file and the committed `check/data/specialty-synonyms.csv` only; `classes_version` `synthetic/<12 hex>`; `nucc_dir` `None`; never calls `default_nucc_dir()`.
    - `NppesClient(reuse_stored=False)`: no api-cache pointer read or written; the body is still stored with `put_content_addressed`.
    - `run_check(evidence_clock=..., replay=...)`: `evidence_clock` drives `EvidenceWriter` and `JsonLogger`; with `replay`, the client gets `min_interval_s=0.0, reuse_stored=False`, the result gains `replay`, and the replay note is the last entry of `notes`. With both keywords at their defaults, `run_check` behaves as in revision 5.
    - `--replay` in `cli/main.py`: `--nucc-dir` refusal first, then `load_replay`, then `run_kind_refusal`, then `LocalBlobStore(--out)` and the marker, then `run_check(clock=ReplayClock(as_of, wall), evidence_clock=wall, replay=info)` with `ReplayTransport`; `SafeTransport` is imported and built only on the live path; a live run writes the live marker.
    - Review changes (Nov 26): `load_replay` refuses a request URL whose `number=` NPI starts with 1 or 2, and refuses a missing classes file, a classes SHA-256 mismatch and a classes code not starting `SYN`, each naming the entry of the "Manifest validation" table. The names are `LoadedReplay` and `write_run_kind(store, out, kind)`, as in the design.
    - P2.17, P2.18 and the 11.1 examples pass. P2.1 to P2.16 pass unchanged.
    - _Requirements: 02:13.1, 02:13.2, 02:13.3, 02:13.4, 02:13.5, 02:13.6, 02:13.7, 02:13.8, 02:13.9, 02:13.10, 02:13.11, 02:13.12, 02:13.21, 02:13.22, 02:13.23_
    - _Properties: P2.17, P2.18, P2.1 to P2.16 (unchanged)_
    - Notes, Nov 26, 2026 (review changes, run with HYPOTHESIS_PROFILE=ci):
      - Green: load_replay now refuses a request URL whose number= value starts with 1 or 2 (_refuse_issued_npi in check/replay.py), naming requests[i].url and not echoing the number. test_a_request_npi_that_starts_with_1_or_2_is_refused passes.
      - The classes-file refusals, LoadedReplay and write_run_kind(store, out, kind) were already in the Nov 22 code; no change was needed.
      - test_replay.py without slow: 22 passed. P2.18 (-m slow): 1 passed in 13.0 s at max_examples=10. Spec 02 without slow: 139 passed, so P2.1 to P2.16 pass unchanged. uv run lint-imports: 1 contract kept, 0 broken.
      - The Nov 22 code for 11.2 was committed with task 11.1 in 98027e3, because task_commit.py stages everything.
  - [x] 11.3 Write the failing demo set tests
    - `properties/02-ghost-check/test_demo_set.py`, examples over the committed files only (they never regenerate into the repository), one function per check, docstring citing the criterion:
      - 02:13.15: every NPI field (listing `npi`, `results[].number`, `number=` in the replay manifest URLs, column A of the Deactivation File) passes the check digit and starts with neither 1 nor 2. NPIs are found by field, not by a 10-digit pattern, because phones are 10 digits too.
      - 02:13.16: walk every field of every demo listing and every recorded reply recursively (`basic` and every entry of `addresses`, `other_names`, `identifiers`, `taxonomies` and, where present, `endpoints`), and check each field by the field-name rules of 02:13.16: every `last_name` or `*_last_name`, and the last name a listing `name` splits into by 02:5.7, contains `Synthetic`; every `organization_name`, `address_1`, `address_2` and listing `address` contains `Synthetic`; every `telephone_number`, `fax_number` and listing `phone` has 10 digits after punctuation is removed, with the last 7 from 5550100 to 5550199; every identifier value (`identifiers[].identifier`, `taxonomies[].license`, `endpoints[].endpoint`, `number`, listing `npi`) contains `SYN` or is a synthetic NPI.
      - 02:13.17: every reply has the v2.1 shape (`result_count`, `results[]` with `number`, `basic`, `addresses` and `taxonomies`); every taxonomy code in a reply is in the synthetic classes; the Deactivation File passes `parse_deactivation` with the verified layout and earliest date 2005-06-01, on or before 2005-12-31.
      - 02:13.13: every file name contains `synthetic`; every file other than a sidecar has a sidecar in the synthetic form with the right SHA-256, `created_at` equal to `as_of`, and the generator path (no generator SHA-256); `fixture_check` reports a sidecar with `source_url` null outside `fixtures/check-demo/` as a problem.
      - 02:13.14: `fixture_check.check_paths` over the demo set returns no problems.
      - 02:13.2 (whole process), 02:13.18, 02:13.19, 02:13.20: each demo manifest command, split with `shlex` and the `uv run unghost` prefix dropped, run through `main()` with `no_network` on only (no second run with it off), exits 0 with zero socket calls; the first stdout line is the manifest's expected first line; the label, score and fired signals equal the design's "Demo listings" table; each command matches `^uv run unghost check( --[a-z-]+ [A-Za-z0-9_./-]+)+$`; the README lines starting with `uv run unghost check` equal the manifest's commands, in order, character for character.
    - Run them and see them fail because the demo set, the Demo_Generator and the README section do not exist yet.
    - _Requirements: 02:13.2, 02:13.13, 02:13.14, 02:13.15, 02:13.16, 02:13.17, 02:13.18, 02:13.19, 02:13.20_
    - _Properties: none; requirement 13's demo set criteria are example tested (design, "Not property tested")_
    - Notes, Nov 26, 2026: properties/02-ghost-check/test_demo_set.py holds 15 tests (one per check, the six demo commands parametrized). It also checks the replay manifest's six request URLs against lookup_url, search_url and split_name (02:13.1, 02:13.15), and that the demo manifest's commands equal the design's six, character for character.
      - Red (HYPOTHESIS_PROFILE=ci): 15 failed in 4.9 s. Fourteen fail with "fixtures/check-demo/... is missing: the demo set is not generated yet". test_the_synthetic_sidecar_form_is_accepted_only_under_check_demo fails because fixture_check.py still requires an https source_url under fixtures/check-demo/. The README test fails until 11.5.
      - Names and streets are matched to the word Synthetic without regard to case, because NPPES replies write them in capitals.
  - [x] 11.4 Write the Demo_Generator and generate the demo set
    - `scripts/check_demo_synthetic.py`, as in the design's "Demo_Generator": every value a constant (`AS_OF = "2026-11-20T12:00:00Z"`, written as each sidecar's `created_at`); URLs from `lookup_url` and `search_url`, the search split from `split_name`; no network; JSON with `sort_keys`, `indent=2` and LF; CSV as bytes with LF; the Deactivation workbook written with `openpyxl` and the outer zip with `zipfile`.
    - The synthetic sidecar branch in `scripts/kiro/fixture_check.py` (`check_sidecar` and `check_file` rules for `fixtures/check-demo/`, the docstring listing them). The synthetic sidecar form is accepted only under `fixtures/check-demo/` and has no `generator_sha256`; anywhere else a sidecar with `source_url` null is a problem. Sidecars without `synthetic: true` keep the current rules.
    - Run the generator once, and its output is committed with this subtask. It writes `fixtures/check-demo/`: the replay manifest (6 requests), the demo manifest (6 entries, in the design's order), the classes file, the Deactivation zip, the six listings and the five replies, each with its sidecar.
    - No real provider's record, name, NPI, address or phone is committed. Only the synthetic values in the design's tables are used.
    - The tests of 11.3, except the README test, pass. P2.17 and P2.18 still pass.
    - _Requirements: 02:13.13, 02:13.14, 02:13.15, 02:13.16, 02:13.17, 02:13.18, 02:13.19_
    - _Properties: none; example tested (design, "Not property tested")_
    - Notes, Nov 26, 2026:
      - scripts/check_demo_synthetic.py was run once with uv run python scripts/check_demo_synthetic.py and wrote 15 data files and 15 sidecars under fixtures/check-demo/. It refuses to write an NPI that fails the check digit or starts with 1 or 2.
      - fixture_check.py gained check_synthetic_sidecar and check_check_demo_file; uv run python scripts/kiro/fixture_check.py reports "Checked 34 fixture file(s); no problems."
      - Green (HYPOTHESIS_PROFILE=ci): test_demo_set.py 14 passed, 1 failed; the failure is the README test, which 11.5 fixes. One test defect was fixed on the way: the listing and reply globs also picked up the .source.json sidecars (12 files instead of 6), so they now skip sidecars. No assertion was relaxed.
      - pii_lint.py --staged over the new files: no secrets or personal data.
  - [x] 11.5 Rewrite the root README and check one demo command offline
    - Rewrite `README.md`: what Unghost is, in 2 sentences; install with uv (`uv sync`); the section "Run a check offline" with the six demo commands in one fenced `text` block, copied character for character from the demo manifest, in its order; what the output means: the score, the label, each label in one plain sentence, the reasons with their status and source, "at least" for records-only results, and that `RECORDS_MATCH` means the records agree, not that the listing is verified; where the specs (`.kiro/specs/`), the hooks (`.kiro/hooks/`, `.kiro/README.md`) and the Kiro evidence log (`.kiro/EVIDENCE.md`) are. Keep the existing data sources, attribution and licence sections.
    - Copy rules from `copy.md`: sentence case, no em or en dashes, no emojis, no exclamation marks, plain words first. `copy_lint.py` passes.
    - The README test of 11.3 passes.
    - Offline run, for design open question 4: after `uv sync`, and after the user has turned the network off, run one demo command with `uv run` from the repository root. Record under this task, in notes: the command, the date, how the network was turned off, the exit code, the first stdout line, and whether `uv run` tried to reach the network. If it did, stop and ask the user before changing any command text, because 02:13.19, 02:13.20 and the README fix it.
    - _Requirements: 02:13.20_
    - _Properties: none; example tested (design, "Not property tested")_
    - Notes, Nov 26, 2026:
      - README.md rewritten: what Unghost is, install with uv sync, "Run a check offline" with the six commands copied from demo-synthetic.json by script, what the output and each label mean, "at least" for records-only counts, that RECORDS_MATCH is not verified, where the specs, hooks and Kiro evidence log are, and the unchanged data sources, attribution and license sections.
      - uv run python scripts/kiro/copy_lint.py README.md exit 0, and with no arguments exit 0. test_demo_set.py: 15 passed (HYPOTHESIS_PROFILE=ci), including the README test.
      - Offline run not done. Asked to turn the network off for it, the user chose "Skip the offline run" on Nov 26, 2026. With the network on, uv run unghost check --listing fixtures/check-demo/listings/likely-ghost-synthetic.json --replay fixtures/check-demo --out <a new temporary folder> exited 0 and printed "Ghost Score 60 (LIKELY_GHOST). 10 reasons; see below." Whether uv run itself tries to reach the network with the network off is still unchecked, so design open question 4 stays open.
  - [x] 11.6 Run the suites and the lints, and extend the traceability
    - From the repository root, each as its own shell command:
      - `HYPOTHESIS_PROFILE=ci uv run pytest -n 6` (default suite)
      - `HYPOTHESIS_PROFILE=ci uv run pytest -m slow -n 6 --junitxml=reports/junit/pytest-slow.xml` (slow suite)
      - `uv run lint-imports`
      - `uv run python scripts/kiro/pii_lint.py --all`
      - `uv run python scripts/kiro/copy_lint.py` (no arguments)
      - `uv run python scripts/kiro/fixture_check.py`
    - If a command's output does not come back, check its effects (the JUnit report's timestamp and counts) before calling it failed, and say which you checked.
    - All pass. If one fails, fix the code, not a property, and report what changed.
    - Add a traceability table under this task with one row for each of 02:13.1 to 02:13.23 and one row for each of P2.17 and P2.18. Each row names the passing tests that cover it, as `<file>::<test function>`, taken from the test docstrings and the JUnit reports in `reports/junit/`. The table under task 10 is not changed. A row with no passing test is a gap: list it after the table.
    - Record the results of the runs under this task, as under task 10. Then stop and ask the user to review.
    - _Requirements: 02:13.1 to 02:13.23_
    - _Properties: P2.1 to P2.18_
    - Results, Nov 26, 2026, from the repository root, each its own shell command:
      - `HYPOTHESIS_PROFILE=ci uv run pytest -n 6`: 561 passed in 145.5 s.
      - `HYPOTHESIS_PROFILE=ci uv run pytest -m slow -n 6 --junitxml=reports/junit/pytest-slow.xml`: 20 passed in 112.4 s.
      - `uv run lint-imports`: 1 contract kept, 0 broken.
      - `uv run python scripts/kiro/pii_lint.py --all`: no secrets or personal data found.
      - `uv run python scripts/kiro/copy_lint.py`: exit 0, no findings.
      - `uv run python scripts/kiro/fixture_check.py`: checked 34 fixture files, no problems.
      - Before these runs the P1.5 flake of Nov 22 was fixed in commit 7a036c1 (an LZMA dictionary cap in `puf/archive.py`); no other code changed in this subtask.
    - Traceability (Nov 26, 2026), from the test docstrings and the JUnit reports `reports/junit/pytest.xml` and `reports/junit/pytest-slow.xml` of the runs above. Every test named passed.

      | Criterion or property | Passing tests |
      |---|---|
      | 02:13.1 | `test_demo_set.py::test_the_replay_manifest_records_exactly_the_requests_the_client_sends`, `test_replay.py::test_p2_17_replay_answers_only_from_the_recording`, `test_replay.py::test_replay_mode_never_builds_the_safe_transport` |
      | 02:13.2 | `test_demo_set.py::test_each_demo_command_runs_offline_and_gives_its_expected_outcome`, `test_replay.py::test_p2_17_replay_answers_only_from_the_recording` |
      | 02:13.3 | `test_replay.py::test_p2_17_replay_answers_only_from_the_recording` |
      | 02:13.4 | `test_replay.py::test_p2_17_replay_answers_only_from_the_recording` |
      | 02:13.5 | `test_replay.py::test_p2_17_replay_answers_only_from_the_recording` |
      | 02:13.6 | `test_replay.py::test_p2_17_replay_answers_only_from_the_recording` |
      | 02:13.7 | `test_replay.py::test_p2_18_a_replay_result_does_not_depend_on_when_where_or_how_often_it_runs` |
      | 02:13.8 | `test_replay.py::test_p2_18_a_replay_result_does_not_depend_on_when_where_or_how_often_it_runs` |
      | 02:13.9 | `test_replay.py::test_a_check_without_replay_builds_the_safe_transport_and_has_no_replay_object` |
      | 02:13.10 | `test_replay.py::test_replay_mode_reads_no_nucc_files` |
      | 02:13.11 | `test_replay.py::test_an_unusable_classes_file_is_refused`, `test_replay.py::test_synthetic_classes_carry_the_synthetic_prefix_and_only_syn_codes_are_accepted` |
      | 02:13.12 | `test_replay.py::test_a_manifest_that_is_not_a_utf8_json_object_or_is_over_1_mib_is_refused`, `test_replay.py::test_a_missing_or_wrongly_typed_manifest_field_is_refused`, `test_replay.py::test_a_missing_replay_directory_or_manifest_is_refused`, `test_replay.py::test_a_named_file_that_is_missing_not_regular_absolute_backslashed_or_outside_is_refused`, `test_replay.py::test_a_named_file_whose_sha256_does_not_match_is_refused`, `test_replay.py::test_a_repeated_request_url_is_refused`, `test_replay.py::test_a_reply_over_5_mib_is_refused`, `test_replay.py::test_a_request_npi_that_starts_with_1_or_2_is_refused`, `test_replay.py::test_an_as_of_that_is_not_a_utc_iso_8601_date_and_time_is_refused`, `test_replay.py::test_an_unusable_classes_file_is_refused` |
      | 02:13.13 | `test_demo_set.py::test_every_demo_file_is_named_synthetic_and_has_a_synthetic_sidecar`, `test_demo_set.py::test_the_synthetic_sidecar_form_is_accepted_only_under_check_demo` |
      | 02:13.14 | `test_demo_set.py::test_the_fixture_validator_accepts_the_demo_set` |
      | 02:13.15 | `test_demo_set.py::test_every_demo_npi_is_synthetic`, `test_demo_set.py::test_the_replay_manifest_records_exactly_the_requests_the_client_sends`, `test_replay.py::test_every_synthetic_npi_passes_the_check_digit_and_starts_with_3` |
      | 02:13.16 | `test_demo_set.py::test_every_name_address_phone_and_identifier_is_synthetic` |
      | 02:13.17 | `test_demo_set.py::test_replies_have_the_v21_shape_and_the_deactivation_file_the_verified_layout` |
      | 02:13.18 | `test_demo_set.py::test_each_demo_command_runs_offline_and_gives_its_expected_outcome` |
      | 02:13.19 | `test_demo_set.py::test_the_demo_manifest_lists_the_six_documented_commands` |
      | 02:13.20 | `test_demo_set.py::test_each_demo_command_runs_offline_and_gives_its_expected_outcome`, `test_demo_set.py::test_the_readme_lists_the_demo_commands_character_for_character` |
      | 02:13.21 | `test_replay.py::test_p2_18_a_replay_result_does_not_depend_on_when_where_or_how_often_it_runs`, `test_replay.py::test_replay_mode_reads_no_nucc_files` (the NUCC folder part, as in the design) |
      | 02:13.22 | `test_replay.py::test_a_replay_run_needs_no_aws_credentials` |
      | 02:13.23 | `test_replay.py::test_a_live_run_is_refused_in_a_replay_out_directory`, `test_replay.py::test_a_replay_run_is_refused_in_a_live_out_directory`, `test_replay.py::test_a_replay_run_is_refused_in_an_out_directory_from_before_revision_6`, `test_replay.py::test_a_replay_run_is_refused_in_an_out_directory_of_another_replay_manifest`, `test_replay.py::test_same_kind_reruns_share_an_out_directory` |
      | P2.17 | `test_replay.py::test_p2_17_replay_answers_only_from_the_recording` |
      | P2.18 | `test_replay.py::test_p2_18_a_replay_result_does_not_depend_on_when_where_or_how_often_it_runs` |

      Gaps: none. Every one of 02:13.1 to 02:13.23 and P2.17 and P2.18 has at least one passing test.

- [ ] 12. The spec 04 change: the structured deactivation date and the two candidate lookups
  - From requirements revision 8 (02:3.7, 02:13.24) and design revision 8, which the user approved as "design revision 7" (that number was already taken; see the design's revision row). Scheduled by spec 04 task 7.3.
  - Before starting: requirements revision 8 and design revision 7 are approved. Both were approved in advance by the user, Dec 2, 2026, on the condition that the six demo verdicts and scores stay the same except where the change adds the date or resolves the pick. If any other verdict or score changes, stop and report it with the revision texts.
  - Test first, as in task 11. Under the user's test rules of Dec 2, 2026, only the test files a subtask touches run locally; the whole default and slow suites run in the ci workflow on GitHub, and its green run URL completes the task.
  - [ ] 12.1 Write the failing spec 02 tests
    - `test_registry_signals.py`, P2.3: the `npi_deactivated` reason holds `deactivated_on` iff it fired, equal to the entry's date as `YYYY-MM-DD`; `no_such_provider` never holds it.
    - `test_check.py`, P2.13: every reason has exactly the seven `Reason` fields, plus `deactivated_on` only on a fired `npi_deactivated` reason.
    - `test_demo_set.py`: eight request URLs and seven reply files, the two new lookups by number; the two pick listings equal the `unknown-two-candidates` listing with `npi` set; `picks` in the demo manifest with the command form of the design; each pick runs offline through `main` and gives `RECORDS_MATCH` 0 and `UNKNOWN` 35; the `ghost-deactivated` result carries `deactivated_on` "2025-03-14"; the synthetic rules of 02:13.15 and 02:13.16 cover the new files. P2.18 compares runs with each other, so it needs no new expectation.
    - Run each changed file at `HYPOTHESIS_PROFILE=ci` and see the new tests fail.
    - _Requirements: 02:3.7, 02:13.24_
    - _Properties: P2.3, P2.13_
  - [ ] 12.2 Implement the change and regenerate the demo set once
    - `check/signals.py`: `deactivated_on` on the fired `npi_deactivated` reason only. `scripts/check_demo_synthetic.py`: candidate 3000000067 at the listing's address and phone, the two replies, the two pick listings, the two lookups and `picks`. Run the Demo_Generator once and commit its output. The README keeps the six commands.
    - Run the changed test files, `uv run lint-imports`, `uv run python scripts/kiro/pii_lint.py --all`, `uv run python scripts/kiro/copy_lint.py` and `uv run python scripts/kiro/fixture_check.py` locally; the whole suites run on GitHub.
    - Done: the six demo outcomes are GHOST 90, GHOST 90, GHOST 90, LIKELY_GHOST 60, RECORDS_MATCH 0 and UNKNOWN 0, as before; the picks give RECORDS_MATCH 0 and UNKNOWN 35.
    - _Requirements: 02:3.7, 02:13.24_
  - [ ] 12.3 Traceability for revision 8
    - Fill the table below from the JUnit report of the green ci run, and record its URL.
    - _Requirements: 02:3.7, 02:13.24_

      | Criterion or property | Passing tests |
      |---|---|
      | 02:3.7 | to be filled in 12.3 |
      | 02:13.24 | to be filled in 12.3 |
      | P2.3 | to be filled in 12.3 |
      | P2.13 | to be filled in 12.3 |

## Task Dependency Graph

Tasks 1 to 11 are done; only the subtasks of task 12 are scheduled. They run in order, because each builds on the one before and all touch `properties/02-ghost-check/`.

```json
{
  "waves": [
    { "id": 0, "tasks": ["12.1"] },
    { "id": 1, "tasks": ["12.2"] },
    { "id": 2, "tasks": ["12.3"] }
  ]
}
```
