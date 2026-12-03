# Status

Updated Dec 3, 2026 (UTC), the last day before the Dec 4 freeze. Work resumed from the Nov 18 pause on Nov 19 with spec 04, built in the Kiro IDE and, from Dec 2, from the Kiro CLI.

## Live

- The Haunted Directory: https://usv240.github.io/unghost/ (GitHub Pages, source GitHub Actions). It answers 200; the `pages` workflow deploys it on every push to `main`.
- The repository: https://github.com/usv240/unghost, Apache-2.0.

## Done

| Spec | State | Last commit |
|---|---|---|
| 01 ingest-cms-puf | Reduced scope (Nov 14, 2026): tasks 1 to 8, 9.1 and 9.2 done. 9.3 open; 10 to 18 deferred until after submission (decision 0002) | dfbe953 |
| 02 ghost-check | Requirements revision 8, design revision 8. Tasks 1 to 11, 12.1 and 12.2 done (replay mode, the offline demo set, the deactivation date and the two candidate lookups). 12.3, the traceability table for revision 8, is open | 330a84e |
| 04 haunted-directory | Requirements revision 7, design revision 10. Tasks 1 to 10, 13 and 14 done: the page, every state, the paste box, the report, the ghost guide, the style and tombstone, accessibility in CI, deploy and budgets, design review round 2, the README for the rules | 443b340 |

Live check (spec 02 task 8, rerun in task 9, Nov 2026): one real directory listing, checked by NPI and by name, both `UNKNOWN`, score 45, under 1 second with one NPPES request each. Outputs stay in the gitignored `reports/tmp/task8/`.

CI on `main` at 443b340: ci run https://github.com/usv240/unghost/actions/runs/47043964359 green (Python default and slow suites, Vitest, Playwright with the Linux visual baselines); pages run https://github.com/usv240/unghost/actions/runs/47043964363 green. The first screen is 197,468 bytes against the 200,000 budget (spec 04 task 13.5).

## Open items

1. Spec 04 task 11.2: fire the `design-inspector` hook once by hand in the Kiro IDE and record whether the agent run starts. Branch B deletes the hook file and documents the command in `.kiro/README.md`.
2. Spec 04 task 11.3: one design inspection run (captures under `.taste-skill/haunted-directory/`, axe, one evidence line). It needs `npm run preview` started by the user.
3. Spec 04 task 11.4: fix what the inspection finds, test first.
4. Spec 04 task 12: this check's evidence lines in the Technical view. Cut until after Dec 4 if time runs out; 04:20.1, 04:20.2, 04:20.3 and 04:20.5 stay open then.
5. Spec 02 task 12.3 and spec 01 task 9.3, listed in their task files.
6. Whether to accept the AMA/NUCC permission form before a hosted demo uses real taxonomy codes. The page ships synthetic `SYN` codes; the command-line tool downloads the NUCC code set to the user's machine.

## Kiro setup that works

- Open a Kiro window on `projects/unghost` itself. A window on the hackathon root loads no hooks and no steering; that is why spec 02 tasks 7.3 to 9 ran without hooks (Nov 15 to 16).
- In the Kiro CLI, `phi-pii-linter` and `pbt-failure-to-evidence` fire on their own; `task-complete-commit` and the file-save hooks do not, so `scripts/kiro/task_commit.py`, `copy_lint.py` and `evidence.py --kind spec` are run by hand. `.kiro/README.md` has the counts.
- Run whole test sets in CI. Locally, run only the touched test files with one worker, and wait when the machine has under 2 GB of commit headroom.
- `copy_lint.py` has no `--all` option; run it with no arguments.

## Next, after submission

Under decision 0002: 03 paste-mode (screenshots), 05 one-insurer-audit, 06 letters, 07 one recorded call, then the deferred public API and MCP server.
