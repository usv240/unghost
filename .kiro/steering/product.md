---
inclusion: always
---

# Product: Unghost

## The promise

Unghost finds therapists on your insurance plan who actually exist, actually take your insurance and are actually accepting patients, then proves it.

It reads the insurer's own directory, removes dead listings against the federal registry, has a disclosed AI assistant phone the rest to confirm, and writes the letter that reprices your bill if the directory already burned you.

Opening story for every surface that tells one: "One therapist. Ten offices. Zero appointments."

## Who it is for

| Audience | What they get | First action |
|---|---|---|
| Patient looking for a therapist on a plan | A verified shortlist and who to call first | Paste a screenshot of the insurer's results page |
| Patient with a surprise bill | The No Surprises Act letter with dollar amounts and evidence | Enter the bill and the listing |
| Provider listed wrongly | A delisting letter with evidence | Search their own NPI |
| Journalist, regulator, researcher | The per-insurer Ghost Rate report card, the rerunnable audit, the data | Open the report card or run the API |
| Developer | The API and the MCP server | Create a key, run the live console |

## The two visitors

Every page must work, without help, for both:

1. A first-time user who has never heard of ghost networks. They understand what this is, why it matters and what to do from the first screen, in plain words.
2. A judge with three to five minutes and a rubric. They find the proof (the numbers), then the product (the demo), then the Kiro story, in that order.

Consequence: the first screen states what Unghost does and offers one action. The second screen is the proof. The product is shown before the build story. Infrastructure is never in the first four screenshots.

## Scope as measured limits

State these as properties of the product, never as apologies.

- US only. Every data source is federal or a US state.
- Audit mode covers issuers listed in the CMS Machine-Readable URL PUF (ACA Marketplace issuers whose files are public by law). Exchange PUFs cover states on the federal platform; State-based Exchange issuers that are not in the MR-PUF are out of audit scope and the Trust page says so with the count.
- Paste mode covers any US plan, because the cross-check is against the federal registry, not the insurer file.
- Verification calls go only to office numbers taken from the directory, disclose the assistant in the first sentence, ask two questions, and store no patient identity. The public judge build dials a whitelist only and otherwise plays a recorded sample.
- Mental health specialties first. The pipeline is specialty-agnostic.
- International plans and non-US registries are out of scope.
- The records-only Ghost Rate is a lower bound. Phone verification finds ghosts records cannot see. Say "at least" wherever a records-only rate is shown.

## What ships, by spec

Order after the scope cut of Nov 15, 2026 (`docs/decisions/0002-spec-order-after-scope-cut.md`).

| Spec | Slice |
|---|---|
| 01 ingest-cms-puf | MR-PUF ingest and the evidence chain writer; index probing deferred until after submission |
| 02 ghost-check | One listing checked against NPPES, the Deactivation File and the NUCC classes: Ghost Score, label, cited reasons |
| 03 paste-mode | Screenshot or text to listings, each run through the ghost check |
| 04 haunted-directory | The Haunted Directory interface at a live URL |
| 05 one-insurer-audit | One insurer's listings checked, and its Ghost Rate |
| 06 letters | NSA letter, regulator complaint, delisting letter |
| 07 one-recorded-call | One disclosed verification call, recorded, as the call outcome |

Deferred until after submission: streaming the multi-GB `providers.json` directory file, the public API and MCP server, the evaluation harness, developer keys and the console, and the judge tour. Their former spec numbers (02 and 08 to 14 in the first plan) are not reused for other work; they get new numbers when they are scheduled.

A term such as "Ghost Rate" is defined in the spec that owns it. Do not compute or display a number before its owning spec defines it.

## Decisions already made (do not reopen without a decision record in `docs/decisions/`)

- NPIs are never guessed from names. Ambiguity is shown as candidates ("3 candidates, pick or skip") or the listing stays UNKNOWN.
- Records plus calls, not records only.
- Amazon Connect first for calls, Twilio as fallback.
- DynamoDB for hot lookups, Athena over parquet for bulk joins. No relational database server.
- Scoring is a pure, versioned function. Fetches happen in orchestrators.

## Dates

- Build window: Nov 7 to Dec 4, 2026. Freeze Dec 2. Submit with 48 hours margin.
- Scope rule: if a whitelisted call does not run from the UI by Nov 20, verification ships as a recorded sample plus roadmap. The core demo never depends on the risky part.

## Vocabulary (one term per concept)

| Use | Meaning | Do not use |
|---|---|---|
| listing | one provider at one address in one directory | entry, row (in copy) |
| ghost | a listing the records or a call show to be wrong | fake, fraud |
| evidence chain | the append-only, hash-linked product record in S3 | audit log |
| Kiro evidence log | `.kiro/EVIDENCE.md`, written by hooks | evidence chain |
| issuer | the insurance company in the MR-PUF, identified by HIOS issuer id | carrier, payer (in copy) |
| index file | an issuer's `cms-data-index.json` or equivalent URL from the MR-PUF | manifest |
