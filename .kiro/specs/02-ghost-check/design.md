# Design: 02 ghost-check

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Nov 15, 2026 | First draft, for requirements revision 2. 15 properties, P2.1 to P2.15. Approved Nov 15, 2026 with the changes in revision 2 |
| 2 | Nov 15, 2026 | NUCC data built locally and never committed (AMA copyright); taxonomy text for users from the NPPES response; attribution line. Classifier rule: `163W00000X` is `unclear`. Specialty synonyms seeded, bare "therapist" and "counselor" are `no`. At least 1 second between NPPES requests (02:2.3, requirements revision 3). P2.9 now runs on generated code sets, with one integration example over the real file; P2.15 adds the request spacing. No property renumbered. Approved Nov 15, 2026 |
| 3 | Nov 15, 2026 | For requirements revision 4: an NPI that fails the check digit is resolved by name, with a note and no points (registry table, error table, settled table, `notes` in the result). P2.1 rewritten to cover the whole check; P2.3 no longer has a failed-check-digit row. `--nucc-dir` defaults to the repository root's `docs/sources/nucc`, and the missing-files reason names the absolute path. The no-claim specialty sentence. Task 8 rewritten with the chosen directory. No property added or renumbered. Approved Nov 15, 2026, with the review answers recorded in task 7.3 (a note for every unusable listed NPI; the typing error comparison), added in task 7.3 under "Notes" below. Also in task 7.3: the repository root is the nearest folder holding both `pyproject.toml` and `docs/sources`, because `services/pipeline` has its own `pyproject.toml` |
| 4 | Nov 16, 2026 | For requirements revision 5, from the live check in task 8. The Check_Coordinator loads the Deactivation File before taking the check time and starting the budget (02:11.2, 02:11.4); `deactivation_load_ms` in `run.json`; the source version recorded when a file is first stored is reused by later loads, so P2.14 still holds; a stderr line from the CLI when the index is built (02:12.4). Unresolved listings compute the listing-only signals and give the resolution reason only to the record signals (02:5.6, 02:5.8). Specialty split into parts and four clinical counseling synonyms (02:6.1, 02:6.5, 02:6.6). New property P2.16 (specialty split). P2.8 reworded from "no synonym" to "not on the list", because 02:6.1 now includes parts; its law is unchanged. P2.15 notes that the budget starts after the Deactivation load. P2.1 and P2.13 unchanged: both still hold as written, since a listing whose NPI fails the check digit and the same listing without the NPI take the same unresolved path, and every listing-only reason in an unresolved result cites the stored listing. Approved Nov 16, 2026 |
| 5 | Nov 16, 2026 | For requirements revision 6: the 02:11.3 example in "Not property tested" counts only the check itself, the whole call less `deactivation_load_ms` from `run.json`, timed with a clock that keeps fixed dates and reports real elapsed time. No property added, changed or renumbered. Approved Nov 16, 2026 by the user's reviewer |

## Overview

One listing in, one result out: a Ghost Score from 0 to 100, a label (`GHOST`, `LIKELY_GHOST`, `RECORDS_MATCH` or `UNKNOWN`) and one cited reason per rubric signal. The check reads three sources: the NPPES API v2.1, the NPPES Monthly NPI Deactivation File and the NUCC 26.1 taxonomy classes. Facts about them are in `docs/sources/nppes-verified.md`.

Everything runs locally through `unghost check`, against the local blob store and evidence chain from spec 01. Pure functions do the normalizing, name matching, signal decisions and scoring. I/O sits behind the injected blob store, transport and clock from spec 01, so property tests never touch the network or the system clock.

Real scale: one check makes at most one NPPES lookup by number, or at most 8 name queries when there is no NPI. The Deactivation File has about 360,000 rows and is read once per version into a sorted index.

## Architecture

```mermaid
flowchart TD
  L[Listing JSON] --> CC[Check_Coordinator]
  CC --> N[normalize_listing]
  N -->|valid NPI| C[NPPES_Client.lookup]
  N -->|no NPI| R[NPI_Resolver]
  R --> C
  CC --> D[Deactivation_Index]
  C --> S[signals: registry, specialty, soft]
  D --> S
  S --> SC[Scorer]
  SC --> RES[CheckResult]
  CC --> E[(evidence chain, spec 01)]
  C --> B[(blob store: raw/nppes)]
  D --> B
  RES --> B
```

- The Check_Coordinator owns the check: it loads the Deactivation File first, then takes the check time and starts the 30 second budget, calls the components, stores the result and appends every evidence line (data-rules.md: only coordinators append).

### Order of a check (revision 4)

Task 8 measured 46 to 98 seconds for the first check into a new `--out` directory: `run_check` started the budget before `load_deactivation()`, building the index of 360,673 rows with `openpyxl` used the whole 30 seconds, and no NPPES request was sent. The order is now:

1. **Preparation, outside the budget.** When a Deactivation File is given, `load_deactivation()` runs first. It stores the file and builds its index at most once per file SHA-256, as before; a later load reads the stored index. The coordinator measures the load on the injected clock's monotonic time and keeps it as `deactivation_load_ms` (an integer, rounded down; `null` when no file was given). `index_built` is true when this load built the index rather than reading a stored one.
2. **The check.** Only then the coordinator takes the check time (`checked_at`) and starts `Budget(clock, 30)`. Normalizing, the NPPES lookup or name resolution, the signals, the score and storage all run inside the budget.

`fetched_at` of the Deactivation File's source version is the load time of the load that first stored it. The source version is stored next to the index (`sources/nppes/deactivation/version=<sha256>/index.json` gains `source_version`), and every later load returns the stored one, so the same file always gives the same source version and P2.14 holds across runs. The file's age in days (02:3.5) is still measured at the check time.

