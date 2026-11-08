# Shared design system

Applies to all four projects. Distilled from three sources: the Impeccable design director rules (modes, craft floor), the tasteskill study of 247 award sites (house rules measured in a browser), and Emil Kowalski's design engineering rules (motion, components, perceived performance). Each project document names its palette and its idea; everything else is here.

## 1. Who we design for

Two visitors arrive on every page and both must succeed without help:

1. **A first-time user** who has never heard of the problem. They must understand what this is, why it matters, and what to do, from the first screen, in plain words.
2. **A judge** who has three to five minutes and a rubric. They must find the proof (the numbers), the product (the demo), and the Kiro story, in that order, without hunting.

Design rule derived from both: the first screen states what the product does and offers one action. The second screen is the proof. The product is shown before the build story. Infrastructure is never in the first four screenshots.

## 2. Modes per surface

| Surface | Mode | What it means for the design |
|---|---|---|
| Landing page | Persuade | Bold, one idea, real imagery or real interface fragments, one primary action |
| The app (audit, paste, map, results) | Operate | Scanability, consistency, native expectations; brand lives in details |
| Docs, methodology, glossary, API reference | Read | Structure for comprehension, generous measure, nothing decorative |
| Judge tour | Read with one live thing per step | Short steps, each step shows the product doing one thing |

## 3. Tokens

Every project defines the same token names. Values differ per project (see each PLAN.md section "Palette"). Everything downstream references tokens only. Both themes are first class: `prefers-color-scheme` by default, a visible toggle in the header, the choice stored per visitor.

```css
:root {
  --ground: ...;        /* page background */
  --surface: ...;       /* one tone step from ground, for panels */
  --surface-2: ...;     /* second step, for nested panels */
  --ink: ...;           /* running text and headings, full contrast */
  --ink-muted: ...;     /* secondary notes only, never body text */
  --accent: ...;        /* one accent: the primary action and at most one other role */
  --accent-ink: ...;    /* text on accent */
  --ok: ...;  --warn: ...;  --bad: ...;   /* status, always paired with a text label */
  --focus: ...;         /* visible focus ring, 2px, offset 2px */
  --radius: 0 | 999px;  /* square or fully round, decided once per project */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --dur-press: 140ms; --dur-tip: 150ms; --dur-menu: 200ms; --dur-modal: 260ms;
}
:root[data-theme="dark"] { ... }   /* and @media (prefers-color-scheme: dark) :root:not([data-theme="light"]) */
```

Contrast: body text at least 7:1 on ground in both themes; secondary notes at least 4.5:1; status colours never carry meaning alone (always a word or an icon with a label).

## 4. Type

- One family, two at most. Variable font, self-hosted, `font-display: swap`.
- Three working sizes do the visible work: one very large (display), one body (16 to 18px, leading 1.5, 45 to 75 characters per line), one small (13 to 14px for notes). A fourth for section headings, a fifth at most for tables. Five sizes is the ceiling.
- Display: tracking -0.02 to -0.04em, leading 0.9 to 1.05. Every headline fits in two lines or fewer at 390, 768 and 1440px. About 32 characters is safe everywhere.
- Left aligned by default. Centre at most one moment per page.
- Tabular figures wherever numbers align (tables, counters, the Ghost Rate).
- No monospace outside real code blocks. No small uppercase letter-spaced labels. No eyebrow labels above headings. No styled accent word inside a headline.

## 5. Layout

- One grid, one pair of equal outer margins (16px on phone, 24 to 32px on desktop), used on every page. Large things run to the edges.
- Section gap 120 to 240px on desktop, 64 to 96px on phone, clearly larger than any gap inside a section.
- Neighbouring sections never share a layout. No section is a grid of identical cards. No icon-topped feature cards.
- Surfaces are separated by a step in tone, never by a hairline, a 1px box, or a shadow at rest. Shadows only on things that float (menus, dialogs).
- No gradients, no glass or backdrop blur panels, no floating pill navigation, no decorative blobs, no fake dashboards of grey bars.
- The phone layout is its own composition, not the desktop squeezed. Thumb reach for primary actions; sticky primary action on long forms.
- Every screen has a heading that names it. The first screen has the page's one `h1`.

