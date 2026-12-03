# Design: 01 ingest-cms-puf

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Nov 7, 2026 | First draft; assumed a CSV |
| 2 | Nov 7, 2026 | Aligned with `docs/sources/mr-puf-verified.md`. XLSX reader replaces the CSV reader. Numeric `Issuer ID` rendering. Plan years 2026 and 2027 configured with verified hashes. Redacted fixtures and the Fixture_Script. Only the Run_Coordinator appends evidence. One `probe_all` Lambda replaces the per-host Map (the Map pattern moves to spec 02, where files are large). Module names in US English (`normalize.py`, `summarize_probe`). Properties P1.7, P1.8 and P1.11 retired; P1.51 to P1.61 added; nothing renumbered |
| 3 | Nov 8, 2026 | Redaction also clears the `creator` and `lastModifiedBy` document properties (01:15.3), refuses workbooks with formulas, and writes sidecars as `<fixture>.zip.source.json`. Recorded in this table in revision 4; the design text was changed on Nov 8 |
| 4 | Nov 9, 2026 | Evidence anchor: 01:11.9 and P1.62 added, with the anchor storage layout, the `Anchor` model and the publish and verify algorithm. P1.43 now says the final line needs a witness (the head hint or an anchor). P1.5 gains the unsafe-entry-name clause that its algorithm paragraph already had. Traceability regenerated. No property renumbered or reused |
| 5 | Nov 14, 2026 | P1.62 rewritten: the newest anchor names the chain tip at publish time and the links cover every earlier line, so a run that appends across midnight is handled and no date is skipped. The task 9 decisions are accepted and recorded in "Ingest path decisions (task 9)". A failed anchor publish stays non-fatal and is reported as `anchor_error` in the run record and the last log line. The Redaction section says what a Tech POC cell with no domain becomes. Tasks 10 to 18 deferred until after submission. No requirement changed, no property renumbered or reused. Approved Nov 15, 2026 |
| 6 | Nov 15, 2026 | 01:11.9 reworded to match P1.62 (requirements revision 6). The sidecar `redaction_rule` now describes the placeholder and the whitespace rule; both sidecars regenerated, fixture bytes unchanged. P1.57's leak check becomes a differential oracle (same row with and without the hyperlink). Deferred tasks moved under their own heading in `tasks.md`. Approval pending |
| 7 | Dec 3, 2026 | Spec 08 task 7.1: the table "Properties waiting for deferred tasks" names the 19 properties whose tests belong to tasks 10 to 14, deferred by decision 0002, so `scripts/kiro/property_coverage.py` can tell them from a missing test. No property, criterion or task changed. |

## Overview

Spec 01 turns one public CMS file per plan year into three things later specs depend on:

1. A versioned, normalized table of every ACA Marketplace issuer row in the MR-PUF.
2. A finding for every issuer saying whether its required index file is reachable and valid, with the bytes we saw as evidence.
3. A handoff list of provider and plan file URLs for spec 02 to fetch.

It also builds the evidence chain writer, the content-addressed blob store and the safe HTTP transport, which specs 02 to 14 reuse.

Everything runs the same way locally (`unghost puf ... --out ./out`; `data/` is reserved for committed schemas) and on AWS (`IngestPuf` state machine). Pure functions do the parsing, normalizing and classifying. I/O sits behind three injected interfaces (blob store, transport, clock), so property tests never touch the network or the system clock.

Real scale, from `docs/sources/mr-puf-verified.md`: per plan year one archive of about 18 KB holding one workbook of about 20 KB, 317 to 346 rows, about 100 distinct index URLs on about 85 hosts. One probe run is about a hundred requests.

## Deviations from `TECHNICAL_DESIGN.md`

| Technical design | This spec | Why |
|---|---|---|
| Normalized output at `sources/puf/2026.parquet` | `sources/puf/plan_year=2026/version=<sha256>/puf.parquet` plus a manifest pointer | `data-rules.md` forbids overwriting a version; the manifest is the "current" pointer |
| Evidence lines in `evidence/YYYY/MM/DD/*.jsonl` | Authoritative lines at `evidence/chain/<seq>.json`, written with S3 `If-None-Match: *`; daily JSONL files become a derived export written by `NightlyRefresh` | S3 cannot append. A sequence-keyed, write-once object per line keeps the chain linear under concurrent writers without a database |
| Evidence line `{ ts, kind, ref, payload_hash, prev_hash }` | Adds `seq` | Needed for the write-once slot and for "first broken link" reports |
| Lambda `fetch_index` | One Lambda `probe_all` with an in-process scheduler: one request in flight per host, 20 in total | About a hundred requests per run fit in one invocation. Revision 1 used a Step Functions Map over hosts; that pattern moves to spec 02 |
| PUF "contact" kept | Only the Tech POC email domain kept in normalized data | The emails are personal work addresses of named staff; `data-rules.md` minimization. The raw file stays in S3 as CMS published it |
| One plan year (2026) | 2026 and 2027 configured; 2026 is the audit default | Both are live during the hackathon: 2026 plans are in force and 2027 open enrollment runs Nov 1 to Jan 15 |

## Architecture

```mermaid
flowchart TD
  T[On demand, CLI or NightlyRefresh] --> SM[IngestPuf state machine]
  SM --> Y{plan_year given?}
  Y -->|no| MY{{Map over configured plan years}}
  Y -->|yes| L1
  MY --> L1[acquire_lock for the plan year]
  L1 -->|held| SK[End: SKIPPED_LOCKED]
  L1 --> F[fetch_puf: download, archive and workbook checks, parse, normalize, write version, evidence]
  F --> P[probe_all: eligible rows, issuer filter, per-host scheduler, store bodies]
  F -.unchanged.-> P
  P --> S[summarize_probe: findings, summary, handoff, evidence, manifest]
  S --> Q[(SQS provider-file-fetch)]
  S --> R[release_lock]
  SM -.catch any failure.-> R
  F --> B[(S3 raw and sources)]
  P --> B
  S --> B
  F --> E[(S3 evidence chain)]
  S --> E
  L1 --> D[(DynamoDB job table: lock and run records)]
```

- Mode `ingest` runs fetch, then probe. Mode `probe` starts at `probe_all` with the current manifest version (01:13.3).
- Without a plan year, an inline Map runs the per-year flow once per configured plan year, each with its own lock, manifest and outputs (01:13.5).
- `probe_all` has a 15 minute Lambda timeout, a 12 minute budget per host and a 13 minute budget per run (01:8.5, 01:8.6).
- State machine timeout 2.5 hours; lock expiry 3 hours (01:13.1).
- Every task that leaves AWS has retries with backoff; a top-level `Catch` routes to `release_lock` and then fails the execution (01:13.2).
- `fetch_puf` and `summarize_probe` host Run_Coordinator steps and are the only functions allowed to write `evidence/` (01:11.8).

## Components and interfaces

Python 3.12 package `unghost` under `services/pipeline/src/unghost/`. All module names use US English.

| Component | Module | Pure | Responsibility |
|---|---|---|---|
| BlobStore | `common/storage.py` | no | `get`, `put_if_absent`, `put_if_match(etag)`, `exists`, `list`. `S3BlobStore` uses S3 conditional writes; `LocalBlobStore` uses `O_EXCL` create and an ETag file |
| Transport | `common/http_safe.py` | no | `SafeTransport.fetch(url, limits) -> Hop[]`: resolves, checks every address, connects to the checked IP with SNI and certificate checks for the host name, follows redirects manually, caps the body |
| Clock | `common/clock.py` | no | `now()` and `sleep()`; a fake clock in tests |
| Hashing | `common/hashing.py` | yes | `sha256_hex(bytes)`, `canonical(obj)` via the `rfc8785` package |
| PUF_Fetcher | `puf/fetch.py`, `puf/archive.py` | archive checks pure | Download or read file, archive size and entry checks, workbook extraction, source versions, verified-hash comparison. Returns artifact references to the coordinator |
| PUF_Parser | `puf/workbook.py`, `puf/parse.py`, `puf/normalize.py` | yes | Workbook safety checks, worksheet to `PufRow[]`, cell rendering, normalizers, `url_key`, duplicates, shared index sets |
| Index_Prober | `puf/probe.py`, `puf/schedule.py`, `puf/classify.py` | classify and schedule pure | Retry loop, per-host and per-run budgets, the in-process scheduler; `classify(hops) -> ProbeResult` |
| Finding_Builder | `puf/findings.py` | yes | Rows plus probe results to findings and summary |
| Handoff_Publisher | `puf/handoff.py` | key derivation pure | Build messages, write `handoff.jsonl`, send to SQS in batches of 10 |
| Evidence_Writer | `evidence/writer.py` | link logic pure | `append(kind, ref, payload_hash) -> EvidenceLine`, `verify(anchor=None) -> VerifyReport`, `publish_anchor() -> Anchor \| None` (reading, `verify_chain` and `latest_anchor` live in `evidence/chain.py`) |
| Run_Coordinator | `puf/coordinator.py` | no | Lock, run record, manifest compare-and-swap, every evidence append, metrics, alarm metric |
| Ingest_CLI | `cli/main.py` (entry point `unghost`) | no | `argparse` commands from 01:12.1 wired to the same coordinator with `LocalBlobStore` and a local queue file |
| Fixture_Script | `scripts/puf_fixture.py` (outside the package) | redaction pure | Downloads the real archive into `fixtures/puf/raw/`, checks its SHA-256, writes the redacted fixture and its sidecar (Requirement 15) |

