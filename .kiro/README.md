# What is in .kiro/

A map for reviewers, refreshed Dec 3, 2026 (UTC) at commit 443b340 again after spec 04 task 15 (round 3), and again at the freeze of Dec 3, 2026 after the shipped parts of task 16, kept current by hand: the `readme-evidence-table` job does not exist. Every count here was taken from the files named beside it; the auditor agent checks them. Spec numbers follow decision 0002 (`docs/decisions/0002-spec-order-after-scope-cut.md`, accepted Nov 15, 2026), which replaced the first plan's 14 specs with 7.

| Path | What it is |
|---|---|
| `steering/` | 10 steering files. Always loaded: product, data-rules, testing, aws, copy, security. Loaded on file match: design-system, api, legal, calling-rules |
| `specs/` | 3 spec folders, one per vertical slice: `01-ingest-cms-puf`, `02-ghost-check` and `04-haunted-directory`, each with requirements, design and tasks. State below |
| `hooks/` | 8 hook files, listed below. Command hooks run the scripts in `scripts/kiro/` (Python standard library only) |
| `agents/` | 7 custom agents: verifier, scribe, haunter, auditor, juror, prosecutor, defender |
| `settings/mcp.json` | 6 MCP servers: the project's own server, AWS, GitHub (full and read-only), Playwright, Context7 |
| `EVIDENCE.md` | The Kiro evidence log. Append-only, written only through `scripts/kiro/evidence.py` |

## Steering

| File | Loaded | Pattern |
|---|---|---|
| `product.md`, `data-rules.md`, `testing.md`, `aws.md`, `copy.md`, `security.md` | always | |
| `design-system.md` | on file match, since commit f4bd0a0 (Nov 14, 2026) | `apps/web/**`, `content/**`, `**/*.css`, `**/*.tsx`, `**/*.html` |
| `api.md` | on file match | `api/**`, `services/api/**`, `services/mcp/**` |
| `legal.md` | on file match | `letters/**`, `calling/**`, `services/letters/**`, `services/calls/**`, `content/legal/**` |
| `calling-rules.md` | on file match | `calling/**`, `services/calls/**` |

## Specs

| Spec | State | Source |
|---|---|---|
| `01-ingest-cms-puf` | Reduced scope. Requirements revision 7. Tasks 1 to 8 done, and 9.1 and 9.2 done. Task 9.3 (report a failed anchor publish, added in revision 5) is open, so task 9 is not checked. Tasks 10 to 18 (index probing, findings, handoff, CLI, AWS) are deferred until after submission. Properties numbered up to P1.62 | `specs/01-ingest-cms-puf/tasks.md`, decision 0002 |
| `02-ghost-check` | Requirements revision 8 and design revision 8 (Dec 2, 2026, for spec 04 task 7). Tasks 1 to 11 done, and 12.1 and 12.2 done. Task 12.3 (the traceability table for revision 8) is open, so task 12 is not checked. Properties P2.1 to P2.18 | `specs/02-ghost-check/tasks.md` |
| `04-haunted-directory` | Requirements revision 10 and design revision 13 (Dec 3, 2026, design review round 3 and decision 0004, the page split at the first screen; revision 8 and design revision 11 were round 3 for first-time visitors and judges: the "i" buttons, the "New here?" steps, the principles table). Tasks 1 to 10, 13, 14 and 15 (closed by the judge audit of 15.6) done. Task 16 (design review round 3) done, every subtask 16.0 to 16.12, green on ci run 47101538843. Open as well: 11.2 to 11.4 (the design inspector's firing attempt, one inspection run, its fixes) and 12 (this check's evidence lines in the Technical view, cut until after Dec 4 if time runs out). Properties P4.1 to P4.17. The page is live at https://usv240.github.io/unghost/ | `specs/04-haunted-directory/tasks.md` |

Next under decision 0002, after submission: 03 paste-mode (screenshots), 05 one-insurer-audit, 06 letters, 07 one-recorded-call.

## Hooks

