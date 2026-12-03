# 0004: Keep the 200,000-byte first screen and load the rest of the page after first paint

Status: accepted, Dec 3, 2026, by the user. Spec 04, requirements revision 10, design revision 13, tasks revision 5. Changes condition 2 of requirements revision 9 ("no font subset and no lazily loaded file").

## Question

Task 16 (design review round 3) left 16.1, 16.3, 16.5, 16.6, 16.7, 16.8 and 16.10 unbuilt, because each crossed the 200,000-byte first-screen budget of 04:16.1 by the numbers measured under it in `.kiro/specs/04-haunted-directory/tasks.md`. At commit 0dff50d the first screen was 199,940 bytes (gzip level 9): `index.html` 2,828, `styles.css` 3,990, `main.js` 22,934 and the font 170,188. Condition 2 forbade both ways out the design named: a font subset and a lazily loaded file. So the user had to choose between a larger budget and a different shape of the page.

## Decision

- The budget stays at 200,000 bytes (04:16.1), measured as in task 13.5: the files the first screen needs, each at its gzip level 9 size, the font as shipped.
- The page is split in two. The first screen keeps `index.html`, `styles.css`, `main.js` and the font. Everything below it moves into a second part of the page's own, loaded after first paint: the directory's code, the paste form, "Check a real listing", "What is stitched together", "How this was built", the report panel, the close, and their styles and copy.
- The second part is three files from the page's own origin: `later.js` (a module `main.js` imports after first paint), `later.css` (a stylesheet it links) and `later.html` (the static sections, fetched and read as data). No request goes to another origin, so condition 4 of revision 9 ("no new network request") holds in its meaning: no third-party request and nothing but the page's own built files (04:12.9, 04:15.7).
- The headings of the later sections are in `index.html`, so the skip link, anchors such as `#real-listing-heading` and screen readers find them before the second part has loaded. The second part fills each section in place, under its heading, and moves nothing in the first viewport.
- A font subset stays forbidden (design revision 7, the Reserved Font Name "Source").

## Why this shape

| Option | First screen | Cost |
|---|---|---|
| Raise the budget | grows with every subtask | the number the README and the Trust page quote changes, and the page gets slower on a phone |
| Subset the font | about 100,000 bytes freed | forbidden by the font licence's Reserved Font Name (design revision 7) |
| Split the page (chosen) | the code and copy below the first screen leave it | a second request after first paint, which the cards already waited for: the demo listings were always read after first paint (04:16.4) |

## Consequences

- `perf.spec.ts` keeps its first-screen paths (`index.html`, `styles.css`, `main.js`, the font) and its 200,000-byte limit. Two tests there prove that no file of the second part is requested before the first contentful paint, and that filling it in moves no element of the first viewport at 390, 768 and 1440 px.
- 04:24.1 and 04:25.1 change: the real listing section and the close are filled by the second part, under headings and landmarks that `index.html` holds.
- Each task 16 subtask is measured after it ships and recorded under task 16.
