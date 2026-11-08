---
inclusion: always
---

# Copy: Unghost

Applies to product copy, documentation, code comments, commit messages and glossary entries. The `copy-rules` hook enforces the mechanical rules on `content/**`.

## Hard rules

- Sentence case for headings, buttons, labels and titles.
- No emojis anywhere.
- No em dashes. Use a comma, a colon, a full stop or a plain hyphen. Do not use an en dash as a substitute.
- No exclamation marks in product copy.
- No eyebrow labels, no all-caps labels, no styled accent word inside a headline.
- No invented users, quotes, logos or statistics. Every number has a source or a measurement behind it.

## Plain words first

- Plain word first, the technical term second with an InfoDot: "the federal provider registry (NPPES)".
- Every new term gets a glossary entry in `content/glossary.json` with `{ id, term, plain, why, technical, sources[] }` before it appears in a component. One id, one explanation, everywhere.
- One idea per sentence. Short sentences in the app; full paragraphs only in docs.

## Buttons and actions

Verbs say what happens: "Check these 12 listings", "Call 3 offices", "Download the letter". Never "Submit", "OK", "Go" or "Click here".

## Numbers, dates and sources

- Numbers carry units and the source: "56 percent of listings carried wrong information (JAMA Health Forum, 2026)".
- Records-only ghost rates say "at least".
- Write "percent" in running copy and `%` in tables and dials.
- Dates in the UI: "Nov 7, 2026". Dates in data and APIs: ISO 8601. Deactivation dates on tombstones use the UI form.
- Ranges in words: "30 to 70", not "30-70".
- Spelling: US English in product copy and letters (the audience and the statutes are American).

## Errors and states

Error messages say what happened and what to do: "We could not reach this insurer's directory file. We tried 3 times over 2 minutes. This is recorded as a finding about the insurer." Never blame the user, never "Oops", never "Something went wrong" alone.

Progress is a sentence: "Checked 1,240 of 3,800 listings".

## Words to avoid

Avoid in all copy: delve, leverage, robust, seamless, landscape, pivotal, foster, unlock, empower, revolutionize, game-changing, cutting-edge. Avoid "fake" and "fraud" for ghosts; a ghost is a wrong listing, and we do not claim intent.

## Legal copy

Letters and the Trust page follow `legal.md`. Never describe the calling assistant as a doctor, nurse, therapist or any licensed role. It is "an automated verification assistant".
