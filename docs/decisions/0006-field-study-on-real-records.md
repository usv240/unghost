# 0006: Measure the check on real public records, and publish counts only

Status: accepted, Dec 3, 2026, by the user, with spec 09 (`.kiro/specs/09-real-records/`).

## Question

Until spec 09 every result a judge could see ran on synthetic stand-ins: six made-up listings, recorded synthetic registry replies and a synthetic Deactivation File. The judge's round 2 review (Dec 3, 2026) scored Impact 2.8 and Innovation 3.4 for that one reason. Can the project show what the check finds on the world without putting a real provider in the repository?

## Decision

1. Run the unchanged checker (`unghost.check.coordinator.run_check`) on real public data, fetched at run time: the CMS Machine-Readable URL PUF for plan year 2026, the issuers' public provider files it points to, the live NPPES API and the current NPPES Monthly NPI Deactivation File.
2. Two runs, in `scripts/field_study.py`: a directory study (one state, up to 300 behavioral health listings across its issuers) and the controls (100 active NPIs from the NPPES API, expected no ghost; 100 NPIs from the Deactivation File, expected 100 hard ghost signals).
3. Publish only counts, dates, the seed, the source versions and the rerun commands: `docs/field-study.md` and `docs/field-study/*.json`. No NPI, name, address, phone, issuer id, issuer name or URL of a sampled page is committed, logged or shown. Raw downloads stay in `out/field-study-work/` (gitignored) and are deleted at the end of the run.
4. Manners: robots.txt honoured per host, one request at a time, at least one second apart, the Unghost User-Agent, small samples.
5. A result that differs from its expectation is published as a finding with its explanation. The scorer, the signals and the synonyms list are not tuned to the result.

## Why

- The rule above all others (`data-rules.md`) asks every claim to cite a record. A count from a rerunnable script with the SHA-256 of each source file is such a record, and it names no one.
- The Ghost Rate of one insurer belongs to spec 05, which stays deferred (decision 0002). This study aggregates across the issuers of one state and names none, so it computes no per-insurer rate.
- The controls show the check's floor and ceiling on real records: whether it calls a real, active provider a ghost, and whether it finds every deactivated NPI.

## Consequences

- The page and the README may show these counts, each with its date, its cannot-tell share and the link to `docs/field-study.md`.
- Spec 04's statement that every record on the page is synthetic stays true of the demo directory; the measured counts are labelled as measured on real records.
