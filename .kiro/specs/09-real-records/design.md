# Design: 09 real records

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Dec 3, 2026 | First version, with requirements revision 1. Approved in advance by the user on Dec 3, 2026 (conditions in requirements.md). |

## Overview

Research first (`docs/research/judge-2.md`, with every source URL): past winners measured something real, closed the loop into the user's world and led with one number. The judge's two weakest criteria fail for one reason, no real data. So the order of work is: the field study (component 1), the opening built from it (component 2), the real listing and the letter (components 3 and 4), then the design fixes (component 5).

Nothing here changes `services/pipeline/src/unghost/check/score.py` or the logic of `signals.py`. Two detail strings in `signals.py` are reworded (the judge's fix 2); verdicts and scores stay the same, and the parity fixtures are regenerated from the checker because the strings changed.

## Component 1: the field study (requirement 1)

`scripts/field_study.py`, two runs:

- `directory --state NC --sample 300 --seed 20261203`: MR-PUF plan year 2026 (the verified URL of `unghost.puf.config.SOURCES`), every NC issuer's index URL, each index file's `provider_urls`, up to 3 files per issuer chosen with the seeded random generator, each read from its start up to 8 MB through `SafeTransport` with a connector that ends the body at the cap; complete JSON objects are taken from the prefix (`iter_json_array`) and a cut-off last object is dropped. A listing is an `INDIVIDUAL` record whose `speciality` list holds a mental health specialty by `Taxonomy.claims_mental_health`, at one of its addresses in the state, picked at random. At most 120 candidates per issuer; the sample takes one listing per issuer in turn until 300.
- `controls --negative 100 --positive 100`: the negative control asks the NPPES API for individual providers with taxonomy descriptions Psychologist, Counselor and Social Worker in NC and OH (one page of 200 each at a seeded offset) and builds each listing from that NPI's own record (name, primary taxonomy description, location address and phone, `last_updated_on` the check day). The positive control samples 100 NPIs from the Deactivation File and checks the NPI alone.

Why NC: it has 13 MR-PUF issuers, most of them reachable without login; the exploration on Dec 3, 2026 found 4 of 13 hosts whose robots.txt disallows the client, and those are counted, not read.

Why these choices for the state and sample: one state keeps it small, 300 listings at one request a second is about 10 minutes against NPPES, and a prefix of each file avoids downloading files of up to 800 MB.

Counted and published: listings checked, labels, listings with a hard ghost signal, listings with a soft signal, each signal's statuses, why the specialty was not compared (as a category), checks that failed, the issuer outcomes (sampled, robots disallowed, unreachable, not JSON, no listing found) as counts with no issuer named, files read and bytes read. The "cannot tell" share is UNKNOWN plus failed checks over all listings.

Privacy guard: `summary_is_safe(text)` refuses a summary that holds a 10-digit run outside a 64-character hex string, an `http` URL other than the source URLs it was given, or an `@`. The work folder `out/field-study-work/` (gitignored by `out/`) is deleted in a `finally`. Exceptions in a check are counted, never printed, since their text could hold a listing value. Progress lines say only "Checked n of m listings".

Manners: `Polite` holds one robots parser per origin (RFC 9309: 4xx other than 401 and 403 means allow all; 401, 403, 5xx or unreachable means disallow all), spaces every request by at least 1 second, and refuses an interval under 1 second.

Decision 0006 records why the study uses real data and why it publishes counts only.

## Component 2: the opening (requirement 2)

The figure, chosen in `docs/research/judge-2.md` by how hard it lands for one person: the Senate Finance Committee's secret shopper study (May 3, 2023): "for every 10 calls where staff attempted to make an appointment to a listed, in-network mental health provider, only two calls resulted in an possible appointment" (the "an" is in the source). Shown as "2 in 10" at display size, with the source line. Scale: SAMHSA's 2025 NSDUH (released 2026): 26.9 million adults with any mental illness did not receive mental health treatment in the past year. No source supports a time or money saving for one check, so none is claimed.

The first screen becomes: the display figure and its meaning, one sentence (who it hurts and what Unghost does), the personal line (the existing story, shortened to its close), the main button with "New here?" directly under it, then the citation. The section after the first screen, "Measured on real records", shows the field study's counts with the cannot-tell share and the controls, each with its date and the link to `docs/field-study.md`. It is in the first-screen HTML only if the budget allows; the budget test decides.

## Component 3: a real listing from the page (requirement 3)

The forwarder gains a Deactivation File held in memory: at cold start, and again when the copy is over 24 hours old, it reads `https://download.cms.gov/nppes/NPI_Files.html`, finds the V2 Deactivation File link, downloads it (cap 20 MB), and parses the worksheet XML with the standard library into a sorted array of NPIs and dates. Answer headers on a 200: `x-unghost-deactivated-on` (`YYYY-MM-DD` or `none`, or `unavailable` when the file could not be read) and `x-unghost-deactivation-file` (`<file name>; sha256=<hex>`), both exposed through CORS `ExposeHeaders`. The body stays the NPPES body (P8.9 holds). Memory 1,024 MB, timeout 30 s, so the first parse fits (13.8 s measured at a cold start; 26.7 s at 512 MB was too close to the timeout).

The page shows the answer as a cited line under the live card: "The NPPES Deactivation File of <date> lists this NPI as deactivated on <date>." or "...does not list this NPI." with the file's SHA-256 in the Technical view. The card's verdict is the checker's on the NPPES body alone, unchanged. The box starts the engine itself when it is not loaded.

Decision 0007 reverses "the page refuses real NPIs" for this box.

## Component 4: the letter and the reliance record (requirement 4)

`apps/web/src/letter/letter.ts`, pure: `buildLetter(result, typed, words, checkedAt)` returns plain text. The statute quotes and the routes live in `content/haunted-directory/letter.json`, each with its URL and the date it was fetched (Dec 3, 2026). The reliance record is canonical text (the typed listing, the check time, the label, the fired reasons' details) and its SHA-256 from `crypto.subtle.digest`. Copy and download only; no request.

Inventive feature, and why: no directory tool or insurer page gives a patient a dated, hashed record of what the directory said when they relied on it, yet 300gg-115(b)(2)(A) makes in-network cost-sharing depend on that reliance. It raises Potential Impact (a patient keeps money the law already protects) and Innovation (a records check turned into proof a patient can carry).

## Component 5: the design fixes (requirement 5)

- Reason rows: `content/haunted-directory/questions.json` (one question per signal) and `statuses.json` as answers (Yes, No, Not checked, Does not apply). The head reads "<question> <answer>" then the points. Record hashes move into a nested `details` "Show the record hashes".
- Build words: `signals.py` details "Unghost does not read state license records yet." and "This needs the insurer's whole directory, and the demo has six listings."; the build panel strips trailing parentheticals from task titles and drops an empty "Counterexample:" tail.
- "New here?" moves under the main button. After the check, at 1024 px and wider, the left column holds a sticky block with the tally and the field study's headline count.
- InfoDots: only on the glossary terms in `dot-places.ts` that are jargon, and on the first card.
- Tagline: "Checks therapist listings against federal records" (50 characters).
- Tooltip: `placeTip(triggerRect, tipWidth, viewportWidth)` clamps the left edge to [8, viewport - 8 - width] and sets the transform origin toward the trigger.
- Engine: `main.ts` no longer preloads Pyodide; the first press of "Check the directory" or "Check this NPI" starts it, with the progress sentence. The parity test presses the button first, as it already does.
- Motion: `button:active { transform: scale(0.97) }` with `--ease-out` over `--dur-press`; no transition when the press came from the keyboard (`:focus-visible:active` keeps the transform at none); `ghost-drift` runs once.

## Component 6: the opening order (requirement 8, revision 3)

`first-screen.json` gains `personal`, the recommended line from `personal-lines.md` (Senate Finance Committee secret shopper study, May 3, 2023: "Staff could only make appointments 18% of the time", recorded in `docs/sources/senate-finance-2023-secret-shopper.md`). `lead.who` names the scale: 23.1 million people picked a Marketplace plan for 2026 (CMS press release, Mar 27, 2026, the same URL as the first number). `landing.mjs` renders the personal line first in the lead block and moves the story under the New here? steps. The order is checked by `test/first-screen.test.ts` and the viewport by `e2e/first-screen.spec.ts` at three widths; on Windows fonts the button now ends at 634 px of 844 at 390 px, against 812 before, which leaves room for Linux metrics.

## Correctness properties

**P9.1 The field study summary names no one.** For any summary object holding counts and any strings, `summary_is_safe` accepts it only when it holds no run of 10 digits outside a 64-character hex string, no URL other than the given source URLs and no `@`. Validates: 09:1.4, 09:1.5

**P9.2 A cut provider file gives its complete objects only.** For any JSON array of objects and any cut point, `iter_json_array` of the prefix yields exactly the objects that end before the cut, in order, and never raises. Validates: 09:1.1

**P9.3 Robots and spacing hold.** For any robots.txt answer (status, rules) and any sequence of URLs on a fake clock and a fake transport, `Polite` fetches no URL the rules disallow, treats 401, 403, 5xx and an unreachable robots.txt as disallow all, and never sends two requests less than the interval apart. Validates: 09:1.3

**P9.4 The forwarder's deactivation answer is the file's.** For any sorted deactivation table and any valid NPI, the `x-unghost-deactivated-on` header is the NPI's date when the table holds it and `none` otherwise, and the body is the NPPES body byte for byte. Validates: 09:3.1, 09:3.2

**P9.5 The worksheet parser reads every row.** For any list of NPI and date rows written as a Deactivation File worksheet (shared or inline strings, an optional title row), the parser returns exactly those NPIs, sorted, each with its date in ISO form. Validates: 09:3.1

**P9.6 Reason rows are questions with answers.** For any result, each reason row's head text starts with the question of its signal followed by the answer of its status, and no record hash is visible until the nested disclosure is opened. Validates: 09:5.1

**P9.7 The letter cites the law and sends nothing.** For any result labelled GHOST or LIKELY_GHOST and any typed fields, the letter holds the two statute quotes and both routes with their URLs, holds every typed field as text, and building it calls no network function. Validates: 09:4.1, 09:4.2, 09:4.3

**P9.8 The reliance record's hash is its text's.** For any record, the shown SHA-256 equals the SHA-256 of the record text shown, and the same inputs give the same text. Validates: 09:4.4

**P9.9 A tooltip stays inside the viewport.** For any viewport width from 320 to 1920, tip width up to 320 and trigger position inside the viewport, `placeTip` gives a left edge at least 8 and a right edge at most the width minus 8. Validates: 09:5.7

## Not property tested

| Criterion | Why | Checked by |
|---|---|---|
| 09:1.2, 09:1.6, 09:1.7 | A run on live data; its counts are the finding | `docs/field-study.md`, the JSON summaries |
| 09:1.8, 09:3.4 | Decision records | `docs/decisions/0006-*.md`, `0007-*.md` |
| 09:2.1 to 09:2.5 | Fixed copy and layout | `e2e/first-screen.spec.ts`, `test/first-screen.test.ts`, `e2e/perf.spec.ts` (budget) |
| 09:3.3 | Browser flow | `e2e/real-npi.spec.ts` with the forwarder mocked |
| 09:5.2 to 09:5.5, 09:5.8, 09:5.9 | Copy, placement, counts and timing in a browser | Playwright specs named in tasks |
| 09:6.1 to 09:6.4 | Documents | the auditor agent and the task notes |
| 09:7.1 | Screenshots | `e2e/visual.spec.ts` and the Linux baselines |

## Cost

The forwarder at 1,024 MB and about 10 requests a day stays in the free tier. The field study runs on a laptop. No Bedrock call.

## Security and privacy

- No real NPI, name, address or phone in the repository, logs or build output: the summaries hold counts, the work folder is deleted, the forwarder logs counts only, and `pii_lint` runs on every commit.
- The letter is built and kept in the browser; it is never sent.