`run.json` gains `deactivation_load_ms` and `deactivation_index_built`. Neither is in the result, so the result bytes do not depend on how fast the machine is. When `deactivation_index_built` is true the CLI prints one line to stderr, of the form "Built the Deactivation File index in {seconds} seconds; later checks read the stored index." with seconds to one decimal place (02:12.4). Nothing is printed when the stored index was read.
- Signals and the Scorer are pure. They see the normalized listing, the lookup outcome, the deactivation entry, the versioned lists and the check time, never the network.

## Components and interfaces

Python package `unghost.check` under `services/pipeline/src/unghost/check/`.

| Component | Module | Pure | Responsibility |
|---|---|---|---|
| Listing | `check/listing.py` | yes | `normalize_listing(raw) -> Listing`: fields, nulls with reasons, NPI check digit, USPS state, phone digits, address key |
| Names | `check/names.py` | yes | `split_name(text, credentials) -> list[NameSplit]`, `name_matches(listed, record) -> bool`, `jaro_winkler(a, b)` |
| Taxonomy | `check/taxonomy.py` | yes | Loads the taxonomy classes and specialty synonyms; `claims_mental_health(specialty) -> bool or None`; `code_class(code)` |
| Deactivation_Index | `check/deactivation.py` | parse pure | Reads the Deactivation File with the spec 01 archive checks, builds and stores a sorted index per file version, answers `lookup(npi) -> date or None` |
| NPPES_Client | `check/nppes.py` | no | `lookup(npi)` and `search(query)` through `SafeTransport`, retry policy, budget, 24 hour reuse, stores each body content-addressed |
| NPI_Resolver | `check/resolve.py` | planning pure | Plans name queries, narrows full pages, deduplicates by NPI, returns one NPI or the candidates |
| Signals | `check/signals.py` | yes | Every rubric signal as a `Reason`, from the decision tables below |
| Scorer | `check/score.py` | yes | `score(reasons) -> (score, label)`; versioned (`SCORER_VERSION`) |
| Check_Coordinator | `check/coordinator.py` | no | Budget, calls, result storage, evidence lines, anchor |
| Check_CLI | `cli/main.py`, command `check` | no | Arguments, printing, exit codes |

The import-linter contract from spec 01 already allows only `unghost.*.coordinator` to import the evidence writer, so `check/coordinator.py` is covered without a change.

Versioned data shipped with the scorer, in `services/pipeline/src/unghost/check/data/`:

| File | Content | Version recorded in the result |
|---|---|---|
| `specialty-synonyms.csv` | `normalized_text,claims_mental_health` (`yes` or `no`): our own directory terms | `synonyms_version` |
| `credentials.txt` | one credential or suffix per line | `credentials_version` |
| `address-abbreviations.csv` | `word,abbreviation`: USPS street suffixes and directionals (unit designators are a list in `check/address.py`) | `address_abbreviations` |

Each version string is the SHA-256 of the file's bytes, first 12 hex characters, so a changed list cannot keep an old version.

### NUCC data is built locally, never committed (revision 2)

The NUCC code set is copyright American Medical Association on behalf of the NUCC. Its written terms forbid changes and derivative works and limit distribution to the US, so the CSV and anything derived from it stay out of git (`.gitignore`). `scripts/nucc_classes.py`:

1. Downloads `https://www.nucc.org/images/stories/CSV/nucc_taxonomy_261.csv` to `docs/sources/nucc/` (or uses the copy already there) and refuses to continue unless its SHA-256 equals the value in `docs/sources/nppes-verified.md`.
2. Writes `docs/sources/nucc/taxonomy-classes-26.1.csv` (`code,class,rule`) by the ordered rules in the script. The rules are code: a class change is a rule change in the script, reviewed like any other code, never a hand edit of the output. Its SHA-256 is recorded in `nppes-verified.md`, and the script refuses to finish if the output differs from it.
3. Writes `docs/sources/nucc/specialty-synonyms-nucc-26.1.csv`: the normalized display names of the `mental_health` codes, each `yes`, except the excluded bare terms (`therapist`, `counselor`, `counsellor`). It is derived from the code set, so it is gitignored too.

At run time `check/taxonomy.py` loads the classes file and the NUCC-derived synonyms from `<repository root>/docs/sources/nucc/` (or `--nucc-dir`, resolved to an absolute path). The repository root is the nearest folder above the module's own file that holds both `pyproject.toml` and `docs/sources` (`services/pipeline` holds its own `pyproject.toml`, so `pyproject.toml` alone would stop there), so the default does not depend on the working directory (revision 3). An installed package outside a checkout falls back to the working directory. When the files are missing, the specialty signal is `not_checked` with the reason "NUCC taxonomy classes not built in <absolute path>; run python scripts/nucc_classes.py"; the check does not fail. `classes_version` is `nucc-26.1/<first 12 hex of the classes file SHA-256>`.

Taxonomy text shown to users (in reason details) comes from the `desc` field of the NPPES API response, never from our copy of the code set. The README and the methodology page carry: "Uses the Health Care Provider Taxonomy code set, copyright American Medical Association on behalf of the NUCC. Not endorsed by the AMA or the NUCC."

### Settled while building tasks 1 to 7 (revision 2)

