---
inclusion: manual
---

# Courtroom: rules of evidence

The courtroom is four agents run in turn on one synthetic listing: the prosecutor argues it is a ghost, the defender argues it is real, the verifier checks every citation, and the juror rules. `scripts/kiro/courtroom.py` runs it; `docs/agent-runs/courtroom-*.md` hold the transcripts.

The evidence is the checker's result (`unghost check --json`, spec 02) and what the `unghost` MCP tools return. Nothing else is evidence: not a guess about the office, not what providers usually do, not the listing's own claims beyond what it says.

1. Every claim cites one of: a reason by its `signal` and `status`; a `source_record_ref` key with the first 12 characters of its `sha256`; a field of the listing; or a tool call by name and arguments. A claim with no citation is struck.
2. A citation must say what the cited thing says. Quoting a `detail` sentence is safe; a paraphrase that adds anything is struck.
3. The labels mean exactly what spec 02 says: `GHOST` (a hard signal fired), `LIKELY_GHOST` (soft points 50 or more), `RECORDS_MATCH` (nothing fired and the six record checks are clear), `UNKNOWN` (anything else). `RECORDS_MATCH` is not "verified": no one has phoned the office.
4. An empty NPPES answer alone is not proof that a provider does not exist. Only the Deactivation File separates "deactivated" from "never issued".
5. A ghost is a wrong listing. Never say "fake" or "fraud" and never claim intent.
6. Arguing past the evidence loses. Conceding what the evidence shows is part of the job.
7. The juror rules on the evidence and the verifier's report only, with one line `RULING: <LABEL>`. If the juror's ruling differs from the checker's label, that is a finding about the courtroom or the checker, recorded and tested, never smoothed over.

To run one case by hand: `python scripts/kiro/courtroom.py <demo id>`, for example `ghost-deactivated` or `records-match`.
