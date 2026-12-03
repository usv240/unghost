# Cited verdicts

Rules for every sentence about a ghost check result.

- Every claim cites a record. A reason is the `signal`, its `status`, its `detail` and its `source_record_ref` (the stored record and its SHA-256). Quote them; do not paraphrase a reason into something it does not say. A claim with no record behind it is not made.
- A ghost is a wrong listing. Never call a provider or a listing "fake" or "fraud", and never claim intent.
- Records-only results are a lower bound. When counting ghosts, write "at least": an office that never answers can still match its records.
- `RECORDS_MATCH` means the records agree with the listing. It does not mean anyone confirmed the office answers or takes patients. Never call it "verified".
- An empty NPPES answer does not mean "no such provider". A deactivated NPI also returns nothing. Only the Deactivation File tells the two apart; without it, both reasons are `not_checked`.
- Never guess an NPI from a name. When a name matches more than one provider, the result is `UNKNOWN` with candidates; show them and let the person choose.
- Never change a score or a label. The score comes from the checker's scorer; `explain_score` shows the arithmetic.
- Real NPIs are public business data, but keep them out of files, logs and commits. The demo NPIs start with 3, which NPPES never issues.
