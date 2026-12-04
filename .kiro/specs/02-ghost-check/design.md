# Design: 02 ghost-check

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Nov 15, 2026 | First draft, for requirements revision 2. 15 properties, P2.1 to P2.15. Approved Nov 15, 2026 with the changes in revision 2 |
| 2 | Nov 15, 2026 | NUCC data built locally and never committed (AMA copyright); taxonomy text for users from the NPPES response; attribution line. Classifier rule: `163W00000X` is `unclear`. Specialty synonyms seeded, bare "therapist" and "counselor" are `no`. At least 1 second between NPPES requests (02:2.3, requirements revision 3). P2.9 now runs on generated code sets, with one integration example over the real file; P2.15 adds the request spacing. No property renumbered. Approved Nov 15, 2026 |
| 3 | Nov 15, 2026 | For requirements revision 4: an NPI that fails the check digit is resolved by name, with a note and no points (registry table, error table, settled table, `notes` in the result). P2.1 rewritten to cover the whole check; P2.3 no longer has a failed-check-digit row. `--nucc-dir` defaults to the repository root's `docs/sources/nucc`, and the missing-files reason names the absolute path. The no-claim specialty sentence. Task 8 rewritten with the chosen directory. No property added or renumbered. Approved Nov 15, 2026, with the review answers recorded in task 7.3 (a note for every unusable listed NPI; the typing error comparison), added in task 7.3 under "Notes" below. Also in task 7.3: the repository root is the nearest folder holding both `pyproject.toml` and `docs/sources`, because `services/pipeline` has its own `pyproject.toml` |
| 4 | Nov 16, 2026 | For requirements revision 5, from the live check in task 8. The Check_Coordinator loads the Deactivation File before taking the check time and starting the budget (02:11.2, 02:11.4); `deactivation_load_ms` in `run.json`; the source version recorded when a file is first stored is reused by later loads, so P2.14 still holds; a stderr line from the CLI when the index is built (02:12.4). Unresolved listings compute the listing-only signals and give the resolution reason only to the record signals (02:5.6, 02:5.8). Specialty split into parts and four clinical counseling synonyms (02:6.1, 02:6.5, 02:6.6). New property P2.16 (specialty split). P2.8 reworded from "no synonym" to "not on the list", because 02:6.1 now includes parts; its law is unchanged. P2.15 notes that the budget starts after the Deactivation load. P2.1 and P2.13 unchanged: both still hold as written, since a listing whose NPI fails the check digit and the same listing without the NPI take the same unresolved path, and every listing-only reason in an unresolved result cites the stored listing. Approved Nov 16, 2026 |
| 5 | Nov 16, 2026 | For requirements revision 6: the 02:11.3 example in "Not property tested" counts only the check itself, the whole call less `deactivation_load_ms` from `run.json`, timed with a clock that keeps fixed dates and reports real elapsed time. No property added, changed or renumbered. Approved Nov 16, 2026 by the user's reviewer |
| 6 | Nov 22, 2026 | For requirements revision 7 (requirement 13, 02:13.1 to 02:13.23): replay mode and the demo set, in the new section "Replay mode and the demo set". `check/replay.py` (replay manifest validation, `ReplayTransport`, `ReplayClock`, the replay note); `check/run_kind.py` (a `run-kind.json` marker under `--out`, checked before anything is written); `Taxonomy.load_synthetic`; new keywords `NppesClient(reuse_stored=...)` and `run_check(evidence_clock=..., replay=...)`; a `replay` object in replay results only. Two clocks in replay mode: the check clock's `now()` is `as_of` and its `monotonic()` is real; evidence lines, log lines and `deactivation_load_ms` use the wall clock. The demo set under `fixtures/check-demo/` (six listings, 5 recorded replies for 6 request URLs, a Deactivation File, synthetic classes, two manifests), `scripts/check_demo_synthetic.py`, the synthetic sidecar form in `scripts/kiro/fixture_check.py`, and the six demo commands in the README. `RECORDS_MATCH` is reachable in replay mode (see "Demo listings"). New properties P2.17 (replay transport) and P2.18 (replay result independent of run date, zone and earlier runs). P2.1 to P2.16 unchanged; the live path keeps one clock, so P2.14 and P2.15 hold as written. Review changes: a live run writes the `live` marker (02:13.9); manifest validation rows for classes-file errors and for request NPIs starting with 1 or 2; the synthetic sidecar only under `fixtures/check-demo/`, without `generator_sha256`; the 02:13.16 test walks every field; 02:13.22 tested with no `AWS_` variables and an empty home directory; the 02:13.2 example only in `test_demo_set.py`, with `no_network` on only; `LoadedReplay` and `write_run_kind(store, out, kind)` as in the code; no byte reproducibility, and the generator writes the workbook with `openpyxl`; P2.18 at `max_examples=10` (ci) and 5 (dev), marked `slow`. Approved Nov 26, 2026 by the user |
| 7 | Nov 26, 2026 | Records what the code already does, with no change to code or requirements: `Reason.source` takes six values, `state-licence` (the `licence_expired` reason) and `directory` (the `many_addresses` reason) added to the four the data model listed ("Data models"). Found by spec 04 task 3.2. No property added, changed or renumbered. Open question 4 (`uv run` offline) stays open. Approved Nov 26, 2026 by the user |
| 8 | Dec 2, 2026 | For requirements revision 8 (02:3.7, 02:13.24), spec 04 task 7. Written as "design revision 7" in spec 04's task list and the user's approval; numbered 8 because revision 7 above was already taken. `Reason.deactivated_on` (`YYYY-MM-DD`), present only on a fired `npi_deactivated` reason ("Data models", "Registry signals"). P2.3 extended to the new field; P2.13's field list allows it. Demo set: the `707 Synthetic Way` and `541-555-0107` of candidate 3000000067 in the search reply become the listing's own `606 Synthetic Ln` and `541-555-0106`; two new replies, `reply-3000000067-synthetic.json` and `reply-3000000075-synthetic.json` (7 reply files for 8 request URLs); two pick listings; `picks` in the demo manifest with their commands and outcomes (pick 3000000067 `RECORDS_MATCH` 0, pick 3000000075 `UNKNOWN` 35). The six demo outcomes are unchanged. No property added or renumbered. Approved in advance by the user, Dec 2, 2026, on the condition that the six demo verdicts and scores stay the same except where the change adds the date or resolves the pick |
| 9 | Dec 4, 2026 | Spec 09 task 5 (the judge's round 2 fix 2, approved by the user on Dec 3, 2026): two fixed detail strings that showed the build plan on the page are reworded, with no change to any status, point or label. `licence_expired`: "Unghost does not read state license records yet." `many_addresses`: "This needs the insurer's whole directory, and one listing is not enough." The tables below keep the old wording as the history of revisions 1 to 8. |

## Overview

One listing in, one result out: a Ghost Score from 0 to 100, a label (`GHOST`, `LIKELY_GHOST`, `RECORDS_MATCH` or `UNKNOWN`) and one cited reason per rubric signal. The check reads three sources: the NPPES API v2.1, the NPPES Monthly NPI Deactivation File and the NUCC 26.1 taxonomy classes. Facts about them are in `docs/sources/nppes-verified.md`.

Everything runs locally through `unghost check`, against the local blob store and evidence chain from spec 01. Pure functions do the normalizing, name matching, signal decisions and scoring. I/O sits behind the injected blob store, transport and clock from spec 01, so property tests never touch the network or the system clock.

Real scale: one check makes at most one NPPES lookup by number, or at most 8 name queries when there is no NPI. The Deactivation File has about 360,000 rows and is read once per version into a sorted index.

Replay mode (revision 6, requirement 13): `unghost check --replay fixtures/check-demo` runs the same check with a transport that answers from recorded synthetic replies, a fixed check time `as_of`, synthetic taxonomy classes and no network. Six committed demo listings show every label. Details are in "Replay mode and the demo set".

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
| Check_CLI | `cli/main.py`, command `check` | no | Arguments, printing, exit codes; from revision 6 the `--replay <dir>` option |
| Replay (new, revision 6) | `check/replay.py` | validation pure over bytes | `load_replay(directory) -> LoadedReplay`: validates the replay manifest and reads every file it names once; `ReplayTransport.fetch(url, *, accept, limits) -> FetchResult`; `ReplayClock`; `ReplayInfo`; `replay_note(as_of)` |
| Run kind (new, revision 6) | `check/run_kind.py` | no | `run_kind_refusal(out, kind) -> str or None` before the store is opened; `write_run_kind(store, out, kind)` after |
| Demo_Generator (new, revision 6) | `scripts/check_demo_synthetic.py` | no network | Writes every file of the demo set and its sidecar; run once, output committed |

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
    source: str                # six values (revision 7): "nppes-api", "nppes-deactivation", "nucc-taxonomy", "listing",
                               # "state-licence" (licence_expired), "directory" (many_addresses)
    source_record_ref: list[RecordRef]   # empty only when status is not_checked or not_applicable for want of a record
    detail: str                # one plain sentence, US English, no em dashes
    deactivated_on: NotRequired[str]     # revision 8, 02:3.7: only on a fired npi_deactivated reason, the cited
                                         # Deactivation File row's date as YYYY-MM-DD; absent from every other reason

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
    notes: list[str]           # plain sentences that add no points: the unusable-NPI note, then the typing error note (revision 3, see "Notes"), then in replay mode the replay note (revision 6)
    replay: dict               # replay mode only (revision 6): {recorded: True, manifest_sha256, as_of}; the key is absent in a live result, so live result bytes are unchanged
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
run-kind.json                                               (revision 6) {"kind": "live"} or {"kind": "replay", "replay_manifest_sha256": ...}, written once, put_if_absent
```

In replay mode no `sources/nppes/api-cache/` pointer is read or written (revision 6, "Cache separation").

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

In both "fired" rows the reason carries `deactivated_on`, the entry's date as `YYYY-MM-DD` (revision 8, 02:3.7); the index already stores dates in that form. No other row and no other reason has the key, so a live or replay result without a fired `npi_deactivated` has the same bytes as before revision 8.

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

## Replay mode and the demo set (revision 6)

For requirement 13. A judge runs `unghost check --replay fixtures/check-demo ...` with no network and no AWS account and sees real output for every label. The check code is the live code; replay mode changes only what the CLI injects (transport, clock, taxonomy) and three keywords that default to the live behavior.

```mermaid
flowchart TD
  CLI[Check_CLI --replay dir] --> V[load_replay: validate manifest, read files once]
  V -->|any problem| X[exit 2, nothing under --out]
  V --> K[run_kind_refusal on --out]
  K -->|mixed kinds| X
  K --> S[LocalBlobStore --out, write run-kind.json]
  S --> RC[run_check]
  V --> T[ReplayTransport]
  V --> TX[Taxonomy.load_synthetic]
  V --> CK[ReplayClock: now = as_of, monotonic = wall]
  T --> RC
  TX --> RC
  CK --> RC
  W[wall clock] --> RC
  RC --> E[(evidence chain and logs: wall clock times)]
  RC --> R[result: checked_at and fetched_at = as_of, replay object, note]
```

### What exists and what is new

Read from the code on Nov 22, 2026:

- `NppesClient` calls `self.transport.fetch(url, accept="application/json", limits=Limits(...))` and reads `FetchResult.status`, `.body`, `.headers` and `.error_class` (`common/http_safe.py`). `ReplayTransport` implements that same `fetch` signature and returns `FetchResult` values, so `NppesClient` needs no transport change.
- `_judge` in `check/nppes.py` treats an error class as transient only when it is in `TRANSIENT_ERRORS` (`puf/fetch.py`). `NOT_RECORDED` is not in that set, so the retry loop returns after one attempt (02:13.3) with no change to the retry code.
- `NppesClient.__init__` already takes `min_interval_s`. In replay mode the coordinator passes `min_interval_s=0.0`; the spacing check `last + 0 - monotonic()` is never positive, so `clock.sleep` is never called (02:13.6).
- New: `NppesClient(..., reuse_stored: bool = True)`. When false, `_get` skips `_cached` (no pointer read, so no 24 hour reuse) and skips the `put_if_match` of the pointer (no pointer written). The body is still stored with `put_content_addressed` exactly as a live body (02:13.4, 02:13.5).
- New: `run_check(..., evidence_clock: Clock | None = None, replay: ReplayInfo | None = None)`. `evidence_clock` defaults to `clock` and drives `EvidenceWriter` and `JsonLogger`. With `replay` given, the coordinator builds the client with `min_interval_s=0.0, reuse_stored=False`, adds `result["replay"]` and appends the replay note as the last entry of `notes`. With both keywords left at their defaults, `run_check` behaves exactly as in revision 5 (02:13.9).
- New: `Taxonomy.load_synthetic(path: Path, sha256: str) -> Taxonomy` beside the unchanged `Taxonomy.load`.
- `LocalBlobStore.__init__` creates its root folder, so every check that must leave `--out` untouched (02:13.12, 02:13.23) runs before the store is constructed.
- `EvidenceWriter.publish_anchor()` writes to the same `BlobStore`, and the Deactivation load reads bytes the CLI already read from disk. With a `LocalBlobStore` neither opens a connection.

### Replay manifest

`<replay dir>/replay-synthetic.json`, UTF-8 JSON, at most 1 MiB:

```json
{
  "as_of": "2026-11-20T12:00:00Z",
  "classes": {"file": "taxonomy-classes-synthetic.csv", "sha256": "<64 lower-case hex>"},
  "requests": [
    {"url": "https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000018",
     "reply": "replies/reply-empty-synthetic.json", "sha256": "<64 lower-case hex>"}
  ]
}
```

| Field | Rule |
|---|---|
| `as_of` | string matching `YYYY-MM-DDTHH:MM:SSZ` that parses as a real UTC date and time |
| `classes.file`, `classes.sha256` | relative POSIX path inside the replay directory; the file's SHA-256 |
| `requests[]` | non-empty array; each entry has `url`, `reply` and `sha256` |
| `requests[].url` | string starting with `https://npiregistry.cms.hhs.gov/api/?version=2.1&`; unique across entries; compared with request URLs as exact strings, with no normalization of case, order or encoding |
| `requests[].reply` | relative POSIX path inside the replay directory, a regular file of at most 5 MiB (`MAX_BODY_BYTES`); two entries may name the same file |
| `requests[].sha256` | the reply file's SHA-256 |

Unknown fields are ignored. The demo manifest is a different file (`demo-synthetic.json`, below).

### Manifest validation (02:13.12)

`load_replay(directory)` runs before the listing is checked and before `--out` is touched. It raises `ReplayRejected(message, entry)` on the first problem; the CLI prints "unghost: the replay directory cannot be used: {message}" to stderr and exits 2. Each message says what was wrong and which entry, for example "requests[3] (reply replies/reply-3000000042-synthetic.json): the file's SHA-256 is 9f2c..., the manifest records 41ab.... Nothing was checked and nothing was written."

| Case | Entry named |
|---|---|
| The directory does not exist, or holds no `replay-synthetic.json` | the directory |
| The manifest is not UTF-8 JSON, is not an object, or is larger than 1 MiB | the manifest |
| A field of the table above is missing or has the wrong type | the field, for example `requests[2].sha256` |
| `as_of` is not a UTC ISO 8601 date and time in the form above | `as_of` |
| The same `url` appears twice | both indexes |
| A named file does not exist, is not a regular file, is absolute, contains a backslash, or resolves (after following links) outside the replay directory | the entry |
| A named file's bytes do not match its recorded SHA-256 | the entry |
| A reply file is larger than 5 MiB | the entry |
| A request URL has a `number=` value that begins with 1 or 2, the first digit of a real NPPES NPI, so replay mode runs on synthetic data only (02:13.12) | the entry, for example `requests[0].url` |
| The classes file named in `classes.file` is missing (02:13.12; exit 2 by 02:13.11) | `classes.file` |
| The classes file's bytes do not match `classes.sha256` (02:13.12; exit 2 by 02:13.11) | `classes.sha256` |
| The classes file holds a code that does not begin with `SYN` (02:13.12; exit 2 by 02:13.11) | `classes` and the row number |
| The classes file does not have the header `code,class,rule`, or has a class other than `mental_health`, `not_mental_health` or `unclear` (02:13.11) | `classes` and the row number |

`load_replay` reads each named file once and keeps the bytes in memory. `ReplayTransport.fetch` is then a dictionary lookup: no file read, no wait, no network.

### Replay_Transport

```python
class ReplayTransport:
    def __init__(self, replies: Mapping[str, bytes]) -> None: ...   # url -> recorded bytes, from load_replay
    def fetch(self, url: str, *, accept: str = "application/json", limits: Limits | None = None) -> FetchResult:
        # recorded:     FetchResult(hops=(Hop(url=url, status=200),), body=<bytes>,
        #                           headers={"content-type": "application/json"}, bytes_read=len(<bytes>))
        # not recorded: FetchResult(hops=(Hop(url=url, error_class="NOT_RECORDED"),), body=None)
```

`accept` and the timeouts in `limits` are ignored, because nothing is waited for. A recorded reply that is not the documented JSON shape gives `UNEXPECTED_RESPONSE` through the existing `_shape_ok`, exactly as a live body would. A not-recorded lookup becomes `LookupOutcome("failed", ..., "NOT_RECORDED")`, so the registry and record signals are not_checked with "(NOT_RECORDED)" (02:2.4); a not-recorded search becomes resolution status `failed` with the same error class (02:5.8).

### Two clocks (02:13.7)

```python
class ReplayClock:
    def __init__(self, as_of: datetime, wall: Clock) -> None: ...
    def now(self) -> datetime: return self.as_of          # fixed, timezone-aware UTC
    def monotonic(self) -> float: return self.wall.monotonic()
    def sleep(self, seconds: float) -> None: self.wall.sleep(seconds)   # never called in replay mode
```

In replay mode the CLI takes its wall clock (the `clock` keyword of `main`, else `SystemClock()`) and calls `run_check(clock=ReplayClock(as_of, wall), evidence_clock=wall, replay=info)`. Every value that the code takes from `clock.now()` becomes `as_of`, and every value it takes from `monotonic()` or from `evidence_clock` stays measured:

| Value | Where it comes from in the code | In replay mode |
|---|---|---|
| `checked_at`, `check_id`, check date for staleness and file age | `clock.now()` in `run_check` | `as_of` |
| `fetched_at` of each NPPES body | `format_utc(self.clock.now())` in `NppesClient._get` | `as_of` |
| `fetched_at` of the Deactivation File, on the load that first stores it | `format_utc(clock.now())` passed to `load_deactivation` | `as_of`; later loads return the stored version, which 02:13.23 keeps a replay version |
| `deactivation_load_ms`, the budget | `clock.monotonic()` | measured on the wall clock |
| `ts` of evidence lines, `published_at` of anchors | `EvidenceWriter(store, evidence_clock)` | wall clock |
| `ts` of log lines | `JsonLogger(clock=evidence_clock)` | wall clock |
| The stderr line of 02:12.4 | `deactivation_load_ms` | measured |

The live path passes no `evidence_clock` and no `replay`, so it keeps one clock for everything, and P2.14 and P2.15 hold unchanged.

### Replay object and note (02:13.8)

`ReplayInfo(manifest_sha256: str, as_of: str)`, where `manifest_sha256` is the SHA-256 of the manifest's bytes as read. The result gains `"replay": {"recorded": true, "manifest_sha256": ..., "as_of": ...}`, and `notes` ends with `replay_note(as_of)`: "These NPPES replies are recorded synthetic data, checked as of {month abbreviation} {day without leading zero}, {year}; no network was used.", for example "checked as of Nov 20, 2026". The date is built from fixed English month abbreviations, never from the locale.

### Cache separation and the run-kind marker (02:13.5, 02:13.23)

Within one run, `reuse_stored=False` means no stored response is reused. Across runs, `--out/run-kind.json` records which kind of run owns the directory: `{"kind": "live"}` or `{"kind": "replay", "replay_manifest_sha256": "<64 hex>"}`, canonical JSON.

`run_kind_refusal(out: Path, kind) -> str | None` runs after `load_replay` and before `LocalBlobStore(out)` is constructed, reading only with `Path` calls:

| `--out` holds | Live run | Replay run with manifest SHA `m` |
|---|---|---|
| nothing, or does not exist | allowed | allowed |
| `run-kind.json` with `live` | allowed | refused |
| `run-kind.json` with replay `m` | refused | allowed |
| `run-kind.json` with replay `m2`, a different SHA | refused | refused |
| no `run-kind.json`, but a file under `raw/nppes/` or `sources/nppes/` (a directory from before revision 6) | allowed | refused: treated as live |
| no `run-kind.json` and nothing under `raw/nppes/` or `sources/nppes/` | allowed | allowed |

A refusal exits 2 with "Live and replay results cannot share an --out directory. {out} holds {live results, or replay results of another replay manifest}. Run again with a new empty directory, for example --out {suggestion}.", where the suggestion is `{out}-replay` or `{out}-live`, then `-2`, `-3` and so on, the first that does not exist. Nothing under `--out` changes. When the run is allowed, the CLI opens the store and writes the marker with `put_if_absent`; a lost race re-reads the marker and refuses if it differs. A live run writes the live marker `{"kind": "live"}` when the directory has none, which is the only change to a live run; 02:13.9 now allows it explicitly. The marker is a CLI file, not part of any result.

### Synthetic taxonomy classes (02:13.10, 02:13.11)

`Taxonomy.load_synthetic(path, sha256)` reads the classes file named by the manifest (already checked by `load_replay`), and the committed `check/data/specialty-synonyms.csv` only. It never calls `default_nucc_dir()`, never reads `docs/sources/nucc/`, and never adds NUCC-derived synonyms. `classes_version` is `synthetic/<first 12 hex of the classes file SHA-256>`; `synonyms_version` is computed as `Taxonomy.load` computes it when no NUCC synonyms file exists, from the committed file alone. `nucc_dir` is `None`. `--nucc-dir` together with `--replay` exits 2 with "--nucc-dir and --replay cannot be combined: replay mode uses the synthetic taxonomy classes named in the replay manifest." before anything else is read.

The demo classes file:

```
code,class,rule
SYNMH0001X,mental_health,synthetic demo code
SYNNM0001X,not_mental_health,synthetic demo code
SYNUC0001X,unclear,synthetic demo code
```

### No network for the whole process (02:13.2, 02:13.22)

- The CLI imports and constructs `SafeTransport` only on the live path (it already imports it inside `main`, when no transport is injected). In replay mode it builds `ReplayTransport`; a `transport` keyword passed to `main` together with `--replay` raises `ValueError` in the caller, so a test cannot mix them.
- The store is `LocalBlobStore(--out)`; the evidence writer, the anchor and the Deactivation load use only that store and bytes already read from disk.
- Replay mode needs no AWS account, no AWS credentials and no environment variable set by the user (02:13.22). The example runs a replay check with every `AWS_` variable removed from the environment and `HOME` and `USERPROFILE` pointed at an empty temporary directory, so no credentials file can be found, and the check succeeds.
- The test fixture `no_network` replaces `socket.socket`, `socket.create_connection` and `socket.getaddrinfo` with functions that record the call and raise. The 02:13.2 example in `test_demo_set.py` runs every demo command in-process through `main(argv)` with the fixture on only; each exits 0 with zero socket calls. There is no second run with the fixture off.

### The demo set (02:13.13 to 02:13.17)

All under `fixtures/check-demo/`, every file name containing `synthetic`, each file except a sidecar with a `<name>.source.json` beside it:

| File | Content |
|---|---|
| `replay-synthetic.json` | the replay manifest, 8 requests (6 until revision 8) |
| `demo-synthetic.json` | the demo manifest: one entry per demo listing, and `picks` on the `unknown-two-candidates` entry (revision 8) |
| `taxonomy-classes-synthetic.csv` | the 3 synthetic codes above |
| `deactivation-synthetic.zip` | one entry `deactivation-synthetic.xlsx` in the verified layout |
| `listings/ghost-deactivated-synthetic.json` and 5 more | the six demo listings below |
| `listings/unknown-two-candidates-pick-3000000067-synthetic.json`, `listings/unknown-two-candidates-pick-3000000075-synthetic.json` | revision 8: the `unknown-two-candidates` listing with `npi` set to each candidate |
| `replies/reply-empty-synthetic.json` | `{"result_count":0,"results":[]}`, named by two requests |
| `replies/reply-3000000034-synthetic.json`, `replies/reply-3000000042-synthetic.json`, `replies/reply-3000000059-synthetic.json` | one active record each |
| `replies/reply-3000000067-synthetic.json`, `replies/reply-3000000075-synthetic.json` | revision 8: one active record each, equal to that candidate's record in the search reply |
| `replies/reply-search-jordan-synthetic.json` | two active records |

No `README.md` inside the demo set, because every file there needs a sidecar.

Synthetic NPIs, each the first 9 digits plus the Luhn check digit of `check/listing.py` (prefix `80840`), all starting with 3:

| NPI | Used for |
|---|---|
| 3000000018 | listed in `ghost-deactivated`; in the Deactivation File, `03/14/2025` |
| 3000000026 | listed in `ghost-no-such-provider`; in no file |
| 3000000034 | listed in `ghost-specialty-mismatch` |
| 3000000042 | listed in `likely-ghost` |
| 3000000059 | listed in `records-match` |
| 3000000067, 3000000075 | the two candidates in the search reply, and (revision 8) listed in the two pick listings |
| 3000000083 | only in the Deactivation File, `06/01/2005`, so the earliest date is on or before Dec 31, 2005 and the file is cumulative (02:4.1 applies, 02:4.3 does not) |

The Deactivation File worksheet: row 1 the title "Synthetic NPPES Deactivated Records as of Nov 09 2026" (the title regex in `check/deactivation.py` reads `Nov 09 2026`, so the file is 11 days old at `as_of`), row 2 the header `NPI`, `NPPES Deactivation Date`, then the two rows above as shared-string text cells.

Every person's last name is `Synthetic`; every street line contains `Synthetic`; there are no organization names; every phone is `503-555-01NN` or `541-555-01NN`. Cities, states and ZIP codes are real US places, which identify no one. The generator writes no `address_2` and no fax number; the 02:13.16 test would check them by the same rules if they were present.

### Demo listings and expected outcomes (02:13.18)

`as_of` is `2026-11-20T12:00:00Z`. Day counts are from `as_of`'s date. Points and labels follow "Score and label" above and `check/score.py`.

| Demo listing | Listing | Recorded reply | Fired | Score and label |
|---|---|---|---|---|
| `ghost-deactivated` | Riley Synthetic, NPI 3000000018, Psychologist, 101 Synthetic Ave, Portland, OR 97201, (503) 555-0101, updated 2026-10-01 (50 days) | empty | `npi_deactivated` (deactivated on 2025-03-14). `no_such_provider` clear (the NPI is in the file); `specialty_mismatch` not_checked (no record); other record signals not_checked; `listing_stale` clear | hard, soft 0: 90, `GHOST` |
| `ghost-no-such-provider` | Casey Synthetic, NPI 3000000026, Psychologist, 202 Synthetic Ave, Portland, OR 97201, (503) 555-0102, updated 2026-10-01 | empty | `no_such_provider` (cumulative file, NPI absent). `npi_deactivated` clear; `specialty_mismatch` not_checked; `listing_stale` clear | hard, soft 0: 90, `GHOST` |
| `ghost-specialty-mismatch` | Taylor Synthetic, NPI 3000000034, Psychiatrist, 303 Synthetic Rd, Salem, OR 97301, (503) 555-0103, updated 2026-10-01 | active; one taxonomy `SYNNM0001X` "Synthetic Dermatology"; LOCATION address and phone equal to the listing's; record updated 2026-06-15 | `specialty_mismatch` only. Registry signals clear (active record); address, phone, name and staleness clear | hard, soft 0: 90, `GHOST` |
| `likely-ghost` | Morgan Synthetic, NPI 3000000042, Psychologist, 404 Synthetic Blvd, Salem, OR 97301, (503) 555-0104, updated 2026-05-01 (203 days), accepting | active; `SYNMH0001X`; LOCATION 9 Synthetic Ridge Rd, Eugene, OR 97401, (541) 555-0144; record updated 2021-06-01 (1,998 days) | `address_mismatch` 25, `phone_mismatch` 10, `listing_stale` 15, `accepting_old_record` 10. Specialty and name clear; no hard signal | soft 60: 60, `LIKELY_GHOST` |
| `records-match` | Jamie Synthetic, NPI 3000000059, Psychologist, 505 Synthetic St, Portland, OR 97205, (503) 555-0105, updated 2026-11-01 (19 days), accepting | active; `SYNMH0001X`; LOCATION 505 Synthetic St, Portland, OR 97205, (503) 555-0105; record updated 2026-06-15 (158 days) | none | 0, `RECORDS_MATCH` |
| `unknown-two-candidates` | Jordan Synthetic, no NPI, Psychologist, 606 Synthetic Ln, Bend, OR 97701, (541) 555-0106, updated 2026-10-15 (36 days) | search; two active records, Jordan Synthetic 3000000067 (`SYNMH0001X`; LOCATION 606 Synthetic Ln, Bend, OR 97701, (541) 555-0106 since revision 8) and Jordan Synthetic 3000000075 (`SYNUC0001X`; LOCATION 808 Synthetic Way, Bend, OR 97701, (541) 555-0108); both updated 2026-06-15 | none; resolution `ambiguous`, total 2, both candidates listed, sorted by NPI | 0, `UNKNOWN` |

Revision 8 adds the two picks (02:13.24). Each pick listing is the `unknown-two-candidates` listing with `npi` set, checked with the demo Deactivation File as spec 04 checks a pasted listing. Neither NPI is in the file, and the lookup returns an active record, so both registry signals are clear (first row of the registry table):

| Pick | Recorded reply | Fired | Score and label |
|---|---|---|---|
| 3000000067 | `reply-3000000067-synthetic.json`: the record above, at the listing's address and phone | none. Specialty clear (`SYNMH0001X`), address, phone and name clear, `listing_stale` clear (36 days); `accepting_old_record` not_checked (the listing has no accepting value), which is not among the six of 02:8.4 | 0, `RECORDS_MATCH` |
| 3000000075 | `reply-3000000075-synthetic.json`: the record above | `address_mismatch` 25, `phone_mismatch` 10. Specialty not fired (`SYNUC0001X` is `unclear`); no hard signal; soft 35, under 50, and two signals fired, so neither `LIKELY_GHOST` nor `RECORDS_MATCH` | 35, `UNKNOWN` |

Moving candidate 3000000067 to the listing's address changes the bytes of the search reply and of the `unknown-two-candidates` result (its candidate list holds only NPI and name, so the result's reasons, score and label are unchanged; only the cited body's SHA-256 moves).

`RECORDS_MATCH` is reachable. `check/score.py` requires that no signal fired and that the six signals of 02:8.4 (`npi_deactivated`, `specialty_mismatch`, `address_mismatch`, `phone_mismatch`, `listing_stale`, `name_mismatch`) are `clear`. `licence_expired` and `many_addresses` are always not_checked in this spec, but they are not among the six, and not_checked is not fired, so they do not block it. `specialty_mismatch` can be `clear` only when taxonomy classes are loaded and the record has a `mental_health` code, which is why replay mode needs the synthetic classes. In the `records-match` listing the remaining signals are `no_such_provider` clear and `accepting_old_record` clear.

In the `unknown-two-candidates` case, both candidates survive the filter of 02:5.1: the listing claims mental health ("Psychologist" is `yes` in the committed synonyms), one record has a `mental_health` code and the other an `unclear` code.

Only `ghost-deactivated` and `ghost-no-such-provider` need the Deactivation File; the other four commands do not give it. Without a file, an active record still makes both registry signals clear (registry table, first row).

### Request URLs (02:13.1, 02:13.15, for the replay manifest)

The Demo_Generator builds every URL with `lookup_url` and `search_url` from `check/nppes.py`, and the search parameters with `split_name` from `check/names.py`, so the manifest records exactly what the client sends.

Lookups by number, one each:

```
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000018
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000026
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000034
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000042
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000059
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000067
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000075
```

The last two (revision 8) are sent only by the two pick commands.

The `unknown-two-candidates` listing sends exactly one request. `split_name("Jordan Synthetic")` gives one split, `("jordan", "synthetic")`, because only two tokens remain (a second split needs three). The query plan starts with first name, last name and state; the reply holds 2 results, fewer than 200, so the page is not full and the resolver stops before the taxonomy, city and postal code steps:

```
https://npiregistry.cms.hhs.gov/api/?version=2.1&first_name=jordan&last_name=synthetic&state=OR&limit=200&skip=0
```

Eight requests in all (six until revision 8) for seven reply files; the empty reply file is named twice. A change to `split_name`, `_steps` or `search_url` that changes this URL makes the demo test fail with `NOT_RECORDED`, which is the intended alarm.

### Demo manifest and commands (02:13.19, 02:13.20)

`fixtures/check-demo/demo-synthetic.json`:

```json
{
  "as_of": "2026-11-20T12:00:00Z",
  "listings": [
    {"id": "ghost-deactivated",
     "listing": "fixtures/check-demo/listings/ghost-deactivated-synthetic.json",
     "command": "uv run unghost check --listing fixtures/check-demo/listings/ghost-deactivated-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-deactivated",
     "expected_label": "GHOST", "expected_score": 90,
     "expected_first_line": "Ghost Score 90 (GHOST). 10 reasons; see below."}
  ]
}
```

Revision 8 (02:13.24): the `unknown-two-candidates` entry also holds `picks`, in NPI order:

```json
"picks": [
  {"npi": "3000000067",
   "listing": "fixtures/check-demo/listings/unknown-two-candidates-pick-3000000067-synthetic.json",
   "command": "uv run unghost check --listing fixtures/check-demo/listings/unknown-two-candidates-pick-3000000067-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/unknown-two-candidates-pick-3000000067",
   "expected_label": "RECORDS_MATCH", "expected_score": 0,
   "expected_first_line": "Ghost Score 0 (RECORDS_MATCH). 10 reasons; see below."},
  {"npi": "3000000075", "...": "the same form, UNKNOWN, 35"}
]
```

The pick commands follow the same shell-safe pattern. They are not among the six commands of the README (02:13.20 is unchanged); the README test compares the README with the six `listings[].command` values only.

The six commands, in this order:

```
uv run unghost check --listing fixtures/check-demo/listings/ghost-deactivated-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-deactivated
uv run unghost check --listing fixtures/check-demo/listings/ghost-no-such-provider-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-no-such-provider
uv run unghost check --listing fixtures/check-demo/listings/ghost-specialty-mismatch-synthetic.json --replay fixtures/check-demo --out out/demo/ghost-specialty-mismatch
uv run unghost check --listing fixtures/check-demo/listings/likely-ghost-synthetic.json --replay fixtures/check-demo --out out/demo/likely-ghost
uv run unghost check --listing fixtures/check-demo/listings/records-match-synthetic.json --replay fixtures/check-demo --out out/demo/records-match
uv run unghost check --listing fixtures/check-demo/listings/unknown-two-candidates-synthetic.json --replay fixtures/check-demo --out out/demo/unknown-two-candidates
```

Each command matches `^uv run unghost check( --[a-z-]+ [A-Za-z0-9_./-]+)+$`: forward slashes, no quotes, no spaces inside a value, and none of the characters that PowerShell, bash or zsh treat specially (`$`, `&`, `|`, `;`, `,`, `*`, `?`, `~`, `#`, `@`, braces, parentheses, angle brackets, the backtick and quotes). `out/` is gitignored, and each listing has its own `--out`, so no two kinds of run share a directory. The entry point is `unghost = "unghost.cli.main:main"` in `services/pipeline/pyproject.toml`, installed into the workspace by `uv sync`.

### README (02:13.20)

The root `README.md` gains a section "Run a check offline" with the six commands in one fenced `text` block, in the demo manifest's order, character for character. An example test reads the README, takes every line that starts with `uv run unghost check`, and asserts that the list equals the manifest's commands in order. The Demo_Generator does not write the README; the test is the link.

### Demo_Generator (02:13.14)

`scripts/check_demo_synthetic.py` holds every demo value as a constant, including `AS_OF = "2026-11-20T12:00:00Z"`, which it writes into each sidecar as `created_at`. It builds every request URL with `lookup_url` and `search_url` from `check/nppes.py` and the search parameters with `split_name` from `check/names.py`, and it opens no network connection. `python scripts/check_demo_synthetic.py` writes the demo set. It is run once and its output committed; the tests check the committed content (02:13.15 to 02:13.18), not byte equality with a rerun.

- JSON files: `json.dumps(value, indent=2, sort_keys=True, ensure_ascii=False) + "\n"`, written with `Path.write_bytes`, so line endings are LF on every platform. `.gitattributes` already sets `eol=lf` for text and `binary` for `*.zip`.
- CSV: written as bytes with LF line endings.
- The Deactivation workbook is written with `openpyxl`, as the existing test generators do, and the outer zip with `zipfile`. Every time the generator writes itself (the manifest `as_of`, each sidecar's `created_at`) equals `AS_OF`; the save times that `openpyxl` and `zipfile` stamp into the workbook and the zip are not demo content and are not tested (02:13.14).
- The demo tests also load the zip with `parse_deactivation`, so the workbook passes the spec 01 archive and workbook checks and gives the expected index.

### Synthetic sidecar form (02:13.13) and `fixture_check.py`

```json
{
  "synthetic": true,
  "source_url": null,
  "source_url_reason": "synthetic, generated, no source",
  "source_sha256": "<SHA-256 of the file beside it>",
  "created_at": "2026-11-20T12:00:00Z",
  "generator_path": "scripts/check_demo_synthetic.py"
}
```

Changes to `scripts/kiro/fixture_check.py`:

- `check_sidecar`: the synthetic sidecar form is accepted only for a file under `fixtures/check-demo/`. There, when `synthetic` is `true`, the https rule for `source_url` is replaced by: `source_url` is `null`, `source_url_reason` is exactly "synthetic, generated, no source", `source_sha256` is 64 lower-case hex and equals the SHA-256 of the file beside it, `created_at` is a UTC ISO 8601 date and time with `Z`, `generator_path` names an existing file under `scripts/`, and the file beside it has `synthetic` in its name. Anywhere else, a sidecar with `source_url` as `null` is reported as a problem, whatever its `synthetic` field says (02:13.13). Sidecars without `synthetic: true` keep the current rules.
- `check_file`: a new rule for `fixtures/check-demo/`: every file name contains `synthetic`, every `.json` file parses, every file under `replies/` has an integer `result_count` and a `results` array of objects, and the `README.md` exemption does not apply there.
- The module docstring lists the new rules.

The deeper checks (NPIs, names, phones, reply shape per result, the Deactivation layout, the outcomes) are in `test_demo_set.py`, because they need the package.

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
| Replay directory or manifest unusable (each case of 02:13.12, plus an unusable synthetic classes file) | CLI exit 2 with what was wrong and which entry; no check, nothing under `--out`, the store is never opened (revision 6) | none |
| `--nucc-dir` with `--replay` | CLI exit 2 with the message in "Synthetic taxonomy classes" (revision 6) | none |
| Live and replay runs would share `--out` (02:13.23) | CLI exit 2 naming a new empty directory; nothing under `--out` changes (revision 6) | none |
| A replayed request has no recorded reply | One attempt, error class `NOT_RECORDED`, no wait; the lookup is failed (02:2.4) or the search is failed (02:5.8) (revision 6) | `UNKNOWN` unless another hard signal fired |

User-facing text follows `copy.md`. Example: "We could not reach the federal provider registry (NPPES) within 30 seconds, so this listing is unknown, not a ghost."

## Correctness properties

Each property is a Hypothesis test in `properties/02-ghost-check/`, named `test_p2_<n>_<slug>` with a docstring starting `P2.<n> | Validates: ...`. The fake NPPES API is a pure function from a query to a page, built from a generated provider population; it can repeat pages past `skip=1000` and cap results at 1,200, like the real one.

**P2.1 NPI check digit.** For any 9 digits, appending the Luhn check digit computed with prefix `80840` gives an NPI that is accepted; changing any one digit of an accepted NPI, or any input that is not exactly 10 ASCII digits, is refused. For a whole check of a listing whose NPI fails the check digit: no request names that NPI (every request is a name search), the result carries the note "The NPI shown fails the NPI check digit, so we searched by name.", and the score and every reason equal those of the same listing with the NPI removed, so the failed check digit adds no points and fires nothing (revision 3). For any accepted NPI, changing one digit gives the one-digit typing note, swapping two adjacent different digits gives the swap note, and the same NPI or any other change gives no note, in either argument order. Oracle: an independent Luhn written in the test, plus the CMS example NPI.
Validates: 02:1.2, 02:1.3 | Files: `test_listing.py` (the digit laws), `test_check.py` (the whole check)

**P2.2 Listing normalization.** For any listing, every field keeps its raw value, an absent or unreadable field is `None` with a reason and never `""`, the state is a USPS code or `None`, and normalizing the normalized listing changes nothing.
Validates: 02:1.1, 02:1.4, 02:1.5 | File: `test_listing.py`

**P2.3 The registry table.** For any combination of NPI field (valid, absent, malformed, failing the check digit), lookup outcome (active, empty, failed, not sent), index state (loaded, not cumulative, not loaded) and entry (date or none), `npi_deactivated` and `no_such_provider` take the statuses in the registry table; in particular neither fires when the API returned an active record, `no_such_provider` never fires from a failed lookup, a missing file, a file that is not cumulative or a failed check digit, and an NPI with no valid value takes the last row unless name resolution supplied a record. Revision 8: in every combination, the `npi_deactivated` reason holds `deactivated_on` iff it fired, and then it equals the entry's date as `YYYY-MM-DD`; `no_such_provider` never holds it.
Validates: 02:2.4, 02:3.2, 02:3.3, 02:3.4, 02:3.6, 02:3.7, 02:4.1, 02:4.2, 02:4.3, 02:11.1 | File: `test_registry_signals.py`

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

**P2.13 Every reason cites a record.** For any check run end to end against the fake API and a generated Deactivation File: there is exactly one reason per signal in the signal table's order; every reference resolves to stored bytes whose SHA-256 matches; every source version used is listed; and no result, reason or log line contains any field outside the listing schema (no patient identity, no member id). Every reason has exactly the seven fields of `Reason`, plus `deactivated_on` when it is a fired `npi_deactivated` reason (revision 8, 02:3.7).
Validates: 02:2.5, 02:3.7, 02:9.1, 02:9.2, 02:9.4, 02:9.5 | File: `test_check.py`

**P2.14 Same records, same bytes.** For any listing and stored sources, checking twice with the same check time gives byte-identical canonical JSON, whatever order the stored API bodies were written in; the Scorer gets the same answer from the same inputs.
Validates: 02:8.1, 02:10.1 | File: `test_check.py`

**P2.15 The budget holds.** For any scripted sequence of slow responses, transient failures and `Retry-After` values against a fake clock: the check never waits past 30 seconds after its start (the start comes after the Deactivation load, revision 4); a `Retry-After` longer than the time left ends that lookup as not_checked without waiting and records the value; a lookup within 24 hours of a stored one sends no request; at most one request is in flight at a time, and each request starts at least 1 second after the previous one started.
Validates: 02:2.2, 02:2.3, 02:11.2, 02:11.3 | File: `test_budget.py`

**P2.16 Specialty split (revision 4).** For any specialty synonym listed `yes` and any suffix text, "<synonym> - <suffix>" (and the same with ";", "," or "/" as the separator) claims mental health, whatever the suffix says; for any two synonyms listed `no` joined by any of the separators, the text does not claim mental health; for any parts where no part is `yes` and at least one part is not on the list, the specialty is not on the list (`None`); and a text that is itself on the list keeps its listed answer whatever its parts say. Generated synonym tables and generated suffixes; the committed list is used only to pick real `yes` and `no` entries.
Validates: 02:6.1, 02:6.6 | File: `test_specialty.py`

**P2.17 Replay answers only from the recording (revision 6).** For any generated replay manifest (request URLs in the NPPES API form with odd but legal query text: percent-encoded and plus-encoded values, non-ASCII letters, repeated and reordered parameters; recorded bodies of any bytes up to the 5 MiB cap, including bodies that are not JSON) and any sequence of requests through `NppesClient` with a `ReplayTransport`, `reuse_stored=False` and `min_interval_s=0.0`, against a store that may already hold bodies and api-cache pointers for the same URLs with other bytes and any `fetched_at`: a URL in the manifest, compared as an exact string, gets exactly its recorded bytes, and the body stored under `raw/nppes/api/` has those bytes and their SHA-256, listed in `new_bodies` only when this request stored it first; a URL not in the manifest (including one that differs from a recorded URL only in case, parameter order, encoding or a trailing `&`) ends after exactly one transport call as failed with error class `NOT_RECORDED`; no api-cache pointer is read or written; the clock's `sleep` is never called; and `socket.socket`, `socket.create_connection` and `socket.getaddrinfo` are never called.
Validates: 02:13.1, 02:13.2, 02:13.3, 02:13.4, 02:13.5, 02:13.6 | File: `test_replay.py`

**P2.18 A replay result does not depend on when, where or how often it runs (revision 6).** For any `as_of` (generated instants across time zones and DST transitions, written as UTC whole seconds), any demo listing with the demo replies under a fresh replay manifest holding that `as_of`, any two wall clocks (generated start instants in any time zone, with the process time zone also set through `TZ` and `time.tzset` where the platform has it) and any number of earlier replay runs with the same manifest into the same `--out` (0 to 3): `main([... "--replay", dir, "--json"])` exits with the same code and prints the same stdout bytes; the result's `checked_at`, the `fetched_at` of every NPPES source version and the `fetched_at` of the Deactivation File source version equal `as_of`; the result holds `replay` with `recorded: true`, the manifest's SHA-256 and `as_of`; and the last entry of `notes` is the replay sentence with `as_of` in the form "Nov 9, 2026". Every evidence line and anchor written by the run carries a time read from the wall clock.
Validates: 02:13.7, 02:13.8, 02:13.21 | File: `test_replay.py`

### Testing replay mode (revision 6)

- Files: `properties/02-ghost-check/test_replay.py` (P2.17, P2.18 and the examples for 02:13.1, 02:13.3 to 02:13.12, 02:13.22 and 02:13.23) and `properties/02-ghost-check/test_demo_set.py` (the examples for 02:13.2 and 02:13.13 to 02:13.20, over the committed demo set). The 02:13.2 example lives in `test_demo_set.py` only. Function and docstring naming as for P2.1 to P2.16.
- Generators, in `strategies_02.py`, per `testing.md`: request URLs built from the NPPES API prefix with generated query text in odd but legal forms; recorded bodies including HTML, invalid UTF-8, truncated JSON and empty bytes; `as_of` and wall clock instants drawn as aware datetimes in `zoneinfo` zones, with explicit `@example` instants on the 2026 US DST transitions (Mar 8 and Nov 1, America/New_York and America/Los_Angeles) and on UTC midnight; earlier-run counts 0 to 3.
- Clocks: the wall clock in tests is a `FakeClock`; the system clock is never read by the code under test.
- Network: the `no_network` fixture is on for every test in both files.
- P2.18 runs a full check per example, so it uses its own much smaller example count, set on the test with `@settings`: `max_examples=10` under the `ci` profile and 5 under `dev`, with `deadline=None`, and it is marked `slow`. This is a cost choice, not a weaker law: every example still checks the whole law.
- The demo set tests read the committed files only; they never regenerate into the repository.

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
| 02:13.1 (the CLI part, revision 6) | Example in `test_replay.py`: with `--replay`, `SafeTransport` patched to raise on construction is never built, and `main` with both `transport` and `--replay` raises `ValueError`; P2.17 covers the answers | Structural |
| 02:13.2 (the whole process, revision 6) | Example in `test_demo_set.py` only: each of the six demo commands runs in-process through `main` with `no_network` on only, and exits 0 with zero socket calls; there is no second run with the fixture off. P2.17 covers the client | Six fixed commands |
| 02:13.9 (revision 6) | Example in `test_replay.py`: a check without `--replay` builds `SafeTransport`, its result has no `replay` key, and it writes `{"kind": "live"}` into `run-kind.json` under `--out`, which 02:13.9 now allows explicitly; P2.1 to P2.16 cover the live behavior | One fixed path |
| 02:13.10 (revision 6) | Example in `test_replay.py`: with `Taxonomy.load` and `default_nucc_dir` patched to raise, a replay check succeeds; `versions.synonyms` equals the committed-only version; stdout is the same with and without built files in a temporary NUCC folder; `--nucc-dir` with `--replay` exits 2 and writes nothing | Fixed rule |
| 02:13.11 (revision 6) | Example in `test_replay.py`: `versions.classes` starts with `synthetic/`; a classes file with a code not starting `SYN` exits 2 | Fixed rule |
| 02:13.12 (revision 6) | One example per row of "Manifest validation": exit 2, the message names the entry, `--out` does not exist afterwards (or its tree hash is unchanged) | A fixed list of failure kinds |
| 02:13.13 (revision 6) | Example in `test_demo_set.py`: every file name contains `synthetic`, every non-sidecar file has a sidecar in the synthetic form with the right SHA-256, `created_at` equal to `as_of` and the generator path; a sidecar with `source_url` null outside `fixtures/check-demo/` is reported by `fixture_check.py` | Committed fixed data |
| 02:13.14 (revision 6) | Example in `test_demo_set.py`: `fixture_check.check_paths` over the demo set returns no problems; the demo files' content is checked by the 02:13.15 to 02:13.18 examples | Committed fixed data |
| 02:13.15 (revision 6) | Example in `test_demo_set.py`: every NPI field (listing `npi`, `results[].number`, `number=` in manifest URLs, column A of the Deactivation File) passes the check digit and starts with neither 1 nor 2. NPIs are found by field, not by a 10-digit pattern, because phone numbers are 10 digits too | Committed fixed data |
| 02:13.16 (revision 6) | Example in `test_demo_set.py`: the test walks every field of every demo listing and every recorded reply recursively (`basic` and every entry of `addresses`, `other_names`, `identifiers`, `taxonomies` and, where present, `endpoints`) and checks every name, address, phone, fax, other-name and identifier field by the field-name rules of 02:13.16: every `last_name` or `*_last_name` and the last name a listing `name` splits into contain `Synthetic`; every `organization_name`, `address_1`, `address_2` and listing `address` contains `Synthetic`; every `telephone_number`, `fax_number` and listing `phone` has 10 digits with the last 7 from 5550100 to 5550199; every identifier value (`identifiers[].identifier`, `taxonomies[].license`, `endpoints[].endpoint`, `number`, listing `npi`) contains `SYN` or is a synthetic NPI | Committed fixed data |
| 02:13.17 (revision 6) | Example in `test_demo_set.py`: every reply has the v2.1 shape, every taxonomy code is in the synthetic classes, and the Deactivation File passes `parse_deactivation` with the verified layout and earliest date 2005-06-01 | Committed fixed data |
| 02:13.18, 02:13.19, 02:13.20 (revision 6) | Examples in `test_demo_set.py`: each manifest command, split with `shlex` and the `uv run unghost` prefix dropped, run in-process through `main` with `no_network` on only, exits 0 with zero socket calls and the manifest's first line; the label, score and fired signals equal the "Demo listings" table; each command matches the shell-safe pattern; the README lists the same commands in order, character for character | Six fixed listings |
| 02:13.24 (revision 8) | Examples in `test_demo_set.py`: the replay manifest has the two lookups by number with their replies; each pick's listing equals the `unknown-two-candidates` listing with `npi` set; each pick command, run in-process through `main` with `no_network` on only, exits 0 with zero socket calls and gives the manifest's first line, label and score (`RECORDS_MATCH` 0 and `UNKNOWN` 35); the six demo outcomes are unchanged; the `ghost-deactivated` result's `npi_deactivated` reason holds `deactivated_on` "2025-03-14" | Two fixed picks |
| 02:13.22 (revision 6) | Example in `test_replay.py`: a replay check runs with every `AWS_` variable removed from the environment and `HOME` and `USERPROFILE` pointed at an empty temporary directory, and it succeeds. No repository tree hash is taken, because a hook writing a file during the run would make it flake | One fixed run |
| 02:13.23 (revision 6) | Examples in `test_replay.py`: live then replay, replay then live, replay with manifest A then B, and a directory from before revision 6 holding `raw/nppes/` with no marker followed by a replay run: each exits 2, names a new directory, and leaves the tree hash of `--out` unchanged; same-kind reruns are allowed | Four fixed combinations |

## Traceability

86 criteria in 13 requirements, all active (84 until revision 8 added 02:3.7 and 02:13.24; 61 until revision 6 added 02:13.1 to 02:13.23; 56 until revision 4 added 02:5.8, 02:6.5, 02:6.6, 02:11.4 and 02:12.4). Every criterion is covered by a property or an example test.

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
| 02:3.7 | P2.3, P2.13, example (02:13.24) |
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
| 02:13.1 | P2.17, example |
| 02:13.2 | P2.17, example (`test_demo_set.py` only) |
| 02:13.3 | P2.17 |
| 02:13.4 | P2.17 |
| 02:13.5 | P2.17 |
| 02:13.6 | P2.17 |
| 02:13.7 | P2.18 |
| 02:13.8 | P2.18 |
| 02:13.9 | example |
| 02:13.10 | example |
| 02:13.11 | example |
| 02:13.12 | example |
| 02:13.13 | example |
| 02:13.14 | example |
| 02:13.15 | example |
| 02:13.16 | example |
| 02:13.17 | example |
| 02:13.18 | example |
| 02:13.19 | example |
| 02:13.20 | example |
| 02:13.21 | P2.18, example (02:13.10, the NUCC folder part) |
| 02:13.22 | example |
| 02:13.23 | example |
| 02:13.24 | example |

## Testing strategy

- Properties as listed, at the profiles in `testing.md`. Generators: providers with real NUCC codes drawn from all three classes, names with accents, hyphens, multi-token last names, initials and credentials, addresses with USPS suffix variants, phones in several formats, Deactivation Files in the verified layout.
- No network in tests. The fake API and a scripted transport stand in; the live check is task 8 only, run by hand.
- Fixtures: a small Deactivation File generated in the verified layout (no real NPIs), and API bodies for public organizations only. No individual provider's record is committed, except the synthetic records of fixtures/check-demo/.
- NUCC: unit and property tests use generated codes and a generated classes table, never the real code set. The one test that reads the real file is marked `integration` and names the fetch command when the file is missing.
- Replay mode and the demo set (revision 6): see "Testing replay mode" under Correctness properties. Both files run in the default test run, not under `integration`, because they need no network and no downloaded file.

## Security and privacy

- A listing names a provider, which is public business information. The check stores nothing about who asked; the CLI reads a file and writes under `--out`.
- Raw API bodies are public registry data and are kept for evidence.
- The live check in task 8 writes under an ignored directory; only its label and reason count are reported.
- Revision 6: a replay directory is untrusted input. `load_replay` validates it against the schema above before anything runs, caps every file's size, refuses paths that leave the directory, and checks every SHA-256. Recorded replies are parsed by the same `_shape_ok` as live bodies and never executed. The demo set holds only synthetic names, streets, phones and NPIs that cannot be a real provider's, so nothing in it is personal data.

## Open questions for review

1. Is a listing's specialty matched only exactly (as 02:6.1 says), or should the synonyms list grow from real directory values first? An exact-only list will make many real listings not_checked at first. Partly answered in revision 4: exact matching now applies to the whole text and then to its parts (02:6.6), and the task 8 listing added four synonyms.
2. `TOO_BROAD` after 4 narrowing steps: is 8 name queries per check acceptable to NPPES, given its undocumented throttling?
3. Resolved in revision 2: the NUCC code set is AMA copyright and is never committed; it is downloaded and checked by `scripts/nucc_classes.py`.
4. Revision 6: `uv run` checks that the environment matches the lock file before it runs. After `uv sync` it should need no network, but this has not been measured with the network disabled. If it does reach out, the commands would need `uv run --offline`, which changes the command text the requirements and README fix. To be measured in the first task that runs the demo commands.
5. Revision 6: the `npi_deactivated` detail prints the date as ISO 8601 ("deactivated on 2025-03-14"). `copy.md` asks for "Mar 14, 2025" on tombstones in the UI. The CLI text is unchanged here; spec 04 decides the UI form.
6. Revision 6: an `--out` directory from before revision 6 that holds stored NPPES files and no marker is treated as live, so a replay into it is refused. Directories with only spec 01 output are not affected.
7. Answered: 02:13.14 now says that every time the Demo_Generator writes itself (the manifest `as_of` and each sidecar's `created_at`) equals the `as_of` constant. The times that `openpyxl` (`properties.modified` in `save_workbook`) and `zipfile.writestr` stamp into the workbook and the zip are not demo content and are not tested.
