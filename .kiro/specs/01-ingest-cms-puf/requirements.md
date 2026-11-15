# Requirements: 01 ingest-cms-puf

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Nov 7, 2026 | First draft, written before the file was downloaded; assumed a CSV |
| 2 | Nov 7, 2026 | Aligned with `docs/sources/mr-puf-verified.md`: the archive holds one XLSX worksheet; `Issuer ID` arrives as an Excel number; plan years 2026 and 2027 are both configured; fixtures are redacted copies; only the Run_Coordinator appends evidence; the probe runs in one Lambda. Criteria 01:2.1, 01:2.2, 01:2.6 and 01:2.7 are retired, not renumbered. New criteria are appended: 01:1.8 to 01:1.10, 01:2.8 to 01:2.11, 01:3.10, 01:8.6, 01:11.8, 01:13.5 and Requirement 15 |

| 3 | Nov 8, 2026 | 01:15.3 also clears the `creator` and `lastModifiedBy` document properties, because the real files name a CMS staff member there (found during task 1.6). Approved Nov 8, 2026 |
| 4 | Nov 9, 2026 | Adds 01:11.9, the evidence anchor: the chain cannot show a change to its final line without an outside witness (found while building P1.43, task 3), so the head of the chain is published at the end of every run that appended, which gives at least one anchor per UTC day on which the chain grew. No other requirement changed. The decision was approved Nov 9, 2026. Wording of 01:11.9 approved Nov 9, 2026 |
| 6 | Nov 15, 2026 | 01:11.9 reworded to promise what P1.62 proves: each run that appended publishes one anchor naming the chain tip at publish time, and the links cover every earlier line. The revision 4 wording promised an anchor for every UTC day the chain grew, which a run appending across midnight does not give. Revision 5 changed only the design. No other criterion changed. Approved Nov 15, 2026 |
| 7 | Nov 15, 2026 | Wording only: the out-of-scope paragraph names the spec numbers of decision 0002 (scoring is spec 02, the UI is spec 04; directory files, plan files and `GET /sources` are deferred). No criterion changed. Approval pending |

Numbering rule: a criterion number is never reused. A retired criterion keeps its number with the reason it was retired, so citations in tests, commits and the Kiro evidence log stay valid.

## Introduction

This spec covers the first step of the audit pipeline. Unghost downloads the CMS Machine-Readable URL PUF (MR-PUF) for a plan year, validates and normalizes its rows, probes every issuer index URL it lists, records each unreachable or invalid index as a finding about the issuer, and hands the provider and plan file URLs to spec 02. It also introduces the evidence chain writer that every later spec uses.

Out of scope, with spec numbers from `docs/decisions/0002-spec-order-after-scope-cut.md`: downloading `providers.json` or `plans.json` (deferred until after submission), the issuer id mismatch between plan files and the MR-PUF (deferred with it), any scoring (spec 02, ghost-check), any UI (spec 04, haunted-directory), the public `GET /sources` endpoint (deferred with the public API), and the nightly schedule (owned by `NightlyRefresh`). Spec 01 contains no CSV reader, because the file is not a CSV.

Verified facts this spec relies on are in `docs/sources/mr-puf-verified.md` (checked Nov 7, 2026). In summary: each plan year's archive holds exactly one entry, `machine-readable-url-puf.xlsx`, with one worksheet whose name carries a release date (`05.20.2026 MR PUF` for 2026, `10.30.2026 MR PUF` for 2027). The header row is `State`, `Issuer ID`, `URL Submitted`, `Tech POC Email`; the data dictionary labels the last column `Technical POC Email`. `Issuer ID` cells are Excel numbers. The 2026 file has 346 rows, 108 distinct index URLs and 89 hosts; the 2027 file has 317 rows. Tech POC emails are personal work addresses of named staff.

Citation forms follow `testing.md`: criterion `01:3.2` is requirement 3, criterion 2 of this spec.

## Glossary