| Topic | Decision |
|---|---|
| Malformed NPI | An NPI that is not 10 ASCII digits (or not text) is `null` with `NOT_TEN_DIGITS` or `NOT_TEXT`, and a 10-digit NPI that fails the check digit is `null` with `NPI_CHECK_DIGIT` (revision 3, 02:1.3). In all three cases nothing is sent for that NPI and the listing is resolved by name. A failed check digit adds a note to the result, "The NPI shown fails the NPI check digit, so we searched by name.", adds no points and fires no signal |
| Credentials | Removed from the end of the name, and a leading "Dr", only while more than two words remain, so a surname such as "Do" survives. "Jane Smith, LCSW" is not read as "Last, First" because only credentials follow the comma |
| Name text | Letters and digits of every script are kept (a first name "Øster" has the initial "ø"); accents are dropped, case folded |
| Two-word given names | "Ana-María Lee" also tries the surname "María Lee"; generous by design, so a record whose surname is "María" matches |
| `accepting_old_record` | `not_applicable` when the listing does not say "accepting" (it is about a listing that claims to accept new patients) |
| Deactivation File | Parsed before it is stored, so a rejected file is never stored (as in spec 01). The given URL or `file:<name>` is its source URL; `fetched_at` is the time of the load that first stored it, reused by later loads (revision 4, was the check time) |
| Stored check files | `checks/<check_id>/listing.json` (the normalized listing only, so nothing outside the listing schema is kept), `checks/<check_id>/result-<first 12 hex of its SHA-256>.json`, and `checks/<check_id>/run.json` (evidence sequence numbers, `anchor_seq`, `anchor_error`, and from revision 4 `deactivation_load_ms` and `deactivation_index_built`). `check_id` is the first 16 hex of the SHA-256 of the canonical normalized listing and check time |
| CLI exit codes | 2 for invalid arguments, including a listing or Deactivation File that cannot be read; 1 when the check fails or the Deactivation File given was rejected (the result is still printed) |
| Request spacing | Kept per clock object, process-wide, under one lock for the NPPES host |
| `--nucc-dir` default (revision 3) | `<repository root>/docs/sources/nucc`, the root found from the module's own path (the nearest folder above it holding `pyproject.toml` and `docs/sources`); the not_checked reason names the absolute path looked in |
| Notes (revision 3, review of Nov 15, 2026) | `notes` is its own ordered field. Every listed NPI that cannot be used gets a note: `NPI_CHECK_DIGIT` "The NPI shown fails the NPI check digit, so we searched by name.", `NOT_TEN_DIGITS` "The NPI shown is not a 10-digit NPI, so we searched by name.", `NOT_TEXT` "The NPI shown is not written as text, so we searched by name." A blank or absent NPI gets none. Then, when the NPI failed the check digit and name resolution found exactly one NPI, the two are compared: exactly one digit different gives "The NPI found by name differs from the one shown in one digit, which looks like a typing error."; exactly two adjacent different digits swapped gives "The NPI found by name differs from the one shown by two swapped adjacent digits, which looks like a typing error."; anything else gives no note. The comparison is symmetric, adds no points and changes no signal (`npi_note` and `npi_typing_note` in `check/listing.py`) |
| No mental health claim (revision 3) | The specialty reason is `not_applicable` with "The listed specialty is not a mental health specialty, so it was not compared with the record."; the label is `UNKNOWN` at best, by design |
| Check digit (revision 3) | See "Malformed NPI": resolved by name, a note in `notes`, no points, no signal |
| Unresolved reasons (revision 4) | See "Reasons when no NPI is resolved" under Algorithms: the listing-only signals are computed; the record signals carry the resolution reason |
| Deactivation load (revision 4) | Before the check time and the budget; see "Order of a check" |

### Specialty synonyms (revision 2)

The committed list holds our own directory terms, each `yes`: psychiatrist, psychiatry, psychologist, psychotherapist, mental health counselor, LCSW, LPC, LMFT, PMHNP, behavioral health, mental health, substance use, addiction, and from revision 4 (02:6.5, the task 8 listing) clinical counseling, clinical counselor, professional clinical counselor, licensed professional clinical counselor. It never holds a bare "therapist" or "counselor": those are listed as `no`, because a physical therapist listed as "therapist" makes no mental health claim. The effective list is the committed list plus the NUCC-derived names; on a conflict the committed entry wins. Spec 04 reports the share of listings whose specialty came back `not_checked` and adds real directory values from there, each addition recorded in the file's history.

## Configuration

| Key | Value | Source |
|---|---|---|
| `nppes_api` | `https://npiregistry.cms.hhs.gov/api/?version=2.1` | API page |
| `page_limit` | 200 | API page: at most 200 per request |
| `max_skip` | 1,000 | API page; pages past it repeat (community measurements, Sep 2026) |
| `max_name_queries` | 8 | this design: 2 splits times up to 4 narrowing steps |
| `deactivation_page` | `https://download.cms.gov/nppes/NPI_Files.html` | `nppes-verified.md` |
| Deactivation File limits | archive 20 MB, workbook 100 MB expanded, 2,000,000 rows, 5 columns | about 7 times the Nov 9, 2026 file (2.7 MB zip, 5.7 MB workbook, 360,673 rows, 2 columns) |
| `cumulative_floor` | 2005-12-31 | 02:4.3; NPPES began issuing NPIs on May 23, 2005 |
| `check_budget_s` | 30 | 02:11.2 |
| `cache_ttl_s` | 86,400 | 02:2.3, data-rules.md |
| `min_request_interval_s` | 1.0 | 02:2.3 (revision 3) |
| Soft points | address 25, phone 10, stale 15, many addresses 20, accepting with an old record 10, name 15 | rubric, `ideas.md` 1.6 |
| `stale_days` | 90 | 02:7.3, No Surprises Act window |
| `old_record_days` | 1,096 (3 years) | 02:7.6 |
| `jaro_winkler_min` | 0.90, prefix scale 0.1, prefix up to 4 characters | 02:7.4 |

## Data models

All identifiers are strings. Timestamps are UTC ISO 8601 with `Z`.

