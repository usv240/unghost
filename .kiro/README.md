# What is in .kiro/

A map for reviewers. Counts here are typed by hand until the `readme-evidence-table` job exists; the Auditor agent checks them. Spec numbers follow decision 0002 (`docs/decisions/0002-spec-order-after-scope-cut.md`, accepted Nov 15, 2026), which replaced the first plan's 14 specs with 7.

| Path | What it is |
|---|---|
| `steering/` | 10 steering files. Always loaded: product, data-rules, testing, aws, copy, security. Loaded on file match: design-system, api, legal, calling-rules |
| `specs/` | One folder per vertical slice: `01-ingest-cms-puf` and `02-ghost-check`, each with requirements, design and tasks. State below |
| `hooks/` | 7 hooks, listed below. Command hooks run the scripts in `scripts/kiro/` (Python standard library only) |
| `agents/` | 7 custom agents: verifier, scribe, haunter, auditor, juror, prosecutor, defender |
| `settings/mcp.json` | MCP servers: the project's own server, AWS, GitHub (full and read-only), Playwright, Context7 |
| `EVIDENCE.md` | The Kiro evidence log. Append-only, written by hooks through `scripts/kiro/evidence.py` |

## Steering

| File | Loaded | Pattern |
|---|---|---|
| `product.md`, `data-rules.md`, `testing.md`, `aws.md`, `copy.md`, `security.md` | always | |
| `design-system.md` | on file match, since commit 2752a85 (Nov 14, 2026) | `apps/web/**`, `content/**`, `**/*.css`, `**/*.tsx`, `**/*.html` |
| `api.md` | on file match | `api/**`, `services/api/**`, `services/mcp/**` |
| `legal.md` | on file match | `letters/**`, `calling/**`, `services/letters/**`, `services/calls/**`, `content/legal/**` |
| `calling-rules.md` | on file match | `calling/**`, `services/calls/**` |

## Specs

| Spec | State | Source |
|---|---|---|
| `01-ingest-cms-puf` | Reduced scope. Tasks 1 to 8 done, and 9.1 and 9.2 done. Task 9.3 (report a failed anchor publish, added in revision 5) is open, so task 9 is not checked. Tasks 10 to 18 (index probing, findings, handoff, CLI, AWS) are deferred until after submission | `specs/01-ingest-cms-puf/tasks.md`, decision 0002. `docs/status.md` says "tasks 1 to 9 done" |
| `02-ghost-check` | Complete. Requirements revision 6, design revision 5. Tasks 1 to 10 done; task 10 holds a traceability table of the 61 criteria and properties P2.1 to P2.16, each with passing tests | `specs/02-ghost-check/tasks.md`, `docs/status.md`, commit e4f3cb6 |

Next under decision 0002: 03 paste-mode, 04 haunted-directory (the web interface), 05 one-insurer-audit, 06 letters, 07 one-recorded-call.

## Hooks

| Hook | Trigger | Action | Run so far |
|---|---|---|---|
| `spec-change-regenerate-properties` | a spec's `requirements.md` saved | agent: re-derive properties, list added, removed and changed against `design.md`, log the counts | Ran. One `spec` line in `EVIDENCE.md` (2026-11-16T18:27:18Z, spec 02 requirements revision 6: 0 added, 0 removed, 1 changed). Agent hooks do not write to the trace |
| `pbt-failure-to-evidence` | after a shell command | `pbt_evidence.py`: new property counterexamples in `reports/junit/` become `pbt-failure` lines and, once a GitHub remote exists, issues | Ran. 10 `pbt-failure` lines in `EVIDENCE.md`, Nov 8 to Nov 15, 2026 (P1.43, P1.57, P1.58, P2.7, P2.9, P2.10, P2.13, P2.14). The trace has 39 runs from Nov 16 to Nov 18, each "logged 0 property failure(s)". No issue opened: the repository has no GitHub remote |
| `schema-validate-fixtures` | a file under `fixtures/` saved | `fixture_check.py --hook`: sidecars, hashes, redacted workbook rules, index file shape | No hook run is recorded: `fixture_check.py` does not write to the trace and writes no evidence line. The script was run by hand in spec 02 tasks 9.7 and 10 (4 fixture files, no problems) |
| `task-complete-commit` | a spec task completed | `task_commit.py`: log the task, run the checks, one conventional commit with spec and task ids | Ran. Spec 01: `task` lines on Nov 8, 9 and 15, 2026, and commits 2380636, 5ef70e9, 0a91fac and 7ea0098. Spec 02: one `task` line (task 10, 2026-11-18T22:22:43Z), the trace line "tasks 10: committed" (2026-11-18T22:22:46Z) and commit e4f3cb6. Spec 02 tasks 1 to 9 were committed by hand; see "Known issues in the evidence log" |
| `phi-pii-linter` | before a shell command | `pii_lint.py --hook`: blocks a `git commit` whose staged files contain secrets or personal data | Ran. The trace has 39 runs from Nov 16 to Nov 18, 2026, each "not a git commit; allowed". No blocked commit is recorded |
| `copy-rules` | product copy or letter template saved | `copy_lint.py`: dashes, emojis, exclamation marks, words to avoid, glossary references | Never fired. It watches `content/` and `services/letters/templates/`, and neither exists yet. `copy_lint.py` was run by hand in spec 02 tasks 9.7 and 10 (exit 0, no findings) |
| `call-script-change-reverify` | the call script saved | agent: rerun the call script properties and log a sample transcript reference | Waiting. It watches `services/calls/script/`, which does not exist; it waits for the calls spec, 07 one-recorded-call under decision 0002. Its prompt still names "spec 12" and `.kiro/specs/12-verification-calls/design.md`, numbers that decision 0002 retired; the prompt needs that update when spec 07 is written |