- **MR-PUF**: the CMS Machine-Readable URL Public Use File, one row per issuer per state, distributed as `machine-readable-url-puf.zip`.
- **Workbook**: the single `.xlsx` entry inside the MR-PUF archive.
- **Worksheet**: the first sheet of the workbook, whatever its name. The name changes every release.
- **Row number**: the 1-based worksheet row number as Excel shows it. It identifies a row in every finding.
- **Plan year**: the coverage year the MR-PUF describes. 2026 and 2027 are configured; 2026 is the default for audit mode.
- **Issuer**: an insurance company identified by a five-digit HIOS issuer id.
- **Index file**: the JSON document at an MR-PUF "URL Submitted" value, containing `provider_urls`, `plan_urls` and `formulary_urls`.
- **url_key**: the comparison form of a URL defined in the design: lower-case scheme and host, default port removed, empty path written as `/`, fragment removed, path and query unchanged. Two rows with the same `url_key` point at the same file.
- **Probe**: one attempt sequence (up to the retry limit) to fetch and classify one index file.
- **Outcome**: the single classification a probe ends with, from the closed set in the design.
- **Issuer file finding**: the record stating, for one MR-PUF row, whether its index file was reachable and valid, with the evidence.
- **Handoff message**: a message to spec 02 naming one provider or plan file URL to fetch.
- **Evidence chain**: the append-only, hash-linked record of every source and output, stored in S3.
- **Manifest**: the object that points to the current normalized version of each source.
- **Run**: one execution of ingest or probe for one plan year, identified by a `run_id`.
- **Redacted fixture**: a copy of a real MR-PUF workbook with each Tech POC Email cell replaced by its domain, committed to the repository in place of the real file.
- **PUF_Fetcher, PUF_Parser, Index_Prober, Finding_Builder, Handoff_Publisher, Evidence_Writer, Run_Coordinator, Ingest_CLI, Fixture_Script**: the components defined in the design.

## Requirements

### Requirement 1: Fetch the MR-PUF for a plan year

**User story:** As a researcher, I want Unghost to start from the exact file CMS published, so that anyone can rerun the audit from the same input.

#### Acceptance criteria

1. WHEN an ingest run starts for a plan year, THE PUF_Fetcher SHALL download the archive from the source URL configured for that plan year and store the bytes unchanged under a key derived from their SHA-256.
2. THE PUF_Fetcher SHALL record a source version `{ url, fetched_at, sha256, bytes }` for the archive and for the workbook entry extracted from it, with `fetched_at` in UTC ISO 8601.
3. IF no source URL is configured for the requested plan year, THEN THE PUF_Fetcher SHALL stop the run before any network request and report the configured plan years.
4. WHEN the downloaded archive has the same SHA-256 as the archive referenced by the current manifest entry for that plan year, THE PUF_Fetcher SHALL record the run as unchanged and SHALL NOT write a new normalized version.
5. IF the download fails after the retry policy in Requirement 8 is exhausted, THEN THE Run_Coordinator SHALL leave the manifest unchanged, append a failure line to the evidence chain, and emit the `SourceFetchFailed` metric.
6. WHERE a local file path is supplied instead of a URL, THE PUF_Fetcher SHALL apply the same validation and record the source version with a `file:` URL and the file's SHA-256.
7. IF the archive is larger than 10 MB, expands beyond 50 MB, or does not contain exactly one entry ending in `.xlsx`, THEN THE PUF_Fetcher SHALL reject it without extracting beyond the limit, name the entries found, and leave the manifest unchanged. Other entries, if any, are named in the run summary and ignored.
8. IF the workbook's parts expand beyond 20 MB in total, its XML declares a document type or an entity, or its first worksheet has more than 10,000 rows or more than 50 columns, THEN THE PUF_Parser SHALL reject the workbook without reading further, say which limit was hit, and leave the manifest unchanged.
9. THE PUF_Fetcher SHALL have source URLs configured for plan years 2026 and 2027, each with the SHA-256 recorded when the file was verified.
10. IF a downloaded archive's SHA-256 differs from the SHA-256 recorded at verification for that plan year, THEN THE PUF_Fetcher SHALL continue the ingest and mark the run summary `CHANGED_SINCE_VERIFIED` with both hashes.

### Requirement 2: Read the workbook structure

**User story:** As the pipeline operator, I want structural problems in the CMS file to stop the run loudly, so that a format change never produces a silently wrong table.

#### Acceptance criteria