```python
class Field(TypedDict):
    raw: str | None
    value: str | None          # normalized; None when absent or unreadable
    reason: str | None         # why value is None, e.g. "missing", "NPI_CHECK_DIGIT", "NOT_A_USPS_CODE"

class Listing(TypedDict):
    name: Field; specialty: Field; address: Field; phone: Field; state: Field
    npi: Field; last_updated_on: Field; accepting: Field
    address_key: str | None    # the normalized form compared in 02:7.1
    phone_digits: str | None   # 10 digits

class RecordRef(TypedDict):
    key: str                   # blob store key of the bytes used
    sha256: str
    locator: str | None        # e.g. "results[0].taxonomies[1]" or "row 1234"

Status = Literal["fired", "clear", "not_checked", "not_applicable"]

class Reason(TypedDict):
    signal: str                # see the signal table below
    kind: Literal["hard", "soft"]
    status: Status
    points: int                # soft points when fired, else 0; hard signals carry 0
    source: str                # "nppes-api", "nppes-deactivation", "nucc-taxonomy", "listing"
    source_record_ref: list[RecordRef]   # empty only when status is not_checked or not_applicable for want of a record
    detail: str                # one plain sentence, US English, no em dashes

class CheckResult(TypedDict):
    check_id: str
    checked_at: str
    listing: Listing
    npi: str | None
    npi_source: Literal["listed", "resolved", "none"]
    resolution: dict | None    # queries sent, candidate count, up to 10 candidates {npi, name}
    score: int                 # 0 to 100
    label: Literal["GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"]
    reasons: list[Reason]      # one per signal, in the signal table's order
    source_versions: list[SourceVersion]
    versions: dict             # scorer, classes, synonyms, credentials
    budget_exhausted: bool
    notes: list[str]           # plain sentences that add no points: the unusable-NPI note, then the typing error note (revision 3, see "Notes")
```

Signals, in result order:

| `signal` | Kind | Points | Decided by |
|---|---|---|---|
| `npi_deactivated` | hard | 0 | registry table |
| `no_such_provider` | hard | 0 | registry table |
| `specialty_mismatch` | hard | 0 | specialty table |
| `licence_expired` | hard | 0 | always `not_checked` ("state licence data is outside spec 02") |
| `address_mismatch` | soft | 25 | 02:7.1 |
| `phone_mismatch` | soft | 10 | 02:7.2 |
| `listing_stale` | soft | 15 | 02:7.3 |
| `many_addresses` | soft | 20 | always `not_checked` ("computed over an issuer's listings in spec 05") |
| `accepting_old_record` | soft | 10 | 02:7.6 |
| `name_mismatch` | soft | 15 | 02:7.4 |

### Storage layout

Added to the spec 01 layout, same rules (write-once except pointers):

```
raw/nppes/api/<sha256(request url)>/<body_sha256>.json     every API body as received
raw/nppes/deactivation/<sha256>.zip                         every Deactivation File as received
sources/nppes/deactivation/version=<sha256>/index.json      sorted [[npi, yyyy-mm-dd, row], ...] plus row count, date range and (revision 4) source_version
sources/nppes/api-cache/<sha256(request url)>.json          pointer {body_key, body_sha256, fetched_at}, put_if_match
checks/<check_id>/result.json                               the canonical CheckResult
```

Evidence lines, appended by the Check_Coordinator: `nppes-response` for each new API body, `deactivation-file` for each new file version, `ghost-check` for each result. A check that appended ends with `publish_anchor()` as in spec 01 (01:11.9); a failed publish is reported as `anchor_error` in the result's run record, not in the result.

## Algorithms

### NPI check digit (02:1.2)

Prefix `80840` to the first 9 digits, apply the Luhn algorithm (double every second digit from the right, starting with the rightmost of the 14), and the check digit is `(10 - sum mod 10) mod 10`. It must equal the 10th digit. Luhn catches every single-digit error and most adjacent swaps. An NPI that fails it was not issued as written, but it is most likely a mistyped real NPI, so it is evidence of a typing error, not of a missing provider (revision 3): the listing is resolved by name.

### Registry signals (02:2.4, 02:3, 02:4, 02:11.1)

Inputs: the check-digit result, the lookup outcome (`active` with a record, `empty` with the stored empty body, `failed` with an error class), the Deactivation_Index state (`not_loaded`, `not_cumulative`, or loaded) and the entry for the NPI (a date or none).

An NPI that fails the check digit is not an input to this table (revision 3, 02:1.3): it is `null`, never sent, and the listing goes through name resolution like a listing with no NPI. A resolved listing enters the table as "passes, active" with the record from the search; an unresolved one takes the last row.

| Check digit | Lookup | Index | Entry | `npi_deactivated` | `no_such_provider` |
|---|---|---|---|---|---|
| passes | active | any | any | clear (cites the API record, and the row when present: 02:3.6) | clear |
| passes | empty | loaded | date | fired, with the date and row | clear |
| passes | empty | loaded | none | clear | fired (cites the empty body and the file version) |
| passes | empty | not_cumulative | date | fired | not_checked ("the Deactivation File does not reach back to 2005") |
| passes | empty | not_cumulative | none | clear | not_checked (same reason) |
| passes | empty | not_loaded | none | not_checked | not_checked |
| passes | failed | any | any | not_checked (error class) | not_checked (error class) |
| no valid NPI (none, malformed or failing the check digit) and not resolved | none | any | any | not_checked (the resolution reason, 02:5.8) | not_checked (the resolution reason, 02:5.8) |

"Active" means the API returned a record for the number; NPPES returns nothing for a deactivated NPI. A record with a deactivation entry is the reactivated case, and the live record wins.

### Deactivation_Index (02:3.1, 02:3.5, 02:4.3)

Read the zip with `extract_workbook` and `check_workbook` from spec 01, with the limits above. Read the first worksheet with `openpyxl` in `read_only` mode. The header is the first row whose cells, trimmed and case-folded, are `npi` and `nppes deactivation date`; rows above it (the title row) are ignored. Each data row must have a 10-digit text NPI and a `MM/DD/YYYY` date; any other row stops the load with the row number, so a format change never gives a silently wrong index. A repeated NPI keeps its latest date and is counted. The index is stored once per file SHA-256; later checks read the stored index (about 360,000 entries, a sorted list searched with `bisect`). `cumulative` is true when the earliest date is on or before `cumulative_floor`.

### NPPES lookups, retries and the budget (02:2, 02:11)

`deadline = start + 30 s` on the injected clock's monotonic time. `lookup(npi)`:

1. If the cache pointer for the request URL is younger than 24 hours at check time, use its stored body; no request.
2. Otherwise fetch through `SafeTransport` with `run_with_retries` from `common/retry.py`. The judge function treats a `Retry-After` longer than `deadline - now` as a stop: the lookup ends `failed` with error class `BUDGET` and the value recorded (02:11.3). Before each attempt, an attempt that cannot start before the deadline ends the same way. Transport timeouts are `min(configured, deadline - now)`.
3. A body that is not JSON with an integer `result_count` and a `results` list is `failed` with error class `UNEXPECTED_RESPONSE`, and is still stored, so the reason can cite it.
4. A new body is stored at `raw/nppes/api/...`; the pointer moves with `put_if_match`. One request at a time: the client holds a process-wide lock per host, and waits on the injected clock until at least 1 second has passed since the previous request started (02:2.3). Waiting counts against the budget.

### Name split and resolution (02:5)

`split_name`: normalize to NFKC, then strip accents for comparison (keeping the raw text). With a comma, "Last, First Middle" gives last = text before the comma, first = first token after it. Without one, remove tokens on the credential list (case-insensitive, with or without periods), then first = first token and last = last token; with three or more tokens left, also produce first = first token, last = the last two tokens joined by a space. Each split becomes one query plan.

Query plan for one split, stopping at the first query whose page is not full (fewer than 200 results):

1. `first_name`, `last_name`, `state`, `limit=200`.
2. Add `taxonomy_description` from the listing's specialty when it matched a synonym.
3. Add `city` from the listing address, when present.
4. Add `postal_code` (5 digits), when present.

`skip` is always 0: the resolver narrows instead of paging, so it never sends `skip` above 1,000 and never meets repeated pages. If step 4, or the last step available, still returns 200 results, the split is `TOO_BROAD`. Candidates from both splits are pooled and deduplicated by NPI, then filtered by 02:5.1 (a `mental_health` or `unclear` code when the listing claims mental health). Exactly one remains: resolved. Otherwise the result is `UNKNOWN` with up to 10 candidates sorted by NPI and the total count; a `TOO_BROAD` split makes the reason say so.

### Reasons when no NPI is resolved (02:5.6, 02:5.8, revision 4)

In task 8, a failed name search gave all ten signals the same reason, "The NPPES search failed (...)", with source `nppes-api`, including three signals that never read the NPPES record. `_unresolved_reasons(why)` in `check/coordinator.py` becomes `unresolved_reasons(listing, listing_ref, why, check_time)` in `check/signals.py` (pure), which builds the reasons in the signal table's order:

| Signal | When no NPI is resolved |
|---|---|
| `listing_stale` | computed from the listing and the check time, as for a resolved listing; source `listing`, citing the stored listing |
| `licence_expired` | not_checked, "state licence data is outside spec 02", as always |
| `many_addresses` | not_checked, "computed over an issuer's listings in spec 05", as always |
| `npi_deactivated`, `no_such_provider`, `specialty_mismatch`, `address_mismatch`, `phone_mismatch`, `accepting_old_record`, `name_mismatch` | not_checked, source `nppes-api`, the resolution reason (`why`), no record reference |

The resolution reasons, one per resolution status, keep their current sentences: `none` (no candidate), `ambiguous`, `too_broad`, `failed` (with the error class) and `no_name`. The coordinator passes the status's sentence as `why`.

The label is unchanged in practice: only `listing_stale` can fire, for 15 points, below 50, and no hard signal can fire, so an unresolved listing is `UNKNOWN` with score 0 or 15.

### Name match (02:7.4)

Normalize both sides: NFKD, drop combining marks, case-fold, replace punctuation and hyphens with spaces, collapse spaces. Record names are the basic name and every `other_names` entry. The listed name matches when some record name has an equal last name (also comparing the listed last name with each token of a multi-token record last name, so "Garcia Lopez" matches "Lopez") and the first names are equal, or one is a single letter equal to the other's first letter, or one is a prefix of the other, or `jaro_winkler(first_a, first_b) >= 0.90`. Anything the split cannot read (no first or last token) is treated as a match, with the detail saying the name was not compared. `name_mismatch` fires only when no record name matches.

`jaro_winkler` is implemented in `names.py` (standard Jaro with a match window of `max(len) // 2 - 1`, Winkler prefix bonus of 0.1 per shared prefix character up to 4).

### Specialty (02:6)

`claims_mental_health(text)`: normalize (case-fold, collapse spaces, strip punctuation) and look the text up in the synonyms file. `yes` or `no` is the answer. With no entry for the whole text, the parts decide (revision 4, 02:6.6):

1. Split the text after case-folding and collapsing spaces but before punctuation is stripped, at " - " (a hyphen with a space on each side, so "Ana-María" or "Child-Adolescent" is not split), ";", "," and "/".
2. Trim each part, drop empty parts, and normalize each part as the whole text is normalized.
3. Look each part up. Any part `yes` gives `yes`; every part `no` gives `no`; otherwise (no part `yes` and at least one part with no entry) `None`.

A text with no separator has one part, the whole text, so it stays `None`. A whole-text entry always wins over the parts, so a synonym that itself contains a separator keeps its listed answer. In task 8 the listed specialty "Clinical Counseling - CANS Assessor" was `None`; with the split and the new synonym "clinical counseling" it is `yes`.

| Listing claims | Record codes | `specialty_mismatch` |
|---|---|---|
| `None` (not on the list, whole text or parts) | any | not_checked ("specialty text not recognized") |
| no | any | not_applicable ("The listed specialty is not a mental health specialty, so it was not compared with the record."). Such a listing cannot be `RECORDS_MATCH` and stays `UNKNOWN` at best: a records match says the record backs what a mental health listing claims (revision 3) |
| yes | at least one `mental_health` | clear |
| yes | no `mental_health`, at least one `unclear` or unknown code | not_checked, naming those codes |
| yes | all `not_mental_health` (and at least one code) | fired, citing every code and description |
| yes | no taxonomy on the record | not_checked ("the record lists no taxonomy") |