| Hook | Trigger | Action | Run so far |
|---|---|---|---|
| `task-complete-commit` | PostTaskExec, a spec task completed | `task_commit.py`: log the task, run the checks, one conventional commit with `Spec:` and `Task:` trailers | Ran in the Kiro IDE: spec 01 commits 985d718, a00a6be, 48bd364 and 3778185, and spec 02 task 10 (commit 6a6b87e). It does not fire in the Kiro CLI. On Dec 2 and 3 the trace holds 31 runs of `task_commit.py` with no hook input, each run by hand, as the spec 04 task notes of tasks 7, 11.1, 13 and 14 say. After the task 14 commit, 9 more runs to the freeze, all by hand, for tasks 15.0 to 15.6 and 16.0, 16.2, 16.4 and 16.9. After the freeze, 10 more by hand, one per task 16.12, 16.3, 16.5, 16.1, 16.6, 16.7, 16.8, 16.10, 16.11 and 16 (trace lines after 2026-12-03T09:45Z) |
| `pbt-failure-to-evidence` | PostToolUse on a shell command | `pbt_evidence.py`: new property counterexamples in `reports/junit/` become `pbt-failure` lines and GitHub issues | Fires on its own in the Kiro CLI. 57 `pbt-failure` lines in `EVIDENCE.md` to Dec 3, 2026. Issues #1 to #12 were opened by it; all are closed, each with a comment naming the commit that explains or fixes it (see "Known issues in the evidence log") |
| `phi-pii-linter` | PreToolUse on a shell command | `pii_lint.py --hook`: blocks a `git commit` whose staged files contain secrets or personal data | Fires on its own in the Kiro CLI. It blocked one commit on 2026-12-03T00:23:05Z (2 findings, spec 04 task 7.6: a content-addressed storage path over the entropy limit; one narrow allowlist entry was added) |
| `spec-change-regenerate-properties` | PostFileSave of a spec's `requirements.md` | agent: re-derive properties, list added, removed and changed against `design.md`, log the counts | 19 `spec` lines in `EVIDENCE.md`. Agent hooks write no trace line. It fires in the Kiro CLI: on Dec 3, 2026 (task 15.0) each save of spec 04 requirements.md through the agent's edit tool brought its instruction to the agent, and its line of 2026-12-03T06:04:47Z records the comparison. The spec lines of Dec 2 (task 7.1) and of task 13.0 were written with `evidence.py --kind spec` with no recorded firing |
| `copy-rules` | PostFileSave of copy under `content/`, `apps/web/` or letter templates | `copy_lint.py --hook`: dashes, emojis, exclamation marks, words to avoid, glossary references | Watches `content/` and `apps/web/` since spec 04 task 5.3. `copy_lint.py` writes no trace line. In the Kiro CLI it was run by hand after each copy change, as the task notes record |
| `schema-validate-fixtures` | PostFileSave under `fixtures/` | `fixture_check.py --hook`: sidecars, hashes, redacted workbook rules, index file shape | No hook run is recorded: `fixture_check.py` writes no trace line and no evidence line. Run by hand in spec 02 tasks 9.7 and 10 |
| `call-script-change-reverify` | PostFileSave under `services/calls/script/` | agent: rerun the call script properties and log a sample transcript reference | Waiting for spec 07 (one recorded call). Its prompt still names the retired "spec 12"; it needs that update when spec 07 is written |
| `design-inspector` (`design-inspector.kiro.hook`) | userTriggered, started by hand | agent: act as the haunter agent, capture every page state at 1440, 768 and 390 px in both themes plus reduced motion with the Playwright MCP server, run axe on each capture, log one line | Written in spec 04 task 11.1 (Dec 3, 2026). Not seen to fire yet: task 11.2, the firing attempt in the Kiro IDE, is open. If it is not seen to fire, 11.2 deletes the file and adds the command that runs the haunter agent by hand |

The trace is `.cache/kiro-hooks/trace.log` (gitignored), added in commit bde3338 (Nov 15, 2026). Only `task_commit.py`, `pbt_evidence.py` and `pii_lint.py` write to it. A line with hook input keys was started by Kiro; a line with none was a run by hand.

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

Not created yet, on purpose: `readme-evidence-table` runs on push to `main`, which is not a Kiro hook trigger. It would be a GitHub Actions job; it does not exist yet, so the counts in this file and the root README are kept by hand.

## Agents

| Agent | Run so far | Waits for |
|---|---|---|
| `verifier` | Not run yet | Spec review of specs 03 to 05. It uses the NPPES API through `web_fetch` until the MCP server exists |
| `scribe` | Not run yet | Spec 06 letters |
| `haunter` | Not run yet. The `design-inspector` hook tells the agent to follow `haunter.md` | Task 11.2 and 11.3 of spec 04 |
| `auditor` | Ran Dec 3, 2026, started as a sub-agent from the Kiro CLI, on the Devpost draft: `docs/agent-runs/auditor-2026-12-03.md`, verdict BLOCK (9 claims with no evidence, 23 stale), one `surface` line in `EVIDENCE.md` | A rerun on the final draft |
| `juror` | Ran Dec 3, 2026, started as a sub-agent from the Kiro CLI, as the judge of the live site, the README and `.kiro/` against the five judging criteria and the submission requirements: `docs/agent-runs/judge-audit-2026-12-03.md`, one `surface` line in `EVIDENCE.md` | A rerun on the final draft |
| `prosecutor`, `defender` | Not run yet | A listing to debate, or a pull request |

## MCP servers

| Server | State | Why |
|---|---|---|
| `unghost` | disabled | The public API and MCP server are deferred until after submission (decision 0002). The verifier uses the NPPES API through `web_fetch` until then |
| `aws-mcp` | enabled | AWS MCP Server through `mcp-proxy-for-aws`, pinned to 1.8.0. No AWS resource exists yet: the page is static on GitHub Pages |
| `github`, `github-readonly` | disabled | Need `GITHUB_PERSONAL_ACCESS_TOKEN` approved under "Mcp Approved Env Vars". The GitHub remote exists (https://github.com/usv240/unghost); the hooks and the CLI runs reach it through the `gh` command instead |
| `playwright` | enabled | `@playwright/mcp` 0.0.84, headless, output under `.taste-skill/playwright/`. For the haunter agent's captures. No run is recorded |
| `context7` | enabled | `@upstash/context7-mcp` 4.5.1, library documentation lookups. No run is recorded |

## Design inspector

The hook file is `hooks/design-inspector.kiro.hook`. Until task 11.2 settles whether it fires, the same inspection can be started by hand from the Kiro CLI with the hook's prompt, after `npm run preview` is running in `apps/web`:

```text
kiro-cli chat --v3 --agent haunter --no-interactive "<the prompt of hooks/design-inspector.kiro.hook>"
```

A run started this way logs its line with `--kind surface`, as the prompt says.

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