1. Retired in revision 2. It required UTF-8 decoding and byte order mark removal for a CSV. The file is XLSX, whose text is XML. See 01:1.8 and 01:2.8.
2. Retired in revision 2. It isolated rows with invalid UTF-8 bytes in a CSV. The per-row equivalent for a workbook is 01:2.10.
3. THE PUF_Parser SHALL map headers to the fields `state`, `issuer_id`, `index_url` and `tech_poc_email` by case-insensitive comparison after trimming whitespace, using the header names found in the file and the configured aliases for each field (`Tech POC Email` and `Technical POC Email` for `tech_poc_email`).
4. IF any of the four required headers is missing, THEN THE PUF_Parser SHALL fail the run, name each missing header and every header found, and leave the manifest unchanged.
5. WHERE the worksheet has headers beyond the four required ones, THE PUF_Parser SHALL list them in the run summary and ignore their values.
6. Retired in revision 2. It covered CSV line endings, RFC 4180 quoting and blank lines. Empty rows are covered by 01:2.9.
7. Retired in revision 2. It covered CSV rows with the wrong number of fields, which cannot occur in a worksheet. Row identity is covered by 01:2.11.
8. THE PUF_Parser SHALL read the first worksheet in workbook order whatever its name, record its name in the run summary, and IF the workbook has more than one worksheet, THEN THE PUF_Parser SHALL add the summary warning `EXTRA_WORKSHEETS` with their names and read only the first.
9. THE PUF_Parser SHALL treat the first row containing a non-empty cell as the header row, and SHALL skip later rows whose cells are all empty or contain only whitespace.
10. IF a required cell holds an Excel error value, a boolean, or a date or time, THEN THE PUF_Parser SHALL mark that row invalid with code `UNSUPPORTED_CELL_TYPE`, the row number and the column, and SHALL continue with the other rows. Formula cells are read by their stored result and never evaluated.
11. THE PUF_Parser SHALL identify every data row by its row number.

### Requirement 3: Normalize rows without changing their meaning

**User story:** As a journalist, I want every published finding to show the value CMS published next to the value we used, so that I can check our reading of the file.

#### Acceptance criteria

1. THE PUF_Parser SHALL keep the raw cell value and its Excel cell type next to the normalized value for every field of every row.
2. THE PUF_Parser SHALL normalize `state` by trimming and upper-casing, and IF the result is not a USPS code for a state, the District of Columbia or a US territory, THEN THE PUF_Parser SHALL mark the row invalid with code `INVALID_STATE`.
3. THE PUF_Parser SHALL render `issuer_id` as text before validating it: a numeric cell whose value is a whole number is rendered as its decimal digits with no sign, separator, exponent or decimal point; a text cell is trimmed. It SHALL accept the result only when it is exactly five ASCII digits, and SHALL NOT pad, truncate or round it. The normalized value is always a string.
4. IF the rendered `issuer_id` is not exactly five ASCII digits, THEN THE PUF_Parser SHALL mark the row invalid with code `INVALID_ISSUER_ID`, set the normalized value to null and keep the raw value. This includes a numeric cell that is negative, has a fractional part, or renders to fewer or more than five digits (for example `1234` is a finding, never repaired to `01234`), and a text cell such as `12345.0` or digits from other scripts.
5. THE PUF_Parser SHALL accept `index_url` after trimming whitespace only when it is an absolute URL with scheme `http` or `https` and a host, and SHALL store it with its path, query and fragment unchanged.
6. IF `index_url` is empty, THEN THE PUF_Parser SHALL mark the row with code `MISSING_INDEX_URL`; IF it is present but not an absolute `http` or `https` URL, or it contains a user name or password, THEN THE PUF_Parser SHALL mark the row with code `INVALID_INDEX_URL`.
7. IF `index_url` uses the `http` scheme, THEN THE PUF_Parser SHALL add the finding `INDEX_URL_NOT_HTTPS`, because the CMS QHP specification requires HTTPS, and SHALL keep the row eligible for probing.
8. THE PUF_Parser SHALL store from `tech_poc_email` only the lower-cased domain in normalized output, reading the text after the last `@`, or the whole value when it has no `@` (as in a redacted fixture), and IF no domain can be read, THEN THE PUF_Parser SHALL store null with code `MISSING_TECH_POC_DOMAIN` without marking the row invalid.
9. THE PUF_Parser SHALL produce the same normalized value when normalization is applied to an already normalized value.
10. IF an `index_url` cell carries a hyperlink whose target differs from the cell's text, THEN THE PUF_Parser SHALL use the cell's text and add the finding `HYPERLINK_TARGET_DIFFERS` without storing the target in normalized output.