### Soft signals (02:7)

- Address key: upper-case, strip punctuation, replace USPS Publication 28 street suffixes and directionals with their abbreviations (a versioned table in `check/data/address-abbreviations.csv`), drop unit designators and their values (`STE`, `SUITE`, `UNIT`, `APT`, `#`, `FL`, `RM`), reduce ZIP+4 to ZIP5. The key is `street | city | state | zip5`. A match is equality with the key of any `LOCATION` address on the record. When the listing address cannot be split into street, city, state and ZIP, the signal is not_checked.
- Phone: digits only, a leading `1` dropped from 11 digits; anything but 10 digits is not_checked. Compared with every telephone number on the record's addresses.
- Stale: `check_date - last_updated_on > 90 days` fires; exactly 90 days is clear.
- Accepting with an old record: fires when `accepting == "accepting"` and `check_date - record.basic.last_updated > 1,096 days`; `null` accepting or a missing record date is not_checked.

### Score and label (02:8)

```
soft = sum(points of soft reasons with status fired)
hard = any hard reason with status fired
score = min(100, max(90, soft)) if hard else min(100, soft)
label = GHOST if hard
        else LIKELY_GHOST if soft >= 50
        else RECORDS_MATCH if soft == 0 and the six signals of 02:8.4 are all clear
        else UNKNOWN
```

The six signals of 02:8.4 are `npi_deactivated`, `specialty_mismatch`, `address_mismatch`, `phone_mismatch`, `listing_stale` and `name_mismatch`. `npi_deactivated` is clear only with an active API record, so `RECORDS_MATCH` implies an active NPI. A listing that could not be resolved has every record signal not_checked, so it scores 0, or 15 when `listing_stale` fired, with label `UNKNOWN` (revision 4).

## Error handling

| Situation | Behavior | Label |
|---|---|---|
| Listing JSON unreadable or not an object | CLI exit 2, nothing stored | none |
| NPI fails the check digit | Never sent; the listing is resolved by name; the note "The NPI shown fails the NPI check digit, so we searched by name." | as computed from the resolved record, or `UNKNOWN` |
| API unreachable, unexpected body or budget exhausted | Registry and record-based signals not_checked with the error class | `UNKNOWN` unless another hard signal fired |
| No Deactivation File loaded | `npi_deactivated` and an empty-result `no_such_provider` not_checked | as computed |
| Deactivation File fails a limit or its format check | Load fails with the row number or limit; the check runs as "not loaded" | as computed |
| Name query too broad or ambiguous, or the search failed | Candidates listed; the listing-only signals computed, the record signals not_checked with the resolution reason (revision 4) | `UNKNOWN` |
| First load of a Deactivation File is slow (more than 30 seconds for the 360,673-row file in task 8; measured in task 9) | Runs before the budget; `deactivation_load_ms` in `run.json` and one stderr line; later checks read the stored index (revision 4) | unchanged |
| Anchor publish fails | `anchor_error` in the run record | unchanged |
| NUCC taxonomy classes not built | `specialty_mismatch` not_checked, naming the absolute path looked in and the build command | as computed |

User-facing text follows `copy.md`. Example: "We could not reach the federal provider registry (NPPES) within 30 seconds, so this listing is unknown, not a ghost."

## Correctness properties

Each property is a Hypothesis test in `properties/02-ghost-check/`, named `test_p2_<n>_<slug>` with a docstring starting `P2.<n> | Validates: ...`. The fake NPPES API is a pure function from a query to a page, built from a generated provider population; it can repeat pages past `skip=1000` and cap results at 1,200, like the real one.

**P2.1 NPI check digit.** For any 9 digits, appending the Luhn check digit computed with prefix `80840` gives an NPI that is accepted; changing any one digit of an accepted NPI, or any input that is not exactly 10 ASCII digits, is refused. For a whole check of a listing whose NPI fails the check digit: no request names that NPI (every request is a name search), the result carries the note "The NPI shown fails the NPI check digit, so we searched by name.", and the score and every reason equal those of the same listing with the NPI removed, so the failed check digit adds no points and fires nothing (revision 3). For any accepted NPI, changing one digit gives the one-digit typing note, swapping two adjacent different digits gives the swap note, and the same NPI or any other change gives no note, in either argument order. Oracle: an independent Luhn written in the test, plus the CMS example NPI.
Validates: 02:1.2, 02:1.3 | Files: `test_listing.py` (the digit laws), `test_check.py` (the whole check)

**P2.2 Listing normalization.** For any listing, every field keeps its raw value, an absent or unreadable field is `None` with a reason and never `""`, the state is a USPS code or `None`, and normalizing the normalized listing changes nothing.
Validates: 02:1.1, 02:1.4, 02:1.5 | File: `test_listing.py`

**P2.3 The registry table.** For any combination of NPI field (valid, absent, malformed, failing the check digit), lookup outcome (active, empty, failed, not sent), index state (loaded, not cumulative, not loaded) and entry (date or none), `npi_deactivated` and `no_such_provider` take the statuses in the registry table; in particular neither fires when the API returned an active record, `no_such_provider` never fires from a failed lookup, a missing file, a file that is not cumulative or a failed check digit, and an NPI with no valid value takes the last row unless name resolution supplied a record.
Validates: 02:2.4, 02:3.2, 02:3.3, 02:3.4, 02:3.6, 02:4.1, 02:4.2, 02:4.3, 02:11.1 | File: `test_registry_signals.py`

**P2.4 Deactivation File round trip.** For any generated file in the verified layout (title row, header, text NPIs, `MM/DD/YYYY` dates, any order), the index maps exactly the NPIs written to their latest dates, reports the row count and date range, and `cumulative` iff the earliest date is on or before Dec 31, 2005; a file with a changed header or any malformed row is refused naming the row.
Validates: 02:3.1, 02:3.5, 02:4.3 | File: `test_deactivation.py`