The trace is `.cache/kiro-hooks/trace.log` (gitignored), added in commit 5ffa5af (Nov 15, 2026). Only `task_commit.py`, `pbt_evidence.py` and `pii_lint.py --hook` write to it, and its first line is from 2026-11-16T18:25:57Z, so hook runs before then show only in `EVIDENCE.md` and in commits.

Not created yet, on purpose:

- `design-inspector` waits for spec 04 (haunted-directory, the web interface). It needs `apps/web/` and the tasteskill inspector, and a hook that runs a missing tool would only pretend.
- `readme-evidence-table` runs on push to `main`, which is not a Kiro hook trigger. It will be a GitHub Actions job once the repository has a GitHub remote; it has none yet.

Commits made outside Kiro skip the `phi-pii-linter` hook. Run `python scripts/kiro/pii_lint.py --staged` before committing by hand; CI runs `--all`.

## Agents

No agent run is recorded: there is no `crew` or `surface` line in `EVIDENCE.md`, no commit message names an agent run, and no agent report is committed.

| Agent | Run so far | Waits for |
|---|---|---|
| `verifier` | Not run yet | Spec review of specs 03 to 05. It uses the NPPES API through `web_fetch` until the MCP server exists |
| `scribe` | Not run yet | Spec 06 letters |
| `haunter` | Not run yet | Spec 04 haunted-directory (`apps/web/` does not exist yet) |
| `auditor` | Not run yet | The README and submission draft |
| `juror` | Not run yet | The submission draft |
| `prosecutor`, `defender` | Not run yet | A listing to debate, or a pull request; pull requests need a GitHub remote |

## MCP servers

