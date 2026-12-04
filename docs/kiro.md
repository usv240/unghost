# How Kiro built this, in detail

Moved from the root README on Dec 4, 2026, unchanged, so the README stays short. The README links here.

## How Kiro built this

Every feature below did a job in this repository, and each names the file and the run record a judge can open. Spec 08 (`.kiro/specs/08-full-kiro-toolbox/`) is the plan for the Dec 3, 2026 round that put the whole toolbox to work.

- Specs: `.kiro/specs/` holds five specs (01 ingest of the CMS file, 02 the ghost check, 04 the Haunted Directory, 08 the Kiro toolbox, 09 real records and the opening order; 03 paste mode and the later numbers are scheduled after submission, `docs/decisions/0002-spec-order-after-scope-cut.md`), each with requirements, a design with numbered correctness properties, and a task list, every change a dated revision row. Spec 02 tasks 1 to 7 were first run in chat, not from the task list (commit 179f985): the task hook never saw them, so they were committed by hand and have no evidence line. Every later task ran from a task list, test first.
- Property-based tests: `properties/` holds the Hypothesis and fast-check tests, each named by its property id with the criteria it validates. `scripts/kiro/property_coverage.py` runs in CI and fails when a property in any design has no test; its first run found 19 spec 01 properties whose tasks decision 0002 deferred, now listed as waiting in spec 01 design revision 7.
- Hooks: `.kiro/hooks/` holds six hooks. Five were seen to fire on their own in the Kiro CLI, with lines in `.kiro/EVIDENCE.md` or the trace `.cache/kiro-hooks/trace.log`: the secrets and personal data block before every commit, property failures turned into evidence lines and GitHub issues, the property re-derivation on every requirements save, and the copy rules and fixture checks on save. The sixth, the task commit, fired in the IDE and is run by hand in the CLI after each task. Two hooks that never ran were removed (`.kiro/README.md`).
- Steering: `.kiro/steering/` holds twelve files. Six load always, four on a file match, and two are manual: `courtroom.md`, the rules of evidence the courtroom agents load, and `design-inspection.md`, the procedure of a user-triggered hook the CLI cannot start.
- MCP: `services/mcp/` is this project's own MCP server, `unghost-mcp`, with three read-only tools over the Python checker (`list_demo_listings`, `check_listing`, `explain_score`; decision 0005). Two Kiro CLI sessions called it 19 times and every demo label agreed with the manifest: `docs/agent-runs/mcp-2026-12-03.md`, with the call log.
- Powers: `powers/ghost-check/` packages the check as a Kiro power: the NPPES and Deactivation File know-how, the ten signals with their points, steering that keeps verdicts cited, and the MCP server. Installed with `kiro-cli powers install`, it activated on keywords in a folder with no Kiro configuration and checked a synthetic listing end to end (`docs/agent-runs/power-2026-12-03.md`). The published AWS Security Analyzer power scanned the deployed NPI forwarder; one finding was fixed (`docs/agent-runs/npi-forwarder-2026-12-03.md`).
- Custom agents and agent hooks: the prosecutor, defender, verifier and juror are CLI agents (`.kiro/agents/*.json`) that run a courtroom on one listing, each in its own `kiro-cli chat --agent <name> --no-interactive` session. A `SessionStart` hook hands each agent the case file and the turns so far; a `Stop` hook checks the evidence log when the agent stops. Transcripts: `docs/agent-runs/courtroom-2026-12-03-ghost-deactivated.md` and `docs/agent-runs/courtroom-2026-12-03-records-match.md`. The auditor and juror also reviewed the submission draft (`docs/agent-runs/`).
- Kiro IDE and CLI: built in the Kiro IDE from Nov 7 to Dec 2, 2026, and in the Kiro CLI 3.8.1 from Dec 2. A cloud session (`kiro-cli chat --cloud`) started but could not reach GitHub from its sandbox (`docs/agent-runs/cloud-2026-12-03.md`); Kiro Crew is not installed.
- `.kiro/EVIDENCE.md`: the Kiro evidence log, append-only and written only by hooks and agents through `scripts/kiro/evidence.py`. The web page shows its count of property-test failures and its last ten lines.
## Where things are

- Specs, with requirements, design and tasks for each slice: `.kiro/specs/`.
- Kiro hooks: `.kiro/hooks/`, described in `.kiro/README.md`.
- The Kiro evidence log, written only by hooks: `.kiro/EVIDENCE.md`.
- Plan and design documents: `docs/plan/`.
- How the numbers are made: `docs/methodology.md`.
- Verified facts about the sources: `docs/sources/`.