Lambda handlers in `services/pipeline/src/unghost/handlers/` (`fetch_puf.py`, `probe_all.py`, `summarize_probe.py`, `lock.py`) are thin: build the real `S3BlobStore`, `SafeTransport` and clock, call the coordinator or prober, return small JSON.

Only `puf/coordinator.py` imports `evidence/writer.py`. An import rule in CI (`import-linter` contract) fails the build if any other module in `unghost.puf` imports it (01:11.8).

Dependencies: `openpyxl` (workbook), `defusedxml` (installed so `openpyxl` parses XML with DTDs and entities refused), `pyarrow` (parquet), `urllib3` 2.x (transport), `boto3`, `rfc8785` (JCS). Dev: `pytest`, `hypothesis`, `import-linter`, `moto` for integration tests only. Zip uses the standard library.

## Configuration

`puf/config.py` holds a table, not code paths:

| Key | Value | Note |
|---|---|---|
| `sources["2026"]` | URL `https://download.cms.gov/marketplace-puf/2026/machine-readable-url-puf.zip`, verified SHA-256 `0e4defdf96866d41e9ddb76221ac726bb80dff95750754302271338548ec3dad`, posted May 20, 2026 | From `docs/sources/mr-puf-verified.md` |
| `sources["2027"]` | URL `https://download.cms.gov/marketplace-puf/2027/machine-readable-url-puf.zip`, verified SHA-256 `5ea57d9db198f82f8d7cd8ec7d748e7a7a180d276d6c94591786056d353ff4de`, posted Oct 30, 2026 | Same source |
| `default_plan_year` | `2026` | Read by later specs for audit mode; the CLI still requires `--plan-year` |
| `headers` | `state`: `State`; `issuer_id`: `Issuer ID`; `index_url`: `URL Submitted`; `tech_poc_email`: `Tech POC Email`, `Technical POC Email` | File spelling first, dictionary label as an alias |
| `limits` | archive 10 MB, archive expanded 50 MB, workbook parts 20 MB, rows 10,000, columns 50, index body 5 MB, redirects 5, timeouts 10/30/60 s, attempts 3, backoff base 2 s cap 30 s, `Retry-After` cap 120 s, host budget 12 min, run budget 13 min, concurrency 20 | One place, referenced by properties |
| `user_agent` | `Unghost/<version> (+https://<site>/about-our-crawler)` | From `data-rules.md` |

A verified hash is a reference point, not a gate: CMS may republish a corrected file. A different hash ingests normally and the summary says `CHANGED_SINCE_VERIFIED` (01:1.10).

## Data models

All identifiers are strings. Timestamps are UTC ISO 8601 with `Z`.

```python
CellType = Literal["number", "text", "boolean", "error", "date", "empty"]

class RawCell(TypedDict):
    text: str | None     # text cells as stored; numbers as repr (int -> "12345", float -> "12345.0"); None when empty
    type: CellType

class SourceVersion(TypedDict):
    url: str             # https://... or file:<name>
    fetched_at: str
    sha256: str          # 64 lower-case hex
    bytes: int

class PufRow(TypedDict):
    plan_year: str
    row_number: int      # worksheet row number, 1-based, as Excel shows it
    raw: dict[str, RawCell]             # state, issuer_id, index_url, tech_poc_email as published
    state: str | None
    issuer_id: str | None               # exactly 5 ASCII digits or None
    index_url: str | None               # trimmed cell text, never rewritten
    url_key: str | None
    tech_poc_domain: str | None
    row_status: Literal["valid", "invalid"]
    findings: list[str]                 # codes, sorted; UNSUPPORTED_CELL_TYPE carries the column, e.g. "UNSUPPORTED_CELL_TYPE@issuer_id"
    duplicate_of_rows: list[int]
    shared_index_count: int | None
    source_sha256: str                  # archive sha256

class Hop(TypedDict):
    url: str
    resolved_ip: str | None
    status: int | None
    location: str | None
    error_class: str | None             # e.g. "CertificateExpired", no stack trace

class ProbeResult(TypedDict):
    run_id: str
    url_key: str
    requested_url: str
    hops: list[Hop]
    final_url: str | None
    http_status: int | None
    outcome: Outcome
    warnings: list[str]                 # BOM_PRESENT, UNEXPECTED_CONTENT_TYPE, INVALID_LISTED_URL@<field>[<i>], MISSING_PLAN_URLS ...
    body_bytes: int
    body_sha256: str | None
    provider_urls: list[str]            # valid, distinct, first-occurrence order
    plan_urls: list[str]
    formulary_url_count: int
    started_at: str
    duration_ms: int
    attempts: int
    retry_after_s: int | None

class IssuerFinding(TypedDict):
    plan_year: str; state: str | None; issuer_id: str | None; row_number: int
    url_key: str | None; outcome: Outcome | Literal["NOT_PROBED_INVALID_ROW"]
    row_codes: list[str]; probe_ref: str | None; body_sha256: str | None
    source_sha256: str; source_evidence_seq: int     # evidence line of the MR-PUF version the row came from

class HandoffMessage(TypedDict):
    plan_year: str; state: str; issuer_id: str
    kind: Literal["provider_file", "plan_file"]
    url: str; index_sha256: str; run_id: str; idempotency_key: str

class EvidenceLine(TypedDict):
    seq: int; ts: str; kind: str; ref: str; payload_hash: str; prev_hash: str

class Anchor(TypedDict):
    seq: int            # the chain's last line when the anchor was published
    line_hash: str      # sha256 of that line's canonical form
    utc_date: str       # YYYY-MM-DD, the UTC date of that line's ts (the day the chain grew)
    published_at: str   # UTC ISO 8601 with Z, when the anchor was written
```

Evidence `kind` values used here: `source` (archive), `normalized` (parquet), `findings`, `handoff`, `source-fetch-failed`.

Summary warnings and flags: `EXTRA_WORKSHEETS`, `EXTRA_ENTRIES`, `CHANGED_SINCE_VERIFIED`, plus `sheet_name`, `extra_headers`, `workbook_sha256`.

### Storage layout

```
raw/puf/<plan_year>/<sha256>.zip
raw/index/<sha256(url_key)>/<body_sha256>.json
sources/puf/plan_year=<yyyy>/version=<sha256>/puf.parquet
sources/puf/plan_year=<yyyy>/version=<sha256>/summary.json
sources/puf/plan_year=<yyyy>/probes/run=<run_id>/results.jsonl
sources/puf/plan_year=<yyyy>/probes/run=<run_id>/findings.parquet
sources/puf/plan_year=<yyyy>/probes/run=<run_id>/summary.json
sources/puf/plan_year=<yyyy>/probes/run=<run_id>/handoff.jsonl
sources/manifest/cms-mr-puf-<yyyy>.json
evidence/chain/<seq, 12 digits>.json
evidence/head.json
evidence/anchors/<seq, 12 digits>.json     the only part of evidence/ that is publicly readable (01:11.9)
sources/puf/plan_year=<yyyy>/failures/<run_id>.json   payload of a source-fetch-failed line (revision 5)
runs/<run_id>.json                         the run record, rewritten once when the run ends (revision 5)
```

Every key under `raw/`, `sources/` (except the manifest) and `evidence/chain/` is written once with `put_if_absent`. The bucket policy denies `PutObject` without `If-None-Match` on those prefixes and denies `DeleteObject` to every pipeline role. Versioning stays on.

`raw/puf/` holds the personal work emails CMS published. It is tagged `data-class=sensitive`, never served through CloudFront, and never copied into a preset or a public download; anything public uses the redacted form.

### Fixture layout (Requirement 15)

```
fixtures/puf/raw/                                       gitignored; real downloads only
fixtures/puf/2026/machine-readable-url-puf-2026-redacted.zip
fixtures/puf/2026/machine-readable-url-puf-2026-redacted.zip.source.json
fixtures/puf/2027/machine-readable-url-puf-2027-redacted.zip
fixtures/puf/2027/machine-readable-url-puf-2027-redacted.zip.source.json
fixtures/index/<issuer>/<name>.json + .source.json       captured real index files
```

The redacted zip holds one entry with the original name, `machine-readable-url-puf.xlsx`, so the fixture exercises the same archive checks as the real file. Sidecar fields: `plan_year`, `source_url`, `source_sha256`, `source_bytes`, `posted`, `redacted_sha256`, `redaction_rule` (the `REDACTION_RULE` text in `scripts/puf_fixture.py`: domain, or the placeholder `redacted` for a cell with no domain, whitespace-only cells left as published, the two name properties cleared, nothing else changed), `created_at`, `script_version`. Tests that ingest a redacted fixture inject a config whose verified hash is the redacted hash.

### Manifest

