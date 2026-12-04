# Design sprint, Dec 4, 2026

A short sprint on the Design rows that judge round 3 run 1 (`docs/agent-runs/judge-r3-1-2026-12-04.md`) marked fail, and on its impact gap (the project's own measured result on the first screen). Light stays the default theme. The rules cited are from the impeccable craft floor (`reference/craft-floor.md`), the design-taste-frontend and emil-design-eng skill files and `.kiro/steering/design-system.md`.

## Fixes

| Judge row | Change | Rule | Commit |
|---|---|---|---|
| Same-size cards, nested cards | Living listing cards draw their 2px border in their own surface colour, so a card is one tone step from the ground; ghost states keep the dashed edge that carries their uncertainty | craft-floor "Refuse": outlined boxes; design-system "Surfaces separate by a step in tone" | a8220ca |
| Same-size cards | "What is stitched together" is four wide rows from 768 px (name, what it is, what it adds), joined by horizontal seams, instead of four equal columns | craft-floor "Refuse": same-size cards as page structure; design-system "No grid of identical cards" | a8220ca |
| Thick coloured left border | The Kiro evidence log rows lose their 2px left rule and sit on a surface | craft-floor "Refuse": coloured border-left above 1px | a8220ca |
| One clear top of the type scale, hero-metric template | The lead figure and the two supporting numbers move from the display size to the section-heading size; the h1 is the largest type on the first screen. The visual test now asserts that rule | craft-floor "Type": obvious scale steps; "Refuse": hero-metric template | a8220ca |
| Impact: the measured result on the first screen | The field study sentence ("at least 54 of 300 real Florida listings", 23.1 million Marketplace sign-ups) stands on a surface panel in the first viewport at 390, 768 and 1440 px | craft-floor "Coverage": findable within seconds | a8220ca |
| Spacing and composition: a narrow NPI form beside an empty half | From 1200 px "Check a real listing" has two columns, the words and steps on the left and the NPI box on the right | craft-floor "Spacing"; design-system house rule 7 | 4c2adf8 |
| Unseen details, no clutter: five InfoDots before "1 reason found" | The verdict labels and the reason count carry no Info_Button, because the legend above the cards already explains each label once; the first checked card has two | emil-design-eng: unseen details; "each record shown once" | 4c2adf8 |
| Design judge fix 3 | Card buttons and "Close these steps" are a surface-2 fill with a border of the same tone | design-system "Surfaces separate by a step in tone" | 2ce67ac |

Commit hashes are the short hashes on `main`.

## Checks

- `before-*` screenshots were taken at 978f03d before any change, `after-*` at 2ce67ac, each at 390, 768 and 1440 px in light and dark, as the first viewport, the full page and the directory after the check. axe reported 0 violations in all 12 page loads before and after.
- Local Playwright runs of `e2e/visual.spec.ts`, `e2e/info.spec.ts`, `e2e/motion.spec.ts` and `e2e/a11y.spec.ts` passed (47 tests in the last run). Vitest ran the touched test files only (`style-lint`, `first-screen`, `card-layout`, `infodot-markup`, `cards`, `guide`, `states`), with `--no-file-parallelism --maxWorkers=1`, all passing.
- The Windows visual baselines were updated locally; the Linux ones whose look changed were removed and written again by the `visual-baselines-linux` job, then committed.

## Hooks

The IDE hooks do not fire in the CLI. `phi-pii-linter` was run by hand before each commit (`python scripts/kiro/pii_lint.py --staged`, no findings). `copy-rules` matches only `.md`, `.tsx` and `.json` under `content/`, `apps/web/` and the letter templates; no such file changed. `.kiro/EVIDENCE.md` was not edited.

## Design judge

`docs/agent-runs/design-judge-2026-12-04.md`: Design 3.3, up from 2.9.
