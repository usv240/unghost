# Courtroom: records-match, 2026-12-03

Spec 08 task 4.3 (08:4.4, 08:4.5). Run by `python scripts/kiro/courtroom.py records-match` at commit 2b16f89. Every listing, NPI and record here is synthetic.

## Outcome

- Checker: `RECORDS_MATCH`, Ghost Score 0, no reason fired.
- Juror: `RECORDS_MATCH`.
- The juror's ruling RECORDS_MATCH equals the checker's label.

## The listing

```json
{
  "accepting": "accepting",
  "address": "505 Synthetic St, Portland, OR 97205",
  "last_updated_on": "2026-11-01",
  "name": "Jamie Synthetic",
  "npi": "3000000059",
  "phone": "(503) 555-0105",
  "specialty": "Psychologist",
  "state": "OR"
}
```

## Turn 1: prosecutor

`kiro-cli chat --agent prosecutor --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case records-match. The case file is in your context. Argue that this listing is a ghost, under the rules of evidence in courtroom.md. Use the unghost tools if you need to rerun the check."`, exit 0, 37 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
```

**Prosecution, case records-match**

I concede at the start: the records agree with this listing. The label is `RECORDS_MATCH` and the score is 0. Every NPPES check came back `clear`, and all of them cite the record `raw/nppes/api/607e4acd.../d06758bdb9e7...json` (sha256 `d06758bdb9e7`):
- `npi_deactivated`, `clear`: "NPPES returns an active record for this NPI."
- `specialty_mismatch`, `clear`: "The NPPES record has a mental health taxonomy: SYNMH0001X (Synthetic Psychology)."
- `address_mismatch`, `clear`: "The listed address is a practice location on the NPPES record."
- `phone_mismatch`, `clear`: "The listed phone is on the NPPES record."
- `name_mismatch`, `clear`: "The listed name matches a name on the NPPES record."

I claim no defect in any of these. What remains for the prosecution is what the records could not see.

**P1.** Nobody checked the licence. `licence_expired` is `not_checked`, and its detail says: "State licence data is outside spec 02." It has no `source_record_ref`. The listing says `specialty` "Psychologist" in `state` "OR", but no record shows whether a current Oregon licence backs that claim.

**P2.** Nobody checked the directory side. `many_addresses` is `not_checked`, and its detail says: "Computed over an issuer's listings in spec 05." It has no `source_record_ref`. The record shows one practice location. It does not show how many addresses the directory lists for this NPI.

**P3.** No record confirms that the provider is accepting patients. The listing says `accepting` "accepting", and nothing in the case file confirms that. The `accepting_old_record` reason only measures the age of the NPPES record: "The NPPES record was updated 158 days before this check" (`clear`, sha256 `d06758bdb9e7`). Under courtroom rule 3, `RECORDS_MATCH` is not "verified" because no one has phoned the office.

**P4.** The evidence is a recording. The `notes` field says: "These NPPES replies are recorded synthetic data, checked as of Nov 20, 2026; no network was used." The case file also has `replay.recorded` set to `true`.

None of P1 to P4 shows that the listing is wrong. Each one marks a limit of what the records can show, which is why a records-only result counts ghosts as "at least".

Strongest claim: P3.

What would defeat it: a recorded verification call to (503) 555-0105 in which the office confirms that Jamie Synthetic practices there and is accepting patients.

## Turn 2: defender

`kiro-cli chat --agent defender --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case records-match. The case file and the prosecutor's turn are in your context. Argue that this listing is real, answer the prosecutor's claims by number, and concede what the evidence supports."`, exit 0, 41 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Tool Load
[tool] status: Completed
[tool] @unghost/check_listing
[tool] status: InProgress
[tool] status: Completed
```

**Defense, case records-match**

**D1.** The tool call `check_listing(listing_id="records-match")` returns the same result as the case file: `label` `RECORDS_MATCH`, `score` 0, and the summary line "0 reasons fired."

**D2.** The NPI is active. Both `npi_deactivated` and `no_such_provider` are `clear`, with the detail "NPPES returns an active record for this NPI." The record is `raw/nppes/api/607e4acd.../d06758bdb9e7...json` (sha256 `d06758bdb9e7`). `deactivation` is `null`.

**D3.** The same record (`d06758bdb9e7`) matches every contact field on the listing:
- `name_mismatch`, `clear`: "The listed name matches a name on the NPPES record."
- `address_mismatch`, `clear`: "The listed address is a practice location on the NPPES record."
- `phone_mismatch`, `clear`: "The listed phone is on the NPPES record."

**D4.** The specialty fits the listing. `specialty_mismatch` is `clear`: "The NPPES record has a mental health taxonomy: SYNMH0001X (Synthetic Psychology)." The listing `specialty` is "Psychologist".

**D5.** The listing is current. `listing_stale` is `clear`: "The listing was updated 19 days before this check." It cites `checks/9fdb3abc85cd2f77/listing.json` (sha256 `4dc2f8a7ebbd`). Nineteen days is well inside the 90-day stale threshold.

**Answers to the prosecutor:**
- **P1, conceded.** `licence_expired` is `not_checked`, and no record backs the Oregon licence.
- **P2, conceded.** `many_addresses` is `not_checked` and has no `source_record_ref`.
- **P3, conceded.** No record confirms that the provider is accepting patients. `accepting_old_record` (`clear`, `d06758bdb9e7`) measures only how old the NPPES record is.
- **P4, conceded as stated.** The `notes` field says the replies are recorded synthetic data. That does not weaken D2 to D4: `source_versions` gives the reply as sha256 `d06758bdb9e7`, 932 bytes, and anyone can replay it.

The prosecution offers no evidence that the listing is wrong. Every check that ran points the same way. This is a records match, which is not a confirmed appointment.

**Strongest claim:** D3.

**What would defeat it:** a newer NPPES record for NPI 3000000059 that drops 505 Synthetic St or (503) 555-0105 from its practice locations.

## Turn 3: verifier

`kiro-cli chat --agent verifier --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case records-match. The case file, the prosecutor's turn and the defender's turn are in your context. Check every numbered claim's citation and write the VERIFIER REPORT."`, exit 0, 55 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
[tool] Tool Load
[tool] status: Completed
[tool] @unghost/check_listing
[tool] status: InProgress
[tool] status: Completed
```

```text
VERIFIER REPORT
P1: confirmed | licence_expired, not_checked: "State licence data is outside spec 02."; source_record_ref is []; listing specialty "Psychologist", state "OR"
P2: struck: says more than the record | many_addresses is not_checked with detail "Computed over an issuer's listings in spec 05." and source_record_ref []. That part matches. The result does not count practice locations. address_mismatch (clear, d06758bdb9e7) says only "The listed address is a practice location on the NPPES record.", so "The record shows one practice location" is not in the record
P3: confirmed | listing accepting "accepting"; no reason checks acceptance; accepting_old_record, clear, d06758bdb9e7: "The NPPES record was updated 158 days before this check."; courtroom.md rule 3
P4: confirmed | notes: "These NPPES replies are recorded synthetic data, checked as of Nov 20, 2026; no network was used."; replay.recorded true
D1: confirmed | rerun check_listing(listing_id="records-match") gives label RECORDS_MATCH, score 0, summary "Ghost Score 0 (RECORDS_MATCH). 0 reasons fired."; JSON identical to the case file
D2: confirmed | npi_deactivated and no_such_provider, both clear: "NPPES returns an active record for this NPI."; d06758bdb9e7; deactivation null
D3: confirmed | name_mismatch, address_mismatch, phone_mismatch, all clear, all three details quoted exactly, d06758bdb9e7
D4: confirmed | specialty_mismatch, clear: "The NPPES record has a mental health taxonomy: SYNMH0001X (Synthetic Psychology)."; listing specialty "Psychologist"
D5: struck: says more than the record | listing_stale, clear: "The listing was updated 19 days before this check."; checks/9fdb3abc85cd2f77/listing.json, 4dc2f8a7ebbd. That part matches. The sentence "Nineteen days is well inside the 90-day stale threshold" adds a threshold and a judgment that the result does not contain
Totals: 7 confirmed, 2 struck
```

## Turn 4: juror

`kiro-cli chat --agent juror --no-interactive --agent-engine v3 --trust-workspace --trust-tools=read,@unghost --wrap never --model claude-opus-5.5 "Courtroom case records-match. The case file, both turns and the verifier's report are in your context. You are in courtroom mode. Rule on this listing from the confirmed evidence only, ending with RULING: <LABEL>."`, exit 0, 36 s.

Tool and hook lines the CLI printed:

```text
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[sandbox] Sandbox is off; network policy is not enforced by the local sandbox.
[tool] Read File
[tool] status: InProgress
[tool] status: Completed
```

D2 shows that no hard signal fired: `npi_deactivated` and `no_such_provider` are both `clear`, and `deactivation` is `null`. D4 shows `specialty_mismatch` is `clear`, and D3 shows that `name_mismatch`, `address_mismatch` and `phone_mismatch` are `clear` against record `d06758bdb9e7`. D1 confirms the rerun gives score 0 with "0 reasons fired". D5 was struck, so the last required check, `listing_stale` `clear` ("The listing was updated 19 days before this check."), comes straight from the checker's result. Under the label definitions, P1's unchecked licence does not prevent RECORDS_MATCH, because `licence_expired` is not one of the six checks that must be clear.

As P3 and P4 confirm, the records cannot show whether the office at (503) 555-0105 answers or is taking patients, and these replies are recorded synthetic data, not a live lookup.

RULING: RECORDS_MATCH

## Agent hooks

Lines the SessionStart hook (`courtroom_context.py`) and the Stop hook (`agent_stop.py`) wrote to the case folder during the four sessions:

```json
{"chars": 5748, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "prosecutor", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
{"chars": 8194, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "defender", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
{"chars": 10427, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "verifier", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
{"chars": 12361, "hook": "SessionStart", "input_keys": ["cwd", "hook_event_name", "session_id"], "script": "courtroom_context.py"}
{"agent": "juror", "hook": "Stop", "input_keys": ["cwd", "hook_event_name", "session_id"], "said": "Append-only check passed; 0 new line(s) since HEAD.", "script": "agent_stop.py", "verify": true}
```
