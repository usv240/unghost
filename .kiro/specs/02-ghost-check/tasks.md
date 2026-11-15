# Implementation plan: 02 ghost-check

Generated from `requirements.md` (revision 2) and `design.md` (revision 1).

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

- [ ] 7. Check_Coordinator and Check_CLI
  - [x] 7.1 Write the property and example tests for a whole check
    - `test_check.py`: P2.13 (one cited reason per signal, references resolve, no fields outside the listing schema), P2.14 (byte-identical results).
    - Example tests: the evidence lines a check appends (02:10.2), the stored-response timing (02:11.3), the CLI arguments, sentence, JSON and exit codes (02:12.1 to 02:12.3).
    - _Requirements: 02:2.5, 02:8.1, 02:9.1, 02:9.2, 02:9.4, 02:9.5, 02:10.1, 02:10.2, 02:11.3, 02:12.1, 02:12.2, 02:12.3_
    - _Properties: P2.13, P2.14_
  - [x] 7.2 Implement `check/coordinator.py` and the `check` command in `cli/main.py`
    - Budget start, components in order, `checks/<check_id>/result.json`, evidence lines `nppes-response`, `deactivation-file` and `ghost-check`, `publish_anchor()` at the end, `anchor_error` in the run record.
    - P2.13 and P2.14 pass; `lint-imports`, `pii_lint` and `copy_lint` pass.
    - _Requirements: 02:2.5, 02:8.1, 02:9.1, 02:9.2, 02:9.4, 02:9.5, 02:10.1, 02:10.2, 02:10.3, 02:11.3, 02:12.1, 02:12.2, 02:12.3_
  - [ ] 7.3 NPI check digit falls back to name resolution; `--nucc-dir` from the repository root; the no-claim specialty sentence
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

- [ ] 8. Live check of one real listing
  - Before starting: task 7.3 is done, and the default and slow suites pass at `HYPOTHESIS_PROFILE=ci`.
  - Everything this task downloads or writes stays in `reports/tmp/task8/`, which is gitignored: the directory PDF, the listing JSON, the Deactivation File, the `--out` directory and every stored NPPES body. Nothing from it is committed.
  - Source directory: Aetna Better Health of Michigan, "2026 Provider and Pharmacy Directory", volume 1, https://www.aetnabetterhealth.com/content/dam/aetna/medicaid/pdfs/provider-directories/Vol1_Aetna_MI06_Accessible_PaperDirectory.pdf. Download it into `reports/tmp/task8/` and read it there without adding a project dependency (a tool already on the machine, or a throwaway script in `reports/tmp/`). If it cannot be downloaded or read, use CareSource MyCare Ohio volume 1, https://www.caresource.com/documents/2026-mycare-medicare-and-medicaid-provider-directory-vol-1-of-3.pdf, and say why.
  - The listing: in the behavioral health section, the first individual clinician (a person, not a group or facility) printed with an NPI, a specialty, a street address and a phone. Copy `name`, `npi`, `specialty`, `address`, `phone` and `state` as printed. `last_updated_on` is the directory's printed date only if it is a full date, otherwise absent. `accepting` as printed (one of the schema values), otherwise absent.
  - Deactivation File: download the current one from https://download.cms.gov/nppes/NPI_Files.html and confirm its SHA-256, row count and date range. If it is the file in `docs/sources/nppes-verified.md`, say so; if it is newer, add a dated entry there with the same facts.
  - Run 1: `unghost check --listing reports/tmp/task8/listing.json --deactivation-file <that file> --out reports/tmp/task8/out --json` against the live NPPES API.
  - Run 2: the same listing with `npi` removed, so it goes through name resolution, with its own `--out` directory. Say whether it resolved to the same NPI as run 1.
  - Report for each run, without any name, NPI, address or phone: the label, the score, each signal with its status, the elapsed time against the 30 second budget, and the number of NPPES requests. Flag any signal that looks wrong, for example an address or phone mismatch that differs only in formatting, and say what in the code would explain it.
  - _Requirements: 02:2.1, 02:3.1, 02:3.5, 02:5.1, 02:5.5, 02:11.2, 02:12.1, 02:12.2_
