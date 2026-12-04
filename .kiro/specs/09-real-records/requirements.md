# Requirements: 09 real records

## Revision history

| Revision | Date | Change |
|---|---|---|
| 3 | Dec 4, 2026 | Requirement 9: the reusable guarded function and the Kiro friction log, the owner's round 3 list. Requirement 8, the owner's opening order of Dec 4, 2026 (round 3): the personal line first, then the strongest figure, the scale and the action. The story moves under the button, because on Linux fonts the button at 390 px ended below the first viewport (ci run 47304387113). Approved on the same conditions as revision 1. |
| 2 | Dec 4, 2026 | 09:1.1: the sample's size per issuer is an argument, since the first run in North Carolina (3 files of 8 MB per issuer) found 10 listings; the published run uses 40 files of 1 MB. 09:5.8: the engine waits for a check on a phone or with Save-Data, as the judge's fix 7 asks; on wider screens it loads after the first screen, as before, because the parity, accessibility and state tests at 1440 px rest on that. |
| 1 | Dec 3, 2026 | First version, for the judge's round 2 review (`judge-unghost-r2.md`, outside the repository). Approved in advance by the user on Dec 3, 2026, on these conditions: no verdict, score, reason logic or ghost guide wording changes beyond the rewording the judge lists; the first-screen 200,000-byte budget holds; axe stays at zero violations; light stays the default theme for a first visit, also when the OS is dark; no real NPI, name, address or phone is ever written to the repository, logs or build output. |

## Introduction

A strict independent judge scored Unghost 3.4 of 5 on Dec 3, 2026. The reason given for the two weakest criteria, Impact (2.8) and Innovation (3.4), is the same: everything a judge sees runs on synthetic stand-ins, so nothing shows the check working on the world. This spec measures the check on real public records first, leads the page with what it measured and with the strongest official figure on the harm, lets a judge check a real listing from the page, closes the loop for a patient with a letter, and makes the design fixes the judge ranked.