**P2.5 Resolver query discipline.** For any generated provider population and listing, against the fake API: no request has `limit` above 200 or `skip` above 0 (so never above 1,000); a full page is followed by a narrower query or `TOO_BROAD`, never by paging; candidates are distinct by NPI even when the fake API repeats pages; the NPI is used iff exactly one candidate remains, and that candidate matches the query; otherwise the label is `UNKNOWN` with at most 10 candidates and the true total count.
Validates: 02:5.1, 02:5.2, 02:5.3, 02:5.4, 02:5.5, 02:5.6 | File: `test_resolve.py`

**P2.6 Name split.** For any generated first, middle and last names (including multi-token last names) rendered as "Last, First", "First Last", "First Middle Last" or with credentials and suffixes from the credential list attached, the true (first, last) pair is among the splits tried, and no credential is ever taken as a name.
Validates: 02:5.7 | File: `test_names.py`

**P2.7 Name match is generous.** For any record name: the same name after any change of case, accents or punctuation matches; a first name replaced by its initial or a prefix matches; a listed name equal to any of the record's other names matches; a listed last name that equals no record last name (and no token of one) does not match. `jaro_winkler` is symmetric, in [0, 1], and 1 exactly for equal strings, and reproduces Winkler's published examples (MARTHA and MARHTA 0.961, DWAYNE and DUANE 0.840, DIXON and DICKSONX 0.813).
Validates: 02:7.4 | File: `test_names.py`

**P2.8 Specialty never accuses a real clinician.** For any record whose taxonomies include at least one `mental_health` or `unclear` code, or a code missing from the classes, `specialty_mismatch` never fires; it fires exactly when the listing claims mental health and every code on a non-empty list is `not_mental_health`; specialty text that is not on the list (whole text or parts, 02:6.6) is not_checked, never fired. (Revision 4: "with no synonym" became "not on the list"; the law is unchanged.)
Validates: 02:6.1, 02:6.2, 02:6.3, 02:6.4 | File: `test_specialty.py`

**P2.9 The taxonomy classifier is total and rule-driven.** For any generated code set in the NUCC column layout (codes drawn from the shapes and groupings the rules name, plus random others, in both sections): every code gets exactly one class and the rule that gave it; the output bytes are a function of the input rows, independent of their order; a code named by a rule gets that rule's class whatever its text; a no-specialization code (`163W00000X`, `104100000X`, `363L00000X` and the others the rules list) is `unclear`; a `Non-Individual` code is `mental_health` iff its name matches the facility keywords and `unclear` otherwise; the derived synonyms never contain a bare "therapist" or "counselor". Generated codes only; the real file is never read by this property.
Validates: 02:6.2, 02:10.3 | File: `test_specialty.py`

Integration example, `-m integration`: with the real NUCC 26.1 file present (its SHA-256 checked), the classes file hashes to the value in `nppes-verified.md` and the class counts are the recorded ones. When the file is missing the test fails with the fetch command, `python scripts/nucc_classes.py`.

**P2.10 Soft signals.** For any address, rewriting it with other USPS suffix spellings, case, punctuation, a unit designator or ZIP+4 gives the same key; for any phone written with spaces, dashes, dots, parentheses or a leading `+1`, the digits are the same; `listing_stale` fires iff the age is more than 90 days; `accepting_old_record` fires iff accepting is "accepting" and the record is more than 1,096 days old; any `None` input makes its signal not_checked with 0 points.
Validates: 02:7.1, 02:7.2, 02:7.3, 02:7.5, 02:7.6 | File: `test_soft_signals.py`

**P2.11 Score and label.** For any set of reasons, the score and label follow the formula; the label partitions results into the four labels; `RECORDS_MATCH` holds iff no signal fired and the six signals of 02:8.4 are clear, and then the score is 0; no result contains the word "verified" in any label or detail; the sum of fired points equals the soft total used.
Validates: 02:8.2, 02:8.3, 02:8.4, 02:8.5, 02:9.3 | File: `test_score.py`

**P2.12 Monotone score.** For any set of reasons, changing one reason from clear or not_checked to fired never lowers the score, and changing one from not_checked to clear never raises it.
Validates: 02:8.6 | File: `test_score.py`

**P2.13 Every reason cites a record.** For any check run end to end against the fake API and a generated Deactivation File: there is exactly one reason per signal in the signal table's order; every reference resolves to stored bytes whose SHA-256 matches; every source version used is listed; and no result, reason or log line contains any field outside the listing schema (no patient identity, no member id).
Validates: 02:2.5, 02:9.1, 02:9.2, 02:9.4, 02:9.5 | File: `test_check.py`

**P2.14 Same records, same bytes.** For any listing and stored sources, checking twice with the same check time gives byte-identical canonical JSON, whatever order the stored API bodies were written in; the Scorer gets the same answer from the same inputs.
Validates: 02:8.1, 02:10.1 | File: `test_check.py`

**P2.15 The budget holds.** For any scripted sequence of slow responses, transient failures and `Retry-After` values against a fake clock: the check never waits past 30 seconds after its start (the start comes after the Deactivation load, revision 4); a `Retry-After` longer than the time left ends that lookup as not_checked without waiting and records the value; a lookup within 24 hours of a stored one sends no request; at most one request is in flight at a time, and each request starts at least 1 second after the previous one started.
Validates: 02:2.2, 02:2.3, 02:11.2, 02:11.3 | File: `test_budget.py`

**P2.16 Specialty split (revision 4).** For any specialty synonym listed `yes` and any suffix text, "<synonym> - <suffix>" (and the same with ";", "," or "/" as the separator) claims mental health, whatever the suffix says; for any two synonyms listed `no` joined by any of the separators, the text does not claim mental health; for any parts where no part is `yes` and at least one part is not on the list, the specialty is not on the list (`None`); and a text that is itself on the list keeps its listed answer whatever its parts say. Generated synonym tables and generated suffixes; the committed list is used only to pick real `yes` and `no` entries.
Validates: 02:6.1, 02:6.6 | File: `test_specialty.py`

