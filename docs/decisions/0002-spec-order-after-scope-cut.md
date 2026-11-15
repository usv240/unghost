# 0002: Spec order after the scope cut

Status: accepted, Nov 15, 2026. Replaces the spec table in `product.md` written on Nov 7, 2026.

## Question

The first plan had 14 specs, starting with a bulk pipeline: probe every issuer's index file (spec 01), stream every multi-GB `providers.json` (02), then cross-check NPPES (03), join deactivations (04) and score (05). With submission on Dec 4, 2026, that order puts the first visible result, a scored listing, behind the slowest work. What should be built first?

## Decision

Build from one listing outward. The demo needs one issuer's listings checked with cited reasons, not a probe of every issuer.

| Spec | Slice |
|---|---|
| 01 ingest-cms-puf | Done through task 9: MR-PUF ingest and the evidence chain. Tasks 10 to 18 (index probing, findings, handoff, CLI, AWS) deferred |
| 02 ghost-check | One listing against NPPES, the Deactivation File and the NUCC classes. Merges the first plan's 03 nppes-crosscheck, 04 deactivation-join and 05 ghost-score |
| 03 paste-mode | Screenshot or text to listings (the first plan's 06) |
| 04 haunted-directory | The Haunted Directory interface at a live URL (the first plan's 09) |
| 05 one-insurer-audit | One insurer's listings checked, and its Ghost Rate (the first plan's 08, cut to one insurer) |
| 06 letters | The first plan's 07 |
| 07 one-recorded-call | One disclosed verification call, recorded (the first plan's 12, cut to one call) |

Deferred until after submission: streaming the directory file (first plan 02), the public API and MCP server (10), the evaluation harness (11), developer keys and the console (13), and the judge tour and glossary (14).

## Consequences

- `product.md` carries the new table. Steering files that named the old numbers now name the new ones: calls are spec 07 (`calling-rules.md`, `aws.md`), the interface is spec 04 (`design-system.md`), and `data-rules.md` says fetching what an index file points to is deferred.
- Spec 01's out-of-scope paragraph still names the old numbers. It is left as written, because it describes what spec 01 excluded when it was approved; a later revision of spec 01 can update it.
- "More than 3 addresses for one NPI" needs every listing of an issuer, so spec 02 reports it as not checked and spec 05 computes it.
- Spec 05 (one-insurer audit) never resolves names in bulk. Name resolution sends up to 8 NPPES queries per listing, one request in flight, at least 1 second apart, with a 24 hour cache (spec 02, 02:2.3); that is acceptable for one listing a person asked about, not for every listing of an issuer. How the audit reports listings without an NPI is decided in spec 05.
- Deferred numbers are not reused for other work. A deferred slice gets a new number when it is scheduled.
