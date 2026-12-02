# Requirements Document

Spec 02, ghost-check.

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Nov 14, 2026 | First draft, from `ideas.md` sections 1.5 and 1.6. The Ghost Score rubric in section 1.6 is the source of truth |
| 2 | Nov 15, 2026 | Review answers. Optional `accepting` field and the +10 accepting signal (02:1.1, 02:7.6). The live API wins over the Deactivation File (02:3.2, 02:3.6). "No such provider" kept, because `docs/sources/nppes-verified.md` shows the Deactivation File is cumulative, with a guard if a later file is not (02:4.1, 02:4.3). Name split and name match rules (02:5.1, 02:5.7, 02:7.4). Three-class NUCC taxonomy list built from NUCC 26.1 (02:6.1 to 02:6.4). Hard-signal score `max(90, soft sum)` (02:8.2). `VERIFIED` renamed `RECORDS_MATCH` (02:8.4, decision 0003). A 30 second budget for a live check (02:2.2, 02:11.2, 02:11.3). Spec numbers follow decision 0002. No criterion retired. Approved Nov 15, 2026 |
| 3 | Nov 15, 2026 | 02:2.3 adds at least 1 second between NPPES requests, so up to 8 name queries per check stay polite. The NUCC code set is AMA copyright and is not redistributed: the taxonomy classes are built locally from the NUCC download (design, revision 2), and taxonomy text shown to users comes from the NPPES response. No other criterion changed. Approved Nov 15, 2026 |
| 4 | Nov 15, 2026 | 02:1.3 rewritten: the check digit exists to catch typing errors, so an NPI that fails it is most likely a mistyped real NPI, not proof that no provider exists. It is now `null` with `NPI_CHECK_DIGIT`, never sent to the API, and the listing is resolved by name; the result says so, and it adds no points. "No such provider" fires only by 02:4.1. No other criterion changed. Approved Nov 15, 2026 |
| 5 | Nov 16, 2026 | Findings of the live check in task 8. 02:11.2 rewritten and 02:11.4 added: loading and indexing a Deactivation File is preparation, done before the check time is taken and the 30 second budget starts, so a first load of 360,673 rows no longer uses up the budget; its duration is `deactivation_load_ms` in `run.json`, and 02:12.4 adds a stderr line when the index is built. 02:5.6 rewritten and 02:5.8 added: when no NPI is resolved, `listing_stale`, `licence_expired` and `many_addresses` are computed as usual, and only the signals that need the NPPES record carry the resolution reason. 02:6.1 rewritten, 02:6.5 and 02:6.6 added: four clinical counseling synonyms, and a listed specialty that is not on the list as a whole is split into parts and classified part by part. The design may hold 16 correctness properties (P2.16, the specialty split). No criterion retired. Approved Nov 16, 2026 |
| 6 | Nov 16, 2026 | 02:11.3 states that the under 1 second rule for a check from stored responses covers the check itself, measured from the check time; the Deactivation load is preparation, as in 02:11.2, and is recorded as `deactivation_load_ms`. No other criterion changed. No criterion retired. Approved Nov 16, 2026 |
| 7 | Nov 22, 2026 | A judge must be able to run a check with no network and no AWS account. Requirement 13 added (02:13.1 to 02:13.23): `unghost check --replay <dir>` answers every NPPES request from recorded replies through the transport the CLI injects, opens no network connection, and treats a request with no recorded reply as a failed lookup; a fixed check time `as_of` from the replay manifest; a committed, generated, all-synthetic demo set under `fixtures/check-demo/` covering every label; one documented command per listing (the smaller CLI change than a new subcommand). Precedence, without rewording: in replay mode 02:13.1 replaces the safe transport of 02:2.1, and 02:13.5 and 02:13.6 state that the request spacing and the 24 hour reuse of 02:2.3 govern requests to the NPPES host, which a replayed request never reaches. 02:13.23 refuses to mix live and replay runs in one `--out`, because a source version stored by one kind of run would otherwise appear in the other's result; the demo set is generated once by the Demo_Generator and committed, and its content is tested. NUCC choice (a): a synthetic taxonomy classes file with made-up codes starting `SYN`, loaded only in replay mode with a `synthetic/` version (02:13.10, 02:13.11), because without classes `specialty_mismatch` is never `clear`, so by 02:8.4 no demo listing could reach `RECORDS_MATCH`; `Taxonomy.load` today only reads a file named `taxonomy-classes-26.1.csv` and labels it `nucc-26.1/`, so the loader needs a separate synthetic entry point, and the NUCC path is unchanged. Synthetic NPIs pass the check digit and start with a digit other than 1 or 2 (02:13.15); `check/listing.py` accepts them, since it checks only 10 digits and the Luhn digit. The design may hold 18 correctness properties (16 until this revision), for the replay transport and the date-independent replay result. Introduction and glossary extended; title changed to `# Requirements Document` with the spec name on the next line, for the spec format check; no criterion of requirements 1 to 12 reworded, renumbered or retired. Review changes: 02:13.9 writes the run-kind marker, 02:13.11 and 02:13.12 refuse classes-file errors and request NPIs that start with 1 or 2, 02:13.13 allows the synthetic sidecar only under `fixtures/check-demo/` and drops the Demo_Generator SHA-256, 02:13.14 drops byte reproducibility, 02:13.16 checks every field, and 02:13.22 keeps only no AWS account, no AWS credentials and no user environment variable. Approved Nov 26, 2026 by the user |
| 8 | Dec 2, 2026 | For spec 04 (the tombstone's date and the candidate pick, spec 04 task 7). 02:3.7 added: a fired "NPI deactivated" reason carries `deactivated_on`, the Deactivation File date as `YYYY-MM-DD`, and no other reason carries it. 02:13.24 added: the demo set records a lookup by number for each of the two candidates, and the demo manifest lists the two picks with their commands and expected outcomes, one `RECORDS_MATCH` and one not; the six demo outcomes stay as they are. No criterion retired | Approved in advance by the user, Dec 2, 2026, on the condition that the six demo verdicts and scores stay the same except where the change adds the date or resolves the pick |

Numbering rule: a criterion number is never reused. A retired criterion keeps its number with the reason it was retired, so citations in tests, commits and the Kiro evidence log stay valid.

## Introduction

This spec checks one directory listing against public records and returns a Ghost Score from 0 to 100, a label, and the reasons behind the score. Each reason cites the source and the record it came from. It is the smallest slice that can show one issuer's listings in the demo: no bulk directory streaming, no probe of every issuer, no AWS.

A listing is what a directory shows for one provider: a name, the NPI if shown, a specialty, an address, a phone number, a state, and, when the directory gives them, `last_updated_on` and the accepting-new-patients status. The listing is checked against three sources, whose facts are in `docs/sources/nppes-verified.md` (checked Nov 15, 2026):

1. The NPPES NPI Registry API, version 2.1, for the live record of an active NPI. A request returns at most 200 results and `skip` goes up to 1,000, so one query reaches at most 1,200 records; pages requested past `skip=1000` have been measured to repeat earlier records without an error. A deactivated NPI returns no result, which looks the same as an NPI that never existed.
2. The NPPES Monthly NPI Deactivation File (V2). The Nov 9, 2026 file is one worksheet of 360,673 rows, `NPI` and `NPPES Deactivation Date`, with dates from May 23, 2005, the day NPPES began, to Nov 8, 2026. It is cumulative.
3. The NUCC Health Care Provider Taxonomy code set, version 26.1, with every code in one of three classes: mental health, not mental health, unclear. The code set is copyright American Medical Association on behalf of the NUCC and may not be redistributed or changed, so neither it nor the classes file is in the repository: `scripts/nucc_classes.py` downloads it, checks its SHA-256 against `docs/sources/nppes-verified.md` and builds the classes file locally.

The rubric signals that need a source outside this spec are not evaluated here and appear in the result as "not checked" with the reason: the state licence board (licence expired or revoked), the bulk NPPES dissemination file, the whole directory ("same NPI at more than 3 addresses", computed over one issuer's listings in spec 05), and geocoded distance.

Records can show that a listing agrees with the registry. They cannot show that an office answers or accepts patients, so the best records-only label is `RECORDS_MATCH`; only a call outcome (spec 07) is shown as verified (`docs/decisions/0003-records-match-is-not-verified.md`).

Out of scope, with spec numbers from `docs/decisions/0002-spec-order-after-scope-cut.md`: screenshots or pasted text (spec 03), any UI (spec 04), checking a whole issuer and its Ghost Rate (spec 05), letters (spec 06), verification calls (spec 07), streaming a multi-GB directory file (deferred), and any AWS resource.

Citation forms follow `testing.md`: criterion `02:3.2` is requirement 3, criterion 2 of this spec. The design holds at most 18 correctness properties (16 until revision 7, 15 until revision 5), numbered `P2.n`.

A judge can run the check offline (requirement 13, revision 7): `unghost check --replay <dir>` answers every NPPES request from recorded replies on committed synthetic demo data, with a fixed check time, and opens no network connection. Replay mode is local like the rest of this spec and uses no AWS resource.

## Glossary

- **Listing**: one provider entry as a directory shows it, the input to a check.
- **NPI**: the 10-digit National Provider Identifier, always handled as a string.
- **NPPES record**: the API's result for one NPI: names (including other names such as a former name), status, last update date, addresses with phones, and taxonomies.
- **Deactivation File**: the NPPES Monthly NPI Deactivation File, one row per deactivated NPI with its deactivation date.
- **Taxonomy classes**: `docs/sources/nucc/taxonomy-classes-26.1.csv`, built locally and gitignored, which puts each of the 883 NUCC 26.1 codes in exactly one class, `mental_health`, `not_mental_health` or `unclear`, with the rule that put it there. A code a licensed mental health clinician could plausibly be registered under is never `not_mental_health`.
- **Specialty synonyms**: a versioned list mapping exact, normalized specialty texts to "claims mental health" or "does not claim mental health".
- **Credential list**: a versioned list of credentials and suffixes removed from a listed name before it is split (MD, DO, PhD, PsyD, LCSW, LPC, LMFT, NP, PMHNP, Jr, III and similar).
- **Hard signal** and **soft signal**: the two kinds of evidence in the Ghost Score rubric. Any hard signal makes a listing a ghost; soft signals add points.
- **Reason**: one entry of `reasons[]`: the signal, whether it fired, was clear, was not checked or did not apply, the points it added, the source and the record it cites.
- **Source version**: `{ url, fetched_at, sha256, bytes }` of a fetched source, as in `data-rules.md`.
- **Check time**: the time the check runs, from the injected clock, taken after the Deactivation File has been loaded (revision 5). Staleness and the time budget are measured from it.
- **Deactivation load**: reading, checking, storing and indexing a Deactivation File, or reading its stored index. It is preparation for a check and is not part of the check's time budget (revision 5).
- **Listing-only signals**: `listing_stale`, `licence_expired` and `many_addresses`, the signals that do not need the NPPES record (revision 5).
- **Specialty part**: one piece of a listed specialty after splitting it at " - ", ";", "," and "/" and trimming (revision 5).
- **Replay mode**: a run of `unghost check` with `--replay <dir>`, in which every NPPES reply comes from a recorded file and no network connection is opened (revision 7).
- **Replay directory**: the directory given to `--replay`, holding the replay manifest and the recorded replies it names (revision 7).
- **Replay manifest**: `replay-synthetic.json` in the replay directory, with the fields `as_of` (the fixed check time, UTC, ISO 8601), `classes.file` (the synthetic taxonomy classes file), `classes.sha256` (that file's SHA-256), and for each recorded request `url` (its exact request URL), `reply` (the reply file) and `sha256` (the reply's SHA-256) (revision 7).
- **Run-kind marker**: `run-kind.json` under `--out`, recording whether a live run or a replay run with a given replay manifest SHA-256 owns the directory (revision 7).
- **Recorded reply**: one stored NPPES API v2.1 response body, in the documented response shape, that replay mode returns for one request URL (revision 7).
- **Demo set**: the committed synthetic inputs under `fixtures/check-demo/`: demo listings, recorded replies, a Deactivation File, synthetic taxonomy classes, the replay manifest and the demo manifest (revision 7).
- **Demo manifest**: `demo-synthetic.json` in the demo set: for each demo listing, the command that checks it, and its expected label and score (revision 7).
- **Synthetic taxonomy classes**: `taxonomy-classes-synthetic.csv` in the demo set, the same `code,class,rule` columns as the taxonomy classes but with made-up codes that are not NUCC codes, used only in replay mode (revision 7).
- **Synthetic NPI**: a 10-digit identifier that passes the NPI check digit and whose first digit is neither 1 nor 2, the only first digits NPPES issues, so it cannot be a real provider's NPI (revision 7).
- **Demo_Generator**: the committed script that writes every file of the demo set (revision 7).
- **Ghost_Checker, NPPES_Client, Deactivation_Index, NPI_Resolver, Scorer, Check_Coordinator, Check_CLI, Replay_Transport**: the components the design defines. Replay_Transport added in revision 7.

## Requirements

### Requirement 1: Accept one listing

**User story:** As a patient with one listing in front of me, I want to check it as it appears, so that I do not have to know what an NPI is.

#### Acceptance criteria

1. THE Ghost_Checker SHALL accept a listing with `name`, `specialty`, `address`, `phone` and `state`, and optional `npi`, `last_updated_on` and `accepting` (one of the schema's values "accepting", "not accepting", "accepting in some locations"), and SHALL record each absent or unreadable field as `null` with a reason, never as an empty string or a default.
2. THE Ghost_Checker SHALL keep `npi` as a string and SHALL accept it only as exactly 10 ASCII digits whose last digit is the Luhn check digit computed with the `80840` prefix.
3. IF an `npi` is given as 10 digits and fails the check digit, THEN THE Ghost_Checker SHALL record it as `null` with reason `NPI_CHECK_DIGIT`, SHALL NOT send it to the NPPES API, SHALL resolve the listing by name as for any listing without a valid `npi` (Requirement 5), and SHALL say in the result "The NPI shown fails the NPI check digit, so we searched by name." The failed check digit SHALL add no points and SHALL NOT by itself fire any signal; "no such provider" fires only by 02:4.1.
4. THE Ghost_Checker SHALL accept `state` as a USPS code (the 50 states, DC and the territories) after trimming and upper-casing, and SHALL treat anything else as `null` with a reason.
5. THE Ghost_Checker SHALL keep each raw input value next to its normalized form, and normalizing a normalized value SHALL change nothing.

### Requirement 2: Look up an NPI in NPPES

**User story:** As a researcher, I want the live federal record for the NPI a listing shows, so that every comparison is against the registry and not against the directory itself.

#### Acceptance criteria

1. WHEN a listing has a valid `npi`, THE NPPES_Client SHALL request `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>` through the safe transport from spec 01 and record the response's source version.
2. THE NPPES_Client SHALL retry with the policy in `common/retry.py` (spec 01, 01:8.1 to 01:8.3): timeouts, connection failures, HTTP 429 and HTTP 5xx are transient, at most 3 attempts, and `Retry-After` is honored up to 120 seconds or up to the time left in the budget of 02:11.2, whichever is less.
3. THE NPPES_Client SHALL keep at most one request in flight to the NPPES host, SHALL start each request at least 1 second after the previous one started, and SHALL reuse a stored response for the same request for up to 24 hours.
4. IF the API cannot be reached after the retry policy is exhausted, or returns a response that is not the documented JSON shape, THEN THE Ghost_Checker SHALL record the lookup as failed with the error class, and SHALL NOT treat the failure as "no such provider" or as any other signal.
5. THE NPPES_Client SHALL store each API response body as received, content-addressed by its SHA-256, so that a reason can cite the exact bytes it was based on.

### Requirement 3: Join the Deactivation File

**User story:** As a patient, I want to know that a listed provider's NPI was deactivated and when, so that a missing record is explained instead of looking like a typo.

#### Acceptance criteria

1. THE Deactivation_Index SHALL load a Deactivation File from a local path or its published URL, record its source version, and map each NPI it lists to its deactivation date.
2. WHEN a listing's `npi` is in the Deactivation_Index and the NPPES API returned no active record for it, THE Ghost_Checker SHALL report the hard signal "NPI deactivated" with the deactivation date and the Deactivation File row it came from.
3. WHEN the NPPES API returns no result for a valid `npi`, THE Ghost_Checker SHALL look the NPI up in the Deactivation_Index before drawing any conclusion, so that a deactivated NPI is never reported as "no such provider".
4. IF no Deactivation File has been loaded, THEN THE Ghost_Checker SHALL report the deactivation signal as not checked and SHALL NOT report "no such provider" from an empty API result.
5. THE Ghost_Checker SHALL report in every result which Deactivation File version it used, and how many days old that file was at check time.
6. WHEN the NPPES API returns an active record for an NPI that is in the Deactivation_Index, THE Ghost_Checker SHALL report the deactivation signal as clear, citing both the API record and the Deactivation File row, so that a hard signal never fires on a fact the live registry contradicts.
7. WHEN the "NPI deactivated" signal fires, THE Ghost_Checker SHALL put in its reason the field `deactivated_on`, the deactivation date of the Deactivation File row it cites, as an ISO 8601 date `YYYY-MM-DD`, and WHEN the signal does not fire, the reason SHALL hold no `deactivated_on`, so that a page can show the date without reading the `detail` sentence. (Added in revision 8.)

### Requirement 4: Report an NPI that does not exist

**User story:** As a regulator, I want a listing whose NPI belongs to no provider to be called out, so that the plan cannot claim the listing is merely out of date.

#### Acceptance criteria

1. WHEN a valid `npi` returns no result from the NPPES API and is not in the loaded Deactivation_Index, THE Ghost_Checker SHALL report the hard signal "no such provider", citing the empty API response and the Deactivation File version. This relies on the Deactivation File being cumulative, as `docs/sources/nppes-verified.md` records.
2. THE Ghost_Checker SHALL NOT report "no such provider" when the API lookup failed (02:2.4) or no Deactivation File is loaded (02:3.4).
3. IF the loaded Deactivation File does not reach back to the start of NPPES (its earliest deactivation date is after Dec 31, 2005), THEN THE Ghost_Checker SHALL treat it as not cumulative and SHALL report "no such provider" from an empty API result as not checked, with that reason.

### Requirement 5: Resolve a listing without an NPI

**User story:** As a patient whose directory shows no NPI, I want Unghost to find the provider by name, state and specialty, and to tell me when it cannot be sure, so that it never checks the wrong person.

#### Acceptance criteria

1. WHEN a listing has no valid `npi`, THE NPI_Resolver SHALL split the name by 02:5.7, query the NPPES API by first name, last name and state, and treat as candidates the active records whose taxonomies include a `mental_health` or `unclear` code when the listing claims a mental health specialty, or every active record otherwise.
2. THE NPI_Resolver SHALL request at most 200 results per request and SHALL NOT send `skip` greater than 1,000.
3. IF a query returns a full page of 200 results, THEN THE NPI_Resolver SHALL narrow the query (for example by taxonomy description, city or postal code) instead of paging further, and IF the narrowest query still fills a page, THEN THE NPI_Resolver SHALL stop and report the listing as too broad to resolve.
4. THE NPI_Resolver SHALL drop duplicate records by NPI across pages and queries, so that a page repeated by the API never counts as a second candidate.
5. WHEN exactly one candidate remains, THE NPI_Resolver SHALL use its NPI and the result SHALL say that the NPI was resolved by name, state and taxonomy, with the queries it came from.
6. WHEN no candidate or more than one candidate remains, THE Ghost_Checker SHALL return label `UNKNOWN` with every candidate's NPI and name (up to 10, with the total count), SHALL NOT pick one or compute signals from any candidate's record, and SHALL build the reasons by 02:5.8. (Rewritten in revision 5: it said no signals were computed.)
7. THE NPI_Resolver SHALL split a listed name as "Last, First" when it contains a comma; otherwise it SHALL remove the words on the credential list and take the first and last remaining tokens as first and last name, and WHEN three or more tokens remain, it SHALL also try the split with the last two tokens as the last name, and pool the candidates of both splits.
8. WHEN no NPI is resolved (no candidate, more than one candidate, a query too broad, a failed search, or no name and state to search by), THE Ghost_Checker SHALL compute the listing-only signals from the listing exactly as for a resolved listing, and SHALL report every other signal as not checked with source `nppes-api` and the resolution reason. (Added in revision 5.)

### Requirement 6: Specialty mismatch

**User story:** As a patient looking for a therapist, I want to know when the listed "psychiatrist" is registered as something else, so that I do not call a dermatologist for mental health care, and a real child psychiatrist or clinical social worker is never called a ghost.

#### Acceptance criteria

1. THE Ghost_Checker SHALL decide whether a listing claims a mental health specialty only by an exact match of its normalized specialty text, or of its specialty parts by 02:6.6, against the specialty synonyms, and WHEN the specialty is not on the list by 02:6.6, THE Ghost_Checker SHALL report the specialty signal as not checked with the reason, never as a mismatch. (Rewritten in revision 5 to add the parts.)
2. WHEN a listing claims a mental health specialty and every taxonomy code on the NPPES record is in the `not_mental_health` class, THE Ghost_Checker SHALL report the hard signal "specialty mismatch" citing every taxonomy code and description on the record and the taxonomy classes version.
3. WHEN a listing does not claim a mental health specialty, THE Ghost_Checker SHALL report the specialty signal as not applicable, not as a mismatch.
4. WHEN a listing claims a mental health specialty and the record holds no `mental_health` code but at least one `unclear` code, or a code missing from the taxonomy classes, THE Ghost_Checker SHALL report the specialty signal as not checked, naming those codes.
5. THE specialty synonyms SHALL list as claiming mental health "clinical counseling", "clinical counselor", "professional clinical counselor" and "licensed professional clinical counselor". (Added in revision 5.)
6. WHEN the whole normalized specialty text matches no synonym, THE Ghost_Checker SHALL split it at " - ", ";", "," and "/", trim each part, drop empty parts, and classify each part against the specialty synonyms; the listing SHALL claim a mental health specialty WHEN any part is listed as claiming one, SHALL NOT claim one WHEN every part is listed as not claiming one, and SHALL be not on the list otherwise. A match of the whole text SHALL win over its parts. (Added in revision 5.)

### Requirement 7: Soft signals

**User story:** As a researcher, I want each smaller sign of a stale listing scored separately and visibly, so that I can see why a listing is only "likely" a ghost.

#### Acceptance criteria

1. WHEN the listed address matches none of the NPPES record's practice location addresses after normalization (case, punctuation, common street abbreviations, unit designators and ZIP+4 reduced to ZIP5), THE Scorer SHALL add 25 points.
2. WHEN the listed phone, reduced to its 10 digits, matches no phone on the NPPES record, THE Scorer SHALL add 10 points.
3. WHEN `last_updated_on` is more than 90 days before the check time, THE Scorer SHALL add 15 points, the No Surprises Act verification window (42 U.S.C. 300gg-115(a)(2)(A)).
4. THE Scorer SHALL add 15 points for the name only WHEN, after normalizing case, accents and punctuation, the listed last name equals no last name on the record (including its other names), or the last names agree but the first names are neither equal, nor one an initial or a prefix of the other, nor at a Jaro-Winkler similarity of 0.90 or more; in any case of doubt the names match, because a false mismatch costs a real provider 15 points.
5. WHEN a field a soft signal needs is `null`, or the signal needs a source outside this spec (more than 3 addresses for one NPI in the same directory, +20, computed in spec 05), THE Scorer SHALL add no points for it and SHALL report it as not checked with the reason.
6. WHEN `accepting` is "accepting" and the NPPES record's last update date is more than 3 years before the check time, THE Scorer SHALL add 10 points.

### Requirement 8: Score and label

**User story:** As a patient, I want one number and one word I can act on, so that I know which listings to call first.

#### Acceptance criteria

1. THE Scorer SHALL be a pure, versioned function of the normalized listing, the NPPES record or lookup outcome, the Deactivation_Index entry or its absence, the taxonomy classes, the specialty synonyms and the check time.
2. WHEN at least one hard signal fired, THE Scorer SHALL return the score `max(90, soft sum)`, capped at 100, and label `GHOST`.
3. WHEN no hard signal fired, THE Scorer SHALL return the sum of the soft signal points, capped at 100, and label `LIKELY_GHOST` when that sum is at least 50.
4. THE Scorer SHALL return score 0 and label `RECORDS_MATCH` exactly when no signal fired and the deactivation, specialty, address, phone, staleness and name signals were all checked and clear. No result of this spec SHALL carry a label or text saying the listing is verified.
5. IN every other case THE Scorer SHALL return label `UNKNOWN`, so that a listing whose records could not be checked never looks like a records match.
6. THE Scorer SHALL be monotone: a signal that fires never lowers the score, and turning a "not checked" signal into a "clear" one never raises it.

### Requirement 9: Every reason cites a record

**User story:** As a judge, I want to follow every reason back to the record it came from, so that I can trust the score without trusting us.

#### Acceptance criteria

1. THE Ghost_Checker SHALL return one reason for every rubric signal, each with `signal`, `status` (`fired`, `clear`, `not_checked` or `not_applicable`), `points`, `source` and `source_record_ref`.
2. THE Ghost_Checker SHALL make `source_record_ref` point at the stored bytes it used and their SHA-256: the API response for NPPES signals, the Deactivation File version and row for the deactivation signal, and the taxonomy classes and specialty synonyms versions for the specialty signal.
3. THE sum of `points` over the reasons with status `fired` SHALL equal the soft signal total that the score in 02:8.2 and 02:8.3 is computed from.
4. THE Ghost_Checker SHALL list in each result every source version it used.
5. THE Ghost_Checker SHALL NOT put patient identity or insurance member ids in any result, reason or log line; a listing describes a provider, and the check stores nothing about who asked.

### Requirement 10: Reproducible results

**User story:** As a researcher, I want to rerun a check months later and get the same answer from the same records, so that a published finding can be audited.

#### Acceptance criteria

1. WHEN the same listing is checked with the same stored source versions and the same check time, THE Ghost_Checker SHALL return a byte-identical result in canonical JSON (RFC 8785).
2. THE Check_Coordinator SHALL be the only component in this spec that appends to the evidence chain, with one line for each stored NPPES response, Deactivation File and result, and the NPPES_Client, Deactivation_Index, NPI_Resolver and Scorer SHALL return references and SHA-256 values to it instead.
3. THE result SHALL carry the scorer version, the taxonomy classes version, the specialty synonyms version and the credential list version.

### Requirement 11: Degrade without guessing

**User story:** As a patient, I want a check that could not finish to say so, so that a failed lookup never becomes an accusation against a real provider.

#### Acceptance criteria

1. IF any lookup a hard signal needs failed, THEN THE Ghost_Checker SHALL report that signal as not checked with the error class, and the label SHALL be `GHOST` only if another hard signal fired.
2. THE Ghost_Checker SHALL finish a check that makes live requests within 30 seconds of the check time, the budget starting only after the Deactivation load of 02:11.4 has finished, and IF the budget runs out, THEN THE Ghost_Checker SHALL return the signals it has with the rest not checked, and label `UNKNOWN` unless a hard signal fired. (Rewritten in revision 5: the Deactivation load is no longer counted against the budget.)
3. IF a `Retry-After` is longer than the time left in the budget, THEN THE NPPES_Client SHALL not wait, and the lookup SHALL end as not checked with the value recorded. A check that uses only stored responses SHALL finish in under 1 second, measured from the check time; the rule covers the check itself, and the Deactivation load is preparation, as in 02:11.2, not counted toward that second and recorded as `deactivation_load_ms`. (Rewritten in revision 6.)
4. WHEN a Deactivation File is given, THE Check_Coordinator SHALL load it before taking the check time and starting the budget, SHALL store the file and build its index at most once per file SHA-256, SHALL record as the file's `fetched_at` the time of the load that first stored it, and SHALL record the load's duration in milliseconds as `deactivation_load_ms` in `run.json`. (Added in revision 5.)

### Requirement 12: Run one check from the command line

**User story:** As a judge, I want to check one listing with one command and no AWS account, so that I can see the score and its reasons myself.

#### Acceptance criteria

1. THE Check_CLI SHALL provide `unghost check --listing <file.json> [--deactivation-file <path>] [--out <dir>] [--json]`, running the same code paths as the library function against a local directory with the storage layout of spec 01.
2. THE Check_CLI SHALL print a plain sentence of the form "Ghost Score {score} ({label}). {reason count} reasons; see below." followed by one line per reason, and SHALL print the result as JSON when `--json` is given.
3. THE Check_CLI SHALL exit with code 0 when a check returns a result, whatever its label, with code 1 when it fails, and with code 2 when arguments are invalid.
4. WHEN a check builds a Deactivation File index rather than reading a stored one, THE Check_CLI SHALL print to stderr one line saying how many seconds building the index took. (Added in revision 5.)

### Requirement 13: Run a check offline on the demo listings

**User story:** As a judge with no network and no AWS account, I want to run `unghost check` on committed demo listings and see real output, with every label shown at least once, so that I can see how the check works without trusting a screenshot. (Added in revision 7.)

#### Acceptance criteria

1. WHERE `--replay <dir>` is given to `unghost check`, THE Check_CLI SHALL pass to the check, through the `transport` argument it already injects, a Replay_Transport that answers each NPPES request with the recorded reply the replay manifest in `<dir>` names for that exact request URL, in place of the safe transport of 02:2.1, and SHALL construct no network transport.
2. WHILE in replay mode, THE Check_CLI and every component it calls (including the Deactivation load, the evidence writer and the anchor publish) SHALL open no network connection and SHALL resolve no host name, so that a replay run gives the same exit code and output with the network disabled as with it enabled.
3. IF a request URL has no recorded reply in the replay manifest, THEN THE Replay_Transport SHALL return, within that request and without waiting, a failure with error class `NOT_RECORDED` that the retry policy of 02:2.2 treats as not transient, so that the request is attempted once, the lookup ends as failed by 02:2.4 or the search as failed by 02:5.8, and no request reaches the network.
4. WHILE in replay mode, THE NPPES_Client SHALL store each recorded reply under `--out` content-addressed by its SHA-256, exactly as a live response body is stored by 02:2.5, so that every reason cites the recorded bytes by 02:9.2 and THE Check_Coordinator appends their evidence lines by 02:10.2.
5. WHILE in replay mode, THE NPPES_Client SHALL take every reply from the replay directory and SHALL reuse no response stored by an earlier check, because the 24 hour reuse of 02:2.3 governs responses from the NPPES host; 02:13.23 keeps a live check from reading a reply stored in replay mode.
6. WHILE in replay mode, THE NPPES_Client SHALL start each replayed request without the 1 second spacing of 02:2.3, because a replayed request reaches no host.
7. WHILE in replay mode, THE Ghost_Checker SHALL take the replay manifest's `as_of` as the check time, and SHALL record `as_of` as `checked_at`, as the `fetched_at` of every recorded reply, and as the time of the load that first stores a Deactivation File for 02:11.4, so that the Deactivation File source version in a replay result always has `fetched_at` equal to `as_of`; `deactivation_load_ms`, the stderr line of 02:12.4 and the times on evidence chain lines and log lines SHALL stay the measured times of the run.
8. WHILE in replay mode, THE Ghost_Checker SHALL put in the result a `replay` object holding `recorded: true`, the SHA-256 of the replay manifest and `as_of`, and SHALL add to `notes` the sentence "These NPPES replies are recorded synthetic data, checked as of {as_of in the form Nov 9, 2026}; no network was used.", so that no replay result can be mistaken for a live check.
9. WHEN `--replay` is not given, THE Check_CLI SHALL run the check exactly as requirements 1 to 12 state, with the system clock and the safe transport, except for the refusal of 02:13.23 and except that THE Check_CLI SHALL write the run-kind marker `run-kind.json` with kind `live` under `--out` (see 02:13.23), and the result SHALL carry no `replay` object.
10. WHILE in replay mode, THE Ghost_Checker SHALL use only the committed specialty synonyms and the synthetic taxonomy classes the replay manifest names, SHALL read no file from `docs/sources/nucc/` (neither the taxonomy classes nor any synonyms file built from NUCC), and SHALL download nothing, so that `versions.classes` and `versions.synonyms` are the same whether or not `docs/sources/nucc/` holds built files; IF `--nucc-dir` is given together with `--replay`, THEN THE Check_CLI SHALL exit with code 2, run no check, and print a message saying the two options cannot be combined.
11. THE synthetic taxonomy classes SHALL hold only codes that begin with the letters `SYN`, which no NUCC code does (every NUCC 26.1 code begins with a digit), and THE Ghost_Checker SHALL report their version in `versions.classes` with the prefix `synthetic/`, so that a result never cites a synthetic file as a NUCC version; IF the synthetic taxonomy classes file holds any code that does not begin with `SYN`, THEN THE Check_CLI SHALL exit with code 2 and run no check, as in 02:13.12.
12. IF the replay directory does not exist or has no replay manifest, or the replay manifest is not valid JSON, lacks any field the glossary lists for it, has an `as_of` that is not a UTC ISO 8601 date and time, lists the same request URL more than once, has a request URL whose `number=` value is an NPI that begins with 1 or 2, names a file that does not exist or resolves outside the replay directory, names a file whose bytes do not match the SHA-256 recorded for it, or names in `classes.file` a classes file that is missing, whose bytes do not match `classes.sha256`, or that holds a code that does not begin with `SYN`, THEN THE Check_CLI SHALL exit with code 2, run no check, write nothing under `--out`, and print what was wrong and which manifest entry it was, so that replay mode runs on synthetic data only.
13. THE demo set SHALL be committed under `fixtures/check-demo/`, with the word `synthetic` in every file name, and every file other than a sidecar SHALL have a `.source.json` sidecar beside it holding `synthetic: true`, the file's SHA-256 as `source_sha256`, `created_at` equal to the replay manifest's `as_of`, the repository path of the Demo_Generator, and `source_url` as `null` with the reason "synthetic, generated, no source"; THE fixture validator `scripts/kiro/fixture_check.py` SHALL accept this synthetic sidecar form only for files under `fixtures/check-demo/`, and IF a sidecar anywhere else has `source_url` as `null`, THEN THE fixture validator SHALL report it as a fixture error.
14. THE Demo_Generator SHALL be committed under `scripts/`, SHALL write every file of the demo set and its sidecar while opening no network connection, and SHALL set every time value it writes itself (the replay manifest's `as_of`, the demo manifest's `as_of` and each sidecar's `created_at`) equal to the fixed `as_of` constant; the times that openpyxl stamps into the Deactivation workbook properties and that zipfile stamps into the zip entries are not part of the demo set's content, carry no meaning and are not tested; THE Demo_Generator SHALL be run once and its output committed, THE demo set tests SHALL check the content of the committed files by 02:13.15 to 02:13.18 rather than byte equality with a rerun of the Demo_Generator, and THE fixture validator `scripts/kiro/fixture_check.py` SHALL validate the demo set and its sidecars, including the synthetic sidecar form of 02:13.13.
15. EVERY NPI in the demo set (in listings, recorded replies, request URLs of the replay manifest and the Deactivation File) SHALL be a synthetic NPI, and THE demo set tests SHALL fail on any NPI that fails the check digit or begins with 1 or 2.
16. THE demo set tests SHALL walk recursively every field of every demo listing and every recorded reply, including `basic` and every entry of `addresses`, `other_names`, `identifiers`, `taxonomies` and, where present, `endpoints`, and SHALL fail on any name, address, phone, fax, other-name or identifier field that breaks one of these rules: every field named `last_name` or ending in `_last_name` (in `basic` and in every `other_names` entry) contains the word `Synthetic`, and a listing `name` contains `Synthetic` in the last name it splits into by 02:5.7, so that every person name, with its first, middle and other names, has a synthetic last name; every `organization_name` field contains the word `Synthetic`; every `address_1` and `address_2` field and every listing `address` contains the word `Synthetic`; every `telephone_number` and `fax_number` field and every listing `phone` is 10 digits after punctuation is removed, with the last 7 digits in the fictional range 555-0100 to 555-0199; and every identifier value (each `identifier` in `identifiers`, each `license` in `taxonomies`, each `endpoint` in `endpoints`, each `number` and each listing `npi`) contains `SYN` or is a synthetic NPI. This keeps every real provider's name, address, phone and identifier out of the repository.
17. EVERY recorded reply SHALL have the NPPES API v2.1 response shape (`result_count` and `results[]`, each result with `number`, `basic`, `addresses` and `taxonomies`), every taxonomy code in a recorded reply SHALL be listed in the synthetic taxonomy classes, and THE Deactivation File of the demo set SHALL have the layout recorded in `docs/sources/nppes-verified.md` (a zip with one `.xlsx` entry, one worksheet, the title row, the header `NPI`, `NPPES Deactivation Date`, text cells, dates `MM/DD/YYYY`) with its earliest deactivation date on or before Dec 31, 2005, so that 02:4.1 applies and 02:4.3 does not.
18. THE demo set SHALL hold at least one demo listing for each of these outcomes, each checked by its demo command: `GHOST` with "NPI deactivated" fired, showing its deactivation date, and no other hard signal fired; `GHOST` with "no such provider" fired and no other hard signal fired; `GHOST` with "specialty mismatch" fired and no other hard signal fired; `LIKELY_GHOST`; `RECORDS_MATCH`; and `UNKNOWN` with exactly two candidates found by name, both listed and neither chosen (02:5.6).
19. THE demo manifest SHALL state, for each demo listing, the one command that checks it, its expected label and its expected score, and every command SHALL be a single line that runs unchanged in PowerShell, bash and zsh, giving `--replay`, the demo Deactivation File where the outcome needs it, and an `--out` directory other than the default `out`.
20. WHEN a documented demo command is run from the repository root after `uv sync` has installed the dependencies, with the network disabled, THE Check_CLI SHALL exit with code 0 and print as its first stdout line the sentence of 02:12.2 with the label and score the demo manifest states for that listing; the README SHALL list the same commands, character for character, as the demo manifest.
21. WHEN a demo command is run with the `--json` option added, THE Check_CLI SHALL print to stdout the same bytes on every run, whatever the system date and time zone, whether or not `docs/sources/nucc/` holds built files, and whether its `--out` directory does not exist, is empty, or holds only what earlier runs with the same replay manifest wrote there.
22. WHILE in replay mode, THE Check_CLI SHALL run with no AWS account, no AWS credentials and no environment variable set by the user.
23. IF the `--out` directory holds a stored NPPES response, Deactivation File or Deactivation File index that was written by a run of a different kind (a run without `--replay` when `--replay` is given, a run with any `--replay` when it is not, or a replay run whose replay manifest has a different SHA-256), THEN THE Check_CLI SHALL exit with code 2, run no check, change nothing under `--out`, and print a message saying that live and replay results cannot share an `--out` directory and naming a new empty directory as the fix, so that the stored-version rule of 02:11.4 never puts a live fetch time into a replay result or `as_of` into a live one.
24. THE demo set SHALL hold, for each of the two candidates of the `unknown-two-candidates` listing (3000000067 and 3000000075), a recorded reply to the lookup by number, and THE demo manifest's entry for that listing SHALL list under `picks`, for each candidate, the NPI, the listing file that holds the listing with that `npi`, the one command that checks it (with the demo Deactivation File, as a pasted listing is checked), its expected label and its expected score; the pick of 3000000067 SHALL give `RECORDS_MATCH` and the pick of 3000000075 SHALL give another label, and the six demo commands of 02:13.18 SHALL keep their labels and scores. (Added in revision 8.)
