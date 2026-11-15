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

- [ ] 8. Live check of one real listing
  - Run the full property suite at `HYPOTHESIS_PROFILE=ci` first; all pass.
  - Download the current Deactivation File into an ignored directory and confirm its row count, date range and SHA-256 against a fresh entry in `docs/sources/nppes-verified.md`.
  - Run `unghost check --listing <one real listing>.json --deactivation-file <that file> --out <ignored dir> --json` against the live NPPES API, with the listing taken from a public issuer directory.
  - Keep the listing, the output and every stored body out of git. Report only the label and the reason count, and the elapsed time against the 30 second budget.
  - _Requirements: 02:2.1, 02:3.1, 02:11.2, 02:12.1_
