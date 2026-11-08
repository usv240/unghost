# Unghost: technical design

Reference architecture, API conventions, observability, scale, backups and security are in `../shared/PLATFORM.md`; this document covers what is specific to Unghost. Kiro usage follows `../shared/KIRO_PLAYBOOK.md`; project specifics are in section 12.

## 1. Data sources and ingestion

| Source | Format | Cadence | Ingestion |
|---|---|---|---|
| CMS Machine-Readable URL PUF | CSV in zip (state, HIOS issuer id, index URL, contact) | yearly, plan year 2026 | Lambda `fetch_puf` downloads, normalises, writes `sources/puf/2026.parquet`; each index URL probed; unreachable URLs recorded as a finding |
| Issuer index `cms-data-index.json` | JSON with `provider_urls[]`, `plan_urls[]`, `formulary_urls[]` | per issuer | Lambda `fetch_index` stores the index and schedules provider file fetches |
| Issuer `providers.json` | JSON array, CMS provider schema; files range from MB to multiple GB | per issuer, `last_updated_on` per record | Step Functions Distributed Map over S3 parts: a streaming splitter writes 10k-record parts; workers parse with a streaming JSON parser and emit parquet |
| Issuer `plans.json` | plan ids, network tiers, names | per issuer | joins plan ids to human names for the UI |
| NPPES monthly dissemination (V2) and weekly updates | CSV, 8 GB plus | monthly, weekly | Glue-free: Lambda converts to parquet in chunks; Athena table `nppes` partitioned by month; DynamoDB `npi` table holds the hot subset (every NPI seen in any issuer file) |
| NPPES Monthly NPI Deactivation File | CSV (NPI, deactivation date) | monthly | parquet plus DynamoDB `npi_deactivated` |
| NPPES API v2.1 | JSON | live | fallback for NPIs not in the bulk file; exponential backoff; cached 24 hours |
| NUCC taxonomy | static table | yearly | `taxonomy` table with `is_mental_health` flag |
| State licence data | per-state downloads (start with two or three states that publish bulk credential files) | monthly | parquet; coverage table published on the Trust page |
| Published studies | tables of plan and state coverage from the Senate 2023 and JAMA 2026 papers | once | `eval/studies/*.json` with citations |

All sources carry `source_version` (URL, fetch time, SHA-256). Every result references the versions used.

## 2. Data model (DynamoDB, single table per domain)

- `listing`: `pk=ISSUER#<hios>#PLAN#<plan_id>`, `sk=LISTING#<npi>#<address_hash>`; attributes: raw record, normalised address, phone E.164, specialties, accepting flag, `last_updated_on`, `source_version`.
- `npi`: `pk=NPI#<npi>`; basic, status, enumeration and last update dates, addresses (location and mailing, normalised), phones, taxonomies with state and licence number, `deactivation_date` when present, `fetched_from` (bulk or api), `fetched_at`.
- `score`: `pk=LISTING#<id>`, `sk=SCORE#<version>`; score 0 to 100, label (VERIFIED, LIKELY_GHOST, GHOST, UNKNOWN), `reasons[]` each with `code`, `weight`, `source_record_ref`, `evidence_hash`.
- `job`: `pk=JOB#<id>`; type (audit, paste, byo, verify), status, progress, owner (key id or session), input refs, output refs, expires_at.
- `call`: `pk=CALL#<id>`; listing ref, scheduled window, attempts, outcome, transcript ref, audio ref, consent and disclosure flags, `heard_sentence`.
- `optout`: `pk=PHONE#<sha256(e164)>`; permanent.
- `key`: developer keys, hashed, plan, quotas, created, rotated.
- `evidence`: append-only chain in S3 (`evidence/YYYY/MM/DD/*.jsonl`), each line `{ ts, kind, ref, payload_hash, prev_hash }`; the head hash is published on the status page daily.

## 3. Scoring engine (`services/pipeline/score.py`)

Pure function `score(listing, npi_record, deactivation, taxonomy, licence, duplicates_ctx) -> Score`. Deterministic, versioned (`SCORE_VERSION`), property tested.

Hard signals, any one gives GHOST and score 90 or more:
- `NPI_DEACTIVATED` (deactivation date present): +95, reason carries the date.
- `NPI_NOT_FOUND` (absent from bulk and API): +90.
- `SPECIALTY_MISMATCH` (listing claims a mental health specialty; no mental health taxonomy on the NPI): +90.
- `LICENSE_INACTIVE` (where state coverage exists): +90.

Soft signals, additive, 50 or more gives LIKELY_GHOST:
- `ADDRESS_NOT_IN_NPPES` (normalised listing address matches no NPPES practice location; distance to nearest reported): +25.
- `PHONE_MISMATCH`: +10.
- `STALE_OVER_90_DAYS` (`last_updated_on` older than 90 days, the NSA verification window): +15.
- `DUPLICATE_LOCATIONS` (same NPI at more than 3 distinct addresses in the file): +20, reason carries the count.
- `ACCEPTING_BUT_STALE_NPPES` (accepting flag set, NPPES last update over 3 years): +10.
- `NAME_MISMATCH` beyond fuzzy threshold with name-change handling: +15.

