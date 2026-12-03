---
inclusion: fileMatch
fileMatchPattern: ["apps/web/**", "content/**", "**/*.css", "**/*.tsx", "**/*.html"]
---

# Design system: Unghost

Distilled from `docs/plan/DESIGN_SYSTEM.md` plus the Unghost palette, idea and signature move. The tasteskill inspector and the `design-inspector` hook check the house rules at the end of this file. When this file and a request disagree, follow this file and say so.

## The idea

The insurer's directory becomes a haunted house where only the living are solid. Listings whose records match are solid and still; only a listing a call verified carries the accent (decision 0003). Ghost listings are translucent and drift a few pixels. A deactivated NPI is a tombstone with its date carved. The Ghost Rate is a dial. Translucency carries information (uncertainty), so the costume is the function. Never add decoration that does not carry information.

## Signature move

Ghosts fade one by one as the checks complete: 400ms, `--ease-in-out`, opacity plus a 2px blur. It is the one slower motion on the page. Under `prefers-reduced-motion` keep the opacity change and drop blur and drift.

## Modes

| Surface | Mode | Rule |
|---|---|---|
| Landing | Persuade | One idea, real interface fragments, one primary action |
| App (paste, audit, results, letters) | Operate | Scanability and consistency; brand lives in details; no motion beyond feedback and the signature fade |
| Docs, methodology, glossary, API | Read | Structure for comprehension, generous measure, nothing decorative |
| Judge tour | Read with one live thing per step | Short steps, each shows the product doing one thing |

## Tokens

Components reference tokens only, never raw values. Both themes are first class: light on every first visit, whatever the system setting; dark through the visible header toggle, stored per visitor; `data-theme` on `html`.

| Token | Dark | Light | Note |
|---|---|---|---|
| `--ground` | `#030407` | `#F4F5F7` | page background |
| `--ink` | `#F2F2F2` | `#0B0D12` | running text and headings |
| `--accent` | `#D4FF24` | `#D4FF24` as a fill only | the primary action and the Verified state (a call outcome), nothing else |
| `--accent-ink` | `#030407` | `#0B0D12` | text on accent |
| `--accent-line` | `#D4FF24` | `#435400` | the accent role drawn as text, icon stroke, border, underline, dial needle or focus ring on ground or a surface |
| `--radius` | `0` | `0` | square corners everywhere |
| `--surface`, `--surface-2`, `--ink-muted`, `--ok`, `--warn`, `--bad`, `--focus` | set in spec 04 | set in spec 04 | must pass the contrast rules below |

Accent fill versus accent line: `#D4FF24` on `#F4F5F7` is about 1.1:1, so the light theme splits the accent into two tokens.

- `--accent` is for fills only (the primary button, the Verified badge background on a call outcome), always carrying `--accent-ink` text.
- `--accent-line` is for every other appearance of the accent role: text, icon strokes, borders, underlines, the Ghost Rate dial needle, and the Verified state's outline (a call outcome only). In the dark theme it equals `--accent` (17.7:1 on ground). In the light theme it is `#435400`, a dark olive of the same hue, at 7.7:1 on `#F4F5F7`.
- Never put `--accent` on ground or a surface as a line or text in either theme; use `--accent-line`. The inspector flags `--accent` used as `color`, `border-color`, `outline-color` or `stroke`.
- When spec 04 sets `--surface` and `--surface-2`, `--accent-line` must stay at least 4.5:1 on both in the light theme (it measures 6.8:1 on `#E6E8EC` and 6.3:1 on `#DCDFE4`, so it holds for surfaces up to that depth). `--focus` may reuse `--accent-line`.
- A Verified state still carries its word label; the accent never carries meaning alone.
- Verified means a call outcome (`VERIFIED_ACCEPTING_IN_NETWORK` in `calling-rules.md`). A records-only result is never Verified: its best label is "Records match" (`RECORDS_MATCH`, spec 02), shown solid and still with no accent.