```json
{
  "source": "cms-mr-puf",
  "plan_year": "2026",
  "current": {
    "archive": { "url": "...", "fetched_at": "...", "sha256": "...", "bytes": 0 },
    "workbook_sha256": "...",
    "sheet_name": "05.20.2026 MR PUF",
    "matches_verified": true,
    "parquet_key": "sources/puf/plan_year=2026/version=<sha>/puf.parquet",
    "evidence_seq": 0
  },
  "history": [ { "sha256": "...", "fetched_at": "...", "evidence_seq": 0 } ],
  "last_probe": { "run_id": "...", "completed_at": "...", "summary_key": "..." }
}
```

Updated only with `put_if_match(etag)` (01:5.5).

### DynamoDB (`job` table from the technical design)

- Lock: `pk=LOCK#PUF#<plan_year>`, attributes `run_id`, `expires_at` (epoch seconds, also the TTL attribute). Acquire with a conditional put: `attribute_not_exists(pk) OR expires_at < :now`. Release with a conditional delete on `run_id = :mine`.
- Run record (superseded in revision 5: the record lives at `runs/<run_id>.json`, see "Ingest path decisions (task 9)"): `pk=JOB#<run_id>`, type `puf_ingest` or `puf_probe`, plan year, status (`RUNNING`, `COMPLETED`, `COMPLETED_PARTIAL`, `UNCHANGED`, `SKIPPED_LOCKED`, `FAILED`), counts, output keys.
- Local mode uses a lock file per plan year created with `O_EXCL` that holds the same fields.

## Algorithms

### Archive checks (01:1.7)

Read the zip central directory first. Reject before extraction if the archive exceeds 10 MB, if the count of entries ending in `.xlsx` (case-insensitive) is not exactly 1, or if any entry name contains `..` or starts with `/`. Other entries are listed in the summary as `EXTRA_ENTRIES` and not extracted. Extract the workbook by streaming and counting bytes; stop and reject at 50 MB, whatever the declared size says.

### Workbook checks and reading (01:1.8, 01:2)

An XLSX file is itself a zip of XML parts, so it gets its own limits.

1. Open the workbook bytes as a zip. Sum the declared uncompressed sizes of all parts and reject over 20 MB; while reading each part, count real bytes and reject at 20 MB whatever was declared.
2. Scan each XML part for `<!DOCTYPE` and `<!ENTITY` before parsing and reject if found. `defusedxml` is installed as a second line of defense.
3. Load with `openpyxl.load_workbook(data_only=True, keep_links=False)` in full mode (needed for hyperlinks; memory is bounded by step 1). Read `wb.worksheets[0]`; if `len(wb.worksheets) > 1`, add `EXTRA_WORKSHEETS` with the names (01:2.8).
4. Iterate rows, counting; reject at row 10,001 or column 51 regardless of the sheet's declared dimension.
5. The header row is the first row with a non-empty cell (01:2.9). Map `casefold(strip(h))` against each field's configured names and aliases. Missing fields fail the run (01:2.4). Unknown headers go to `extra_headers` (01:2.5).
6. Each later row whose mapped and unmapped cells are all empty or whitespace is skipped. Every other row becomes a `PufRow` with its worksheet row number (01:2.11).

### Cell typing and rendering (01:2.10, 01:3.1, 01:3.3)

Typing is decided in this order, because Python's `bool` is a subclass of `int` and `openpyxl` returns dates as `datetime`:

| Order | Cell | `RawCell.type` | Effect on a required field |
|---|---|---|---|
| 1 | `None`, or text that is empty after trimming | `empty` | the field is empty |
| 2 | `data_type == "e"` | `error` | `UNSUPPORTED_CELL_TYPE@<field>`, row invalid |
| 3 | `data_type == "b"` or `isinstance(value, bool)` | `boolean` | `UNSUPPORTED_CELL_TYPE@<field>`, row invalid |
| 4 | `datetime`, `date`, `time` or `timedelta` value | `date` | `UNSUPPORTED_CELL_TYPE@<field>`, row invalid |
| 5 | `int` or `float` | `number` | rendered by the number rule |
| 6 | `str` | `text` | trimmed |

Number rule: a finite value with no fractional part and not negative renders as `str(int(value))`; anything else does not render, and for `issuer_id` gives `INVALID_ISSUER_ID`. Five-digit integers are exact in IEEE 754 doubles, so `12345.0` stored by Excel renders as `12345`. A number in a text field (`state`, `index_url`, `tech_poc_email`) is rendered the same way and then fails that field's own validation.

Formula cells are read by their cached result (`data_only=True`) and never evaluated. A formula with no cached result reads as empty.

Hyperlinks (01:3.10): if `cell.hyperlink` is set on an `index_url` cell and its target, trimmed, differs from the trimmed cell text, add `HYPERLINK_TARGET_DIFFERS`. The cell text is what we use and store.

### Normalizers (01:3)

| Field | Rule | Codes |
|---|---|---|
| `state` | `strip().upper()`; valid if in the set of 50 states, `DC`, `AS`, `GU`, `MP`, `PR`, `VI` | `INVALID_STATE` |
| `issuer_id` | rendered text; valid iff it matches `^[0-9]{5}$` with ASCII digits only (no `\d`, which accepts other scripts); never padded | `INVALID_ISSUER_ID` |
| `index_url` | `strip()`; `urlsplit`; valid iff scheme in `http`, `https`, non-empty host, no user info | `MISSING_INDEX_URL`, `INVALID_INDEX_URL`, `INDEX_URL_NOT_HTTPS`, `HYPERLINK_TARGET_DIFFERS` |
| `url_key` | lower-case scheme; host lower-cased and IDNA encoded; drop `:80` for http and `:443` for https; empty path becomes `/`; drop the fragment; keep path and query bytes as given | none |
| `tech_poc_domain` | text after the last `@`, or the whole value if it has no `@`; stripped and lower-cased; valid if it contains a dot and no spaces | `MISSING_TECH_POC_DOMAIN` (row stays valid) |

`row_status` is `invalid` when any of `UNSUPPORTED_CELL_TYPE`, `INVALID_STATE`, `INVALID_ISSUER_ID`, `MISSING_INDEX_URL`, `INVALID_INDEX_URL` is present. `DUPLICATE_ISSUER_ROW`, `INDEX_URL_NOT_HTTPS`, `HYPERLINK_TARGET_DIFFERS` and `MISSING_TECH_POC_DOMAIN` are findings on a valid row.

### Redaction (Fixture_Script, 01:15.3)

`redact(workbook)`: for every data row of the first worksheet, replace the Tech POC Email text cell's value with `tech_poc_domain` of that value, keep it a text cell, write the fixed placeholder `redacted` (no dot, so no domain) when the value has no domain, leave an empty or whitespace-only cell as it is, remove any hyperlink on it, and change no other cell. Cells of other types (numbers, booleans, dates, Excel errors such as `#N/A`, which `openpyxl` returns as a string with data type `e`) are left as published. Clear the workbook's `creator` and `lastModifiedBy` document properties: the real files name a CMS staff member in `lastModifiedBy` (found when the fixtures were first generated, Nov 8, 2026). Refuse workbooks that contain formulas, because saving with `openpyxl` drops cached results. Save with `openpyxl`, then rewrite the zip with fixed entry timestamps and the original `modified` time so the same input gives the same bytes, and wrap it in a zip with the original entry name. The redacted file is checked before it is written: no `@` in any part.

### Deterministic parquet (01:5.2)

Fixed `pyarrow` version pinned in the lockfile; explicit schema (all identifier columns `string`); `compression="zstd"`, `compression_level=3`; dictionary encoding on for `state` only; statistics on; no pandas metadata; one row group; rows sorted by `(state or "", issuer_id or "", row_number)`.

### Probe classification (01:7)

`classify` takes the hop list and body and returns the first matching outcome in this order:

| Order | Outcome | Condition | Transient |
|---|---|---|---|
| 1 | `BLOCKED_PORT` | a hop's port is not 80 or 443 | no |
| 2 | `BLOCKED_ADDRESS` | a hop's host resolves to any address in a blocked range | no |
| 3 | `DNS_FAILURE` | name does not resolve | only for SERVFAIL or resolver timeout |
| 4 | `CONNECTION_FAILURE` | refused, reset, unreachable | yes |
| 5 | `TLS_FAILURE` | certificate or handshake failure; `error_class` names it | no |
| 6 | `TIMEOUT` | connect, read or total limit | yes |
| 7 | `INSECURE_REDIRECT` | `https` hop redirects to `http` | no |
| 8 | `TOO_MANY_REDIRECTS` | a sixth redirect | no |
| 9 | `HTTP_ERROR` | final status not 2xx | 429 and 5xx only |
| 10 | `RESPONSE_TOO_LARGE` | body over 5 MB | no |
| 11 | `EMPTY_BODY` | zero bytes, or whitespace only | no |
| 12 | `NOT_JSON` | first non-whitespace byte after an optional BOM is `<` | no |
| 13 | `INVALID_UTF8` | strict UTF-8 decode fails (becomes `NOT_JSON` if `Content-Type` is `text/html`) | no |
| 14 | `NOT_JSON` | does not parse and `Content-Type` is `text/html` | no |
| 15 | `TRUNCATED_JSON` | does not parse and the prefix scanner says the text is a viable prefix | no |
| 16 | `INVALID_JSON` | does not parse | no |
| 17 | `SCHEMA_INVALID` | top level not an object, or one of the three arrays present with a non-array value or non-string items | no |
| 18 | `NO_PROVIDER_URLS` | `provider_urls` absent, empty, or no valid entry | no |
| 19 | `REACHABLE_VALID` | otherwise | not applicable |

