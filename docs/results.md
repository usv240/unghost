# What runs today, the measured results, and safety

Moved from the root README on Dec 4, 2026, unchanged, so the README stays short. The README links here.

## What runs live today, what is a labelled example, what comes next

| Part | Status | Where |
|---|---|---|
| The ghost check (ten signals, the Ghost Score, cited reasons) | Live: the same Python function in the page (Pyodide), the command line and the MCP server | `services/pipeline/src/unghost/check/` |
| "Check a real NPI" on the page | Live: the real NPPES API and the current NPPES Deactivation File, through one guarded Lambda function | `services/npi-forwarder/`, `infra/npi-forwarder/template.json` |
| The field study of 300 real Florida listings and 200 control NPIs | Live, measured Dec 4, 2026; counts only | `docs/field-study.md`, `docs/field-study/*.json` |
| The letter to your plan, citing 42 U.S.C. 300gg-115, with a dated reliance record | Live, written in your browser and sent nowhere | `apps/web/src/letter/` |
| The six demo listings of "The demo directory" | Labelled example: synthetic listings and recorded registry replies, every name ending in Synthetic | `fixtures/check-demo/` |
| The courtroom of four Kiro agents | Labelled example: run on two synthetic listings | `docs/agent-runs/courtroom-2026-12-03-*.md` |
| A disclosed verification phone call (spec 07) | Next: records find at least the ghosts above; a call finds offices that do not answer | `.kiro/steering/product.md` |
| A whole insurer's Ghost Rate (spec 05) and the public API with keys | Next | `docs/decisions/0002-spec-order-after-scope-cut.md` |

## Measured on real records: a held-out evaluation

The check ran unchanged, as the page runs it, on records it had never seen: 300 behavioral health listings drawn at random (seed 20261203) from the public provider directories of 9 Florida Marketplace issuers, and 200 control NPIs drawn the same day from the federal registry (NPPES) and its Deactivation File. No issuer, provider or address is named (`docs/field-study.md`, decision 0006).

| Result on 300 real listings | Listings |
|---|---|
| Ghost: the listing names a mental health specialty, and the provider's federal record holds none | 54 of 300 (18 percent) |
| Likely ghost: smaller mismatches add up to 50 points or more | 26 of 300 (9 percent) |
| Records match | 19 of 300 (6 percent) |
| Records leave it open (UNKNOWN), a listing for a call to settle | 201 of 300 (67 percent) |
| NPI on the Deactivation File | 0 of 300 |

| Controls | Measured | What it teaches |
|---|---|---|
| 100 NPIs from the Deactivation File | 100 of 100 called ghosts | every deactivated NPI is caught |
| 100 active NPIs from the registry (psychologists, counselors, social workers) | 0 of 100 called ghosts or likely ghosts; 46 records match; 54 left open | 53 of the 54 use registry specialty wording that is next to add to the checker's synonyms list; 1 holds a specialty outside mental health |
| 100 active psychiatry NPIs from the registry, run Dec 4, 2026 at 16:26 UTC (`docs/field-study/controls-psychiatry.json`) | 0 of 100 called ghosts or likely ghosts; the specialty signal fired 0 times; 63 records match; 37 left open | 44 of the 54 directory ghosts are listed as psychiatry; on psychiatrists listed as their own records show them, the signal stays quiet, so it fires on a disagreement between directory and registry, not on psychiatry itself |

Records alone find at least these ghosts. Rerun in one line per study, from the repository root after `uv sync` and `python scripts/nucc_classes.py`:

```text
uv run python scripts/field_study.py controls --negative 100 --positive 100 --seed 20261203 --summary docs/field-study/controls.json
uv run python scripts/field_study.py directory --state FL --sample 300 --files-per-issuer 40 --prefix-mib 1 --seed 20261203 --summary docs/field-study/directory.json
```

## Safety, law and privacy

- Unghost is information about public records. It is not legal or medical advice, and it says nothing about any provider's care.
- The law it cites: the No Surprises Act provider directory rules, 42 U.S.C. 300gg-115 (plans verify directory information at least every 90 days, and a patient who relied on a wrong directory pays no more than in-network cost sharing).
- A ghost is a listing the records show to be wrong. Unghost claims no intent by anyone.
- Never stored: the NPI you type (the function holds it for one request and logs counts only), any patient identity, any member id, your IP address. The page keeps only your theme and view choice in the browser. The letter is written in your browser and sent nowhere.
- The field study publishes counts only, and its script refuses to write a summary holding a 10-digit run outside a hash, a foreign URL or an "@" (property P9.1).
