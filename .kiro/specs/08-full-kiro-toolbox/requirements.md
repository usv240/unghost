# Requirements: 08 full Kiro toolbox

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Dec 3, 2026 | First version. Approved in advance by the user on Dec 3, 2026, on these conditions: no verdict, score, reason text or legal wording changes in the app; existing byte budgets kept; axe stays at zero violations; the live static pages make no new network request except the "Check a real NPI" box of requirement 6; synthetic data only in the repository. |

## Introduction

Kiroween 2026 asks entrants to use every Kiro feature for real work: the IDE, the CLI, Web and Crew, custom agents, agent hooks, specs, steering, MCP, property-based tests and powers. This spec makes each one do a job in Unghost and leave a run record a judge can open. A feature that is only configured does not count, and a feature that cannot run here is written down with the exact error and left out of the claims.

Spec number 08 is new. Decision 0002 gave 01 to 07 to the product slices and retired the first plan's numbers; this spec takes the next free number and reuses none.

## Glossary

- Run record: a file in the repository a judge can open that shows a feature ran: a transcript, a call log, a trace line or an evidence line, with its date.
- Courtroom: the four custom agents (prosecutor, defender, juror, verifier) run in turn on one synthetic listing, each in its own `kiro-cli chat --agent <name> --no-interactive` session.
- Checker: `unghost check`, the spec 02 ghost check, unchanged by this spec.
- NPI forwarder: the Lambda function of requirement 6 that forwards one NPI to the NPPES API and returns its public JSON.
- Synthetic listing: a listing under `fixtures/check-demo/` (NPIs starting with 3, names containing "Synthetic", phones 555-0100 to 555-0199).

## Requirement 1: What this Kiro CLI supports

User story: as a builder, I want the design to rest on what this Kiro CLI version and the Kiro docs say, so that no claim rests on a guess.

1. The design shall record the Kiro CLI version and the output of `kiro-cli --help`, `chat --help`, `agent --help`, `mcp --help` and `powers --help` that the design relies on.
2. The design shall list the Kiro doc URLs read for powers, custom agents, hooks, MCP, cloud sessions and Crew, with what each says that the design uses.

## Requirement 2: The project's own MCP server

User story: as a builder in Kiro, I want to ask the ghost check about a listing from chat, so that Kiro can check listings without a shell command.

1. A stdio MCP server `unghost-mcp` shall run the existing Python checker, with only read-only tools: `list_demo_listings`, `check_listing` and `explain_score`.
2. `check_listing` shall check a demo listing by id, or a listing object, against the recorded synthetic replies, and return the checker's result unchanged.
3. `check_listing` shall reach the live NPPES API only when its `live` argument is `true`; with any other value it shall build no network transport.
4. `explain_score` shall explain, from a result's reasons only, how the score and label follow from the scorer of spec 02, and its arithmetic shall equal the scorer's.
5. The server shall answer every line on standard input with one JSON-RPC message on standard output or none (for notifications), and shall never write anything else to standard output.
6. When `UNGHOST_MCP_CALL_LOG` names a file, the server shall append one JSON line per tool call, with the tool name, the arguments, the label and score returned, and the time; in live mode the NPI shall be written as `<live NPI, not logged>`.
7. `.kiro/settings/mcp.json` shall enable the server, and decision 0005 shall record why decision 0002's deferral of the MCP server is lifted.
8. The server shall be called from a Kiro CLI session in a real task, and the call log and transcript shall be saved under `docs/agent-runs/`.

## Requirement 3: The ghost-check power

User story: as another builder, I want to install one package and get the same ghost-check ability in my own Kiro.

1. `powers/ghost-check/` shall be a power in the format the Kiro docs give (Agent Plugins: `plugin.json` with keywords, `mcp.json`, `dev.kiro/INSTRUCTIONS.md`, `dev.kiro/steering/`, `skills/`).
2. It shall hold how to check a listing: the NPPES API and its deactivated-NPI quirk, the Deactivation File, the Ghost Score rules, the hard and soft signals with their points, and steering that keeps every verdict cited.
3. Its MCP config shall start the server of requirement 2.
4. Its signal table shall equal the signal table of `.kiro/specs/02-ghost-check/design.md` and `check/score.py`, checked by a test.
5. It shall be installed with `kiro-cli powers install` and used once from chat to check one synthetic listing end to end; the transcript shall be saved.
6. If a published power listed in the Kiro docs helps this project and can be installed from the CLI, one shall be installed and used once; otherwise the attempt and its exact message shall be recorded.