Plus `NOT_PROBED_TIME_BUDGET` (set by the prober, not by `classify`) and `NOT_PROBED_INVALID_ROW` (set by the Finding_Builder).

These cover every failure kind in the medRxiv error study (HTML instead of JSON, invalid UTF-8, truncated JSON, TLS and network failures). The study's largest category, issuer id mismatches between plan files and the MR-PUF, needs `plans.json` and belongs to spec 02.

Blocked ranges: everything for which Python's `ipaddress` reports `is_private`, `is_loopback`, `is_link_local`, `is_multicast`, `is_unspecified` or `is_reserved`, plus `100.64.0.0/10`, and IPv4-mapped IPv6 addresses checked as their IPv4 form. If any address in the DNS answer is blocked, the hop is blocked, even if others are public.

Truncation: a JSON parse error position is not a reliable truncation signal (an unterminated string reports the position where the string started). `TRUNCATED_JSON` is decided by a small scanner that walks the text with a JSON state stack and reports "viable prefix" when it reaches the end of input with no lexical error and an open structure, string, number or literal.

Warnings that do not change the outcome: `BOM_PRESENT`, `UNEXPECTED_CONTENT_TYPE` (parsed fine but not `application/json`), `MISSING_PLAN_URLS`, `MISSING_FORMULARY_URLS`, `INVALID_LISTED_URL@<field>[<i>]`, `DUPLICATE_LISTED_URL@<field>[<i>]`.

### Scheduling, retry and budgets (01:8)

`schedule.py` is a pure planner: given URLs grouped by host, it yields work so that each host has one URL in flight and at most 20 hosts are active. `probe_all` runs it on a thread pool of 20 workers.

Attempt `k` (1-based) that ends transient waits `uniform(0, min(30, 2 * 2**(k-1)))` seconds, unless `Retry-After` (seconds or HTTP date) is present on a 429 or 503: then it waits `max(that, jitter)` if at most 120 seconds, or stops with `retry_after_s` recorded. At most 3 attempts. Before each attempt, the worker checks the injected clock against the 12 minute host budget and the 13 minute run budget; URLs not started get `NOT_PROBED_TIME_BUDGET`.

### Handoff key (01:10.3)

`idempotency_key = sha256(canonical([plan_year, issuer_id, kind, url, index_sha256]))`. Canonical JSON of an array is length-safe; joining fields with a delimiter is not, because URLs may contain any delimiter.

### Evidence append (01:11)

Called only by the Run_Coordinator (01:11.8).

1. Read `evidence/head.json` (a hint: `seq`, `line_hash`). Probe forward: while `evidence/chain/<seq+1>` exists, read it and advance. This finds the true tip even if the head hint is stale.
2. Build the line with `seq = tip.seq + 1`, `prev_hash = sha256(canonical(tip line))` (64 zeros for `seq = 0`).
3. `put_if_absent(evidence/chain/<seq>.json, canonical(line))`. On a conflict, go back to step 1. Give up after 10 conflicts and fail the run.
4. Best-effort `put_if_match` of the head hint. A failure here is harmless.

`verify()` walks `seq = 0, 1, 2, ...` until the first missing slot, recomputing each link, and returns `{ intact, length, first_broken_seq, reason }`. It also checks that no slot is missing while later slots exist, and checks the head hint and an optional anchor as witnesses for the lines they name.

### Evidence anchor (01:11.9)

Each line commits to the one before it, so a change to any line but the last breaks a later link. The last line has no successor, so a change to it is visible only to a witness outside the chain. The head hint is such a witness only while it is trusted, and it sits in the same bucket. An anchor is the same fact published where the writer cannot rewrite it.

- Layout: `evidence/anchors/<seq, 12 digits>.json` holds an `Anchor`, written once with `put_if_absent`. `utc_date` is the UTC date of the anchored line's `ts`, so a run that crosses midnight still anchors the day the chain grew. This prefix is the only part of `evidence/` served publicly (task 17.1), so the status page and `GET /sources` (spec 10) can show the newest anchor and anyone can compare it with the chain.
- Publish: after its last append, and only when the run appended, the Run_Coordinator calls `publish_anchor()`. It finds the tip with the same probe as append and writes the anchor named by the tip's `seq`. If that anchor already exists the tip has not moved since it was published; nothing is written and the call returns `None`. Every run that appended ends with this step, so the newest anchor always names the tip at the time it was published, every earlier line is covered by the links, and `NightlyRefresh` needs no separate step. A run that appends on both sides of midnight publishes one anchor, dated the day of its tip; the day before gets no anchor from that run (revision 5).
- A failed publish does not fail the run: the run keeps its own status, and `anchor_error` is written to the run record and to the run's last log line (revision 5). The next run that appends publishes an anchor that covers the missed tip through the links.
- Newest anchor: `latest_anchor(store)` in `chain.py` lists `evidence/anchors/` and returns the anchor with the highest `seq`, or `None`.
- Verify: `verify(anchor=...)` treats an anchor like the head hint. The line it names must exist and hash to `line_hash`; a changed final line is reported at its own `seq`; an anchor naming a line beyond the chain reports the removed tail at the first missing `seq`. An anchor older than the tip, with a correct hash, leaves the chain intact.
- Limits: an anchor does not stop someone with write access to the bucket from removing both the chain tail and the anchor. IAM denies `DeleteObject`, the bucket policy denies overwrites (task 17.1), and the copy of the newest anchor shown on the status page is the check that does not depend on the bucket.

### Ingest path decisions (task 9)

Accepted in revision 5. Where this table and an earlier section disagree, this table wins.

| Topic | Decision |
|---|---|
| Lock store | Only `LocalLockStore` (`puf/lock.py`) exists: a hard-linked lock file per plan year, takeover of an expired lock under a guard file, release only by the holder, free when `expires_at < now`. The DynamoDB conditional put and delete arrive with task 17.2 behind the same `LockStore` protocol |
| Retry `decide()` | `decide(attempt, transient, retry_after, jitter, *, now=None)`. The keyword `now` lets an HTTP-date `Retry-After` be turned into seconds; without it only whole seconds are read. `run_with_retries(attempt, judge, clock, rng)` drives it |
| Result type | `run_ingest` returns an `IngestResult` dataclass (`run_id`, `plan_year`, `status`, `error`, `error_class`, `configured_years`, `holder_run_id`, `version`, `parquet_key`, `summary_key`, `evidence_seqs`, `anchor`, `anchor_error`, `retry_after_s`, `started_at`), not a dict |
| Run record | `runs/<run_id>.json` in the blob store, in both modes: written with `put_if_absent` when the run starts and rewritten once with `put_if_match` when it ends. It holds the result fields above, including `anchor_error`. DynamoDB holds only the lock |
| Failed download | The payload of the `source-fetch-failed` line (`plan_year`, `run_id`, `error_class`, `attempts`, `status`, `retry_after_s`, `failed_at`) is written once to `sources/puf/plan_year=<yyyy>/failures/<run_id>.json`; the line's `ref` is that key and its `payload_hash` the SHA-256 of those bytes |
| `evidence_seq` | `current.evidence_seq` and each `history[].evidence_seq` in the manifest name the `normalized` line of that version, the last line its ingest appended |
| Rejected archives | An archive that fails the archive, workbook or header checks is not stored under `raw/puf/`; the run record names the error. Only an archive that parsed is stored |
| Limits | `IngestLimits` in `puf/config.py` carries the archive and workbook limits of 01:1.7 and 01:1.8 with the spec's values as defaults; tests pass narrower ones |
| Anchor failure | Non-fatal. `anchor_error` is set on the result, written to the run record, and included in the run's last log line |


## Error handling

| Situation | Behavior | Run status |
|---|---|---|
| No source URL for the plan year | Stop before any request, list configured years | `FAILED`, exit 1 |
| Download fails after retries | Manifest untouched, `source-fetch-failed` evidence line appended by the coordinator, `SourceFetchFailed` metric | `FAILED` |
| Archive, workbook or header check fails | Manifest untouched, error names what was found and which limit was hit | `FAILED` |
| Archive differs from the verified hash | Ingest proceeds, summary says `CHANGED_SINCE_VERIFIED` with both hashes | `COMPLETED` |
| Same archive as current | Nothing written but the run record; probe continues on the current version | `UNCHANGED` |
| Bad rows | Recorded as findings on the rows | `COMPLETED` |
| Unreachable or invalid index files | Recorded as issuer file findings | `COMPLETED` |
| Manifest compare-and-swap fails 3 times | No partial pointer, outputs already written stay as unreferenced versions | `FAILED` |
| SQS batch fails 3 times | Keys recorded, `handoff.jsonl` complete | `COMPLETED_PARTIAL` |
| Lock held | No work | `SKIPPED_LOCKED` |
| Anchor publish fails after the run appended | Run outcome unchanged; `anchor_error` in the run record and the last log line | as the run |

