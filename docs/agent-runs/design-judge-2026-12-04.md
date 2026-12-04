# Design judge, Dec 4, 2026

An independent read-only judge (the `juror` agent, a fresh context with no memory of the build) scored the Design criterion only, after the design sprint of Dec 4, 2026. It read the impeccable craft floor, the design-taste-frontend and emil-design-eng skill files and `.kiro/steering/design-system.md`, compared the before and after screenshots in `docs/agent-runs/design-sprint-2026-12-04/` (390, 768 and 1440 px, light and dark) at commit 2ce67ac, and ran nothing. The previous Design score was 2.9 (`judge-r3-1-2026-12-04.md`). Its report is kept below as it returned it.

Design score: 3.3

| Rule | Result | Screenshot |
|---|---|---|
| craft-floor: no eyebrow above headings | partial: no section heading has an eyebrow, but each listing card sets "Not checked yet" as a small label above the card's name heading, and "1 reason found" sits above the reasons list | after-first-1440-light, after-directory-1440-light |
| craft-floor: hero-metric template | fail: "More than 8 in 10" is smaller now, but the page still stacks big-number blocks (23.1 million, 54 of 300, 26 of 300, 19 of 300, 201 of 300, 0 of 300) and has two big-number cards (70, 65) | after-full-1440-light |
| craft-floor: same-size cards, nested cards | partial: the outlines on the listing cards are gone, but six equal grey cards still fill the right column before the check, and the evidence log is ten identical grey rows | after-first-1440-light, after-full-1440-light |
| craft-floor: one clear top of the type scale | partial: on load, "You finally decide to get help" is now the largest type; after the check, "At least 4 of 6 listings look like ghosts" is the same size or larger and competes with it | after-first-1440-light, after-directory-1440-light |
| craft-floor: spacing and composition | partial: the real-listing section now has two columns, but at 1440 the right column is empty from below the last listing card (about y 1430) to "Check a listing of your own" (about y 2720) while the left column carries the numbers | after-full-1440-light |
| craft-floor: contrast | pass: body text and legend text read cleanly in both themes | after-first-1440-light, after-first-1440-dark |
| craft-floor: controls name their action | partial: "Show the reasons" and "Show the report for this listing" name their action; the theme toggle reads "Dark theme" in both themes and only gains a white fill in dark | after-first-1440-dark |
| craft-floor: loading state | partial: there is a plain sentence ("Give me a moment, I am still waking up."), but "Loading the checker: 0.0 of 16.7 MB" is still in the first viewport | after-first-1440-light |
| craft-floor: the key result findable in seconds | pass: the "at least 54 of 300 real Florida listings" panel is in the first viewport at 1440 and 390 | after-first-1440-light, after-first-390-light |
| craft-floor: no glyph or emoji icons | pass: the ghost and tombstone icons are drawn, in one stroke | after-directory-1440-light |
| craft-floor: theme by use scene | pass: light by default | after-first-1440-light |
| design-taste: the idea comes from the subject | pass: the deactivated listing renders as a tombstone-topped card with "Deactivated Mar 14, 2025" carved in, and the next ghost card is dashed | after-directory-1440-light |
| design-taste: a page stripped of ornament reads thin | fail: the page is still grey panels on a grey ground with one lime button, no field of colour and no picture | after-full-1440-light, after-full-768-light |
| design-taste: a working product fragment as the picture | pass: the demo directory is the main picture | after-first-1440-light |
| design-taste: section order follows the argument | partial: the proof now comes before the product, but the h1 and the one action sit third, under two stat blocks, at both widths | after-first-1440-light, after-first-390-light |
| emil: press scale, no keyboard animation, drift once | not checkable: motion is not visible in stills | none |
| emil: unseen details, no clutter | partial: the first checked card has two InfoDots (was five), but a tiny InfoDot hangs on the baseline after "ghosts" in the result headline | after-directory-1440-light |
| emil: perceived performance | partial: the copy is friendly, but the MB counter is still technical and sits in the main column | after-first-1440-light |
| One dominant image or product fragment covering at least half the first screen | partial: the directory takes about 55 percent of the width and the full height, but before the check it is inert grey cards that read as placeholders | after-first-1440-light |
| A display typeface, no system display face | pass: a self-hosted humanist sans renders at every width; the display voice is the text face set bold, which is allowed but plain | after-first-1440-light, after-first-390-light |
| No 1 px outlined boxes or thick coloured left borders | partial: the card outlines are removed and there are no coloured left borders, but black-outlined secondary buttons ("Close these steps", "Show the reasons", "Show the report for this listing", the pressed "Check the directory"), dashed "Synthetic stand-in" badges and the three dashed story boxes remain | after-directory-1440-light, after-full-1440-light |
| No rows of identical cards | partial: the "What is stitched together" section moved from four equal columns to rows, but the six unchecked listings, the 70/65 pair and the ten evidence-log rows are each runs of identical blocks | after-full-1440-light, before-full-1440-light |
| Drawn icons for info buttons | partial: the InfoDots are a consistent circled i, but one stills cannot show whether they are SVG or a glyph, and the one after the result headline is smaller than its neighbours | after-directory-1440-light |
| No modal where an inline panel works | pass in what is visible: "Paste the listing as JSON instead" is an inline disclosure; what "Show the report for this listing" opens is not visible | after-full-1440-light, after-directory-1440-light |
| Each record shown once | fail: "54 of 300" appears three times (the first-screen panel, "How many people this reaches", "Measured on real records") and "23.1 million" appears twice | after-full-1440-light |
| No blank stretch taller than half a screen at 1440 px | partial: no full-width blank band, but the right half is empty for about 1,300 px below the directory | after-full-1440-light |

