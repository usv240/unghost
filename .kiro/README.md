# What is in .kiro/

A map for reviewers, refreshed Dec 4, 2026 (UTC) for spec 09 (real records), after spec 08 (the full Kiro toolbox), kept current by hand: the `readme-evidence-table` job does not exist. Every count here was taken from the files named beside it; the auditor agent checks them. Spec numbers follow decision 0002 (`docs/decisions/0002-spec-order-after-scope-cut.md`, accepted Nov 15, 2026), which replaced the first plan's 14 specs with 7; spec 08 is the next free number.

| Path | What it is |
|---|---|
| `steering/` | 12 steering files. Always loaded: product, data-rules, testing, aws, copy, security. Loaded on file match: design-system, api, legal, calling-rules. Manual: courtroom, design-inspection |
| `specs/` | 5 spec folders: `01-ingest-cms-puf`, `02-ghost-check`, `04-haunted-directory`, `08-full-kiro-toolbox` and `09-real-records`, each with requirements, design and tasks. State below |
| `hooks/` | 6 hook files, listed below. Command hooks run the scripts in `scripts/kiro/` (Python standard library only) |
| `agents/` | 4 CLI agents in JSON (prosecutor, defender, verifier, juror, prompts in `agents/prompts/`) and 3 IDE agents in Markdown (auditor, haunter, scribe) |
| `settings/mcp.json` | 4 MCP servers: the project's own `unghost-mcp`, AWS, Playwright, Context7 |
| `EVIDENCE.md` | The Kiro evidence log. Append-only, written only through `scripts/kiro/evidence.py` |

Outside `.kiro/`: the project's own power is `powers/ghost-check/`, its MCP server `services/mcp/`, and every run record `docs/agent-runs/`.

## Steering

| File | Loaded | Why this mode |
|---|---|---|
| `product.md`, `data-rules.md`, `testing.md`, `aws.md`, `copy.md`, `security.md` | always | They govern every change: what the product claims, how a claim cites a record, how a test is named (the hooks rely on it), what AWS may hold, every sentence, every secret |
| `design-system.md` | on file match, since commit f4bd0a0 (Nov 14, 2026): `apps/web/**`, `content/**`, `**/*.css`, `**/*.tsx`, `**/*.html` | 10,676 bytes only page work needs |
| `api.md` | on file match: `api/**`, `services/api/**`, `services/mcp/**` | The API and MCP rules; it loaded when `services/mcp/` was written, and decision 0005 records where the hand-written MCP tools depart from it |
| `legal.md`, `calling-rules.md` | on file match: letters and calls | Only letter and call work needs the statutes |
| `courtroom.md` | manual (spec 08) | The rules of evidence: pulled in by the four courtroom agents' `resources`, and by `#courtroom` for a case run by hand. No other task needs them |
| `design-inspection.md` | manual (spec 08) | The design inspector's procedure. It was a `userTriggered` hook, which the CLI cannot start; as manual steering it runs from any surface with `#design-inspection` and costs no context otherwise |

## Specs