User-facing messages follow `copy.md`, for example: "The CMS file is missing the column 'URL Submitted'. Found: State, Issuer ID, Index URL, Tech POC Email. Nothing was changed."

## Correctness properties

Each property is a Hypothesis test in `properties/01-ingest-cms-puf/`. Generators follow `testing.md`: workbooks written with `openpyxl` using real header spellings and aliases, dated sheet names, numeric and text `Issuer ID` cells, booleans, dates and error cells, URLs with odd but legal forms, and the failure kinds documented in the medRxiv error study (HTML instead of JSON, invalid UTF-8, truncation, TLS and network failures).

Numbers are never reused. A retired property keeps its number and says what replaced it.

### Fetching and archives

**P1.1 Content-addressed storage round trip.** For any byte string stored as an archive or an index body, reading the stored object returns the same bytes, its key contains `sha256(bytes)`, and the recorded source version has that SHA-256 and `bytes = len(bytes)`.
Validates: 01:1.1, 01:1.2, 01:6.10

**P1.2 An unconfigured plan year makes no request.** For any plan year not in the configuration, the run fails, the transport receives zero requests, and the error lists exactly the configured plan years.
Validates: 01:1.3

**P1.3 Unchanged input is a no-op.** For any valid archive, ingesting it a second time writes no object outside the run record, leaves the manifest byte-identical, and reports `UNCHANGED`.
Validates: 01:1.4

**P1.4 Failures never move the manifest.** For any valid starting state and any single failure injected at download, archive check, workbook check, header check, parquet write, summary write or evidence append, the manifest after the run is byte-identical to before. A download failure appends exactly one `source-fetch-failed` evidence line, through the Run_Coordinator.
Validates: 01:1.5, 01:1.7, 01:1.8, 01:2.4, 01:5.4

**P1.5 Archive limits hold whatever the archive claims.** For any generated zip (entry counts, names including `..`, declared and real sizes, compression ratios), the archive is accepted iff it is at most 10 MB, no entry name contains `..` or starts with `/`, it has exactly one `.xlsx` entry, and that entry expands to at most 50 MB; the number of bytes extracted never exceeds 50 MB plus one read chunk; other entries are listed and never extracted.
Validates: 01:1.7

**P1.6 Local file and URL ingest agree.** For any archive, ingesting it from a local path and from a fake URL yields byte-identical parquet; the source versions differ only in `url` and `fetched_at`.
Validates: 01:1.6, 01:12.2

### Workbook structure

**P1.7 Retired in revision 2.** It was a CSV round trip. The file is XLSX. Replaced by P1.53.

**P1.8 Retired in revision 2.** It isolated invalid UTF-8 bytes to one CSV row. Replaced by P1.54, which isolates unsupported cell types to one worksheet row.

**P1.9 Header matching ignores order, case, spacing, aliases and extras.** For any permutation of the four columns, any change of header case, any surrounding whitespace, either spelling of the email header (`Tech POC Email`, `Technical POC Email`), and any added extra columns, the normalized rows are the same and the summary lists exactly the extra headers.
Validates: 01:2.3, 01:2.5

**P1.10 Missing headers are named exactly.** For any non-empty subset of the required headers removed from a valid workbook, the run fails, the error names exactly that subset and every header present, and the manifest is unchanged.
Validates: 01:2.4

**P1.11 Retired in revision 2.** It checked CSV field counts and physical line numbers. A worksheet row cannot have the wrong number of fields. Row identity is covered by P1.52.

### Normalization

**P1.12 Raw values and types are kept exactly.** For every row and every field, the stored raw cell has the input cell's type and its text equals the input text (text cells) or the input number's `repr` (number cells).
Validates: 01:3.1

**P1.13 Normalization is idempotent.** For every normalizer `n` and any input `x`, `n(n(x)) == n(x)`, and `url_key(url_key(u)) == url_key(u)` for every valid URL `u`.
Validates: 01:3.9, 01:4.2

**P1.14 Identifiers stay strings and codes stay exact.** For any text cell whose trimmed value is exactly five ASCII digits, including leading zeros, the normalized `issuer_id` equals the trimmed value. For any other text cell, including `12345.0`, `1.2345E4`, four or six digits, and digits from other scripts, the row is `INVALID_ISSUER_ID`, the normalized value is null and the raw value is kept. `state` is valid iff its trimmed upper-case form is in the code set. The parquet schema types both columns as `string`. Number cells are covered by P1.55.
Validates: 01:3.2, 01:3.3, 01:3.4

**P1.15 Index URLs are never rewritten.** For any accepted URL, the stored `index_url` equals the trimmed cell text byte for byte. A URL is accepted iff it is absolute with scheme `http` or `https`, a host and no user info; empty input gives `MISSING_INDEX_URL`, other rejects give `INVALID_INDEX_URL`, and `http` gives `INDEX_URL_NOT_HTTPS` on a row that stays eligible.
Validates: 01:3.5, 01:3.6, 01:3.7

**P1.16 url_key equivalence.** Two valid URLs that differ only in scheme case, host case, an explicit default port, an empty versus `/` path or a fragment have the same `url_key`. Two that differ in any path or query character, including case, have different keys.
Validates: 01:4.2

**P1.17 No email local part survives normalization.** For any row with any `tech_poc_email`, no normalized column contains `@` or the local part. The domain is lower-cased, and a bare domain (no `@`) gives the same `tech_poc_domain` as a full address at that domain. When no domain can be read the value is null with `MISSING_TECH_POC_DOMAIN`, and `row_status` is the same as it would be with a valid email.
Validates: 01:3.8

### Duplicates, sharing and the table

**P1.18 Duplicate flags are symmetric and exact.** A row carries `DUPLICATE_ISSUER_ROW` iff another row has the same normalized `state` and `issuer_id`, and its `duplicate_of_rows` equals exactly the other rows' row numbers.
Validates: 01:4.1

**P1.19 Shared index sets partition the rows with a valid URL.** For each `url_key`, the recorded issuer set equals the issuer ids of rows with that key, `shared_index_count` equals its size, and the union over keys equals the issuer ids of all rows with a valid `index_url`.
Validates: 01:4.3

**P1.20 Row conservation.** The parquet holds exactly one row per non-empty data row of the worksheet, each row number appears once, and valid plus invalid equals the number of non-empty data rows.
Validates: 01:5.1, 01:5.3

**P1.21 Output is deterministic and sorted.** Identical input bytes give byte-identical parquet, and rows are ordered by `state`, `issuer_id`, `row_number`.
Validates: 01:5.2

**P1.22 Manifest updates are never lost or premature (stateful).** In a model-based test with interleaved runs and injected compare-and-swap conflicts, every manifest pointer ever observed refers to a version whose parquet, summary and evidence line already exist; the final pointer is one of the completed versions; a conflicting run either retries to success or fails without a partial write; no version object is ever deleted or changed.
Validates: 01:5.4, 01:5.5, 01:5.6

### Probing

**P1.23 One probe per url_key.** For any table and any issuer filter, the number of probe sequences equals the number of distinct `url_key` values among eligible rows inside the filter, and no URL of an ineligible or filtered-out row is requested.
Validates: 01:6.1, 01:10.5

**P1.24 Request hygiene.** Every request the prober sends is a `GET` with `Accept: application/json` and the configured `User-Agent`, and carries no `Cookie` and no `Authorization` header.
Validates: 01:6.2

**P1.25 No connection to a blocked address or port.** For any redirect chain whose hosts resolve to generated address sets (public, private, loopback, link-local, CGNAT, multicast, unspecified, reserved, IPv4-mapped IPv6) and any ports, the transport opens no connection to a blocked address or port, the outcome is `BLOCKED_ADDRESS` or `BLOCKED_PORT` when one is reached, and every connection goes to an address that was checked, even when the resolver returns a different answer on a second lookup.
Validates: 01:6.6, 01:6.7

**P1.26 Redirect limits and no downgrade.** For a chain of `n` redirects, `n <= 5` is followed to the end; `n >= 6` gives `TOO_MANY_REDIRECTS` after at most 6 requests. Any `https` to `http` hop gives `INSECURE_REDIRECT` and the `http` URL is never requested.
Validates: 01:6.4, 01:6.5

**P1.27 Body size cap.** For any body longer than 5 MB, the outcome is `RESPONSE_TOO_LARGE` and bytes read are at most 5 MB plus one read chunk.
Validates: 01:6.8

**P1.28 TLS failures are final.** For any injected certificate or handshake failure, the outcome is `TLS_FAILURE` with a non-empty `error_class`, `attempts = 1`, and no body is stored.
Validates: 01:6.9, 01:8.3

### Classification

**P1.29 Classification is total and closed.** For any generated transport behavior (exceptions, statuses, headers, bodies, redirect chains), the prober returns exactly one outcome from the closed set, never raises, and the result has every field in 01:7.8 with the right type.
Validates: 01:7.1, 01:7.8

**P1.30 Precedence is deterministic.** For any response that matches several conditions in the classification table, the outcome is the earliest matching row; classifying the same hops and body twice gives the same result.
Validates: 01:7.2