## Requirement 4: Custom agents in the CLI format and the courtroom

User story: as a judge, I want to see the agents argue a real case and see the juror held to the checker.

1. The prosecutor, defender, juror and verifier agents shall be in the CLI JSON format that `kiro-cli agent validate` accepts, and each shall pass it.
2. The juror shall rule on the transcripts and the cited records only, with one ruling line `RULING: <label>` using the four checker labels.
3. The verifier shall check every citation in the prosecutor's and defender's turns against the tool results and files they name, and list each one as `confirmed` or `struck`.
4. A courtroom shall run on one synthetic GHOST listing and one synthetic RECORDS_MATCH listing, each agent with `kiro-cli chat --agent <name> --no-interactive`, and the transcripts shall be saved under `docs/agent-runs/` with the date.
5. When the juror's ruling differs from the checker's label, the run shall record a finding, and a test shall be added for it.
6. At least one agent hook shall do real work: a `Stop` hook that runs the evidence log check when an agent stops, and a `SessionStart` hook that gives the agent the checker's result for the case.
7. The IDE markdown agents that stay (auditor, haunter, scribe) shall be recorded as IDE agents the CLI does not list, with the validate message.

## Requirement 5: A second Kiro surface

User story: as a judge, I want to know the README works from a fresh clone, tested by Kiro in a cloud sandbox.

1. When `kiro-cli chat --cloud --repo usv240/unghost --no-interactive` works for this account, one cloud session shall start from a fresh clone, follow only the README's "Judges: try it" section, and report every step that failed or was unclear; the report shall be saved under `docs/agent-runs/` and what it finds fixed or recorded.
2. When cloud sessions, Kiro Web or Kiro Crew are not available, the exact message shall be recorded and the surface shall not be claimed.

## Requirement 6: Check a real NPI on the live page

User story: as a visitor, I want to check a real NPI on the page, which the page cannot do today because the NPPES API sends no CORS header.

1. A Lambda function URL shall accept `POST` with a body that is exactly `{"npi": "<10 digits>"}` passing the NPI check digit, send one request to `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>`, and return the NPPES JSON body unchanged.
2. Any other request shall get a 4xx answer with a plain sentence, and no request to NPPES.
3. The function shall store nothing and log only counts: no NPI, no IP address, no body.
4. The function shall have the guards of the What Haunts This House function: a least-privilege role (its own logs only), reserved concurrency 2, CORS from `https://usv240.github.io` only, a per-client and per-instance rate limit, logs kept 1 day, and it shall be covered by the account's existing budget alert.
5. The page shall offer a "Check a real NPI" box in the later part of the page (decision 0004), so the first-screen budget of 04:16.1 holds.
6. The box shall send a request only when the visitor presses its button with a valid NPI, only to the function URL, with only the NPI.
7. The reply shall be checked by the same Python check in Pyodide, as a live check with that one reply, and shown with the same card the page draws for a check of its own.
8. The repository shall hold no real NPI. Tests shall use mocks. The deployed function shall be tested once with one NPI found in the public NPPES API at run time and written to no file.
9. The function URL shall be in the README.

## Requirement 7: Hooks, steering, specs and property tests used to the full

1. Every hook in `.kiro/hooks/` shall have a logged run or be removed.
2. The design shall say for each steering file why it uses its inclusion mode (always, fileMatch or manual), and at least one steering file shall use manual inclusion where that helps.
3. Every spec's numbered properties shall have a property-based test or be listed in that spec's "Not property tested" with a reason; a script shall check this in CI.

## Requirement 8: The write-up

1. The README's "How Kiro built this" and the submission write-up's "How Kiro was used" shall have one honest paragraph per feature with the file path and the run record, and one "Unexpected uses" paragraph.
2. The "Needs confirmation" list shall name anything only the user can confirm.
3. No claim shall name a feature that has no run record.