### Requirement 4: Detect duplicate rows and shared index files

**User story:** As a researcher, I want to know when one index file serves many issuers, so that a single broken file is counted once as a file and once per issuer it affects.

#### Acceptance criteria

1. IF more than one row has the same normalized `state` and `issuer_id`, THEN THE PUF_Parser SHALL mark every such row with code `DUPLICATE_ISSUER_ROW` and the row numbers of the others, and SHALL keep all of them.
2. THE PUF_Parser SHALL compute a `url_key` for every valid `index_url` using the rule in the design.
3. THE PUF_Parser SHALL record, for each distinct `url_key`, the set of issuer ids that list it and the size of that set as `shared_index_count`.

### Requirement 5: Write the normalized table and advance the manifest

**User story:** As the spec 02 pipeline, I want one current, versioned table of issuers per plan year, so that I never read a half-written or superseded file.

#### Acceptance criteria

1. WHEN parsing completes, THE PUF_Parser SHALL write every data row, valid or invalid, to a parquet file keyed by plan year and input SHA-256, with `row_number`, `row_status`, `findings[]`, raw and normalized fields, and the source version SHA-256.
2. THE PUF_Parser SHALL sort output rows by normalized `state`, then `issuer_id`, then `row_number`, and SHALL produce byte-identical parquet for identical input bytes and code version.
3. THE PUF_Parser SHALL output exactly one row per non-empty data row of the worksheet, so that the count of valid rows plus the count of invalid rows equals the number of non-empty data rows.
4. THE Run_Coordinator SHALL advance the manifest pointer for the plan year only after the parquet file, the run summary and the evidence line for the new version are all written.
5. THE Run_Coordinator SHALL update the manifest with a conditional write that fails if the manifest changed since it was read, and IF the condition fails, THEN THE Run_Coordinator SHALL re-read the manifest and retry up to 3 times before failing the run without a partial update.
6. THE Run_Coordinator SHALL never delete or overwrite an earlier normalized version.

### Requirement 6: Probe index files safely

**User story:** As an issuer's web team, I want Unghost to fetch our index politely and safely, so that the audit does not load our servers or reach anything that is not public.

#### Acceptance criteria

1. WHEN a probe run starts for a plan year, THE Index_Prober SHALL probe each distinct `url_key` from rows eligible for probing exactly once per run, where eligible means the row has a valid `index_url` and no `INVALID_ISSUER_ID`, `INVALID_STATE` or `UNSUPPORTED_CELL_TYPE` code.
2. THE Index_Prober SHALL send `GET` requests with `Accept: application/json`, the Unghost `User-Agent` from `data-rules.md`, no cookies and no credentials.
3. THE Index_Prober SHALL apply a 10 second connect timeout, a 30 second read timeout and a 60 second total limit per attempt.
4. THE Index_Prober SHALL follow at most 5 redirects, recording every hop, and IF a sixth redirect is returned, THEN THE Index_Prober SHALL stop with outcome `TOO_MANY_REDIRECTS`.
5. IF a redirect goes from `https` to `http`, THEN THE Index_Prober SHALL not request the `http` location and SHALL stop with outcome `INSECURE_REDIRECT`.
6. IF any address a hop's host resolves to is private, loopback, link-local, multicast, unspecified or reserved, or the hop's port is not 80 or 443, THEN THE Index_Prober SHALL not open a connection for that hop and SHALL stop with outcome `BLOCKED_ADDRESS` or `BLOCKED_PORT`.
7. THE Index_Prober SHALL connect to the address it checked, so that a second DNS answer cannot redirect the connection to an unchecked address.
8. IF a response body exceeds 5 MB, THEN THE Index_Prober SHALL stop reading at the limit and stop with outcome `RESPONSE_TOO_LARGE`.
9. THE Index_Prober SHALL verify TLS certificates and host names on every `https` hop, and IF verification fails, THEN THE Index_Prober SHALL stop with outcome `TLS_FAILURE` and the failure class.
10. WHEN a response body is received, THE Index_Prober SHALL store the bytes unchanged under a key derived from their SHA-256 and record the SHA-256 on the probe result.