**P1.31 Content oracle.** For generated bodies of known kind: any HTML document gives `NOT_JSON`; any proper prefix of a valid index document (cut anywhere, including inside a string, number or literal) gives `TRUNCATED_JSON`; any valid JSON whose top level is not an object, or whose URL arrays have the wrong type, gives `SCHEMA_INVALID`; any well-formed index with no valid provider URL gives `NO_PROVIDER_URLS`; any other unparseable text gives `INVALID_JSON`.
Validates: 01:7.3, 01:7.4, 01:7.5, 01:7.6

**P1.32 Index round trip.** For any valid index object whose arrays mix valid URLs, invalid strings and duplicates, serializing and classifying it gives `REACHABLE_VALID` iff at least one provider URL is valid; the extracted `provider_urls` and `plan_urls` equal the valid entries, deduplicated in first-occurrence order; each invalid entry is reported at its array position; `formulary_url_count` equals the formulary array length.
Validates: 01:7.7, 01:10.1, 01:10.2

### Retries and politeness

**P1.33 Retry policy.** For any sequence of attempt results: transient results are attempted at most 3 times in total; non-transient results are attempted exactly once; with no `Retry-After`, the wait before attempt `k+1` is between 0 and `min(30, 2 * 2**(k-1))` seconds; with `Retry-After` of at most 120 seconds the wait is at least that value; above 120 seconds there is no further attempt and the value is recorded.
Validates: 01:8.1, 01:8.2, 01:8.3

**P1.34 Politeness.** For any set of URLs over any hosts and any generated request durations, in every schedule the `probe_all` planner and its 20 workers can produce, no two requests to the same host are in flight at once and no more than 20 are in flight in total.
Validates: 01:8.4

**P1.35 The time budgets drop nothing.** With a fake clock and generated per-request durations, when a host passes 12 minutes, or the run passes 13 minutes, every URL not yet started gets `NOT_PROBED_TIME_BUDGET`, no URL is started after its budget has passed, and probed plus not-probed equals the URLs assigned, per host and per run.
Validates: 01:8.5, 01:8.6

### Findings

**P1.36 One finding per row, shared outcome per file.** Findings are in one-to-one correspondence with MR-PUF rows by row number; ineligible rows get `NOT_PROBED_INVALID_ROW` with their codes; rows with the same `url_key` get the same outcome and the same probe reference.
Validates: 01:9.1, 01:9.2, 01:9.3

**P1.37 Summary conservation.** Outcome counts sum to the number of rows; per-state counts sum to each state's rows and, over states, to the totals; the reachable count equals the number of `REACHABLE_VALID` findings; for every outcome, previous count plus delta equals current count.
Validates: 01:9.4, 01:9.6

**P1.38 Every finding cites records that exist.** For every finding, the archive SHA-256 resolves to a stored archive whose workbook has a row at that row number, `source_evidence_seq` resolves to an evidence line whose `payload_hash` is that archive's SHA-256, and when `body_sha256` is set it resolves to a stored object whose SHA-256 matches.
Validates: 01:9.5, 01:9.1, 01:6.10

**P1.39 Earlier runs are immutable (stateful).** After any sequence of ingest and probe runs, every object written by an earlier run is byte-identical to what that run wrote.
Validates: 01:9.7, 01:5.6

### Handoff

**P1.40 The handoff set is exact.** The messages in `handoff.jsonl` equal the set of `(issuer, kind, url)` for issuers inside the filter whose index is `REACHABLE_VALID`, over their valid, distinct provider and plan URLs. No message has kind `formulary`, and no message exists for any other outcome.
Validates: 01:10.1, 01:10.2, 01:10.4, 01:10.5

**P1.41 Idempotency keys are stable and distinct.** Equal `(plan_year, issuer_id, kind, url, index_sha256)` tuples give equal keys; tuples differing in any field give different keys, including tuples built so that naive delimiter joining would collide (for example URLs containing `|` or `,`).
Validates: 01:10.3

**P1.42 A partial publish keeps the record whole.** For any pattern of injected SQS batch failures, `handoff.jsonl` contains every message, the recorded unpublished keys equal exactly the keys whose batches failed 3 times, and the run is `COMPLETED_PARTIAL` iff that set is non-empty.
Validates: 01:10.6, 01:10.7

### Evidence chain

**P1.43 Chain integrity and tamper detection.** For any sequence of appends, `verify()` reports intact with the right length. For any single tampering (change one field of one line, delete a line, swap two lines, insert a forged line), `verify()` reports not intact and `first_broken_seq` equals the earliest affected sequence number, provided the final line has a witness: the head hint or an anchor (P1.62). A change to the final line alone, with neither witness, is undetectable, and an example test documents that limit.
Validates: 01:11.1, 01:11.2, 01:11.5

**P1.44 Canonical hashing.** For any JSON value, `canonical` is idempotent and independent of key order and insignificant whitespace in the input, and agrees with the RFC 8785 published test vectors (kept as example tests).
Validates: 01:11.3

**P1.45 Concurrent appends stay linear (stateful).** For any interleaving of up to 8 writers with conditional-write conflicts and stale head hints, every sequence number holds exactly one line, every appended payload appears exactly once, and each line's `prev_hash` is the hash of the line before it.
Validates: 01:11.4

**P1.46 One evidence line per artifact.** After any run, the evidence lines added by that run correspond one-to-one with the archives, parquet files, findings files and handoff lists it wrote, and each `payload_hash` equals the SHA-256 of the stored object.
Validates: 01:11.6

**P1.47 No personal data in evidence lines or logs.** For runs over generated rows with email addresses and URLs with query strings, no evidence line and no log record contains an email address, an email local part, a URL query string, or a response body fragment.
Validates: 01:11.7, 01:14.1

### Operations

**P1.48 Findings never fail the CLI.** For any input that parses, whatever findings and outcomes it produces, the CLI exits 0; injected run failures exit 1; invalid arguments exit 2.
Validates: 01:12.3

**P1.49 The plan year lock is exclusive (stateful).** For any interleaving of run starts, ends, crashes and clock advances, at most one unexpired holder exists per plan year; contenders end `SKIPPED_LOCKED` with the holder's run id; every end path releases the lock; an expired lock can be taken.
Validates: 01:13.1, 01:13.2

**P1.50 The reachability alarm fires on a real drop only.** For any previous and current summaries, the `ProbeReachabilityDrop` metric is raised iff a previous run exists and the share of eligible issuers with `REACHABLE_VALID` fell by more than 20 percentage points.
Validates: 01:14.3

### Added in revision 2

**P1.51 Worksheet selection ignores the sheet name.** For any workbook with one to five worksheets and any sheet names (dated, empty-looking, non-ASCII), the parser reads the first worksheet in workbook order, records its name, and adds `EXTRA_WORKSHEETS` with the other names iff there is more than one; data in later sheets never reaches the output.
Validates: 01:2.8

**P1.52 Header row detection and row numbers.** For any worksheet with any number of leading empty rows, empty or whitespace-only rows between data rows, and a header row anywhere above the data, the header is the first row with a non-empty cell, empty rows are skipped, and every output row's `row_number` equals the worksheet row it was read from.
Validates: 01:2.9, 01:2.11

**P1.53 Workbook round trip.** For any table of cells (text with commas, quotes, line breaks, leading and trailing spaces and non-ASCII characters; integers; whole and fractional floats), written with `openpyxl` and parsed, every raw cell comes back with the same type and value.
Validates: 01:3.1, 01:2.3

**P1.54 Unsupported cell types affect only their row.** For any valid workbook and any row `k`, placing an Excel error value, a boolean or a date in any required cell of row `k` marks row `k` `UNSUPPORTED_CELL_TYPE@<field>` with its row number, and every other row is identical to the parse of the unmodified workbook. In particular, `True` is never read as the number 1.
Validates: 01:2.10

**P1.55 Numeric issuer ids are rendered, never repaired.** For any integer `n` from 10000 to 99999 stored as an Excel number, either as an integer or as a whole float, the normalized `issuer_id` is `str(n)`. For any number from 0 to 9999, any number of 100000 or more, any negative number and any number with a fractional part, the row is `INVALID_ISSUER_ID`, the normalized value is null, and no output contains a zero-padded form of it.
Validates: 01:3.3, 01:3.4

**P1.56 Workbook limits and XML safety.** For any generated workbook whose parts declare or actually expand beyond 20 MB, whose XML contains a document type or entity declaration, or whose first sheet exceeds 10,000 rows or 50 columns (whatever its declared dimension says), the workbook is rejected, the error names the limit, no more than 20 MB plus one read chunk is expanded, and the manifest is unchanged. Workbooks inside every limit are accepted.
Validates: 01:1.8

**P1.57 Cell text wins over hyperlink targets.** For any `index_url` cell with or without a hyperlink, the stored `index_url` equals the trimmed cell text, `HYPERLINK_TARGET_DIFFERS` is present iff a target exists and differs from the text, and the target never appears in normalized output.
Validates: 01:3.10

**P1.58 Redaction preserves every normalized value.** For any workbook, `normalize(parse(redact(wb)))` equals `normalize(parse(wb))` in every normalized column and every row code, the redacted workbook contains no `@` in any cell, and every non-email cell of the redacted workbook has the same type and value as before.
Validates: 01:15.3, 01:3.8

