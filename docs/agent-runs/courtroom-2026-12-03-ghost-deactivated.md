# Courtroom: ghost-deactivated, 2026-12-03

Spec 08 task 4.3 (08:4.4, 08:4.5). Run by `python scripts/kiro/courtroom.py ghost-deactivated` at commit 2b16f89. Every listing, NPI and record here is synthetic.

## Outcome

- Checker: `GHOST`, Ghost Score 90, `npi_deactivated` fired.
- Juror: `GHOST`.
- The juror's ruling GHOST equals the checker's label.

## The listing

```json
{
  "address": "101 Synthetic Ave, Portland, OR 97201",
  "last_updated_on": "2026-10-01",
  "name": "Riley Synthetic",
  "npi": "3000000018",
  "phone": "(503) 555-0101",
  "specialty": "Psychologist",
  "state": "OR"
}
```

## Turn 1: prosecutor

`kiro-cli chat --agent prosecutor --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case ghost-deactivated. The case file is in your context. Argue that this listing is a ghost, under the rules of evidence in courtroom.md. Use the unghost tools if you need to rerun the check."`, exit 0, 28 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
```

**Prosecution, case ghost-deactivated**

**P1.** The NPI in the listing is deactivated. The listing gives `npi` "3000000018". The reason `npi_deactivated` has status `fired`, and its detail reads: "NPPES returns no record, and the Deactivation File lists this NPI as deactivated on 2025-03-14." Records: `sources/nppes/deactivation/version=b198fd15.../index.json` row 3 (sha256 `5e28b02c733f`) and `raw/nppes/api/3769ea69.../e37d0c93....json` (sha256 `e37d0c9306de`).

**P2.** The empty NPPES answer is backed by the Deactivation File, so courtroom rule 4 is met. The `npi_deactivated` reason cites both records above. The Deactivation File snapshot was 11 days old at check time (`deactivation.age_days` 11), and `deactivation_error` is null.

**P3.** The directory updated this listing after the deactivation and still listed the NPI. The listing's `last_updated_on` is "2026-10-01", which is about 19 months after the 2025-03-14 date in P1.

**P4.** A hard signal fired, so under spec 02 the label is `GHOST`. The checker returned `label` "GHOST".

**Concessions**
- The NPI was once real. `no_such_provider` is `clear`, with detail "The NPI was issued and later deactivated." I do not argue that this provider never existed. Nothing here shows intent.
- `listing_stale` is `clear`: "The listing was updated 50 days before this check." (record `checks/6695e6a0b6877af2/listing.json`, sha256 `f66b9e643186`).
- These signals have status `not_checked`, because "There is no NPPES record to compare with": `specialty_mismatch`, `address_mismatch`, `phone_mismatch` and `name_mismatch`. `licence_expired` is also `not_checked`, because "State licence data is outside spec 02." I make no claim about the address, phone, name, specialty or licence.
- `accepting` is null with reason `MISSING`, and `accepting_old_record` is `not_checked`.

**Strongest claim:** P1.

**What would defeat it:** a NPPES Deactivation File or NPPES API record showing NPI 3000000018 reactivated after 2025-03-14.

## Turn 2: defender

`kiro-cli chat --agent defender --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case ghost-deactivated. The case file and the prosecutor's turn are in your context. Argue that this listing is real, answer the prosecutor's claims by number, and concede what the evidence supports."`, exit 0, 67 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[warn] MCP servers were still connecting after 30000ms; continuing without their tools (raise mcp.noInteractiveTimeout to wait longer)
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Tool Load
[tool] status: Completed
[tool] Tool Load
[tool] status: Completed
[tool] @unghost/explain_score
[tool] status: InProgress
[tool] status: Completed
```

**Defense, case ghost-deactivated**

**D1.** The provider was real at one time. The `no_such_provider` signal is `clear`, and its detail says: "The NPI was issued and later deactivated." The record is `sources/nppes/deactivation/version=b198fd15.../index.json` row 3 (sha256 `5e28b02c733f`).

**D2.** The listing is not stale. The `listing_stale` signal is `clear`: "The listing was updated 50 days before this check." The record is `checks/6695e6a0b6877af2/listing.json` (sha256 `f66b9e643186`).

**D3.** No record contradicts the name, address, phone or specialty. `name_mismatch`, `address_mismatch`, `phone_mismatch` and `specialty_mismatch` are all `not_checked` ("There is no NPPES record to compare with."). `explain_score(listing_id="ghost-deactivated")` returns "The soft points add up to 0."

**D4.** The licence is untested. `licence_expired` is `not_checked`: "State licence data is outside spec 02."

**Answers**

- **P1 conceded.** `npi_deactivated` is `fired`, and both records it cites match what the prosecutor quoted.
- **P2 conceded.** The Deactivation File backs the empty NPPES reply, `deactivation.age_days` is 11, and `deactivation_error` is null. That meets rule 4.
- **P3 conceded on the dates.** The listing fields show `last_updated_on` "2026-10-01" and `npi` "3000000018", and that date is after 2025-03-14. The listing does not say which of its fields that update changed.
- **P4 conceded.** `explain_score` confirms the label rule: "A hard signal fired, so the score is the larger of 90 and the soft points... the label is GHOST."

D1 to D4 show that the evidence narrows the ghost to the NPI field. Nothing beyond that has been checked. They do not overturn the `GHOST` label, and I do not argue that they do. No record confirms an appointment with this provider.

**Strongest claim:** D1.

**What would defeat it:** a Deactivation File row or an NPPES record showing that NPI 3000000018 was never issued.

## Turn 3: verifier

`kiro-cli chat --agent verifier --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case ghost-deactivated. The case file, the prosecutor's turn and the defender's turn are in your context. Check every numbered claim's citation and write the VERIFIER REPORT."`, exit 0, 50 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Tool Load
[tool] status: Completed
[tool] @unghost/explain_score
[tool] status: InProgress
[tool] status: Completed
```

```text
VERIFIER REPORT
P1: confirmed | listing npi "3000000018"; npi_deactivated fired, detail word for word; deactivation index.json row 3 sha256 5e28b02c733f, raw/nppes/api/...e37d0c93...json sha256 e37d0c9306de
P2: confirmed | npi_deactivated cites both the Deactivation File row and the NPPES API record; deactivation.age_days 11; deactivation_error null
P3: confirmed | listing last_updated_on "2026-10-01" and npi "3000000018"; npi_deactivated deactivated_on 2025-03-14 (18 months 17 days earlier, which rounds to "about 19 months")
P4: confirmed | label "GHOST"; npi_deactivated kind hard, status fired
D1: struck: says more than the record | no_such_provider clear, detail "The NPI was issued and later deactivated." (row 3, sha256 5e28b02c733f) says only that the NPI was issued, not that the provider was real
D2: confirmed | listing_stale clear, detail word for word; checks/6695e6a0b6877af2/listing.json sha256 f66b9e643186
D3: confirmed | name_mismatch, address_mismatch, phone_mismatch, specialty_mismatch all not_checked, "There is no NPPES record to compare with."; explain_score(listing_id="ghost-deactivated") rerun returns "The soft points add up to 0."
D4: confirmed | licence_expired not_checked, detail "State licence data is outside spec 02."
Totals: 7 confirmed, 1 struck
```

## Turn 4: juror

`kiro-cli chat --agent juror --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case ghost-deactivated. The case file, both turns and the verifier's report are in your context. You are in courtroom mode. Rule on this listing from the confirmed evidence only, ending with RULING: <LABEL>."`, exit 0, 32 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
```

P1 decides the case. The `npi_deactivated` reason is a hard signal with status `fired`, and its detail reads "NPPES returns no record, and the Deactivation File lists this NPI as deactivated on 2025-03-14." P2 shows that this empty NPPES reply is backed by the Deactivation File (row 3, sha256 `5e28b02c733f`), which satisfies rule 4. P4 confirms the checker returned `GHOST` for a fired hard signal, and that matches my reading. D2, D3 and D4 confirm that staleness is clear and that the name, address, phone, specialty and licence checks were `not_checked`. Under spec 02 those results cannot outweigh a fired hard signal. D1 was struck and played no part in this ruling.

The records cannot settle whether anyone answers at (503) 555-0101 or whether this office is accepting patients, because `accepting` is null with reason `MISSING`.

RULING: GHOST

## Agent hooks

Lines the SessionStart hook (`courtroom_context.py`) and the Stop hook (`agent_stop.py`) wrote to the case folder during the four sessions:

```json
{"chars": 4850, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "prosecutor", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
{"chars": 6868, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "defender", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
{"chars": 8833, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "verifier", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
{"chars": 10162, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "juror", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
```