VERIFIED (score 0): active NPI, mental health taxonomy, address match, phone match, updated within 90 days. Everything between is UNKNOWN, the band for verification calls and the AI debate.

Properties (selection; the full list lives in spec 05 design):
- P5.1 deactivated NPI implies label GHOST and score at least 90, for any other inputs.
- P5.2 score is monotonic: adding a soft signal never lowers the score.
- P5.3 duplicate detection is symmetric and counts distinct normalised addresses only.
- P5.4 VERIFIED implies no soft signal fired.
- P5.5 scoring is deterministic for identical inputs and `SCORE_VERSION`.
- P5.6 every reason references a source record hash that exists in the evidence chain.
- P5.7 address normalisation is idempotent.
- P5.8 for any listing, `score` never reads network (pure); fetches happen in the orchestrator.

## 4. Pipelines (Step Functions)

- `AuditPlan`: input issuer and plan; fetch or reuse index and file; Distributed Map over parts (concurrency 50); each worker: parse, normalise, batch-lookup NPIs from DynamoDB then Athena then API, score, write; reduce: Ghost Rate, duplicates, stale share, report card JSON, evidence lines; publish to S3 and CloudFront invalidation.
- `PasteExtract`: input image or text; Bedrock (Claude with vision) extracts listings into the CMS-like schema with confidence per field; resolve NPI by exact number or by name plus state plus taxonomy (never guess; return candidates); score; return.
- `VerifyListings`: input up to N listing ids; check opt-out, caps and whitelist; compute the office's local window; schedule; place call; parse outcome; write; notify.
- `NightlyRefresh` (triggered by the Crew): refresh deactivation and weekly NPPES files, re-run cached issuers, regenerate presets and report cards, run eval, open the PR.

Retries with backoff on all external calls; DLQs on every queue; idempotency keys on jobs.

## 5. Verification calls

- Transport: Amazon Connect outbound (`StartOutboundVoiceContact`) into a contact flow that hands the audio to a Nova 2 Sonic speech-to-speech bot (Connect conversational AI with Speech-to-Speech model type), region us-west-2. Fallback: Twilio Programmable Voice with a media stream to a Fargate service bridging to Nova 2 Sonic over Bedrock bidirectional streaming (the AWS sample repository is the starting point).
- Script (system prompt, fixed, versioned): disclose automated assistant in the first sentence; name the plan directory as the reason; ask (1) is the provider accepting new patients, (2) does the office accept the plan; thank, offer a callback number, end. Never speak a patient name, condition, or identifier. If asked to stop or be removed: call `request_opt_out` and end politely.
- Tools exposed to the model: `record_outcome(accepting, in_network, next_available, heard_sentence, notes)`, `request_opt_out()`, `end_call()`.
- Limits, each a property test and a runtime check: business numbers only (from the directory file); opt-out list consulted before every dial; one call set per office per 30 days; office hours only in the office's local time; daily global cap; call under 90 seconds; disclosure sentence present in the transcript before any question; whitelist enforced in the public build.
- Outcomes: `VERIFIED_ACCEPTING_IN_NETWORK`, `NOT_ACCEPTING`, `NOT_IN_NETWORK`, `UNREACHABLE` (voicemail or no answer; one retry next business day), `DECLINED` (office asked not to be called; opt-out written), `UNCLEAR` (human review queue, never shown as verified).
- Evidence: transcript and audio in S3 with 30-day lifecycle; `heard_sentence` shown in the UI next to the outcome; a human listener labels a sample for the call agreement number.
- Legal notes in `legal.md` steering and on the Trust page: FCC 24-17 treats AI voices as artificial voices under the TCPA; its consent requirements apply to residential and mobile lines, which we never dial; CA AB 489 prohibits implying licensure, so the agent is "an automated verification assistant"; Texas requires disclosure within 30 seconds, we disclose in the first sentence.

## 6. Letters

Templates in `services/letters/templates/*.md` with placeholders; rendered by Claude on Bedrock constrained by Guardrails and a post-render checker (statute citation present, amounts consistent, no advice beyond template). Output PDF (server-side rendering) and DOCX. Each letter embeds the evidence bundle id and the data versions.

- NSA letter inputs: plan name, member-facing listing capture (date, screenshot hash), provider, service date, billed amount, in-network cost sharing (user supplied from EOB), requested refund.
- Complaint inputs: issuer, plan, counts from the audit, evidence hashes, the regulator chosen from a table of state DOI addresses.
- Delisting letter inputs: provider NPI, plan, date left network.

## 7. Paste mode extraction

Claude vision prompt returns a strict JSON list conforming to `schemas/listing.schema.json` with per-field confidence. Low-confidence fields are highlighted in the UI for correction before scoring. Images are processed in memory and discarded; no image is stored unless the user saves the result. Property: extraction output always validates against the schema or the job fails with a readable error.