Motion tokens: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--dur-press: 140ms`, `--dur-tip: 150ms`, `--dur-menu: 200ms`, `--dur-modal: 260ms`.

Contrast: body text at least 7:1 on ground in both themes. Secondary notes at least 4.5:1. Status colours never carry meaning alone; always a word, or an icon with a label.

## Type

- One family: a humanist sans with tabular figures, variable, self-hosted, `font-display: swap`. Chosen in spec 04.
- Three working sizes do the visible work (display, body 16 to 18px at leading 1.5 and 45 to 75 characters per line, small 13 to 14px). A fourth for section headings, a fifth at most for tables. Five is the ceiling.
- Display tracking -0.02 to -0.04em, leading 0.9 to 1.05. Every headline fits in two lines at 390, 768 and 1440px. About 32 characters is safe.
- Left aligned. Centre at most one moment per page.
- Tabular figures wherever numbers align: tables, counters, the Ghost Rate dial, dates on tombstones.
- No monospace outside real code blocks. No small uppercase letter-spaced labels. No eyebrow labels above headings. No styled accent word inside a headline.

## Layout

- One grid, equal outer margins: 16px on phone, 24 to 32px on desktop, on every page.
- Section gap 120 to 240px on desktop, 64 to 96px on phone, larger than any gap inside a section.
- Neighbouring sections never share a layout. No grid of identical cards. No icon-topped feature cards.
- Surfaces separate by a step in tone, never by a hairline, a 1px box or a resting shadow. Shadows only on floating things (menus, dialogs).
- No gradients, glass, backdrop blur panels, floating pill navigation, decorative blobs, or fake dashboards of grey bars.
- The phone layout is its own composition. Primary actions within thumb reach; sticky primary action on long forms.
- Every screen has a heading that names it. The first screen holds the page's only `h1`.

## Motion

Decide per element: should it animate at all, why, which easing, how fast. Animate `transform` and `opacity` only. Use CSS transitions for anything interruptible. Exit faster than enter. Gate hover effects behind `@media (hover: hover) and (pointer: fine)`. Never animate keyboard-initiated actions.

| Element | Duration | Easing | Notes |
|---|---|---|---|
| Button press | 100 to 160ms | ease-out | `scale(0.97)` on `:active`, every pressable element |
| Tooltip, InfoDot popover | 125 to 200ms | ease-out | 400ms delay on first hover; instant for adjacent ones while one is open |
| Dropdown, select | 150 to 250ms | ease-out | origin at the trigger, scale from 0.95 with opacity, never from 0 |
| Modal, drawer | 200 to 300ms | ease-out | modals keep centre origin |
| List entrance | 300ms, stagger 40 to 70ms | ease-out | translateY 8 to 16px with opacity; never blocks interaction |
| Ghost fade | 400ms | ease-in-out | the signature move |

## InfoDot

A 16px circled "i" after a term, column header, control label, stack badge or section title.

- Hover or focus opens a tooltip after 400ms. Tap opens a popover anchored to the dot. Escape closes. Focusable, `aria-describedby`, `role="tooltip"` for the short form, `role="dialog"` for the popover.
- Content order: what it is (one plain sentence), why it matters (one sentence), Learn more (glossary anchor).
- Single source of truth: `content/glossary.json` with `{ id, term, plain, why, technical, sources[] }`. Never write InfoDot text inline in a component.
- Density: on the landing page, every term a first-time visitor might not know (NPI, in-network, No Surprises Act, ghost network, MCP, Crew, property based testing) carries an InfoDot on first appearance. In the app, every column header and every control that changes a result carries one.

## Simple and Technical

A global header toggle switches explanatory copy blocks, never the product. Simple is the default. Technical shows the method, formula, dataset version and a link to the exact file. Every block with a number or a method has both versions. The state persists per visitor.

## States

Every list and panel designs five states: loading (skeleton in surface tone; after 400ms a sentence), empty (what to do next, sample data one tap away), partial (progress and ETA), error (what happened, what we tried, what you can do, retry), success. Forms validate on blur. Long operations show a plain progress sentence: "Checked 1,240 of 3,800 listings". Destructive actions take a second step and say "permanently" when they are permanent.

## Listing card states

`ListingCard` has exactly these states: records match (opaque, still, no accent, "Records match"), verified (opaque, still, accent; only from a call outcome), ghost (translucent, drifts, reason and date), likely ghost, unknown ("verify by call"), verifying, called (outcome with the heard sentence). A deactivated NPI renders as a tombstone carrying the deactivation date. Every state carries a word label, never colour or opacity alone.

## Accessibility

WCAG 2.2 AA minimum, AAA for body contrast. Everything keyboard reachable, visible focus (2px, offset 2px), logical order, skip link. Screen reader labels on every control and status. Touch targets 44px. Zoom to 200% without horizontal scroll. Alt text says what an image shows; decorative images have empty alt. Translucent ghost cards still meet text contrast: the opacity applies to the card surface and drift, not to the text below 4.5:1.

## Imagery

Order: the product's own interface fragments with real data, then real pictures of the subject's world from open collections with credit (a telephone exchange, a filing cabinet), then drawings in code in the palette. Never stock photos of people, icons as illustrations, or placeholder rectangles. At least four real pictures or interface fragments on the landing page. Captions say what the picture is.

## House rules the inspector checks (0 FAIL to ship)

1. Headlines fit in two lines at 1440, 768 and 390px.
2. No more than five type sizes on a page.
3. Fonts loaded (no fallback rendering).
4. Contrast: body 7:1, notes 4.5:1, in both themes.
5. No horizontal overflow at any of the three widths.
6. Equal outer margins on every page.
7. No blank stretch taller than one viewport.
8. Every screen has a naming heading; exactly one `h1`.
9. No gradients, glass, resting shadows, hairline boxes, pill navigation, eyebrow labels.
10. One accent role, plus the Verified state, which only a call outcome earns.
11. axe: zero serious or critical issues. Lighthouse accessibility 100, performance 90 or more on a throttled phone.

Screenshots go to `.taste-skill/`. Look at every screenshot, fix the top three problems, look again; three rounds at most.
