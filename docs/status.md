# Status

Paused Nov 18, 2026, to start the second entry (What Haunts This House). Resume here.

## Done

| Spec | State | Last commit |
|---|---|---|
| 01 ingest-cms-puf | Tasks 1 to 9 done (reduced scope, Nov 14, 2026) | before 1ccd9b2 |
| 02 ghost-check | Complete. Requirements revision 6, design revision 5. Tasks 1 to 10 done, traceability table under task 10: 61 criteria and P2.1 to P2.16, each with passing tests | e4f3cb6 (committed by the PostTaskExec hook) |

Checks at e4f3cb6 (Nov 18, 2026): default suite 522 passed, slow suite 19 passed (both at `HYPOTHESIS_PROFILE=ci`), `lint-imports`, `pii_lint.py --all`, `copy_lint.py` (no arguments) and `fixture_check.py` clean.

Live check (task 8, rerun in task 9): one real directory listing, checked by NPI and by name, both `UNKNOWN`, score 45, under 1 second with one NPPES request each. Outputs stay in the gitignored `reports/tmp/task8/`.

## Kiro setup that works

- Open a Kiro window on `projects/unghost` itself. A window on the hackathon root loads no hooks and no steering; that is why tasks 7.3 to 9 ran without hooks (Nov 15 to 16).
- Hook runs are traced in `.cache/kiro-hooks/trace.log` (gitignored). Task 10 was the first task committed by the task hook.
- `copy_lint.py` has no `--all` option; run it with no arguments.

## Next

1. Spec 03, screenshots or pasted text into a listing (the scope note in spec 02).
2. Then 04 haunted directory with a live URL, 05 one-issuer audit, 06 letters, 07 one recorded call (decision 0002).

Open items: whether to accept the AMA/NUCC permission form before a hosted demo; ruff is pinned (0.16.4) but not a required lint; `uv run ruff check properties/02-ghost-check` is clean (7 unused names prefixed with `_`, one condition returned directly).