**P1.59 The fixture download is checked before anything is written.** For any downloaded bytes and any sidecar, the Fixture_Script writes the redacted fixture iff `sha256(bytes)` equals the sidecar's `source_sha256`; on a mismatch it leaves no file in `fixtures/puf/raw/` or beside the sidecar and reports both hashes.
Validates: 01:15.2

**P1.60 Plan years are independent (stateful).** For any interleaving of runs for 2026 and 2027, including runs started without a plan year, each plan year's lock, manifest, versions, findings and handoff lists reference only that plan year's objects; a run or a lock for one plan year never causes `SKIPPED_LOCKED`, a manifest change or a failure for the other.
Validates: 01:13.5, 01:1.9

**P1.61 Changed-since-verified is a flag, not a gate.** For any configured verified hash and any downloaded archive, the summary carries `CHANGED_SINCE_VERIFIED` with both hashes iff they differ, `matches_verified` in the manifest is the negation, and the normalized output is identical to what an ingest with a matching configured hash would produce.
Validates: 01:1.10

### Added in revision 4

**P1.62 An anchor catches a change to the final line.** For any sequence of runs, each appending zero or more lines at generated times across several UTC dates, including runs that append on both sides of midnight: a run that appended publishes exactly one anchor `{ seq, line_hash, utc_date, published_at }` naming the chain tip at publish time, so `seq` is the chain's last line, `line_hash` is that line's hash and `utc_date` is the UTC date of that line's `ts`; a run that appended nothing publishes none; a published anchor is never changed; and every line before the newest anchor's `seq` is covered by the chain links, whatever its UTC date: with the head hint missing, a change to line `k` is reported at `k + 1` against the newest anchor (at `k` when `k` is the anchored tip). A line appended before midnight by a run that went on appending after midnight has no anchor of its own; the links cover it. For any chain of one or more lines and any change to the final line, with the head hint missing or stale, `verify` against the newest anchor reports not intact with `first_broken_seq` equal to the final line's sequence number. Against an anchor older than the tip with a correct hash it reports intact, and against an anchor naming a line beyond the chain it reports the removed tail at the first missing sequence number.
Validates: 01:11.9, 01:11.5

### Properties waiting for deferred tasks

These properties are written, and their tests are the first subtask of a task that decision 0002 deferred until after submission (`docs/decisions/0002-spec-order-after-scope-cut.md`). `scripts/kiro/property_coverage.py` reads this table (revision 7). When a task is scheduled, its row leaves this table in the same commit as its test.

| Property | Waits for |
|---|---|
| P1.23 | task 11.1, deferred until after submission by decision 0002 |
| P1.28 | task 11.1, deferred until after submission by decision 0002 |
| P1.29 | task 10.1, deferred until after submission by decision 0002 |
| P1.30 | task 10.1, deferred until after submission by decision 0002 |
| P1.31 | task 10.1, deferred until after submission by decision 0002 |
| P1.32 | task 10.1, deferred until after submission by decision 0002 |
| P1.34 | task 11.1, deferred until after submission by decision 0002 |
| P1.35 | task 11.1, deferred until after submission by decision 0002 |
| P1.36 | task 12.1, deferred until after submission by decision 0002 |
| P1.37 | task 12.1, deferred until after submission by decision 0002 |
| P1.38 | task 12.1, deferred until after submission by decision 0002 |
| P1.39 | task 12.1, deferred until after submission by decision 0002 |
| P1.40 | task 13.1, deferred until after submission by decision 0002 |
| P1.41 | task 13.1, deferred until after submission by decision 0002 |
| P1.42 | task 13.1, deferred until after submission by decision 0002 |
| P1.46 | task 14.1, deferred until after submission by decision 0002 |
| P1.48 | task 15.1, deferred until after submission by decision 0002 |
| P1.50 | task 14.1, deferred until after submission by decision 0002 |
| P1.60 | task 14.1, deferred until after submission by decision 0002 |

### Not property tested

| Criterion | How it is tested instead | Why |
|---|---|---|
| 01:1.9 configured plan years | Example test: the config has 2026 and 2027 with the URLs and hashes in `docs/sources/mr-puf-verified.md` | Fixed data |
| 01:6.3 timeouts | Integration test against a local server that stalls on connect and on read | Real socket timing, not a pure rule |
| 01:11.8 only the coordinator appends | `import-linter` contract in CI (only `unghost.puf.coordinator` imports `unghost.evidence.writer`), plus a CDK assertion that only `fetch_puf` and `summarize_probe` can write `evidence/` | Structure, not behavior over inputs |
| 01:12.1 command surface | Example tests per command | Fixed interface |
| 01:12.4 summary sentence | Example tests plus the `copy-rules` hook | Fixed wording |
| 01:13.3, 01:13.4 state machine wiring | CDK assertion tests on the synthesized definition, plus one integration run in the dev account | Infrastructure shape |
| 01:14.2 metrics | Example test with a fake metrics sink | Fixed names |
| 01:14.4 manifest freshness fields | Example test | Fixed fields |
| 01:15.1 no raw file in the repository | CI check: `.gitignore` lists `fixtures/puf/raw/` and `git ls-files fixtures/puf/raw` is empty | Repository state |
| 01:15.4 tests read only redacted data | A pytest plugin fails any test outside the `smoke` marker that opens a path under `fixtures/puf/raw/` | Test harness rule |
| 01:15.5 email check on fixtures | The CI check itself, with example tests: a fixture with `name@domain` fails, a bare domain passes | It is the check |
| Real CMS download | Smoke test against the configured URLs, run by hand and in `NightlyRefresh`, never in unit CI | Network and personal data |

## Traceability

Generated from the `Validates:` lines and the table above. One row per acceptance criterion; retired criteria keep their row.

Totals: 105 criteria in 15 requirements (101 active, 4 retired); 59 active properties numbered P1.1 to P1.62, with P1.7, P1.8 and P1.11 retired (replaced by P1.53, P1.54 and P1.52). Retired numbers are not reused.

| Criterion | Status | Properties | Other tests |
|---|---|---|---|
| 01:1.1 | active | P1.1 | none |
| 01:1.2 | active | P1.1 | none |
| 01:1.3 | active | P1.2 | none |
| 01:1.4 | active | P1.3 | none |
| 01:1.5 | active | P1.4 | none |
| 01:1.6 | active | P1.6 | none |
| 01:1.7 | active | P1.4, P1.5 | none |
| 01:1.8 | active | P1.4, P1.56 | none |
| 01:1.9 | active | P1.60 | Example test: the config has 2026 and 2027 with the URLs and hashes in `docs/sources/mr-puf-verified.md` |
| 01:1.10 | active | P1.61 | none |
| 01:2.1 | retired in revision 2 | none | none |
| 01:2.2 | retired in revision 2 | none | none |
| 01:2.3 | active | P1.9, P1.53 | none |
| 01:2.4 | active | P1.4, P1.10 | none |
| 01:2.5 | active | P1.9 | none |
| 01:2.6 | retired in revision 2 | none | none |
| 01:2.7 | retired in revision 2 | none | none |
| 01:2.8 | active | P1.51 | none |
| 01:2.9 | active | P1.52 | none |
| 01:2.10 | active | P1.54 | none |
| 01:2.11 | active | P1.52 | none |
| 01:3.1 | active | P1.12, P1.53 | none |
| 01:3.2 | active | P1.14 | none |
| 01:3.3 | active | P1.14, P1.55 | none |
| 01:3.4 | active | P1.14, P1.55 | none |
| 01:3.5 | active | P1.15 | none |
| 01:3.6 | active | P1.15 | none |
| 01:3.7 | active | P1.15 | none |
| 01:3.8 | active | P1.17, P1.58 | none |
| 01:3.9 | active | P1.13 | none |
| 01:3.10 | active | P1.57 | none |
| 01:4.1 | active | P1.18 | none |
| 01:4.2 | active | P1.13, P1.16 | none |
| 01:4.3 | active | P1.19 | none |
| 01:5.1 | active | P1.20 | none |
| 01:5.2 | active | P1.21 | none |
| 01:5.3 | active | P1.20 | none |
| 01:5.4 | active | P1.4, P1.22 | none |
| 01:5.5 | active | P1.22 | none |
| 01:5.6 | active | P1.22, P1.39 | none |
| 01:6.1 | active | P1.23 | none |
| 01:6.2 | active | P1.24 | none |
| 01:6.3 | active | none | Integration test against a local server that stalls on connect and on read |
| 01:6.4 | active | P1.26 | none |
| 01:6.5 | active | P1.26 | none |
| 01:6.6 | active | P1.25 | none |
| 01:6.7 | active | P1.25 | none |
| 01:6.8 | active | P1.27 | none |
| 01:6.9 | active | P1.28 | none |
| 01:6.10 | active | P1.1, P1.38 | none |
| 01:7.1 | active | P1.29 | none |
| 01:7.2 | active | P1.30 | none |
| 01:7.3 | active | P1.31 | none |
| 01:7.4 | active | P1.31 | none |
| 01:7.5 | active | P1.31 | none |
| 01:7.6 | active | P1.31 | none |
| 01:7.7 | active | P1.32 | none |
| 01:7.8 | active | P1.29 | none |
| 01:8.1 | active | P1.33 | none |
| 01:8.2 | active | P1.33 | none |
| 01:8.3 | active | P1.28, P1.33 | none |
| 01:8.4 | active | P1.34 | none |
| 01:8.5 | active | P1.35 | none |
| 01:8.6 | active | P1.35 | none |
| 01:9.1 | active | P1.36, P1.38 | none |
| 01:9.2 | active | P1.36 | none |
| 01:9.3 | active | P1.36 | none |
| 01:9.4 | active | P1.37 | none |
| 01:9.5 | active | P1.38 | none |
| 01:9.6 | active | P1.37 | none |
| 01:9.7 | active | P1.39 | none |
| 01:10.1 | active | P1.32, P1.40 | none |
| 01:10.2 | active | P1.32, P1.40 | none |
| 01:10.3 | active | P1.41 | none |
| 01:10.4 | active | P1.40 | none |
| 01:10.5 | active | P1.23, P1.40 | none |
| 01:10.6 | active | P1.42 | none |
| 01:10.7 | active | P1.42 | none |
| 01:11.1 | active | P1.43 | none |
| 01:11.2 | active | P1.43 | none |
| 01:11.3 | active | P1.44 | none |
| 01:11.4 | active | P1.45 | none |
| 01:11.5 | active | P1.43, P1.62 | none |
| 01:11.6 | active | P1.46 | none |
| 01:11.7 | active | P1.47 | none |
| 01:11.8 | active | none | `import-linter` contract in CI (only `unghost.puf.coordinator` imports `unghost.evidence.writer`), plus a CDK assertion that only `fetch_puf` and `summarize_probe` can write `evidence/` |
| 01:11.9 | active | P1.62 | none |
| 01:12.1 | active | none | Example tests per command |
| 01:12.2 | active | P1.6 | none |
| 01:12.3 | active | P1.48 | none |
| 01:12.4 | active | none | Example tests plus the `copy-rules` hook |
| 01:13.1 | active | P1.49 | none |
| 01:13.2 | active | P1.49 | none |
| 01:13.3 | active | none | CDK assertion tests on the synthesized definition, plus one integration run in the dev account |
| 01:13.4 | active | none | CDK assertion tests on the synthesized definition, plus one integration run in the dev account |
| 01:13.5 | active | P1.60 | none |
| 01:14.1 | active | P1.47 | none |
| 01:14.2 | active | none | Example test with a fake metrics sink |
| 01:14.3 | active | P1.50 | none |
| 01:14.4 | active | none | Example test |
| 01:15.1 | active | none | CI check: `.gitignore` lists `fixtures/puf/raw/` and `git ls-files fixtures/puf/raw` is empty |
| 01:15.2 | active | P1.59 | none |
| 01:15.3 | active | P1.58 | none |
| 01:15.4 | active | none | A pytest plugin fails any test outside the `smoke` marker that opens a path under `fixtures/puf/raw/` |
| 01:15.5 | active | none | The CI check itself, with example tests: a fixture with `name@domain` fails, a bare domain passes |

