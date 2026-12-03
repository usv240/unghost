# Judge audit, Dec 3, 2026: the live site, the README and .kiro/

- Judge: the `juror` agent (`.kiro/agents/juror.md`), started twice as a read-only sub-agent from the Kiro CLI on Dec 3, 2026 (UTC). The user asked for two changes from that file: a score out of 5 per criterion instead of 1 to 10, and a check of every submission requirement.
- Rules: `C:/Hackathons/Kiroween 2026/Rules.md`, read only: the five equally weighted judging criteria (Potential Impact, Technological Implementation, Design, Innovation/Idea, Presentation) and the Submission Requirements.
- Pass 1 ran before spec 04 task 15.5 was finished and deployed (live page at 100acd3). Pass 2 ran at e8ef6cf, with the live page built from e8ef6cf, ci run https://github.com/usv240/unghost/actions/runs/47061751555 and pages run https://github.com/usv240/unghost/actions/runs/47061751560 green.
- What the juror could not see: the cards, verdicts and panels are drawn by JavaScript and Pyodide, which its fetch tool does not run. It judged them from the specs, the tests and the task notes.
- The scores and findings below are the agent's. The sections "What was fixed" and "What is left" were written by the main agent after the runs.

## Scores

| Criterion | Pass 1 | Pass 2 | Reason (pass 2, from the juror) |
|---|---|---|---|
| Potential impact | 2 / 5 | 2 / 5 | The problem has a source on the page (Senate Finance 2023, 18 percent, S.Hrg. 118-574), but the browser checks six synthetic listings only, and a real listing needs `uv`, Python 3.12 and a hand-written JSON file (`README.md`, "Check a real listing"). No letters, calls, audit or Ghost Rate exist yet (`docs/status.md`) |
| Technological implementation | 3 / 5 | 3 / 5 | Strong spec discipline: dated revisions, test-first tasks, hook-written evidence lines and issues #1 to #11 (`.kiro/README.md`); a further property-test catch of a real bug (P4.16, `.kiro/EVIDENCE.md` 2026-12-03T07:45:21Z). Thin range: one agent run before this file, no MCP run, no Power, no Crew |
| Design | 3 / 5 | 4 / 5 | Round 3 is live: "i" buttons on every unfamiliar term, the "New here?" steps, and WCAG 2.2 checks in `principles.spec.ts` that found and fixed two real layout faults; axe clean in every state and theme (task 15.5 notes). Still a six-card demo on synthetic data |
| Innovation / Idea | 3 / 5 | 3 / 5 | A real combination is shown on the page (the Deactivation File join, the NPPES API, the taxonomy classes, the same Python check in the browser through Pyodide). The novel parts of the plan (disclosed calls, letters, issuer audits) are not built (`docs/plan/PLAN.md` section 8) |
| Presentation | 2 / 5 | 2 / 5 | No demo video is in the repository, and the rules require a public YouTube video under 3 minutes. The Devpost draft is unchanged since the auditor's BLOCK (`docs/agent-runs/auditor-2026-12-03.md`). The README is clean and judge-first |
| Total | 13 / 25 | 14 / 25 | |

## Where a judge could take points off

Pass 2, with the pass 1 items that still hold.

### Potential impact
- No visitor can check their own therapist on the live page; the page says every listing is synthetic.
- The command-line path asks a patient to write JSON with an NPI and to download a CMS zip by hand (`README.md`, steps 1 to 5).
- No users, quotes or usage counts (auditor item 11; `PLAN.md` section 9 "Nobody uses it").
- The only recorded real-world check came out `UNKNOWN`, score 45 (`docs/status.md`); no real ghost is shown.
- Providers, journalists and regulators (`product.md`, "Who it is for") get nothing yet.

### Technological implementation
- Of 7 agents, the auditor and the juror have run (`docs/agent-runs/`); verifier, scribe, haunter, prosecutor and defender have not.
- MCP: the project's own server and both GitHub servers are disabled; Playwright and Context7 have no recorded run (`.kiro/README.md`, "MCP servers").
- No Kiro Power and no Kiro Crew, both named in the rules' write-up questions.
- `task-complete-commit` never fires in the Kiro CLI (31 hand runs to the task 14 commit); `design-inspector` has never been seen to fire (task 11.2 open); `readme-evidence-table` does not exist, so counts are kept by hand.
- Most `pbt-failure` lines are red phases or timeouts, each explained in `.kiro/README.md`; the clearly real catches are few (P1.5, P1.58, and P4.16 today).
- Open parent tasks in all three specs (spec 01 task 9, spec 02 task 12, spec 04 tasks 11 and 12).
- Three specs, against 21 for UnitSet and 16 or more for Faxi in 2025 (`docs/research/past_winners_2025.md`).

