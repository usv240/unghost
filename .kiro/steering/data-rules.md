---
inclusion: always
---

# Data rules: Unghost

## The rule above all others

Every claim cites a record. A score reason, a finding, a number on a page, a sentence in a letter or a debate turn points to the source record it came from (`source_record_ref`) and that record's hash in the evidence chain. A claim with no record is a defect, not a style issue. The Judge in the debate strikes uncited claims; the Auditor agent blocks uncited numbers in the README and submission.

## Sources

| Source | What we take | Cadence | Notes |
|---|---|---|---|
| CMS Machine-Readable URL PUF (MR-PUF), `machine-readable-url-puf.zip` from the Exchange PUFs page | State, Issuer ID (5-digit HIOS), URL Submitted (index URL), Tech POC Email | yearly per plan year, with corrections | Variable names per the CMS PY26 data dictionary. Spec 01 |
| Issuer index file | `provider_urls[]`, `plan_urls[]`, `formulary_urls[]` | per issuer | Spec 01 probes it (deferred until after submission); fetching what it points to is deferred too |
| Issuer `providers.json`, `plans.json` | CMS QHP provider schema (github.com/CMSgov/QHP-provider-formulary-APIs) | per issuer; `last_updated_on` per record | Files run from MB to multiple GB; always stream |
| NPPES monthly and weekly dissemination files (V2 format) | full registry | monthly, weekly | Primary for lookups |
| NPPES Monthly NPI Deactivation File | NPI, deactivation date | monthly | Gives every deactivated ghost its date |
| NPPES API v2.1 | live record | on demand | Fallback only, backoff, 24-hour cache. Quirk: a deactivated NPI returns nothing, indistinguishable from a fake NPI. Never infer "fake" from an empty API result; join the deactivation file first |
| NUCC taxonomy | code, description, `is_mental_health` | yearly | The mental health code list is versioned with the scorer |
| State licence data | per-state bulk files | monthly | Only states with bulk files; coverage table on the Trust page |
| Published studies | Senate Finance 2023, JAMA Health Forum 2026 tables | once | `eval/studies/*.json` with full citations |

## Versions

- Every fetched source carries `source_version = { url, fetched_at (UTC, ISO 8601), sha256, bytes }`.
- Every result (score, finding, report card, letter, export) lists the source versions it used.
- Raw sources are kept as received, in S3 under `raw/`, content-addressed by SHA-256. Normalised outputs never overwrite raw inputs.
- A newer fetch never deletes an older version. "Current" is a pointer in a manifest, not an overwrite.
- When a source is unchanged (same SHA-256), the pipeline records "unchanged" and writes nothing else.

## Who writes the evidence chain

- Only coordinators append to the evidence chain. A coordinator is the component that owns a run in a pipeline spec (the Run_Coordinator in spec 01, and one per later pipeline spec).
- Fetchers, parsers, probers, scorers, builders, publishers, Lambda handlers, the API, the MCP server and agents never call or import the evidence writer. They return the storage reference and SHA-256 of what they wrote to their coordinator, which appends the line.
- Enforced twice: an `import-linter` contract in CI allows only `*.coordinator` modules to import the evidence writer, and IAM grants write access to `evidence/` only to the functions that host coordinator steps.
- The product evidence chain in S3 is separate from the Kiro evidence log (`.kiro/EVIDENCE.md`), which only hooks write.

## Never stored

- Patient identity of any kind: names, member IDs, dates of birth, conditions, addresses, phone numbers.
- Insurance member ID numbers, even when they appear in a pasted screenshot or EOB. Redact before any model call.
- Screenshots and pasted text, unless the user chooses to save a shareable result.
- Raw phone numbers on the opt-out list. Store `sha256(E.164)` only.
- Secrets, API keys in plaintext (keys are stored hashed and shown once).
- Personal email addresses or names of issuer staff in normalised tables. From the MR-PUF `Tech POC Email` keep only the domain in normalised data; the raw file stays as CMS published it.

## Retention

| Data | Retention |
|---|---|
| Bring-your-own inputs and results | 24 hours, unless saved |
| Saved shareable results | 30 days, unlisted, revocable |
| Call audio and transcripts | 30 days, then deleted by S3 lifecycle |
| Opt-out hashes | permanent |
| Raw public sources and normalised parquet | kept for reproducibility; lifecycle to Infrequent Access after 30 days |
| Evidence chain | append-only, kept, replicated |
| Logs | 30 days in CloudWatch, scrubbed |

## Interpretation rules

- Records-only results are a lower bound on ghosts. Copy says "at least".
- "Stale" means `last_updated_on` older than 90 days at the time of scoring, the No Surprises Act verification window (42 U.S.C. 300gg-115(a)(2)(A)).
- Never guess an NPI from a name. Show candidates or leave UNKNOWN.
- An unreachable or invalid issuer file is a finding about the issuer, published with the evidence, not a pipeline error to hide.
- A missing value is `null` with a reason, never an empty string, `0` or a default that could be read as data.
- Identifiers (NPI, HIOS issuer id, plan id, ZIP) are strings. Never parse them as numbers; leading zeros matter.
- Normalisation is idempotent and never changes meaning. Keep the raw value next to the normalised one.

## External access manners

- Identify ourselves: `User-Agent: Unghost/<version> (+https://<site>/about-our-crawler)`.
- One request at a time per host; global concurrency capped per job.
- Honour `Retry-After` up to a cap; exponential backoff with jitter on 429, 5xx and timeouts.
- TLS verification is always on. Never disable it to "get the data".
- Only public URLs on ports 80 and 443. Block private, loopback, link-local, multicast and reserved addresses on every redirect hop.
- Never send cookies or credentials to issuer hosts.
