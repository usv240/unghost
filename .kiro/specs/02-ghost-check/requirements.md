# Requirements: 02 ghost-check

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Nov 14, 2026 | First draft, from `ideas.md` sections 1.5 and 1.6. The Ghost Score rubric in section 1.6 is the source of truth. Approval pending |

Numbering rule: a criterion number is never reused. A retired criterion keeps its number with the reason it was retired, so citations in tests, commits and the Kiro evidence log stay valid.

## Introduction

This spec checks one directory listing against public records and returns a Ghost Score from 0 to 100, a label, and the reasons behind the score. Each reason cites the source and the record it came from. It is the smallest slice that can show one issuer's listings in the demo: no bulk directory streaming, no probe of every issuer, no AWS.

A listing is what a directory shows for one provider: a name, the NPI if shown, a specialty, an address, a phone number, a state, and `last_updated_on` when the directory gives it. The listing is checked against three sources:

1. The NPPES NPI Registry API, version 2.1, for the live record of an active NPI.
2. The NPPES Monthly NPI Deactivation File, for the NPIs that were deactivated and the date of each.
3. The NUCC taxonomy codes that count as mental health, a versioned list kept with the scorer.

Facts this spec relies on, from the NPPES API page (https://npiregistry.cms.hhs.gov/api-page, checked Nov 14, 2026): a request returns at most 200 results, `skip` goes up to 1,000, so one query can reach at most 1,200 records. Two community reports measured in September 2026 say pages requested past `skip=1000` repeat earlier records without an error. A deactivated NPI returns no result from the API, which looks the same as an NPI that never existed (`data-rules.md`).

The rubric signals that need a source outside this spec are not evaluated here and appear in the result as "not checked" with the reason: the state licence board (licence expired or revoked), the bulk NPPES dissemination file, the whole directory file ("same NPI at more than 3 addresses"), and geocoded distance.

Out of scope: reading `providers.json` (spec 02 in `product.md`, see open questions), screenshots or pasted text (spec 06), verification calls (spec 12), letters (spec 07), any UI (spec 09) and any AWS resource.

Citation forms follow `testing.md`: criterion `02:3.2` is requirement 3, criterion 2 of this spec. The design will hold at most 15 correctness properties, numbered `P2.n`.

## Glossary

- **Listing**: one provider entry as a directory shows it, the input to a check.
- **NPI**: the 10-digit National Provider Identifier, always handled as a string.
- **NPPES record**: the API's result for one NPI: names (including other names such as a former name), status, last update date, addresses with phones, and taxonomies.
- **Deactivation File**: the NPPES Monthly NPI Deactivation File, one row per deactivated NPI with its deactivation date.
- **Mental health code list**: the NUCC taxonomy codes this spec counts as mental health, versioned with the scorer. It starts with `2084P0800X` (psychiatry), `103T*` (psychologist), `101Y*` (counselor), `1041C0700X` (clinical social worker), `106H00000X` (marriage and family therapist) and `363LP0808X` (psychiatric nurse practitioner).
- **Hard signal** and **soft signal**: the two kinds of evidence in the Ghost Score rubric. Any hard signal makes a listing a ghost; soft signals add points.
- **Reason**: one entry of `reasons[]`: the signal, whether it fired, was clear or was not checked, the points it added, the source and the record it cites.
- **Source version**: `{ url, fetched_at, sha256, bytes }` of a fetched source, as in `data-rules.md`.
- **Check time**: the time the check runs, from the injected clock. Staleness is measured from it.
- **Ghost_Checker, NPPES_Client, Deactivation_Index, NPI_Resolver, Scorer, Check_Coordinator, Check_CLI**: the components the design will define.

## Requirements

### Requirement 1: Accept one listing

**User story:** As a patient with one listing in front of me, I want to check it as it appears, so that I do not have to know what an NPI is.

#### Acceptance criteria

1. THE Ghost_Checker SHALL accept a listing with `name`, `specialty`, `address`, `phone` and `state`, and optional `npi` and `last_updated_on`, and SHALL record each absent or unreadable field as `null` with a reason, never as an empty string or a default.
2. THE Ghost_Checker SHALL keep `npi` as a string and SHALL accept it only as exactly 10 ASCII digits whose last digit is the Luhn check digit computed with the `80840` prefix.
3. IF an `npi` is given and fails the check digit, THEN THE Ghost_Checker SHALL report it as a hard signal "no such provider" citing the check digit rule, and SHALL NOT query the NPPES API for it.
4. THE Ghost_Checker SHALL accept `state` as a USPS code (the 50 states, DC and the territories) after trimming and upper-casing, and SHALL treat anything else as `null` with a reason.
5. THE Ghost_Checker SHALL keep each raw input value next to its normalized form, and normalizing a normalized value SHALL change nothing.

### Requirement 2: Look up an NPI in NPPES

**User story:** As a researcher, I want the live federal record for the NPI a listing shows, so that every comparison is against the registry and not against the directory itself.

#### Acceptance criteria

1. WHEN a listing has a valid `npi`, THE NPPES_Client SHALL request `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>` through the safe transport from spec 01 and record the response's source version.
2. THE NPPES_Client SHALL retry with the policy in `common/retry.py` (spec 01, 01:8.1 to 01:8.3): timeouts, connection failures, HTTP 429 and HTTP 5xx are transient, at most 3 attempts, and `Retry-After` is honored up to 120 seconds.
3. THE NPPES_Client SHALL keep at most one request in flight to the NPPES host and SHALL reuse a stored response for the same request for up to 24 hours.
4. IF the API cannot be reached after the retry policy is exhausted, or returns a response that is not the documented JSON shape, THEN THE Ghost_Checker SHALL record the lookup as failed with the error class, and SHALL NOT treat the failure as "no such provider" or as any other signal.
5. THE NPPES_Client SHALL store each API response body as received, content-addressed by its SHA-256, so that a reason can cite the exact bytes it was based on.

### Requirement 3: Join the Deactivation File

**User story:** As a patient, I want to know that a listed provider's NPI was deactivated and when, so that a missing record is explained instead of looking like a typo.

#### Acceptance criteria

1. THE Deactivation_Index SHALL load a Deactivation File from a local path or its published URL, record its source version, and map each NPI it lists to its deactivation date.
2. WHEN a listing's `npi` is in the Deactivation_Index, THE Ghost_Checker SHALL report the hard signal "NPI deactivated" with the deactivation date and the Deactivation File row it came from.
3. WHEN the NPPES API returns no result for a valid `npi`, THE Ghost_Checker SHALL look the NPI up in the Deactivation_Index before drawing any conclusion, so that a deactivated NPI is never reported as "no such provider".
4. IF no Deactivation File has been loaded, THEN THE Ghost_Checker SHALL report the deactivation signal as not checked and SHALL NOT report "no such provider" from an empty API result.
5. THE Ghost_Checker SHALL report in every result which Deactivation File version it used, and how many days old that file was at check time.

### Requirement 4: Report an NPI that does not exist

**User story:** As a regulator, I want a listing whose NPI belongs to no provider to be called out, so that the plan cannot claim the listing is merely out of date.

#### Acceptance criteria

1. WHEN a valid `npi` returns no result from the NPPES API and is not in the loaded Deactivation_Index, THE Ghost_Checker SHALL report the hard signal "no such provider", citing the empty API response and the Deactivation File version.
2. THE Ghost_Checker SHALL NOT report "no such provider" when the API lookup failed (02:2.4) or no Deactivation File is loaded (02:3.4).

### Requirement 5: Resolve a listing without an NPI

**User story:** As a patient whose directory shows no NPI, I want Unghost to find the provider by name, state and specialty, and to tell me when it cannot be sure, so that it never checks the wrong person.

#### Acceptance criteria

1. WHEN a listing has no valid `npi`, THE NPI_Resolver SHALL query the NPPES API by first name, last name, state and the taxonomies of the mental health code list that match the listed specialty, and SHALL treat the matching active records as candidates.
2. THE NPI_Resolver SHALL request at most 200 results per request and SHALL NOT send `skip` greater than 1,000.
3. IF a query returns a full page of 200 results, THEN THE NPI_Resolver SHALL narrow the query (for example by city, postal code or a single taxonomy) instead of paging further, and IF the narrowest query still fills a page, THEN THE NPI_Resolver SHALL stop and report the listing as too broad to resolve.
4. THE NPI_Resolver SHALL drop duplicate records by NPI across pages and queries, so that a page repeated by the API never counts as a second candidate.
5. WHEN exactly one candidate remains, THE NPI_Resolver SHALL use its NPI and the result SHALL say that the NPI was resolved by name, state and taxonomy, with the query it came from.
6. WHEN no candidate or more than one candidate remains, THE Ghost_Checker SHALL return label `UNKNOWN` with every candidate's NPI and name (up to 10, with the total count), and SHALL NOT pick one or compute signals for any of them.

### Requirement 6: Specialty mismatch

**User story:** As a patient looking for a therapist, I want to know when the listed "psychiatrist" is registered as something else, so that I do not call a dermatologist for mental health care.

#### Acceptance criteria

1. THE Ghost_Checker SHALL decide whether a listing claims a mental health specialty by matching its specialty text against the descriptions of the mental health code list and a versioned list of synonyms.
2. WHEN a listing claims a mental health specialty and none of the NPPES record's taxonomy codes is in the mental health code list, THE Ghost_Checker SHALL report the hard signal "specialty mismatch" citing every taxonomy code and description on the record.
3. WHEN a listing does not claim a mental health specialty, THE Ghost_Checker SHALL report the specialty signal as not applicable, not as a mismatch.

### Requirement 7: Soft signals

**User story:** As a researcher, I want each smaller sign of a stale listing scored separately and visibly, so that I can see why a listing is only "likely" a ghost.

#### Acceptance criteria

1. WHEN the listed address matches none of the NPPES record's practice location addresses after normalization (case, punctuation, common street abbreviations, unit designators and ZIP+4 reduced to ZIP5), THE Scorer SHALL add 25 points.
2. WHEN the listed phone, reduced to its 10 digits, matches no phone on the NPPES record, THE Scorer SHALL add 10 points.
3. WHEN `last_updated_on` is more than 90 days before the check time, THE Scorer SHALL add 15 points, the No Surprises Act verification window (42 U.S.C. 300gg-115(a)(2)(A)).
4. WHEN the listed name matches neither the NPPES record's name nor any of its other names beyond the fuzzy threshold in the design, THE Scorer SHALL add 15 points.
5. WHEN a field a soft signal needs is `null`, or the rubric signal needs a source outside this spec (more than 3 addresses for one NPI in the same file, +20; "accepting" with an NPPES record last updated more than 3 years ago, +10), THE Scorer SHALL add no points for it and SHALL report it as not checked with the reason.

### Requirement 8: Score and label

**User story:** As a patient, I want one number and one word I can act on, so that I know which listings to call first.

#### Acceptance criteria

1. THE Scorer SHALL be a pure, versioned function of the normalized listing, the NPPES record or lookup outcome, the Deactivation_Index entry or its absence, the mental health code list and the check time.
2. WHEN at least one hard signal fired, THE Scorer SHALL return a score of at least 90 and label `GHOST`.
3. WHEN no hard signal fired, THE Scorer SHALL return the sum of the soft signal points, capped at 100, and label `LIKELY_GHOST` when that sum is at least 50.
4. THE Scorer SHALL return score 0 and label `VERIFIED` exactly when the NPI is active, the record has a mental health taxonomy, the address matches, the phone matches and `last_updated_on` is within 90 days of the check time.
5. IN every other case THE Scorer SHALL return label `UNKNOWN`, so that a listing whose records could not be checked is never shown as verified.
6. THE Scorer SHALL be monotone: a signal that fires never lowers the score, and turning a "not checked" signal into a "clear" one never raises it.

### Requirement 9: Every reason cites a record

**User story:** As a judge, I want to follow every reason back to the record it came from, so that I can trust the score without trusting us.

#### Acceptance criteria

1. THE Ghost_Checker SHALL return one reason for every rubric signal, each with `signal`, `status` (`fired`, `clear`, `not_checked` or `not_applicable`), `points`, `source` and `source_record_ref`.
2. THE Ghost_Checker SHALL make `source_record_ref` point at the stored bytes it used and their SHA-256: the API response for NPPES signals, the Deactivation File version and row for the deactivation signal, and the code list version for the specialty signal.
3. THE sum of `points` over the reasons with status `fired` SHALL equal the soft signal total that the score in 02:8.3 is computed from.
4. THE Ghost_Checker SHALL list in each result every source version it used.
5. THE Ghost_Checker SHALL NOT put patient identity or insurance member ids in any result, reason or log line; a listing describes a provider, and the check stores nothing about who asked.

### Requirement 10: Reproducible results

**User story:** As a researcher, I want to rerun a check months later and get the same answer from the same records, so that a published finding can be audited.

#### Acceptance criteria

1. WHEN the same listing is checked with the same stored source versions and the same check time, THE Ghost_Checker SHALL return a byte-identical result in canonical JSON (RFC 8785).
2. THE Check_Coordinator SHALL be the only component in this spec that appends to the evidence chain, with one line for each stored NPPES response, Deactivation File and result, and the NPPES_Client, Deactivation_Index, NPI_Resolver and Scorer SHALL return references and SHA-256 values to it instead.
3. THE result SHALL carry the scorer version and the mental health code list version.

### Requirement 11: Degrade without guessing

**User story:** As a patient, I want a check that could not finish to say so, so that a failed lookup never becomes an accusation against a real provider.

#### Acceptance criteria

1. IF any lookup a hard signal needs failed, THEN THE Ghost_Checker SHALL report that signal as not checked with the error class, and the label SHALL be `GHOST` only if another hard signal fired.
2. THE Ghost_Checker SHALL finish within the time budget in the design, and IF the budget runs out, THEN THE Ghost_Checker SHALL return the signals it has with the rest not checked, and label `UNKNOWN` unless a hard signal fired.

### Requirement 12: Run one check from the command line

**User story:** As a judge, I want to check one listing with one command and no AWS account, so that I can see the score and its reasons myself.

#### Acceptance criteria

1. THE Check_CLI SHALL provide `unghost check --listing <file.json> [--deactivation-file <path>] [--out <dir>] [--json]`, running the same code paths as the library function against a local directory with the storage layout of spec 01.
2. THE Check_CLI SHALL print a plain sentence of the form "Ghost Score {score} ({label}). {reason count} reasons; see below." followed by one line per reason, and SHALL print the result as JSON when `--json` is given.
3. THE Check_CLI SHALL exit with code 0 when a check returns a result, whatever its label, with code 1 when it fails, and with code 2 when arguments are invalid.