| Server | State | Why |
|---|---|---|
| `unghost` | disabled | The public API and MCP server are deferred until after submission (decision 0002; the first plan's spec 10). The verifier uses the NPPES API through `web_fetch` until then |
| `aws-mcp` | enabled | AWS MCP Server through `mcp-proxy-for-aws`, pinned |
| `github`, `github-readonly` | disabled | Enable after the GitHub repository exists and `GITHUB_PERSONAL_ACCESS_TOKEN` is approved under "Mcp Approved Env Vars". The debate agents and the auditor get the read-only one |
| `playwright` | enabled | Screenshots for the haunter agent; output under `.taste-skill/playwright/` |
| `context7` | enabled | Library documentation lookups |

## Known issues in the evidence log

`EVIDENCE.md` is append-only and is never edited by hand, so these are explained here, not fixed there.

- Lines 9 to 16 (spec 01 tasks 1 to 1.7, 2026-11-08T20:55:26Z) are repeated as lines 17 to 24 (the same tasks, 2026-11-08T20:55:59Z). Only one commit, 2380636, carries those tasks. The repository does not record why the hook logged them twice.
- Spec 01 task 3 has two lines: 2026-11-09T03:33:19Z, and 2026-11-15T03:59:34Z when task 3.4 was added in revision 4 and task 3 was checked again.
- Spec 02 has a `task` line for task 10 only, none for tasks 1 to 9. Commit d997b00 says tasks 1 to 7 were run in chat, not from the task list, so the task hook did not log or commit them. Commit 5ffa5af says task 7.3 was started from the task list and the hook still made no commit. `docs/status.md` says tasks 7.3 to 9 ran in a Kiro window opened on the hackathon root, which loads no hooks. Tasks 1 to 9 were committed by hand (d997b00, 590d6c6, 2d14828, 886a422). The messages of 590d6c6, 2d14828 and 886a422 say no evidence lines were added by hand.
- The four P4.4 `pbt-failure` lines of Dec 1, 2026 (15:37:59Z twice, 15:39:18Z and 15:39:19Z, at 8960415+dirty) are the expected red phase of spec 04 task 6.2, not bugs. `epitaph()` threw `NotImplemented`, which the hook skips, but two P4.4 properties render a tombstone or ghost card through `renderCard`, which already existed and drew no epitaph or figure yet, so they failed on an assertion. The 15:37:59Z run also ran out of memory, because those two properties made a new JSDOM window per run; the test file now shares one document.
- The P4.11 `pbt-failure` line of 2026-12-01T16:55:12Z (at 072faf9+dirty) is not a counterexample: its text is Vitest's "Test timed out in 5000ms". The whole Vitest set ran while another Kiro window was building a second project on the same machine; a build gate example timed out in the same run, both passed alone, and the next whole run passed 244 of 244 with no change to the code.
- The P4.1 `pbt-failure` line of 2026-12-02T03:05:27Z (at 9df673e+dirty) is the expected red phase of spec 04 task 9.1: the new live region property called the `announcement` stub, which threw `NotImplemented` inside `fc.assert`, so the hook saw a counterexample and not the skip word.
- The P4.1 `pbt-failure` line of 2026-12-02T04:52:11Z (at da57034+dirty) is again "Test timed out in 5000ms", with P4.11 in the same run, during task 10.5 on a loaded machine (the whole Vitest run took 155 s, against 85 s an hour earlier). The render properties now have an explicit 60-second limit, as `report.test.ts` has; their runs and assertions are unchanged, and the next run passed 263 of 263.
- The P4.9 line of 2026-12-02T05:06:34Z and the P4.6 line of 2026-12-02T05:25:28Z (both at da57034+dirty) are "Test timed out in 5000ms" too, from two Vitest runs while the machine's memory commit charge was at its limit (one run's worker died with "process out of memory"). Neither is a counterexample; the next run, after the other workloads stopped, passed 263 of 263 with no change.
- The P4.4 line of 2026-12-02T07:09:08Z (at 9e37072) and the P4.8 line of 2026-12-02T07:09:09Z (at 9e37072+dirty) are "Test timed out in 5000ms" again, from the end-of-task-8 Vitest run while other workloads had taken the memory commit charge back to 44 GB of 50 GB (that run took 439 s, against 185 s on a quiet machine). Five properties and two build-gate examples timed out; one build-gate example then hit ENOENT because its timed-out sibling's cleanup removed a temporary copy mid-copy. None is a counterexample.
- The P2.3 line of 2026-12-02T16:51:06Z and the P2.13 line of 2026-12-02T16:51:31Z (both at ed90792+dirty) are the expected red phase of spec 02 task 12.1 (spec 04 task 7.4): the properties were extended to require `deactivated_on` on a fired `npi_deactivated` reason before `check/signals.py` wrote it, so they failed on an assertion and not on `NotImplementedError`. They are not bugs. These were the first `pbt-failure` lines after the GitHub remote existed, so the hook also opened issues #1 and #2; both are closed with a comment naming the commit that adds the field.
- The two P4.14 `pbt-failure` lines of 2026-12-03T01:08:30Z and 01:08:34Z (at ae8ae05+dirty) are the expected red phase of spec 04 task 13.1: `payoffLine` was a stub that threw `NotImplemented`, inside `fc.assert` for the property and directly for the example, and the hook logged both instead of skipping them. They are not bugs. The hook opened issues #4 and #5 for them; both are closed with a comment naming the commit that implements `payoffLine`.
- The two P4.15 `pbt-failure` lines of 2026-12-03T04:46:01Z and 04:46:03Z are the expected red phase of spec 04 task 13.3: `cutRow` was a stub that threw `NotImplemented`, and the hook logged both. They are not bugs. The hook opened issues #6 and #7 for them; both are closed with a comment naming the commit that implements `cutRow`.