| Spec | State | Source |
|---|---|---|
| `01-ingest-cms-puf` | Reduced scope. Requirements revision 7, design revision 7 (Dec 3, 2026: the table of 19 properties waiting for deferred tasks). Tasks 1 to 8 done, and 9.1 and 9.2. Task 9.3 is open. Tasks 10 to 18 are deferred until after submission | `specs/01-ingest-cms-puf/tasks.md`, decision 0002 |
| `02-ghost-check` | Requirements revision 8, design revision 8. Tasks 1 to 11 done, and 12.1 and 12.2. Task 12.3 is open. Properties P2.1 to P2.18 | `specs/02-ghost-check/tasks.md` |
| `04-haunted-directory` | Requirements revision 12, design revision 15. Tasks 1 to 10 and 13 to 18 done. Open: 11.2 to 11.4 (the design inspector; spec 08 deleted the hook file under 11.2's branch B) and 12. Properties P4.1 to P4.17. Live at https://usv240.github.io/unghost/ | `specs/04-haunted-directory/tasks.md` |
| `08-full-kiro-toolbox` | Requirements revision 1, design revision 1 (Dec 3, 2026). Every Kiro feature put to a job with a run record. Properties P8.1 to P8.13 | `specs/08-full-kiro-toolbox/tasks.md` |
| `09-real-records` | Requirements revision 2, design revision 1 (Dec 3 and 4, 2026), for the judge's round 2 review. The field study on real records, the opening figure, the Deactivation File answer in the NPI forwarder, the letter with its reliance record, and the judge's design fixes. Properties P9.1 to P9.9; P9.1 caught a real bug on its first run (issue #22) | `specs/09-real-records/tasks.md`, decisions 0006 and 0007, `docs/field-study.md` |

`scripts/kiro/property_coverage.py` (CI step "Property coverage") fails when an active property of any design has no test in `properties/<spec>/`.

## Hooks

| Hook | Trigger | Action | Seen to run |
|---|---|---|---|
| `task-complete-commit` | Post Task Execution | `task_commit.py`: log the task, run the checks, one conventional commit with `Spec:` and `Task:` trailers | In the Kiro IDE (spec 01 commits 985d718, a00a6be, 48bd364, 3778185; spec 02 task 10, 6a6b87e). In the CLI the trigger needs the spec task tool, and these runs check tasks by editing `tasks.md`, so `task_commit.py` is run by hand after each task: every `feat(08)` and `test(08)` commit of spec 08 but one is such a run |
| `pbt-failure-to-evidence` | Post Tool Use, shell | `pbt_evidence.py`: new property counterexamples in `reports/junit/` become `pbt-failure` lines and GitHub issues | Fires on its own in the CLI after every shell command. 66 `pbt-failure` lines to Dec 3, 2026; issues #1 to #21 opened by it. Open: #14 and #15 (P4.6 and P4.1, from a spec 04 run at 5aa690e before spec 08); every other one is closed with a comment naming the commit that explains or fixes it |
| `phi-pii-linter` | Pre Tool Use, shell | `pii_lint.py --hook`: blocks a `git commit` whose staged files contain secrets or personal data | Fires on its own in the CLI before every shell command. It blocked one commit on 2026-12-03T00:23:05Z |
| `spec-change-regenerate-properties` | File Save, a spec's `requirements.md` | agent: re-derive properties, compare with `design.md`, log the counts | 26 `spec` lines. In the CLI it fired on the save of spec 08 requirements.md (line of 2026-12-03T16:24:09Z) and on each spec 04 requirements save in tasks 15.0 and 16.0 |
| `copy-rules` | File Save under `content/`, `apps/web/`, letter templates | `copy_lint.py --hook` | Writes a trace line since spec 08 task 7.2. Seen to fire in a fresh CLI session at 2026-12-03T17:30:11Z, with Kiro's hook input (`cwd`, `file_path`, `hook_event_name`, `session_id`), 0 problems |
| `schema-validate-fixtures` | File Save under `fixtures/` | `fixture_check.py --hook` | Writes a trace line since spec 08 task 7.2. Seen to fire at 2026-12-03T17:25:00Z on an edit-tool save of a fixture, 0 problems |

Every hook file is in one format, the `{"version": "v1", "hooks": [...]}` JSON that both the Kiro CLI (V3) and the IDE load; the one `.kiro.hook` file in the IDE's `when`/`then` shape was removed (below). A firing is evidenced by an `EVIDENCE.md` line or a trace line in `.cache/kiro-hooks/trace.log` with Kiro's hook input keys, as the table says.

Removed in spec 08 task 7.2, because neither ever ran: `call-script-change-reverify` (waited for spec 07, and its prompt named the retired spec 12; it returns with spec 07) and `design-inspector.kiro.hook` (a `userTriggered` hook; its prompt is now `steering/design-inspection.md`).

Two agent hooks live inside the courtroom agents, not in `hooks/`: `SessionStart` runs `scripts/kiro/courtroom_context.py`, which gives the agent the case file and the earlier turns, and `Stop` runs `scripts/kiro/agent_stop.py`, which runs `evidence.py --verify`. Each courtroom transcript ends with their 8 lines.

The trace is `.cache/kiro-hooks/trace.log` (gitignored), added in commit bde3338 (Nov 15, 2026). A line with hook input keys was started by Kiro; a line with none was a run by hand. In CLI V3, hook files load when a session starts, so a hook changed mid-session takes effect in the next session (spec 08 task 7.2).

### The Kiro CLI runs of Dec 2 and 3, 2026

The last stretch, spec 04 tasks 7, 11.1, 13 and 14 and spec 02 task 12, was driven from the Kiro CLI. From 2026-12-02T02:53Z to the task 14 commit at 2026-12-03T05:37Z the trace shows:

| Hook | Fired on its own | Run by hand |
|---|---|---|
| `phi-pii-linter` | 499 times, before each shell command: 32 commits allowed, 1 blocked | none |
| `pbt-failure-to-evidence` | 498 times, after each shell command; 8 of them logged failures, among them the P2.3, P2.13 and P4.13 lines that opened issues #1, #2 and #3 | 18 runs; 2 logged failures (the P4.14 and P4.15 red-phase lines, issues #4 to #7) |
| `task-complete-commit` | never | 50 runs of `task_commit.py` on Dec 2 and 3 (31, then 9 to the freeze, then 10 for the rest of task 16), one per finished task |
| `spec-change-regenerate-properties`, `copy-rules`, `schema-validate-fixtures` | no run recorded to 05:37Z; the spec-change hook was seen to fire later on Dec 3, in task 15.0 | their checks were run by hand (`evidence.py --kind spec`, `copy_lint.py`) |
| `design-inspector` | never; a user-triggered hook is started from the Kiro IDE | not run yet (task 11.2) |

After 05:37Z, in the round 3 run of Dec 3 (spec 04 task 15), the spec-change hook fired on each save of spec 04 requirements.md, and pbt-failure-to-evidence logged the three red-phase lines of task 15.1 on its own. In task 16 (design review round 3) the spec-change hook fired again on each save of requirements.md (task 16.0), and pbt-failure-to-evidence logged the P4.8 red-phase line of task 16.4 on its own.

Commits made outside Kiro skip the `phi-pii-linter` hook. Run `python scripts/kiro/pii_lint.py --staged` before committing by hand; CI runs `--all`.

## Agents

| Agent | Format | Runs | Record |
|---|---|---|---|
| `prosecutor`, `defender`, `verifier`, `juror` | CLI JSON, `agents/<name>.json`, prompt in `agents/prompts/<name>.md`; tools `read` and `@unghost` only, writes and shell denied; own `unghost` MCP server; `SessionStart` and `Stop` hooks | The courtroom, Dec 3, 2026: `python scripts/kiro/courtroom.py <demo id>` runs the four in turn, each with `kiro-cli chat --agent <name> --no-interactive`, on `ghost-deactivated` (juror GHOST) and `records-match` (juror RECORDS_MATCH). Both rulings equal the checker; the verifier struck 1 and 2 claims | `docs/agent-runs/courtroom-2026-12-03-*.md`; `properties/08-full-kiro-toolbox/test_courtroom.py` pins the rulings |
| `juror`, submission mode | the same file | Dec 3, 2026, as a sub-agent from the CLI, on the live site, the README and `.kiro/` | `docs/agent-runs/judge-audit-2026-12-03.md` |
| `auditor` | IDE Markdown | Dec 3, 2026, as a sub-agent from the CLI, on the Devpost draft | `docs/agent-runs/auditor-2026-12-03.md` |
| `haunter`, `scribe` | IDE Markdown | Not run. `kiro-cli agent list` lists only JSON agents, so the three Markdown agents run from the IDE or as sub-agents | Waiting for spec 04 task 11.3 and spec 06 |

Before the conversion, `kiro-cli agent validate --path .kiro/agents/prosecutor.md` answered "Json supplied at .kiro/agents/prosecutor.md is invalid: invalid number at line 1 column 2". Each JSON agent now validates, and `kiro-cli agent list` shows the four as "Workspace (v3 format)".

## MCP servers

| Server | Job in this repository | Record |
|---|---|---|
| `unghost` | This project's own server, `services/mcp/` (`unghost-mcp`): `list_demo_listings`, `check_listing`, `explain_score`, read-only, over the Python checker. Called 19 times from two CLI sessions, and also by the courtroom agents and the `ghost-check` power | `docs/agent-runs/mcp-2026-12-03.md`, with the call log |
| `aws-mcp` | One read-only `aws___run_script` call that checked the deployed NPI forwarder's role, concurrency, CORS, logs and tracing against its template | `docs/agent-runs/mcp-2026-12-03.md` |
| `context7` | One documentation lookup that confirmed why the stitched-strip screenshot changed with the commit (spec 08 task 7.3) | `docs/agent-runs/mcp-2026-12-03.md` |
| `playwright` | The live check of the "Check a real NPI" box on GitHub Pages | `docs/agent-runs/mcp-2026-12-03.md` |

The GitHub servers were removed in spec 08: they needed a token that was never approved, and they never ran.

## Powers

| Power | Where | Record |
|---|---|---|
| `ghost-check` (this project's) | `powers/ghost-check/`: `plugin.json`, `mcp.json` (starts `unghost-mcp` from `${UNGHOST_REPO}`), `dev.kiro/INSTRUCTIONS.md`, `dev.kiro/steering/cited-verdicts.md`, `skills/check-a-listing/` with the signal table and the NPPES notes. A test holds its signal table to the checker | `docs/agent-runs/power-2026-12-03.md`: installed with `kiro-cli powers install`, activated on keywords from a folder with no Kiro configuration |
| `aws-security-analyzer` (published) | installed from the catalog | `docs/agent-runs/npi-forwarder-2026-12-03.md`: a read-only scan of the NPI forwarder, one finding fixed |

## Known issues in the evidence log

`EVIDENCE.md` is append-only and is never edited by hand, so these are explained here, not fixed there.

- Lines 9 to 16 (spec 01 tasks 1 to 1.7, 2026-11-08T20:55:26Z) are repeated as lines 17 to 24 (the same tasks, 2026-11-08T20:55:59Z). Only one commit, 985d718, carries those tasks. The repository does not record why the hook logged them twice.
- Spec 01 task 3 has two lines: 2026-11-09T03:33:19Z, and 2026-11-15T03:59:34Z when task 3.4 was added in revision 4 and task 3 was checked again.
- Spec 02 has a `task` line for task 10 only, none for tasks 1 to 9. Commit 179f985 says tasks 1 to 7 were run in chat, not from the task list, so the task hook did not log or commit them. Commit bde3338 says task 7.3 was started from the task list and the hook still made no commit. `docs/status.md` says tasks 7.3 to 9 ran in a Kiro window opened on the hackathon root, which loads no hooks. Tasks 1 to 9 were committed by hand (179f985, 294c011, 7e04641, aeb507d). The messages of 294c011, 7e04641 and aeb507d say no evidence lines were added by hand.
- The four P4.4 `pbt-failure` lines of Dec 1, 2026 (15:37:59Z twice, 15:39:18Z and 15:39:19Z, at 8960415+dirty) are the expected red phase of spec 04 task 6.2, not bugs. `epitaph()` threw `NotImplemented`, which the hook skips, but two P4.4 properties render a tombstone or ghost card through `renderCard`, which already existed and drew no epitaph or figure yet, so they failed on an assertion. The 15:37:59Z run also ran out of memory, because those two properties made a new JSDOM window per run; the test file now shares one document.
- The P4.11 `pbt-failure` line of 2026-12-01T16:55:12Z (at 072faf9+dirty) is not a counterexample: its text is Vitest's "Test timed out in 5000ms". The whole Vitest set ran while another Kiro window was building a second project on the same machine; a build gate example timed out in the same run, both passed alone, and the next whole run passed 244 of 244 with no change to the code.
- The P4.1 `pbt-failure` line of 2026-12-02T03:05:27Z (at 9df673e+dirty) is the expected red phase of spec 04 task 9.1: the new live region property called the `announcement` stub, which threw `NotImplemented` inside `fc.assert`, so the hook saw a counterexample and not the skip word.
- The P4.1 `pbt-failure` line of 2026-12-02T04:52:11Z (at da57034+dirty) is again "Test timed out in 5000ms", with P4.11 in the same run, during task 10.5 on a loaded machine (the whole Vitest run took 155 s, against 85 s an hour earlier). The render properties now have an explicit 60-second limit, as `report.test.ts` has; their runs and assertions are unchanged, and the next run passed 263 of 263.
- The P4.9 line of 2026-12-02T05:06:34Z and the P4.6 line of 2026-12-02T05:25:28Z (both at da57034+dirty) are "Test timed out in 5000ms" too, from two Vitest runs while the machine's memory commit charge was at its limit (one run's worker died with "process out of memory"). Neither is a counterexample; the next run, after the other workloads stopped, passed 263 of 263 with no change.
- The P4.4 line of 2026-12-02T07:09:08Z (at 9e37072) and the P4.8 line of 2026-12-02T07:09:09Z (at 9e37072+dirty) are "Test timed out in 5000ms" again, from the end-of-task-8 Vitest run while other workloads had taken the memory commit charge back to 44 GB of 50 GB (that run took 439 s, against 185 s on a quiet machine). Five properties and two build-gate examples timed out; one build-gate example then hit ENOENT because its timed-out sibling's cleanup removed a temporary copy mid-copy. None is a counterexample.
- The P2.3 line of 2026-12-02T16:51:06Z and the P2.13 line of 2026-12-02T16:51:31Z (both at ed90792+dirty) are the expected red phase of spec 02 task 12.1 (spec 04 task 7.4): the properties were extended to require `deactivated_on` on a fired `npi_deactivated` reason before `check/signals.py` wrote it, so they failed on an assertion and not on `NotImplementedError`. They are not bugs. These were the first `pbt-failure` lines after the GitHub remote existed, so the hook also opened issues #1 and #2; both are closed with a comment naming the commit that adds the field.
- The two P4.14 `pbt-failure` lines of 2026-12-03T01:08:30Z and 01:08:34Z (at ae8ae05+dirty) are the expected red phase of spec 04 task 13.1: `payoffLine` was a stub that threw `NotImplemented`, inside `fc.assert` for the property and directly for the example, and the hook logged both instead of skipping them. They are not bugs. The hook opened issues #4 and #5 for them; both are closed with a comment naming the commit that implements `payoffLine`.
- The two P4.15 `pbt-failure` lines of 2026-12-03T04:46:01Z and 04:46:03Z are the expected red phase of spec 04 task 13.3: `cutRow` was a stub that threw `NotImplemented`, and the hook logged both. They are not bugs. The hook opened issues #6 and #7 for them; both are closed with a comment naming the commit that implements `cutRow`.
- The P4.13 `pbt-failure` line of 2026-12-03T00:30:14Z (at 3b0af14) is a test bug, not a code bug: spec 02 task 12.2 regenerated the demo set, which gave the synthetic Deactivation File new zip save times and a new SHA-256, and the P4.13 example table still pinned the old hash. Commit 2bf8e26 refreshes the pinned hashes; the property and its model are unchanged. The hook opened issue #3, now closed with a comment naming 2bf8e26.
- The three `pbt-failure` lines of 2026-12-03T06:11:38Z to 06:11:45Z (P4.16 once, P4.17 twice, at 100acd3+dirty) are the expected red phase of spec 04 task 15.1: `bindInfoDots`, `infoDot` and the strip functions were stubs that threw `NotImplemented` inside `fc.assert`, so the hook saw counterexamples. They are not bugs. The hook opened issues #8, #9 and #10; all three are closed with a comment naming commit 21e8669, which implements the code.
- The P4.16 `pbt-failure` line of 2026-12-03T07:45:21Z (at 65f3838+dirty) is a real bug, found at 200 runs in spec 04 task 15.5: a focus move left another Info_Button's pending hover open running, so its popover could open later over the focused control. Commit e8ef6cf fixes it and keeps the shrunk counterexample as a permanent example; the hook opened issue #11, closed with a comment naming e8ef6cf.
- The P4.8 `pbt-failure` line of 2026-12-03T08:30:20Z (at 7fabee3+dirty) is the expected red phase of spec 04 task 16.4: `initialTheme` was a stub that threw `NotImplemented` inside `fc.assert`, so the hook saw a counterexample. It is not a bug. The hook opened issue #12, closed with a comment naming commit 7d0c8ca, which implements `initialTheme`.