Spec number 09 is the next free number (decision 0002 retired the first plan's numbers). It revises the page of spec 04 and the NPI forwarder of spec 08 without changing spec 02's checker.

## Glossary

- Field study: the counts-only run of requirement 1 on real public data.
- Hard ghost signal: a fired hard reason of spec 02 (`npi_deactivated`, `no_such_provider`, `specialty_mismatch`, `licence_expired`).
- Soft signal: a fired soft reason of spec 02.
- Cannot tell: a listing whose label is UNKNOWN, or whose check failed.
- Controls: the negative control (active NPIs from the NPPES API, each listing built from its own registry record) and the positive control (NPIs from the current NPPES Deactivation File).
- Checker: spec 02's `run_check`, unchanged.

## Requirement 1: The field study, counts only

User story: as a judge, I want to see what the check finds on a real insurer directory, so that the impact claim rests on a measurement and not on six made-up listings.

1. A script shall read the CMS Machine-Readable URL PUF for plan year 2026, take every issuer of one state, read each issuer's index file and a random sample of its provider files (the number per issuer and the bytes read from the start of each are arguments, published with the counts), keep the individual listings whose listed specialty is a mental health specialty by the checker's synonyms list, and sample up to 300 listings across issuers in turn.
2. Each sampled listing shall run through the checker, unchanged, against the live NPPES API and the current NPPES Monthly NPI Deactivation File, fetched at run time.
3. The script shall honour robots.txt for every host (an unreachable robots.txt means nothing is allowed), send one request at a time, wait at least 1 second between requests, and send the Unghost User-Agent.
4. The script shall write one JSON summary of counts, dates, the seed and the source versions of the MR-PUF and the Deactivation File (URL, fetched time, SHA-256, bytes), and shall refuse to write it when it holds a 10-digit number outside a SHA-256.
5. No NPI, provider name, address, phone, issuer id, issuer name or URL of a sampled page shall be committed, logged or printed. Raw downloads and the check store shall stay in a gitignored work folder that the script deletes at the end.
6. The same script shall run the controls: 100 active NPIs sampled from the NPPES API (expected: no ghost) and 100 NPIs sampled from the current Deactivation File (expected: 100 hard ghost signals).
7. `docs/field-study.md` shall publish the method, sample sizes, date, sources, every count with its cannot-tell share beside it, the limits, and the exact rerun commands. A count that differs from its expectation shall be reported and explained, and nothing shall be tuned to hide it.
8. A decision record shall state why the field study runs on real data and what it publishes.

## Requirement 2: The opening leads with one strong number

User story: as a first-time visitor, I want the first screen to tell me in one number why this matters and what I can do, so that I understand before I scroll.

1. The first screen shall open with the single strongest official figure on the harm, at display size, with its source and date in a visible citation.
2. One plain sentence shall say who it hurts and what this tool lets them do about it, followed by the personal line and the main action.
3. Just below, the first screen or the section after it shall show how many people face this each year (an official figure, cited), and the field study's headline count with its cannot-tell share, under the heading "Measured on real records". No claim of time or money saved shall appear unless a source supports it.
4. The README's first lines and the demo script's first 15 seconds shall use the same opening.
5. The first-screen budget (200,000 bytes compressed) shall hold.

## Requirement 3: A judge can check a real listing from the page

User story: as a judge, I want to type a real NPI and see the real federal answer, including the deactivation list, so that the product works on the world while I watch.

1. The NPI forwarder shall also answer whether the current NPPES Deactivation File lists the NPI, with the file's name, date and SHA-256, in response headers, leaving the NPPES body unchanged.
2. The forwarder shall read the Deactivation File from CMS into memory only; it shall write no NPI to storage or logs.
3. The page's "Check a real NPI" box shall show the deactivation answer as a cited line beside the check's card, and shall start the checker itself when it is not loaded yet.
4. A decision record shall reverse the earlier "the page refuses real NPIs" choice for this box, citing this approval.

## Requirement 4: What you can do, as a letter

User story: as a patient whose listing looks like a ghost, I want a letter I can send to my plan and a route to my state regulator, so that I can act on the result.

1. For a listing whose label is GHOST or LIKELY_GHOST, the page shall offer a letter, filled in the browser from the result and from fields the visitor types, that cites 42 U.S.C. 300gg-115(a)(2)(A) (the 90-day verification duty) and 300gg-115(b) (in-network cost-sharing for a patient who relied on a wrong directory), quoted from the official text.
2. The letter shall name the state insurance regulator route (HealthCare.gov's consumer help page) and the federal No Surprises Help Desk (1-800-985-3059), each with its URL.
3. The letter shall never be sent anywhere by the page; the visitor copies or downloads it. Nothing typed into it shall be stored.
4. The letter shall end with a reliance record: the listing as the visitor typed it, the check date and time, the label and the fired reasons, and the SHA-256 of that record computed in the browser, so the visitor can later show what the directory said when they relied on it (the condition of 300gg-115(b)(2)(A)).

## Requirement 5: The judge's design fixes

User story: as a first-time visitor, I want the page to read plainly and feel finished, so that I trust it.

1. Each reason row shall read as a question with an answer, for example "Was the NPI deactivated? No.", and the record hashes shall sit behind a nested disclosure.
2. No user-facing text shall name a spec, a task or a build-plan note ("spec 02", "spec 05", "Needed for Dec", "if time runs out", an empty "Counterexample:" tail); the two signal details that do shall be reworded as the judge lists, and "license" shall be the one spelling in visible text.
3. "New here?" shall sit directly under or above the main button on the first screen.
4. On desktop, after the check, the left column shall hold something useful while the cards scroll.
5. "i" buttons shall sit only on jargon terms and on the first card.
6. The tagline shall say what the product does, in 60 characters or fewer, with no question mark.
7. An open tooltip shall stay inside the viewport with an 8 px margin at 390 px.
8. On a phone (600 px wide or less) or with Save-Data on, the engine (Pyodide) shall load only when a check is wanted (a press of Check the directory, or reaching a control that checks), while the parity test stays green.
9. Buttons shall give press feedback (scale 0.97, ease-out), keyboard actions shall not animate, and ghost cards shall drift once, then rest.

## Requirement 6: Everything a judge reads is current

1. Every number in the README, the write-up and the demo script shall be refreshed to the final commit.
2. Open issues #14 and #15 shall be closed or explained.
3. The repository's About website shall be https://usv240.github.io/unghost/.
4. The cloud session's review shall be saved, and its findings on README clarity and on claims without a cited source fixed.

## Requirement 7: Checked at every size

1. Every changed state shall be checked at 390, 768 and 1440 px in light and dark, and the Linux visual baselines shall be regenerated through the `visual-baselines-linux` job.

## Requirement 8: The opening order (revision 3)

1. The first screen shall open with the owner's recommended line for Unghost from `submission/personal-lines.md`, word for word, followed by the lead figure at display size with its citation, then one sentence on the scale of who it helps with its official source, then the h1 and Check the directory.
2. At 390, 768 and 1440 px the personal line, the lead figure, the h1 and the whole Check the directory button shall sit inside the first viewport; the story (one opening, three calls, one close) shall follow the New here? steps.

## Requirement 9: For AWS and Kiro builders (revision 3)

1. `templates/guarded-function/` shall hold a template with a role that writes only its own logs, reserved concurrency, CORS to one origin, 1-day logs and a monthly budget alert, and a handler with a body cap checked before parsing and a per-client and per-instance rate limit that keys clients by a salted hash of the IP and logs no body.
2. The handler's guards shall have example tests that need no network, run in CI.
3. `powers/guarded-function/` shall walk an agent through copying, testing and deploying the template, asking before it deploys.
4. `docs/kiro-feedback.md` shall list each Kiro rough edge this project recorded, with steps, the exact message, the version, a severity and a suggested fix.
5. The README shall carry "Use this in your own AWS project", "What runs live today, what is a labelled example, what comes next", the field study as a held-out evaluation with its rerun commands, and "Safety, law and privacy".