### Not property tested

| Criterion | How it is tested instead | Why |
|---|---|---|
| 02:2.1 | Example test: the exact request URL for a lookup | One fixed form |
| 02:10.2 | The spec 01 import-linter contract, plus an example test that a check appends exactly its lines | Structural |
| 02:11.3 (under 1 second with stored responses) | Example timing test over the stored fixture: the second check's whole call, less `deactivation_load_ms` from its `run.json`, is under 1 second, and it sends no request. Its injected clock keeps fixed dates but reports real elapsed time, so the load is measured in wall time (revision 5) | Wall-clock time is not a property |
| 02:12.1, 02:12.2, 02:12.3 | Example tests of the CLI: arguments, printed sentence, JSON, exit codes 0, 1, 2 | Interface |
| 02:5.8 (revision 4) | One example test per resolution status (`none`, `ambiguous`, `too_broad`, `failed`, `no_name`): the listing-only reasons as computed, the record reasons not_checked with source `nppes-api` and the status's sentence; P2.13 covers the citations | Five fixed statuses |
| 02:6.5 (revision 4) | Example test: each of the four synonyms is `yes`, and "Clinical Counseling - CANS Assessor" claims mental health | Fixed data |
| 02:11.4 (revision 4) | Example test with an injected clock whose store writes advance it: a Deactivation load longer than 30 seconds still leaves the check its full budget, the lookup is sent, `budget_exhausted` is false, `deactivation_load_ms` is in `run.json`, and a second load returns the same source version | One ordering, one clock script |
| 02:12.4 (revision 4) | Example test of the CLI: the stderr line on a first load, none when the stored index is read | Interface |

## Traceability

61 criteria in 12 requirements, all active (56 until revision 4 added 02:5.8, 02:6.5, 02:6.6, 02:11.4 and 02:12.4). Every criterion is covered by a property or an example test.

| Criterion | Properties or tests |
|---|---|
| 02:1.1 | P2.2 |
| 02:1.2 | P2.1 |
| 02:1.3 | P2.1 |
| 02:1.4 | P2.2 |
| 02:1.5 | P2.2 |
| 02:2.1 | example |
| 02:2.2 | P2.15 |
| 02:2.3 | P2.15 |
| 02:2.4 | P2.3 |
| 02:2.5 | P2.13 |
| 02:3.1 | P2.4 |
| 02:3.2 | P2.3 |
| 02:3.3 | P2.3 |
| 02:3.4 | P2.3 |
| 02:3.5 | P2.4 |
| 02:3.6 | P2.3 |
| 02:4.1 | P2.3 |
| 02:4.2 | P2.3 |
| 02:4.3 | P2.3, P2.4 |
| 02:5.1 | P2.5 |
| 02:5.2 | P2.5 |
| 02:5.3 | P2.5 |
| 02:5.4 | P2.5 |
| 02:5.5 | P2.5 |
| 02:5.6 | P2.5 |
| 02:5.7 | P2.6 |
| 02:5.8 | example, P2.13 |
| 02:6.1 | P2.8, P2.16 |
| 02:6.2 | P2.8, P2.9 |
| 02:6.3 | P2.8 |
| 02:6.4 | P2.8 |
| 02:6.5 | example |
| 02:6.6 | P2.16 |
| 02:7.1 | P2.10 |
| 02:7.2 | P2.10 |
| 02:7.3 | P2.10 |
| 02:7.4 | P2.7 |
| 02:7.5 | P2.10 |
| 02:7.6 | P2.10 |
| 02:8.1 | P2.14 |
| 02:8.2 | P2.11 |
| 02:8.3 | P2.11 |
| 02:8.4 | P2.11 |
| 02:8.5 | P2.11 |
| 02:8.6 | P2.12 |
| 02:9.1 | P2.13 |
| 02:9.2 | P2.13 |
| 02:9.3 | P2.11 |
| 02:9.4 | P2.13 |
| 02:9.5 | P2.13 |
| 02:10.1 | P2.14 |
| 02:10.2 | example, import-linter |
| 02:10.3 | P2.9 |
| 02:11.1 | P2.3 |
| 02:11.2 | P2.15, example (02:11.4) |
| 02:11.3 | P2.15, example |
| 02:11.4 | example |
| 02:12.1 | example |
| 02:12.2 | example |
| 02:12.3 | example |
| 02:12.4 | example |

## Testing strategy

- Properties as listed, at the profiles in `testing.md`. Generators: providers with real NUCC codes drawn from all three classes, names with accents, hyphens, multi-token last names, initials and credentials, addresses with USPS suffix variants, phones in several formats, Deactivation Files in the verified layout.
- No network in tests. The fake API and a scripted transport stand in; the live check is task 8 only, run by hand.
- Fixtures: a small Deactivation File generated in the verified layout (no real NPIs), and API bodies for public organizations only. No individual provider's record is committed.
- NUCC: unit and property tests use generated codes and a generated classes table, never the real code set. The one test that reads the real file is marked `integration` and names the fetch command when the file is missing.

## Security and privacy

- A listing names a provider, which is public business information. The check stores nothing about who asked; the CLI reads a file and writes under `--out`.
- Raw API bodies are public registry data and are kept for evidence.
- The live check in task 8 writes under an ignored directory; only its label and reason count are reported.

## Open questions for review

1. Is a listing's specialty matched only exactly (as 02:6.1 says), or should the synonyms list grow from real directory values first? An exact-only list will make many real listings not_checked at first. Partly answered in revision 4: exact matching now applies to the whole text and then to its parts (02:6.6), and the task 8 listing added four synonyms.
2. `TOO_BROAD` after 4 narrowing steps: is 8 name queries per check acceptable to NPPES, given its undocumented throttling?
3. Resolved in revision 2: the NUCC code set is AMA copyright and is never committed; it is downloaded and checked by `scripts/nucc_classes.py`.