### Requirement 7: Classify every probe into one outcome

**User story:** As a journalist, I want each broken issuer file described by exactly what went wrong, so that the report card can say "returned an HTML page" rather than "error".

#### Acceptance criteria

1. THE Index_Prober SHALL end every probe with exactly one outcome from the closed set defined in the design, and SHALL NOT end a probe with an unhandled exception.
2. THE Index_Prober SHALL apply the classification precedence defined in the design, so that a response matching several failure descriptions always gets the same outcome.
3. IF the body, after removing leading whitespace and an optional byte order mark, starts with `<`, or the `Content-Type` is `text/html`, and the body does not parse as JSON, THEN THE Index_Prober SHALL classify the probe as `NOT_JSON`.
4. IF the body does not parse as JSON but is a proper prefix of some valid JSON document (the input ends before the document is complete), THEN THE Index_Prober SHALL classify the probe as `TRUNCATED_JSON`; otherwise IF it does not parse, THEN THE Index_Prober SHALL classify it as `INVALID_JSON`.
5. IF the parsed document is not an object, or `provider_urls`, `plan_urls` or `formulary_urls` is present but not an array of strings, THEN THE Index_Prober SHALL classify the probe as `SCHEMA_INVALID`.
6. IF `provider_urls` is absent, empty, or contains no absolute `http` or `https` URL, THEN THE Index_Prober SHALL classify the probe as `NO_PROVIDER_URLS`.
7. WHEN the index has at least one valid provider URL, THE Index_Prober SHALL classify the probe as `REACHABLE_VALID` and record each listed URL that is not an absolute `http` or `https` URL as a warning `INVALID_LISTED_URL` with its array position.
8. THE Index_Prober SHALL record on every probe result the requested URL, every hop, the final URL, the HTTP status, the byte count, the body SHA-256 when bytes were received, the start time, the duration, the number of attempts and the error class without a stack trace.

### Requirement 8: Retry transient failures, never hammer a host

**User story:** As an issuer's web team, I want retries to back off and respect our limits, so that a slow day on our side is not treated as an attack or as a dead file.

#### Acceptance criteria

1. IF an attempt ends in a timeout, a connection failure, HTTP 429 or HTTP 5xx, THEN THE Index_Prober SHALL retry with exponential backoff (base 2 seconds, factor 2, cap 30 seconds, full jitter) up to 3 attempts in total.
2. IF a 429 or 503 response carries `Retry-After` of 120 seconds or less, THEN THE Index_Prober SHALL wait at least that long before the next attempt; IF it carries more than 120 seconds, THEN THE Index_Prober SHALL stop retrying and record the value.
3. THE Index_Prober SHALL NOT retry outcomes that are not transient, including `DNS_FAILURE` for a name that does not exist, `TLS_FAILURE`, HTTP 4xx other than 429, and every content classification.
4. THE Index_Prober SHALL keep at most one request in flight per host and at most 20 requests in flight per run.
5. IF a host's probes have not finished within 12 minutes, THEN THE Index_Prober SHALL mark that host's remaining URLs with outcome `NOT_PROBED_TIME_BUDGET` so that the next run probes them.
6. IF the probe run as a whole has not finished within 13 minutes, THEN THE Index_Prober SHALL stop starting new probes and mark every URL not yet started with outcome `NOT_PROBED_TIME_BUDGET`, so that the run ends inside the 15 minute Lambda limit.

### Requirement 9: Record issuer file findings

**User story:** As a regulator, I want a dated, evidenced list of issuers whose required machine-readable files are unreachable or invalid, so that I can act on it.

#### Acceptance criteria

1. WHEN a probe run completes, THE Finding_Builder SHALL write exactly one issuer file finding per MR-PUF row, containing plan year, state, issuer id, row number, `url_key`, outcome, row codes, the probe result reference and the evidence sequence number of the MR-PUF version the row came from.
2. IF a row was not eligible for probing, THEN THE Finding_Builder SHALL give it outcome `NOT_PROBED_INVALID_ROW` with the row's codes.
3. THE Finding_Builder SHALL give every row that shares a `url_key` the outcome of that `url_key`'s single probe.
4. THE Finding_Builder SHALL write a run summary with counts by outcome, counts by outcome per state, total rows, valid rows, distinct `url_key` values, distinct hosts, the worksheet name, extra headers found, and the number of issuers with a `REACHABLE_VALID` index.
5. THE Finding_Builder SHALL cite on every finding the MR-PUF source SHA-256 and row number, and, when bytes were received, the stored body SHA-256.
6. WHERE a previous probe run exists for the same plan year, THE Finding_Builder SHALL record that run's id in the summary and the per-outcome change since it.
7. THE Finding_Builder SHALL never modify a finding or summary from an earlier run.