## Testing strategy

- `properties/01-ingest-cms-puf/`: one file per property group above. Hypothesis `ci` profile from `testing.md`. Stateful properties (P1.22, P1.39, P1.45, P1.49, P1.60) use `hypothesis.stateful.RuleBasedStateMachine` against `LocalBlobStore` and an in-memory lock.
- Workbook generator: builds workbooks in memory with `openpyxl` from a generated table of typed cells, sheet names, leading empty rows and hyperlinks; a second generator writes raw XLSX zip parts directly for P1.56 (oversized parts, DTDs, lying dimensions) because `openpyxl` will not produce them.
- Fake transport: a generated script of DNS answers, connect results, TLS results, statuses, headers and body chunks per hop. The fake records every connection attempt so P1.24, P1.25 and P1.34 can inspect them.
- Fixtures: the redacted 2026 and 2027 archives with sidecars (see Fixture layout), and captured real index files for two or three issuers in `fixtures/index/` with source sidecars. Example tests over the redacted 2026 fixture assert the verified counts: 346 rows, 30 states, 108 distinct index URLs, 89 hosts, and zero `http` URLs, empty URLs and duplicate rows; the 2027 fixture asserts 317 rows and 29 states. The raw files are never committed (Requirement 15).
- Smoke test (`-m smoke`, never in unit CI): runs the Fixture_Script for both plan years, then ingests the real downloads and checks the same counts.
- Integration: `moto` for S3 conditional writes, DynamoDB conditional puts and SQS; one end-to-end CLI run over the redacted fixture with a local HTTP server serving recorded index files. First task: confirm the pinned `moto` version honors `If-None-Match` and `If-Match` on `PutObject`; if it does not, the S3 conditional-write tests run against the dev account instead, and the property tests keep using `LocalBlobStore`.
- Where we expect property tests to catch real bugs: `bool` read as a number (P1.54), whole floats rendered as `12345.0` instead of `12345` (P1.55), zero-padding a short number (P1.55), delimiter collisions in keys (P1.41), truncation detection by error position (P1.31), `\d` accepting non-ASCII digits (P1.14), lying sheet dimensions (P1.56), DNS rebinding between check and connect (P1.25). Any that fire are logged by the `pbt-failure-to-evidence` hook.

## Observability

- Logs: JSON with `run_id`, `plan_year`, `component`, `url_key_hash`, `host`, `outcome`, `attempt`, `duration_ms`. No emails, query strings or bodies (P1.47).
- Metrics, namespace `Unghost/Pipeline`, dimensions `plan_year` and, where relevant, `outcome`: `PufRowsRead`, `PufRowsInvalid`, `IndexProbes`, `IndexProbeDurationMs`, `HandoffMessages`, `HandoffUnpublished`, `SourceFetchFailed`, `ProbeReachabilityDrop`.
- Alarms (to SNS, names per `aws.md`): `unghost-<env>-pipeline-puf-fetch-failed`, `unghost-<env>-pipeline-probe-reachability-drop`, `unghost-<env>-pipeline-handoff-dlq-not-empty`.
- Dashboard: MR-PUF age per plan year, `CHANGED_SINCE_VERIFIED` per plan year, last probe time, outcome counts per run.

## Security

- `SafeTransport` is the only HTTP client in the pipeline; a lint rule bans direct `urllib3.PoolManager`, `requests` and `httpx` imports elsewhere. The Fixture_Script also uses it.
- IAM per function: `fetch_puf` may `GetObject` and conditional `PutObject` on `raw/puf/*`, `sources/puf/*`, `sources/manifest/*` and `evidence/*`; `probe_all` may read the current parquet and write only `raw/index/*` and its run's `results.jsonl`, with no access to `evidence/`; `summarize_probe` may write its run's prefix, the manifest and `evidence/*`, and `sqs:SendMessage` on one queue. No role has `DeleteObject`. `evidence/anchors/*` is the only part of `evidence/` that is publicly readable; `evidence/chain/*` and `evidence/head.json` are not.
- `raw/puf/` holds personal work emails: `data-class=sensitive`, not reachable through CloudFront, never copied into presets or public downloads.
- XML parsing refuses DTDs and entities (01:1.8); workbook parts are size-capped before parsing.
- Lambdas run outside a VPC (no NAT cost); the address checks in `SafeTransport` are the SSRF control.

## Cost

Per plan year, a run is about five Lambda invocations, one of them up to a few minutes long, and a few dozen Step Functions transitions. Estimate: well under 0.10 USD per run for both plan years; measure on the first run and record it on the methodology page. No Bedrock use in this spec.

## Open questions for review

1. Resolved in revision 2: download URLs, hashes, format and header spelling are in `docs/sources/mr-puf-verified.md`.
2. Resolved in revision 2: coverage is 30 states in the 2026 file and 29 in 2027 (Oregon dropped out). Product copy and the Trust page take the count from the current file at build time, never typed by hand.
3. Should `NightlyRefresh` re-probe every night (index URLs break more often than the PUF changes) or weekly? This spec supports either.
4. Plan files: spec 02 owns fetching `plans.json` and the issuer id mismatch check; this spec only hands the URLs over. Confirm that ownership.

## References

- Verified facts: `docs/sources/mr-puf-verified.md` (checked Nov 7, 2026)
- CMS, Health Insurance Exchange Public Use Files: https://www.cms.gov/marketplace/resources/data/public-use-files
- CMS, Machine-readable URL PUF data dictionary, PY26: https://www.cms.gov/files/document/machinereadable-datadictionary-py26.pdf
- CMS, Machine-readable URL PUF data dictionary, PY27: https://www.cms.gov/files/document/machinereadable-datadictionary-py27.pdf
- CMSgov, QHP provider and formulary API schemas: https://github.com/CMSgov/QHP-provider-formulary-APIs
- Dmytro Nikolayev, "Analysis of Errors in Issuer-Side QHP APIs and ACA Marketplace Machine-Readable Files (MRFs) in the United States", medRxiv, Dec 7, 2025, doi 10.64898/2025.12.05.25341700, CC BY 4.0: https://www.medrxiv.org/content/10.64898/2025.12.05.25341700v1
- ECMA-376 (Office Open XML), RFC 8259 (JSON), RFC 8785 (JSON Canonicalization Scheme), RFC 3986 (URI syntax)
