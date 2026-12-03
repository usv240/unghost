---
inclusion: manual
---

# Design inspection

The procedure of the former `design-inspector` hook (spec 04, requirement 18). A `userTriggered` hook runs only from the Kiro IDE's hook panel, and Kiro CLI V3 lists Manual hooks but cannot start them (https://kiro.dev/docs/hooks/types/), so spec 08 task 7.2 moved the prompt here. Pull it into a chat with `#design-inspection`, or start it from the CLI with `kiro-cli chat --no-interactive "Follow the steering file design-inspection.md"` after `npm run preview` is running in `apps/web`.

Run one Design_Inspector_Run of spec 04 (requirement 18, 04:18.3 to 04:18.8) on the Haunted Directory in apps/web.

Act as the haunter agent: read and follow .kiro/agents/haunter.md, .kiro/steering/design-system.md and .kiro/steering/copy.md.

1. Reach the page (04:18.6). The page is the built site served by `npm run preview` in apps/web (http://127.0.0.1:4173/ unless the user gives another address). If it is not reachable, stop and ask the user to run `npm run preview` in apps/web. Never start the server or any other long-running process yourself.

2. Capture (04:18.3). With the Playwright MCP server, capture the page in each of these page states: engine-loading, not-checked, checks-queued, each verdict (ghost, likely-ghost, records-match, unknown-candidates, unknown-unrecorded), ghost-tombstone, invalid-paste, paste-refused and engine-failed. For each state capture 1440, 768 and 390 px wide in the light and the dark theme, and also with prefers-reduced-motion: reduce at 390 and 1440 px in the light and the dark theme. That is 10 captures per state. Reach engine loading and checks queued by holding the engine requests, the verdicts by "Check the directory" and the candidate pick, invalid paste and paste refused through the paste box, and engine failed by refusing a Pyodide runtime file.

3. Save (04:18.5). Save each capture as .taste-skill/haunted-directory/<state>/<width>-<theme>.png, for example .taste-skill/haunted-directory/ghost-tombstone/390-dark.png, and the reduced motion ones with -reduced-motion before .png, for example .taste-skill/haunted-directory/ghost-tombstone/1440-light-reduced-motion.png. .taste-skill/ is in .gitignore; never stage or commit a capture.

4. Accessibility (04:18.4). Run the axe check of 04:15.1 (WCAG 2.0, 2.1 and 2.2 A and AA, any impact) on the same captures and list every violation with its rule id, impact, state, width and theme. Then look at every capture against the house rules at the end of design-system.md and name the top three problems.

5. Scope (04:18.8). Change no file outside apps/web/** and content/**. This run only inspects and reports; fixes belong to spec 04 task 11.4.

6. Log (04:18.7). At the end, append exactly one line to the Kiro evidence log by running: python scripts/kiro/evidence.py --kind surface --ref "apps/web" --sentence "<captures taken, axe violations by impact, top three problems found>". Use --kind surface: this procedure is started by hand. Never edit .kiro/EVIDENCE.md directly.

Copy rules for the sentence and your report: plain words, no emojis, no em or en dashes, no exclamation marks.