### Requirement 10: Hand provider and plan file URLs to spec 02

**User story:** As the spec 02 pipeline, I want one message per file to fetch, with a stable identity, so that re-runs never fetch a multi-GB file twice.

#### Acceptance criteria

1. WHEN an issuer's index is classified `REACHABLE_VALID`, THE Handoff_Publisher SHALL publish one handoff message of kind `provider_file` for each distinct valid URL in `provider_urls`, for each issuer that lists that index.
2. WHEN an issuer's index is classified `REACHABLE_VALID`, THE Handoff_Publisher SHALL publish one handoff message of kind `plan_file` for each distinct valid URL in `plan_urls`, and SHALL record the count of `formulary_urls` without publishing them.
3. THE Handoff_Publisher SHALL include in each message the plan year, state, issuer id, kind, URL, index body SHA-256, run id and an idempotency key computed as SHA-256 over plan year, issuer id, kind, URL and index body SHA-256.
4. THE Handoff_Publisher SHALL NOT publish any message for an issuer whose index outcome is anything other than `REACHABLE_VALID`.
5. WHERE a run is limited to a list of issuer ids, THE Index_Prober and THE Handoff_Publisher SHALL probe and publish only for rows with those issuer ids.
6. THE Handoff_Publisher SHALL write the full list of messages it published in the run to storage, so that the handoff can be replayed without the queue.
7. IF publishing a batch fails after 3 attempts, THEN THE Handoff_Publisher SHALL mark the run partial, record the unpublished idempotency keys, and leave the stored message list complete.

### Requirement 11: Append to the evidence chain

**User story:** As a judge, I want proof that a published number came from a specific file on a specific day, so that I can trust the numbers without trusting us.

#### Acceptance criteria

1. THE Evidence_Writer SHALL append lines of the form `{ seq, ts, kind, ref, payload_hash, prev_hash }` and SHALL NOT modify or delete any existing line.
2. THE Evidence_Writer SHALL set `prev_hash` to the SHA-256 of the canonical form of the previous line, and to 64 zeros for the first line.
3. THE Evidence_Writer SHALL compute canonical forms with the JSON Canonicalization Scheme (RFC 8785).
4. WHEN several writers append at the same time, THE Evidence_Writer SHALL give each sequence number to exactly one line, so that the chain stays linear.
5. THE Evidence_Writer SHALL provide a verification operation that recomputes every link and reports the first sequence number at which the chain is broken, or that it is intact.
6. WHEN an ingest or probe run writes an archive, a normalized table, a findings file or a handoff list, THE Run_Coordinator SHALL append one evidence line for it whose `payload_hash` is the SHA-256 of that object.
7. THE Evidence_Writer SHALL NOT include personal data in any line; lines carry hashes and storage references only.
8. THE Run_Coordinator SHALL be the only component in this spec that appends to the evidence chain; the PUF_Fetcher, PUF_Parser, Index_Prober, Finding_Builder and Handoff_Publisher SHALL return the references and SHA-256 values of what they wrote to the Run_Coordinator instead.
9. WHEN a run that appended to the evidence chain ends, THE Run_Coordinator SHALL publish exactly one anchor naming the chain tip at publish time, a write-once object in the public anchor location holding `{ seq, line_hash, utc_date, published_at }` where `utc_date` is the UTC date of that line's `ts`, and THE Evidence_Writer's verification operation SHALL accept the newest anchor as an external witness, so that a change to the anchored line is reported at that line's sequence number and a change to any earlier line is reported through the chain links, whatever UTC date the line carries.

### Requirement 12: Run it from the command line, locally or on AWS

**User story:** As a judge or researcher, I want to rerun the ingest and probe myself with one command, so that I can check the numbers without an AWS account.

#### Acceptance criteria