## 6. Motion

Decide per element in this order: should it animate at all (how often is it seen), what is the purpose, which easing, how fast.

| Element | Duration | Easing | Notes |
|---|---|---|---|
| Button press | 100 to 160ms | ease-out | `transform: scale(0.97)` on `:active`; every pressable element |
| Tooltip, info popover | 125 to 200ms | ease-out | Delay 400ms on first hover, instant and unanimated for adjacent ones while one is open |
| Dropdown, select | 150 to 250ms | ease-out | origin at the trigger (`transform-origin`), scale from 0.95 with opacity, never from 0 |
| Modal, drawer | 200 to 300ms | ease-out, drawer curve for sheets | modals keep centre origin |
| List entrance | 300ms, stagger 40 to 70ms | ease-out | translateY 8 to 16px with opacity; never blocks interaction |
| Ghost fade (the signature move in Unghost) | 400ms | ease-in-out | opacity and a 2px blur; the one slower move on the page |
| Keyboard initiated actions | none | | never animate what people do a hundred times a day |

Rules: animate `transform` and `opacity` only; CSS transitions over keyframes for anything that can be interrupted; exit faster than enter; `prefers-reduced-motion` keeps opacity changes and drops travel; hover effects gated behind `@media (hover: hover) and (pointer: fine)`. Marketing pages may add one signature move and one moving picture; app screens add none beyond feedback.

## 7. The info button (the "i")

The user's requirement: anyone new, including a judge, understands every feature and term in one go. One component does this everywhere.

**`InfoDot`**: a 16px circled "i" placed after a term, a column header, a control label, a stack badge, or a section title.

- Desktop: hover or focus opens a tooltip after 400ms (instant for the next one while any is open). Tap on touch opens a popover anchored to the dot. Escape closes. Focusable, `aria-describedby`, `role="tooltip"` for the short form, `role="dialog"` for the popover with "Learn more".
- Content, always in this order: **what it is** (one plain sentence, no jargon), **why it matters** (one sentence), **Learn more** (link to the glossary anchor; on the glossary the entry also has a "Technical detail" block).
- Single source of truth: `content/glossary.json` with `{ id, term, plain, why, technical, sources[] }`. The same id renders the same words everywhere, so a term never has two explanations.
- Every sponsor tool badge in the "Built with" section is an InfoDot with: what the tool is, what we used it for, and the one creative use a judge would not expect. These are also the rows of the Kiro write-up table.
- Density rule: on the landing page, every term a first-time visitor might not know (NPI, in-network, No Surprises Act, property based testing, MCP, Crew, H3 hex, quadrangle) carries an InfoDot the first time it appears. In the app, every column header and every control that changes a result carries one. In docs, terms link to the glossary inline instead.
- Copy test before shipping: a reader with no background reads only the InfoDot texts on a page and can describe what the page does.

## 8. Simple and Technical, side by side

A global toggle in the header: **Simple** (default) and **Technical**. It switches the explanatory copy blocks, not the product. In Simple, numbers are explained with a sentence; in Technical, the same block shows the method, the formula, the dataset version, and a link to the exact file. Both are written for every section where a number or a method appears. Judges flip to Technical; users stay in Simple. The toggle state persists per visitor.

## 9. Landing page contract

Every project's landing page has these sections in this order. Each section has a heading that names it and carries its full content; thin sections are removed, not padded. Section layouts differ from their neighbours.