## 8. Public API (OpenAPI 3.1, `/v1`)

| Method and path | Purpose | Plan |
|---|---|---|
| `GET /npi/{npi}` | registry record plus deactivation status | Free |
| `POST /listings/score` | score one or more listings (CMS-like objects) | Free |
| `POST /listings/extract` | image or text to listings | Free (rate limited) |
| `POST /audits` and `GET /audits/{id}` | start and poll a plan audit | Free (one concurrent), Research (five) |
| `GET /plans/{hios}/{plan}/ghost-rate` | report card data | Free, cached |
| `POST /letters/nsa`, `/letters/complaint`, `/letters/delist` | render letters | Free |
| `POST /verify` | schedule verification calls | Research plan with signed agreement, or whitelist |
| `GET /sources` | data versions and freshness | Free |

MCP server tools mirror these: `check_npi`, `score_listing`, `extract_listings`, `audit_plan`, `plan_ghost_rate`, `draft_nsa_letter`, `draft_complaint`, `verify_listing`, `sources`.

## 9. Web app (Next.js, `apps/web`)

Routes: `/` landing (contract in the shared design system), `/app/paste`, `/app/audit`, `/app/results/[id]`, `/app/letters/[id]`, `/report/[hios]/[plan]`, `/tour`, `/developers`, `/docs` (methodology, API, glossary, data, legal), `/status`, `/presets`.

Components: `InfoDot` (glossary driven), `ListingCard` (states: verified, ghost, likely, unknown, verifying, called), `GhostRateDial`, `DuplicateMap` (a small map of the N addresses for one NPI), `CallOutcome` (outcome, time, heard sentence, audio control if present), `LetterPreview`, `DebatePanel`, `PresetPicker`, `UploadBox`, `LiveConsole`, `SourceBadge` (data version on every result).

Themes: tokens from the shared system with the Unghost palette; `data-theme` on `html`; toggle in header; respects system preference.

## 10. Testing

- Unit and property tests: scoring, normalisation, duplicate detection, schema validation, letter checker, call limits, opt-out, office-hours computation across time zones and DST.
- Contract tests: OpenAPI validated against handlers; MCP tool schemas validated against OpenAPI.
- Integration: a recorded issuer file sample through the full pipeline in a test account.
- UI: Playwright flows for paste, audit, letter, developer console, tour; axe on every route; inspector at three widths; visual regression on the listing card states in both themes.
- Load: k6 scenario from the shared platform document.
- Eval: `eval/` harness produces the published tables with data versions; CI fails if a published number changes without an evidence line.

## 11. Observability specifics

Dashboards add: source freshness (deactivation file age, NPPES week), audit throughput (records per minute), Bedrock tokens by feature (extract, letters, debate), voice minutes and outcomes by type, opt-out count, hang-up rate. Alarms add: deactivation file older than 45 days, any call outside office hours (should be zero), any dial to a non-business number (should be zero).

## 12. Kiro specifics

Specs: 01 ingest-cms-puf, 02 stream-parse-providers, 03 nppes-crosscheck, 04 deactivation-join, 05 ghost-score, 06 paste-extraction, 07 letters, 08 report-card, 09 haunted-ui, 10 mcp-server-and-api, 11 eval-harness, 12 verification-calls, 13 developer-keys-and-console, 14 judge-tour-and-glossary.

Steering adds `legal.md` (statutes, disclaimer text, the calling rules) and `calling-rules.md` (included on file match `services/calls/**`).

Hooks add: `call-script-change-reverify` (agent: when the call script changes, re-run the disclosure and no-PHI properties and attach a sample transcript to EVIDENCE.md).

Agents: `verifier` uses the Unghost MCP server (`check_npi`, `score_listing`) during spec review of 03 to 05, so requirements are tested against live registry data before code; `scribe` drafts letters; `haunter` does the UI; `auditor` and `juror` as shared; `prosecutor` and `defender` run on PRs and in the product.

Crew: `data` (01 to 05, 11), `product` (06 to 10, 13, 14), `quality` (design gate, accessibility, docs, PBT), plus the nightly crew repo `unghost-crew`.

Workflows: `investigate` on the NPPES deactivation quirk (recorded as a story), `feature-pipeline` per spec, custom `ghost-hunt` recipe that triages anomalies in a new issuer file into issues with fixtures.

Power: `unghost-power` with the MCP server, `data-rules.md`, `legal.md`, and a skill "verify a provider directory".

## 13. Decisions and alternatives considered

- Records-only versus records plus calls: calls chosen because unanswered phones, not accepting and not in network are the dominant ghost causes and are invisible in records.
- Connect versus Twilio first: Connect first because it is sponsor technology and the Speech-to-Speech bot path needs no media bridge; Twilio kept as the fallback with the AWS sample.
- DynamoDB plus Athena versus a relational database: bulk joins live in Athena over parquet, hot lookups in DynamoDB; no server to run.
- Guessing NPIs from names: rejected; candidates are shown and the user chooses, or the listing stays UNKNOWN.