1. THE Ingest_CLI SHALL provide `unghost puf ingest --plan-year <year> [--file <path>] [--out <dir>]`, `unghost puf probe --plan-year <year> [--issuer <id> ...] [--out <dir>]` and `unghost puf show --plan-year <year> --issuer <id>`.
2. WHERE `--out` is given, THE Ingest_CLI SHALL run the same code paths against a local directory with the same storage layout as S3, and SHALL NOT require AWS credentials.
3. THE Ingest_CLI SHALL exit with code 0 when a run completes, whatever findings it records, with code 1 when a run fails, and with code 2 when arguments are invalid.
4. THE Ingest_CLI SHALL print a plain summary sentence of the form "Read {rows} issuers in {states} states. {unreadable} index files could not be read; see findings." and SHALL print the same data as JSON when `--json` is given.

### Requirement 13: Run one at a time on AWS

**User story:** As the operator, I want concurrent triggers for the same plan year to collapse into one run, so that issuers are not probed twice and outputs do not race.

#### Acceptance criteria

1. WHEN a run starts, THE Run_Coordinator SHALL take a lock for the plan year with an expiry of 3 hours, longer than the state machine's 2.5 hour timeout, and IF the lock is held by another unexpired run, THEN THE Run_Coordinator SHALL end the new run as `SKIPPED_LOCKED` with the holder's run id.
2. WHEN a run ends, successfully or not, THE Run_Coordinator SHALL release its lock.
3. THE Run_Coordinator SHALL allow a probe run without a fetch, using the current manifest version for the plan year.
4. THE Run_Coordinator SHALL be invocable on demand and by `NightlyRefresh` through the same `IngestPuf` state machine input.
5. WHEN `IngestPuf` is started without a plan year, THE Run_Coordinator SHALL start one run per configured plan year, each with its own lock, manifest and outputs, so that a run for one plan year never blocks or changes another.

### Requirement 14: Observe the pipeline without exposing data

**User story:** As the operator, I want to tell "an issuer's file broke" from "our prober broke", so that alarms point at the right problem.

#### Acceptance criteria

1. THE Index_Prober and THE PUF_Parser SHALL write structured JSON logs carrying `run_id`, `plan_year`, the `url_key` hash and host, and SHALL NOT log email addresses, URL query strings or response bodies.
2. THE Run_Coordinator SHALL emit metrics for rows read, rows invalid, probes by outcome, probe duration, handoff messages published and source fetch failures.
3. IF the share of eligible issuers with outcome `REACHABLE_VALID` falls by more than 20 percentage points from the previous run, THEN THE Run_Coordinator SHALL raise the `ProbeReachabilityDrop` alarm, because a drop that large more likely means a fault on our side.
4. THE Run_Coordinator SHALL record in the manifest the `fetched_at` time and SHA-256 of the current MR-PUF version and the time of the last completed probe run, for the status page and `GET /sources`.

### Requirement 15: Keep the raw file's personal data out of the repository

**User story:** As a member of an issuer's staff whose work email is in the MR-PUF, I want Unghost not to republish my address in a public repository, so that a public-use file does not become a spam list.

#### Acceptance criteria

1. THE repository SHALL NOT contain a raw MR-PUF archive or workbook; `fixtures/puf/raw/` SHALL be listed in `.gitignore`.
2. WHEN the Fixture_Script is run for a plan year, THE Fixture_Script SHALL download the real archive into `fixtures/puf/raw/`, and IF its SHA-256 differs from the SHA-256 in that plan year's `.source.json` sidecar, THEN THE Fixture_Script SHALL delete the download, report both hashes, and write nothing else.
3. THE Fixture_Script SHALL produce the redacted fixture by replacing each Tech POC Email cell with its lower-cased domain and clearing the workbook's `creator` and `lastModifiedBy` document properties, and changing nothing else (cell types, other values, row order and sheet name stay as published), name the file with `redacted` in it, and record in the sidecar the real URL, the real SHA-256, the redacted file's SHA-256 and the redaction rule.
4. THE property and unit tests SHALL read only redacted fixtures and generated workbooks; only the smoke test SHALL read the real download.
5. IF a file under `fixtures/` outside `fixtures/puf/raw/` contains an email address with a local part, THEN the CI check SHALL fail and name the file.