1. **Hero**: product name, one sentence saying what it does for whom, one primary action (Try it), one secondary (Watch 90-second tour). The hero shows one real interface fragment or one real picture of the subject's world, at least 40% of the screen. One live thing the visitor can do with a thumb (Unghost: paste a listing; Dead Zones: type a town; Ghost Wells: pick a county; Skeleton: pick a registry).
2. **The problem**: three to five sentences in plain words, then the numbers with their sources (InfoDots on every term). A real story the reader already knows where one exists.
3. **How it works**: three steps, each illustrated with a cropped real screen of the product (never an icon). Simple and Technical versions.
4. **Try it**: three tabs. Demo presets (viewable in place and downloadable, each with a one-line "what you are looking at"), Bring your own data (upload or paste with schema help and a sample file), API (a live console that runs one real request with the visitor's key).
5. **Proof**: the two numbers, the negative control, the named baseline, in a table, with the methodology link and the "rerun this yourself" command.
6. **Who it is for**: two or three audiences with the one thing each gets.
7. **Built with**: the stack as a grid of InfoDot badges grouped Kiro / AWS / data sources / open source. Each badge: what, used for, the unexpected use.
8. **Trust and limits**: measured scope (what it does not do, as a property not an apology), privacy (what is stored, for how long), legal notes, accessibility statement.
9. **Questions**: the eight to twelve real questions a user and a judge would ask, answered fully.
10. **References**: every study, dataset, statute and sample repository cited on the page, numbered, with links.
11. **Footer**: the name at full width, links to docs, API, status, GitHub, licence, and the Kiroween 2026 note.

Persistent elements: header (wordmark, Try it, Tour, Docs, API, theme toggle, Simple/Technical toggle), a small "Judge?" link that opens the judge tour.

## 10. The judge tour

A 90-second guided walkthrough, launched from the header or `/tour`. Six to eight steps, each one screen, each showing the product doing one thing with real data, each with a "what you just saw" sentence and a "where the proof is" link. The last step shows the Kiro evidence log and the `.kiro/` tree. Keyboard: arrow keys. It works with script disabled as a static page of the same steps. Built from the same components as the app, not screenshots, so it is never stale.

## 11. Imagery

Order of preference: the product's own interface fragments (real data, real state), then real pictures of the subject's world from open collections with credit (old topographic maps, a telephone exchange, a rural road, a filing cabinet), then drawings made in code in the palette. Never stock photos of smiling people, never icons as illustrations, never placeholder rectangles. At least four real pictures or interface fragments on a landing page. Square corners unless the project decides otherwise. Captions say what the picture is. Credits in the footer.

## 12. States

Every list and panel designs five states: loading (skeleton in surface tone, no spinner longer than 400ms before a message), empty (what to do next, with the sample data one tap away), partial (some rows done, progress and ETA), error (what happened, what we tried, what you can do, a retry), success. Forms validate inline on blur, never only on submit. Long operations show progress with a plain sentence ("Checked 1,240 of 3,800 listings"). Destructive actions require a second step; nothing is permanently deleted without the word "permanently".

## 13. Accessibility

WCAG 2.2 AA minimum, AAA for body contrast. Keyboard reachable everything, visible focus, logical order, skip link. Screen reader labels on every control and every status. Motion respects reduced motion. Colour never carries meaning alone. Touch targets 44px. Zoom to 200% without horizontal scroll. Every image has alt text that says what it shows; decorative images are empty alt. Tested with axe in CI and with a screen reader by hand before submission.

## 14. Copy

Sentence case. Plain words first, the technical term second with an InfoDot. Verbs on buttons say what happens ("Check these 12 listings", not "Submit"). Numbers with units and dates with the source. Error messages say what happened and what to do. No exclamation marks in product copy. No emojis. No em dashes.

## 15. Quality gate before any screen ships

1. The tasteskill inspector at 1440, 768 and 390 reports 0 FAIL (headline lines, type sizes, fonts loaded, contrast, overflow, margins, blank stretches, missing headings). `.taste-skill/` holds the screenshots.
2. Look at every screenshot. Fix the top three problems. Look again. Three rounds at most.
3. axe reports zero serious or critical issues. Lighthouse accessibility 100, performance 90 or more on a throttled phone.
4. The InfoDot copy test (section 7) passes with a reader who has not seen the project.
5. Both themes, both widths, keyboard only, screen reader: one pass each.