### Design
- Six synthetic listings, no flow from a real insurer page or screenshot.
- No design inspection has run (task 11.3), so no committed captures under `.taste-skill/`.
- The first screen is 199,866 of 200,000 bytes, which leaves little room for the next change.
- The Info_Button deviates from design-system.md's InfoDot (no `role="tooltip"` or `role="dialog"`, no Learn more), recorded in the design.

### Innovation / Idea
- A records-only NPI check is close to the plan's own named baseline; the deactivation date and the specialty class add some novelty.
- The debate, calls and letters exist only as agent files that have never run.
- 3 of the 4 stitched parts are synthetic stand-ins on the live page; only Pyodide is real.

### Presentation
- The video is missing; "Does the video clearly demonstrate the project working end-to-end" cannot be scored.
- The Devpost draft still holds 9 claims with no evidence and 23 stale claims (the auditor run).
- The opening story of `product.md` is not on the page. This is a recorded decision, 04:9.9: the line waits for a recorded source.
- The draft credits Claude Code with part of the work (auditor line 158), which a judge may weigh against "insufficient use of Kiro".

## Submission requirements (pass 1, rechecked in pass 2)

| Requirement | Verdict | Evidence |
|---|---|---|
| Built with Kiro, meets the project requirements | Met | `.kiro/specs/` (3 specs), `.kiro/EVIDENCE.md`, hook trace counts in `.kiro/README.md` |
| URL to a working app | Met | https://usv240.github.io/unghost/, no login, built from e8ef6cf |
| Text description of features | Outside the repository | The Devpost draft; its audit is BLOCK |
| Demo video under 3 minutes, public on YouTube | Not in the repository | No YouTube link in any file |
| Public GitHub repository with all code, assets and instructions | Met | `README.md` judge steps, offline and live commands, lockfiles |
| Open source licence, visible in the About section | File met; About not checked by the juror | `LICENSE`, Apache-2.0 |
| `/.kiro` at the root and not gitignored | Met | `.gitignore` keeps `.kiro/` |
| Category identified | On the Devpost form | `docs/plan/PLAN.md`: Frankenstein |
| Bonus categories | Crew app not met; others on the form | No Crew app repository |
| Write-up on how Kiro was used | Not met as drafted | Draft BLOCK; `README.md` "How Kiro built this" is accurate but short |
| Write-up topics: IDE and CLI, custom agents, hooks, specs, steering, MCP, PBT, powers | IDE, CLI, hooks, specs, steering and PBT met; agents weak; MCP weak; powers none | `.kiro/README.md` |
| English | Met | |
| Free access for judges | Met | No login, no account |

Past winners: compared in both passes against `docs/research/past_winners_2025.md` (pass 1 also read `past_winners_code_with_kiro_2025.md`). Unghost's evidence of Kiro use is stronger than most 2025 winners; every overall winner shipped a usable product, which is the main gap here.

## What was fixed in this run

Within the four conditions (no verdict, score, reason or legal wording changes; byte budgets kept; axe at zero; no new network request):

- Round 3 finished and deployed: spec 04 task 15.5 done, live page built from e8ef6cf with the "New here?" strip and the Info_Buttons (pass 1's fix 1).
- Two layout faults found by the new principles tests and fixed: the sticky first screen covering the paste box at 1440 by 900, and an open popover covering the next focused control at 390 px. P4.16 at 200 runs found a third, a pending hover open left running after a focus move; fixed in e8ef6cf, issue #11 closed.
- Stale repository lines fixed (pass 1's fix 2): the README's live-check citation now names the task 9 rerun; `.kiro/README.md` lists requirements revision 8, design revision 11, P4.1 to P4.17, 56 `pbt-failure` lines and issues #1 to #11; `docs/status.md` lists round 3; the README's "How Kiro built this" names round 3 and the spec-driven versus chat history.
- This file exists, so the juror row of `.kiro/README.md` is true (pass 2's fix 1), with one `surface` line in `.kiro/EVIDENCE.md`.
- After pass 2: `docs/status.md` names ci run 47061751555 and pages run 47061751560 at e8ef6cf, and the README's Kiro CLI line includes task 15.

## What is left, and why

- The demo video (outside the repository, required by the rules).
- The Devpost draft, against the auditor's list (outside the repository, and the user asked that it not be edited here).
- Agent runs: the haunter needs the user's `npm run preview` and, by spec 04 task 11.2, a firing attempt of the design inspector hook in the Kiro IDE first; the verifier would query a real NPI, which this run's synthetic-data rule rules out.
- Kiro Crew, a Kiro Power and a recorded MCP run: none exist, and adding one is new work outside round 3's scope.
- Real users or quotes: none in the repository; inventing any is forbidden by `copy.md`.
- A real-data flow in the browser (screenshots, an insurer audit): specs 03 and 05, deferred by decision 0002.