## What improved since the previous judge

- The listing cards lost their outlines and now separate by a step in tone, as the design system asks (after-first-1440-light against before-first-1440-light).
- "More than 8 in 10" dropped from display size to section size, so the h1 is the top of the type scale on load (after-first-1440-light against before-first-1440-light, after-first-390-light against before-first-390-light).
- The Florida result now sits in its own tone panel and is the strongest block in the first viewport (after-first-1440-light, after-first-390-light).
- "What is stitched together" changed from four equal stitched columns to full-width rows, and "Check a real listing" now pairs the code steps with the NPI form in two columns (after-full-1440-light against before-full-1440-light).
- The first checked card carries two InfoDots, down from five, and has a tombstone-topped shape that carries the deactivation (after-directory-1440-light against before-directory-1440-light).

## Top 3 fixes

1. Show each number once, as one table (1 hour; rules: each record shown once, hero-metric template). Merge "How many people this reaches" and "Measured on real records" into one real table with label, count of 300 and a one-line meaning, and keep the first-screen panel as the only prose statement of 54 of 300 (after-full-1440-light, left column, about y 1470 to 2560). This removes the stacked number blocks and the triple "54 of 300". Real tables may keep their lines under the house rules.
2. Fill the empty right column at 1440 (1.5 hours; rules: spacing and composition, no blank stretch, equal margins). Place the merged table, or the "Unghost checks the listings before you call" explanation, in the right column beside the story lines, or make the directory sticky so the column scrolls alongside. This closes the roughly 1,300 px void below the last card (after-full-1440-light).
3. Swap outlines for tone fills (1 hour; rules: no 1 px outlined boxes, a page stripped of ornament reads thin). Give "Close these steps", "Show the reasons" and "Show the report for this listing" a solid surface-2 fill, and render the three dashed story boxes ("The first number does not work" and the two after it) as plain lines of text. Keep dashes only on ghost cards, where they carry state. In the same pass, move "Loading the checker: 0.0 of 16.7 MB" under Technical details (after-directory-1440-light, after-first-1440-light).

These scores come only from the still screenshots. Motion, press states and whatever "Show the report for this listing" opens could not be judged.

## What was done after this run

- Fix 3, in part: the card buttons and "Close these steps" are now a surface-2 tone fill with a border of the same tone (commit 2ce67ac). The three dashed story boxes keep their dashed edge, because it marks the calls that went nowhere as ghosts, as the design system's idea asks; the MB counter stayed where it is.
- Fixes 1 and 2 were not started before the 1:00 pm stop. Fix 2 changes the layout requirement 09:5.4 (the measured section stays in view in the left column), so it needs a spec revision first.
- The after-* screenshots in the sprint folder were taken again after fix 3.
