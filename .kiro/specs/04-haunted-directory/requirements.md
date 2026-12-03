# Requirements Document

Spec 04, haunted-directory.

## Revision history

| Revision | Date | Change | Status |
|---|---|---|---|
| 1 | Nov 26, 2026 | First draft. One static page in `apps/web` that runs the spec 02 check in the browser on the six synthetic demo listings of `fixtures/check-demo/`, in replay mode, plus one pasted listing. Source record `docs/sources/senate-finance-2023-secret-shopper.md` written for the two first-screen figures | Superseded by revision 2 |
| 2 | Nov 26, 2026 | The 11 open questions of revision 1 closed (GitHub Pages only, a Pyodide spike first with shims and a build-time fallback, a spec 02 change for candidate replies and a structured deactivation date, measured budgets, a design inspector hook only if it fires, haunter viewports, no opening line, Medicare Advantage and the hearing date, refusal of real NPIs, in-memory evidence lines last). Added: no check before "Check the directory", the tombstone epitaph, the "How this was built" panel, no third-party request, the copy-rules hook pointed at `apps/web/` | Approved Nov 26, 2026 by the user. Superseded by revision 3 |
| 3 | Nov 26, 2026 | The three open questions of revision 2 closed and the six design open questions answered. A third origin for an evidence hash, a file built in the browser from a replay set file, shown with its source file's SHA-256 and found from the structured result (04:2.8, 04:2.9 changed; 04:2.13, 04:2.14 added). The repository URL is one value in the `apps/web` build config, and the deploy fails without it (04:19.13, 04:19.14 changed; 04:19.15, 04:19.16 added). The engine payload budget is 15 MB, the `ssl` shim is tried first, and only a decision record with the measured number raises it (04:1.12, 04:16.5 changed; 04:16.8 to 04:16.10 added). Paste stays unavailable under the build-time fallback (04:1.16) and the 200 percent zoom check stays at 1280 px (04:14.9), both unchanged | Approved Nov 26, 2026 by the user. Superseded by revision 4 |
| 4 | Nov 26, 2026 | From the user's answers to the questions of tasks revision 1. A local build reads the committed (HEAD) copy of `.kiro/EVIDENCE.md` and of each spec file, prints a warning naming each file whose working copy differs, and only the CI build fails on a difference (04:19.7 changed). Every text a visitor can read comes from an entry under `content/` or from a value of the result, and a test proves it; the copy lint scope stays as it is, with no `.ts` file (04:7.11 added, 04:7.9 and 04:7.10 unchanged) | Approved Nov 26, 2026 by the user. Superseded by revision 5 |
| 5 | Nov 26, 2026 | From the user's decision 2 of Nov 26, 2026: 04:2.6 names the two other `source` values spec 02 emits, `state-licence` and `directory`, with the words already in `content/haunted-directory/sources.json` (04:2.6 changed) | Approved Nov 26, 2026 by the user |
| 6 | Dec 1, 2026 | From the user's design review of task 6 (design revision 9): the exact spec 02 label value shows only in the Technical view (04:2.1 changed), and in the Simple view a state that the address already holds is not shown again on its own (04:4.1 changed). No criterion retired | Approved Dec 1, 2026 by the user (design review of task 6) |
| 7 | Dec 2, 2026 | From the user's design review round 2 (task 13, design revision 10). The payoff line once every demo check has finished (04:8.14) and its one announcement (04:14.11). "What is stitched together" as four stitched panels, each with what it is, what it adds to a verdict and a "Real" or "Synthetic stand-in" badge, and one closing line (04:11.1, 04:11.2 changed; 04:11.6, 04:11.7 added). "How this was built" as a story: two display figures with one sentence each, the file breakdown in a closed details element, tidy evidence rows (04:19.5, 04:19.13 changed; 04:19.17 added). Equal section rhythm (04:14.12) and the first screen kept in view beside the directory on wide screens when it fits (04:9.10). No criterion retired | Approved in advance by the user, Dec 2, 2026, on four conditions: no verdict, score, reason text or ghost guide wording changes; the first screen stays within the 200,000-byte budget; axe stays at zero violations; no new network request beyond the page's own files |
| 8 | Dec 3, 2026 | From the user's round 3 review for first-time visitors and judges (task 15, design revision 11). An Info_Button, one shared toggletip component, after every term, label, verdict name, figure, badge, section heading and control a newcomer might not know, each with a short text from `content/glossary.json` (requirement 21; 04:9.8 changed to it). A "New here?" strip of three steps above "Check the directory", which can be closed, stays closed for the browser session and moves nothing when it closes (requirement 22; 04:12.6 and 04:15.6 changed for its one session value). Established usability principles, each tied to a test in the design (requirement 23). No criterion retired | Approved in advance by the user, Dec 3, 2026, on the four conditions of revision 7: no verdict, score, reason or legal wording changes; byte budgets kept; axe at zero violations; no new network request |
| 9 | Dec 3, 2026 | From the user's design review round 3 of Dec 3, 2026 (task 16, design revision 12; the prompt numbered it task 15, requirements revision 8, design revision 11 and requirements 21 and 22, which the Info_Button run had already used, so each takes the next free number). The first screen opens on the person who stops calling, then names Unghost, then the plain statement, the button and one sentence that the check runs in the browser (04:9.1, 04:9.2, 04:9.10 changed; 04:9.11, 04:9.12 added). Light on every first visit (04:12.10 added). A legend of the four labels and the score's range, "Ghost Score {score} of 100" and a next step on ghost cards (04:4.18 to 04:4.20 added). One note that the demo listings are made up (04:8.15 added). The report shown in the card (04:10.1, 04:10.2, 04:10.8, 04:10.9, written as a pending change under requirement 10 until task 16.7 is built, because the report tests read the page's words from those criteria). A form of the eight fields for the pasted listing (04:6.11 added). The axe check at 390, 768 and 1440 px (04:15.1 changed). A real listing (requirement 24) and the close (requirement 25). No criterion retired | Approved in advance by the user, Dec 3, 2026, on six conditions: no verdict, score, label, reason text, report or legal wording changes (the report text stays byte for byte the same); the first screen within 200,000 bytes; axe at zero violations in every state, both themes and at 390, 768 and 1440 px; no new network request; the copy rules; synthetic data only |
| 10 | Dec 3, 2026 | From the user's decision of Dec 3, 2026 (`docs/decisions/0004-first-screen-split.md`): the 200,000-byte first screen stays, and the page is split in two. The first screen is `index.html`, `styles.css`, `main.js` and the font; the directory's code, the paste form, "Check a real listing", "What is stitched together", "How this was built", the report panel and the close load after first paint from the page's own `later.js`, `later.css` and `later.html`, under headings `index.html` already holds, moving nothing in the first viewport (04:16.11 added). "Check a real listing" and the close are filled by that second part (04:24.1, 04:25.1 changed). The "New here?" strip moves after the citation, so "Check the directory" fits the first viewport at 390 by 844 px (04:22.1 changed, task 16.3). The report panel pending since revision 9 is written into 04:10.1, 04:10.2, 04:10.8 and 04:10.9, with its parts in 04:10.13 (task 16.7). The command line report reads `page.json` too (04:24.6 changed, task 16.11). No criterion retired | Approved by the user, Dec 3, 2026. The six conditions of revision 9 hold, with condition 2 changed by the decision: the first screen within 200,000 bytes, no font subset, and the second part of 04:16.11 allowed; "no new network request" means no request beyond the page's own built files |
| 11 | Dec 3, 2026 | From two bugs the user found on the live page, Dec 3, 2026 (task 17). The report printed each listing field as a JSON object (for example `{"raw":null,"reason":"MISSING","value":null}`): each field now prints its raw value in plain words, a missing one as "not listed" (04:10.14 added), and the byte-for-byte test covers a pasted listing with missing fields too (04:24.7 changed). A hard finding showed "Found" and "0 points" beside "Ghost Score 90 of 100": its row now says, from the spec 02 scoring rule, why the score is 90 (04:2.15 added). No criterion retired | Asked for by the user, Dec 3, 2026, on one condition: no verdict, score or reason text of spec 02 changes |
| 12 | Dec 3, 2026 | From the user's fix asked for in Kiro CLI, Dec 3, 2026 (task 18): the live page logged a 404 for `/favicon.ico`. Every built HTML page carries an icon drawn inline as a `data:` URI in its own colours, so the browser requests no icon file, and the policy allows `data:` for images only (04:13.6 added). A test fails on any console error, uncaught page error, response of status 400 or more, or request for `/favicon.ico` (04:15.8 added). No criterion retired | Asked for by the user, Dec 3, 2026, on the rules of every earlier run: byte budgets kept and no request beyond the page's own built files |

Numbering rule, as in spec 02: a criterion number is never reused. A retired criterion keeps its number with the reason it was retired.

## Introduction

The Haunted Directory is one static web page. It shows the six synthetic demo listings of spec 02 (`fixtures/check-demo/`) as directory cards and runs the real spec 02 check on each of them in the visitor's browser. The check is the Python package `unghost.check`, run by Pyodide (Python compiled to WebAssembly) in replay mode (02:13.1 to 02:13.23): every reply from the federal provider registry (NPPES) comes from a recorded synthetic file, the check time is the replay manifest's `as_of` (Nov 20, 2026), and the taxonomy classes are the synthetic `SYN` codes. No NUCC data is loaded or shipped.

The page opens as an ordinary directory: six solid cards, none checked. One button, "Check the directory", checks them in order. As each verdict lands, a ghost card turns translucent, a card whose NPI was deactivated becomes a tombstone whose epitaph is built from the cited record, and a card whose records match stays solid (requirement 4 and 8).

The page has no server, no account, no API key and no network traffic other than loading its own static files, fonts and Pyodide included. A visitor can also paste one listing in the spec 02 listing form (02:1.1). A pasted listing whose NPI, or whose name search, has no recorded reply gets the label `UNKNOWN` with a plain reason. A pasted NPI that starts with 1 or 2 is refused before any check (04:6.10). The page never guesses an NPI from a name (product.md, "NPIs are never guessed from names").

Who it is for: a person checking whether a therapist in their insurer's directory is real before they start calling, and a judge with three to five minutes (product.md, "The two visitors"). The page is a demonstration on synthetic data. It shows how a check works and what it proves; it does not check real listings. A "How this was built" panel shows, from the repository's own files, how the build went (requirement 19).

What the page claims and what it does not. Labels are spec 02's labels, exactly: `GHOST`, `LIKELY_GHOST`, `RECORDS_MATCH` and `UNKNOWN`. `RECORDS_MATCH` means the records agree with the listing; it never means the listing was confirmed by anyone (decision 0003). A records-only result is a lower bound on ghosts.

Two phases. Two criteria groups depend on the spec 02 change (glossary): picking a candidate (requirement 5) and the tombstone date (requirement 4). Until the spec 02 change lands, picking a candidate shows the refusal of 04:5.4 and the tombstone shows no date (04:4.12). After it lands, picking shows a resolved check (04:5.8) and the tombstone shows the date (04:4.13). Both phases have their own criteria, so each is testable when it applies.

Inputs read for revision 1: every steering file; decisions 0001, 0002 and 0003; `docs/methodology.md`; `README.md`; `.kiro/agents/haunter.md`; the hooks in `.kiro/hooks/`; `scripts/kiro/evidence.py`; spec 02's requirements, design and tasks (requirement 13, "Replay mode and the demo set", "Demo listings and expected outcomes", task 11); the demo set under `fixtures/check-demo/`; and the import lines of every module under `services/pipeline/src/unghost/`. Added for revision 2: `.kiro/EVIDENCE.md` (its row format and kinds), `scripts/kiro/copy_lint.py`, `scripts/kiro/pii_lint.py`, `.kiro/hooks/copy-rules.json`, the "Revision history" tables of every spec document, `.gitignore`, and `git remote -v` (no remote). Added for revision 3: the JSON result of the `ghost-deactivated` demo command run with `--json` on Nov 26, 2026, the files its `--out` folder held, and the line of `unghost.cli.main` that sets the Deactivation File's source URL (`file:` plus the file name given to `--deactivation-file`).

Facts from that result this spec relies on (04:2.13). The `npi_deactivated` and `no_such_provider` reasons cite the key `sources/nppes/deactivation/version=f0b2f19d30e3f091eb343831d8307bedc0ce518cb5b095b0b0851f04b344ccd1/index.json` with SHA-256 `b2ac22a6c41a193a2f7e90fd0292ed604773f891f414152dcef2c7b9be4cfd7f`, a file the check builds from the Deactivation File and that no fixture holds. The `version=` segment equals the SHA-256 of `fixtures/check-demo/deactivation-synthetic.zip`, and the result's `source_versions` has an entry with that `sha256` and the `url` `file:deactivation-synthetic.zip`. The `listing_stale` reason cites `checks/6695e6a0b6877af2/listing.json`, the stored listing, whose bytes are the canonical JSON of the normalized listing and differ from the fixture listing file. The `npi_deactivated` reason also cites the recorded empty reply, whose SHA-256 equals `fixtures/check-demo/replies/reply-empty-synthetic.json`.

Facts from the demo set this spec relies on, as committed on Nov 26, 2026 (before the spec 02 change):

| Demo listing | NPI | Recorded reply | Spec 02 result (design, "Demo listings") |
|---|---|---|---|
| `ghost-deactivated` | 3000000018 | empty, and in the Deactivation File as `03/14/2025` | 90, `GHOST`, `npi_deactivated` fired |
| `ghost-no-such-provider` | 3000000026 | empty, in no file | 90, `GHOST`, `no_such_provider` fired |
| `ghost-specialty-mismatch` | 3000000034 | active, code `SYNNM0001X` | 90, `GHOST`, `specialty_mismatch` fired |
| `likely-ghost` | 3000000042 | active, other address and phone, old record | 60, `LIKELY_GHOST` |
| `records-match` | 3000000059 | active, matching | 0, `RECORDS_MATCH` |
| `unknown-two-candidates` | none | one name search with 2 active records, 3000000067 and 3000000075 | 0, `UNKNOWN`, resolution `ambiguous`, both candidates listed |

The replay manifest records 6 request URLs: lookups by number for 3000000018, 3000000026, 3000000034, 3000000042 and 3000000059, and one name search (`first_name=jordan&last_name=synthetic&state=OR`). It records no lookup by number for the two candidates 3000000067 and 3000000075. So with the demo set as committed, picking either candidate gives `UNKNOWN` by 04:5.4. The spec 02 change adds both lookups (decision 3 of revision 2).

Citation forms follow `testing.md`: criterion `04:3.2` is requirement 3, criterion 2 of this spec. Spec 02 criteria are cited as `02:x.y`.

## Glossary

Plain word first, the technical term second, as `copy.md` asks.

- **Haunted_Directory**: the page this spec builds, a static web app under `apps/web/`, hosted on GitHub Pages.
- **Check_Engine**: the in-browser checker: Pyodide (Python in the browser, compiled to WebAssembly) running the `unghost` package from `services/pipeline` in replay mode, with the replay set.
- **Ghost_Guide**: the small ghost on the page that names the one next step for the current state, in a speech line.
- **Report_Builder**: the part of the page that writes the plain-text report of 04:10 in the browser.
- **Paste_Reader**: the part of the page that reads a pasted listing and validates it before the Check_Engine sees it.
- **Listing_Card**: one directory card on the page, showing one listing and its verdict.
- **Reason_Panel**: the expanded view of a Listing_Card that lists every reason of its result.
- **Build_Panel**: the section "How this was built" of requirement 19, filled at build time from repository files.
- **Web_Build**: the build of `apps/web` into static files, and the GitHub Actions workflow that builds, tests and deploys them.
- **Design_Inspector_Hook**: the Kiro agent hook `.kiro/hooks/design-inspector.kiro.hook` with the `userTriggered` trigger of requirement 18, which exists only in branch A of 04:18.9.
- **Design_Inspector_Run**: one design review run of the haunter agent under requirement 18, started by the Design_Inspector_Hook (branch A) or by hand with the documented command (branch B).
- **firing attempt**: the one attempt of 04:18.9 to fire the Design_Inspector_Hook by hand in this Kiro install and see it run.
- **spike**: the first task of spec 04: load the replay check path in Pyodide, try the shims of 04:1.9, and measure the engine payload and the check times. Its result and measurements are recorded in the spec 04 design.
- **build-time fallback**: the mode of 04:1.14, used only if the spike fails and a decision record says so, in which the real CLI computes every verdict when the page is built.
- **spec 02 change**: spec 02 requirements revision 8 and design revision 7, which add two recorded lookups by number (3000000067 and 3000000075) to the demo set and a structured deactivation date to the `npi_deactivated` reason. It is written and approved before any code, built test first, and its demo files are regenerated once.
- **deactivated_on**: placeholder name, used in this spec, for the structured deactivation date (ISO 8601, `YYYY-MM-DD`) the spec 02 change adds to the `npi_deactivated` reason. Spec 02 requirements revision 8 fixes the real name; this spec follows it.
- **epitaph**: the text on a tombstone card, built only from fixed words and the cited record (04:4.12, 04:4.13).
- **listing**: one provider at one address in one directory, as product.md defines it; here, an object in the spec 02 listing form (02:1.1).
- **ghost**: a listing the records show to be wrong (product.md). Never "fake" or "fraud".
- **issuer**: the insurance company, as product.md defines it.
- **verdict**: the label and score of one spec 02 result (02:8), with its reasons.
- **reason**: one entry of the result's `reasons[]` (02:9.1): `signal`, `status`, `points`, `source`, `source_record_ref` and `detail`.
- **demo listing**: one of the six listings under `fixtures/check-demo/listings/`, with its command in `fixtures/check-demo/demo-synthetic.json` (the demo manifest).
- **demo command**: the command the demo manifest gives for a demo listing (02:13.19).
- **replay set**: the files the Check_Engine reads in replay mode, copied unchanged from `fixtures/check-demo/`: the replay manifest `replay-synthetic.json`, the recorded replies it names (five before the spec 02 change, seven after), `taxonomy-classes-synthetic.csv` and `deactivation-synthetic.zip`.
- **recorded request**: a request URL listed in the replay manifest (02:13.1).
- **pasted listing**: a listing the visitor pastes into the page as JSON text.
- **candidate**: one entry of `resolution.candidates` in a result whose resolution status is `ambiguous`, with `npi` and `name` (02:5.6).
- **evidence hash**: the SHA-256 in a reason's `source_record_ref` entry (02:9.2), the hash of the exact stored bytes the reason was based on. In the browser those bytes are a file of the replay set, the stored listing, or a built file. (Changed in revision 3: the built file is added.)
- **stored listing**: the canonical JSON of the normalized listing that the spec 02 Check_Coordinator stores at `checks/<check_id>/listing.json` for each check. (Added in revision 3.)
- **built file**: a file the Check_Engine builds in the browser from a replay set file while it checks, and cites as evidence. With the demo set as committed there is one: the Deactivation File index at `sources/nppes/deactivation/version=<sha>/index.json`, built from `deactivation-synthetic.zip`. (Added in revision 3.)
- **source file**: for a built file, the replay set file it was built from, found by 04:2.13. (Added in revision 3.)
- **build config**: the one configuration file of the Web_Build under `apps/web/`, named in the spec 04 design, which holds the repository URL of 04:19.16. (Added in revision 3.)
- **evidence chain**: the append-only, hash-linked product record (data-rules.md). The Check_Engine writes one in memory for each check, as the spec 02 code does, and the page discards it; it is never the product evidence chain in S3.
- **Kiro evidence log**: `.kiro/EVIDENCE.md`, written only by hooks through `scripts/kiro/evidence.py`. Each entry is one table row `| timestamp (UTC) | kind | reference | one sentence |`, with kind one of `spec`, `property`, `hook`, `crew`, `pbt-failure`, `surface` and `task`.
- **spec revision row**: one row of the table under the heading "Revision history" in a `.kiro/specs/*/requirements.md`, `design.md` or `tasks.md` file, whose first cell is a whole number.
- **UI date form**: a date written as "Nov 7, 2026" (copy.md): fixed English month abbreviation, day without a leading zero, comma, year.
- **world number**: a number on the page that describes the world outside the check, such as a rate, a count of calls, plans, states, listings or people, an amount of money, or a legal time limit. Scores, points, NPIs, dates of a listing or record, counts of reasons or candidates, byte sizes, version numbers and the Build_Panel counts of requirement 19 (which count lines in repository files) are check output, build facts or identifiers, not world numbers.
- **first screen**: what a visitor sees at the top of the page, without scrolling, at the viewport widths of 04:14.10.
- **own origin**: the scheme, host and port the page was loaded from.
- **third-party origin**: any origin other than the own origin.
- **engine payload**: every file fetched to make the Check_Engine ready: the Pyodide runtime, the Python standard library, the wheels and Pyodide packages it installs and the replay set.
- **engine state**: one of `loading`, `ready`, `checking` and `failed`.
- **page state**: one of the states listed in 04:8.1.
- **live region**: an element that screen readers announce when its text changes (`aria-live`).
- **Info_Button**: the small "i" button of requirement 21, after a term, label or control, that opens a short popover with the term's `tip` from `content/glossary.json`; the toggletip pattern. It replaces the InfoDot of revision 2. (Added in revision 8.)
- **Newcomer_Strip**: the "New here?" region of requirement 22 on the first screen. (Added in revision 8.)

## Requirements

### Requirement 1: Run the spec 02 check in the browser

**User Story:** As a judge, I want the page to run the same check the command line runs, so that what I see is the product, not a recording of it.

#### Acceptance criteria

1. THE Check_Engine SHALL run the `unghost` package built from `services/pipeline/src/unghost/` at the commit the page was built from, with no change to its Python source for the browser.
2. THE Check_Engine SHALL run each check through the same entry point a demo command uses, `unghost.cli.main.main`, with the arguments `--listing`, `--replay`, `--out` and `--json`, plus `--deactivation-file` exactly when 04:1.3 or 04:1.4 calls for it.
3. WHEN the Check_Engine checks a demo listing, THE Check_Engine SHALL pass the arguments of that listing's demo command, with only the paths changed to the in-browser copies of the same files and `--json` added.
4. WHEN the Check_Engine checks a pasted listing, THE Check_Engine SHALL pass `--deactivation-file` with the replay set's `deactivation-synthetic.zip`, so that "NPI deactivated" and "no such provider" can be checked for a recorded empty reply.
5. THE Check_Engine SHALL use for each check a new, empty, in-memory directory as `--out`, and SHALL discard it when the result has been read.
6. WHEN the Check_Engine starts, THE Check_Engine SHALL compare the SHA-256 of every replay set file with the value the replay manifest records for it (`requests[].sha256`, `classes.sha256`) and with the SHA-256 of the same file in `fixtures/check-demo/` recorded by the Web_Build, and IF any differs, THEN THE Check_Engine SHALL enter the engine state `failed` with the file named.
7. THE Check_Engine SHALL run on a Pyodide release whose Python version satisfies `requires-python` in `services/pipeline/pyproject.toml` (currently `>=3.12,<3.13`), pinned to one exact version in the Web_Build lockfile.
8. THE Check_Engine SHALL install only the Python packages the replay check path imports, each pinned to an exact version with its SHA-256 in a lockfile, and SHALL NOT install `boto3`, `botocore` or `pyarrow`.
9. IF a module that the replay check path imports cannot be imported under Pyodide, or a function it calls is missing in Pyodide's in-memory file system (for example `os.link`, used by `LocalBlobStore.put_if_absent`), THEN THE Web_Build SHALL provide it through an import shim that is listed by module and function name in the spec 04 design, and THE parity test of requirement 3 SHALL pass with every shim in place. (Changed in revision 2: missing functions such as `os.link` are shimmed too, so the check stays on the demo command path of 04:1.2.)
10. THE Check_Engine SHALL run in a Web Worker, so that the page's controls keep responding to input while a check runs.
11. THE Check_Engine SHALL load `ssl` and `urllib3` as Pyodide packages, because `unghost.common.http_safe` imports them at module level on the replay check path. (Added in revision 2.)
12. IF the engine payload measured in the spike with `ssl` loaded as a Pyodide package exceeds 15 MB transferred with compression, THEN THE Web_Build SHALL replace the `ssl` package with an import shim listed in the spec 04 design and SHALL measure the engine payload again before any change to the budget of 04:16.5, and SHALL keep loading `ssl` as a Pyodide package otherwise. (Added in revision 2. Changed in revision 3: the threshold is 15 MB, and the shim is tried before the budget can be raised by 04:16.8.)
13. THE spec 04 design SHALL record the result of the spike: whether the replay check runs through `unghost.cli.main.main` under Pyodide, the shims it needed, the engine payload size transferred with compression, the time to engine `ready` and the time of each demo check. (Added in revision 2.)
14. IF the spike shows that the replay check cannot run through `unghost.cli.main.main` under Pyodide even with the shims of 04:1.9, and a decision record in `docs/decisions/` records that result, THEN THE Web_Build SHALL compute every result the page shows (the six demo checks and each candidate pick of requirement 5) by running the real CLI at build time on the same commands, and SHALL ship those results as static files in place of the Check_Engine. (Added in revision 2.)
15. WHILE the page shows results from the build-time fallback, THE Haunted_Directory SHALL label each result "Computed at build time by the same engine", and SHALL show no text, progress sentence or control that says a check runs in the browser. (Added in revision 2.)
16. WHILE the page shows results from the build-time fallback, THE Haunted_Directory SHALL show the controls of 04:6.1 as unavailable with the sentence "Checking a pasted listing needs the checker in your browser. This build computed its results ahead of time, so it cannot check a new listing." (Added in revision 2.)
17. WHILE the page shows results from the build-time fallback, THE parity test of requirement 3 SHALL compare each shipped result with a fresh run of the same command, byte for byte in canonical JSON (RFC 8785). (Added in revision 2.)

### Requirement 2: Show the verdict and its reasons

**User Story:** As a patient, I want to see what the check found, why, and from which public record, in plain words, so that I can trust the result or check it myself.

#### Acceptance criteria

1. WHEN a check returns a result, THE Listing_Card SHALL show the result's `label` as a plain label ("Ghost", "Likely ghost", "Records match" or "Unknown"), and WHERE the Technical view is on, THE Listing_Card SHALL also show the exact spec 02 value (`GHOST`, `LIKELY_GHOST`, `RECORDS_MATCH` or `UNKNOWN`) beside it. (Changed in revision 6: the exact value was shown in both views.)
2. WHEN a check returns a result, THE Listing_Card SHALL show the result's `score` as "Ghost Score {score}" with the score as an integer from 0 to 100.
3. THE Haunted_Directory SHALL take the label, score and every reason shown from the result the Check_Engine returned, and SHALL compute no label, score or reason itself.
4. WHEN the Reason_Panel of a result is open, THE Reason_Panel SHALL list every reason of the result, in the result's order, 10 for every spec 02 result.
5. FOR EACH reason, THE Reason_Panel SHALL show a plain name for its `signal` (for example "The NPI was deactivated" for `npi_deactivated`), the status in words ("Found" for `fired`, "Clear" for `clear`, "Not checked" for `not_checked`, "Does not apply" for `not_applicable`), the points it added, and its `detail` sentence as spec 02 wrote it.
6. FOR EACH reason, THE Reason_Panel SHALL show its public source in plain words with the technical name second: "the federal provider registry (NPPES API)" for `nppes-api`, "the federal list of deactivated NPIs (NPPES Deactivation File)" for `nppes-deactivation`, "the taxonomy classes (synthetic codes in place of the NUCC code set)" for `nucc-taxonomy`, "the listing as shown" for `listing`, "the state license records (state licensing board files)" for `state-licence`, and "the insurer's whole directory (every listing in the issuer's directory file)" for `directory`. (Changed in revision 5: `state-licence` and `directory` are added.)
7. FOR EACH reason that cites a record, THE Reason_Panel SHALL show the date of the source version it cites in the UI date form, and FOR EACH reason that cites no record, THE Reason_Panel SHALL say in words that no record was used and why, taken from the reason's `detail`.
8. FOR EACH entry of a reason's `source_record_ref`, THE Reason_Panel SHALL show the evidence hash, with the full 64 hexadecimal characters in the text available to assistive technology and to copy, and its origin by the case 04:2.13 finds: the name of the replay set file for a replay set file, "the listing as shown" for the stored listing, or "built in your browser from {file}" for a built file, with {file} the name of its source file and, beside it, the full SHA-256 of that source file. (Changed in revision 3: the built file case is added.)
9. FOR EACH evidence hash a demo listing's result shows, THE Haunted_Directory SHALL show only a SHA-256 that is one of these, so that a visitor can recompute every hash from the repository: the SHA-256 of a file in `fixtures/check-demo/`, the SHA-256 of the stored listing, or the SHA-256 of a built file shown together with the SHA-256 of its source file, which equals the SHA-256 of that file in `fixtures/check-demo/`. (Changed in revision 3: the built file case is added.)
10. WHEN a result carries `notes`, THE Reason_Panel SHALL show every note, including the replay note of 02:13.8 ("These NPPES replies are recorded synthetic data, checked as of Nov 20, 2026; no network was used.").
11. THE Haunted_Directory SHALL show the signal names, status words and source names of 04:2.5 and 04:2.6 from copy files under `content/`, one entry per `signal`, `status` and `source` value spec 02 defines.
12. WHERE the Technical view of design-system.md ("Simple and Technical") is on, THE Reason_Panel SHALL also show each reason's `signal`, `status` and `source` values, the `source_record_ref` keys, and the result's `versions` and `source_versions`.
13. THE Haunted_Directory SHALL find the case of each `source_record_ref` entry from the structured result and the SHA-256 values the Web_Build recorded for the replay set (04:1.6), parsing no `detail` sentence, in this order: (Added in revision 3.)
    - a replay set file, WHEN the entry's `sha256` equals the recorded SHA-256 of a replay set file;
    - the stored listing, WHEN the entry's `key` is `checks/{check_id}/listing.json` with {check_id} the result's `check_id`;
    - a built file, WHEN the entry's `key` has the form `sources/nppes/deactivation/version={sha}/index.json` with {sha} 64 lowercase hexadecimal characters, the result's `source_versions` holds an entry whose `sha256` is {sha} and whose `url` is `file:{file}`, and {file} names a replay set file whose recorded SHA-256 is {sha}; {file} is then the built file's source file.
14. IF a `source_record_ref` entry fits none of the cases of 04:2.13, THEN THE Reason_Panel SHALL show its evidence hash with the sentence "This page cannot name the file this hash came from." and SHALL name no file for it. (Added in revision 3.)
15. FOR EACH reason with `kind` `hard` and status `fired`, THE Reason_Panel SHALL show after its points the scoring rule of 02:8.2 in plain words: that this finding on its own makes the listing a ghost, that a ghost scores 90, that the points of the other reasons found raise the score only when they add up to more than 90, up to 100, and the result's `score` as the score this listing has. The sentence SHALL be filled with the result's `score` only, so the page computes no score (04:2.3), and the reason's points, status words and `detail` stay as 04:2.5 shows them. (Added in revision 11, task 17.2.)

### Requirement 3: Same answer as the command line

**User Story:** As a judge, I want proof that the page and `unghost check` agree on every demo listing, so that the page cannot drift into a different product.

#### Acceptance criteria

1. FOR EACH of the six demo listings, THE parity test SHALL run the demo command with `--json` added and SHALL run the same listing in the built Haunted_Directory in a headless browser, and SHALL pass only WHEN the two results are byte-identical in canonical JSON (RFC 8785).
2. FOR EACH of the six demo listings, THE parity test SHALL also assert that the label, the score and, for every reason, the `signal`, `status`, `points`, `source`, `detail` and every evidence hash shown on the page equal those of the command line result.
3. FOR EACH of the six demo listings, THE parity test SHALL assert that the label and score equal `expected_label` and `expected_score` in the demo manifest.
4. THE parity test SHALL run in CI on every push and pull request, against the files the Web_Build produced, with every request to an origin other than the own origin failing the test.
5. IF the parity test fails, THEN THE Web_Build SHALL fail and SHALL NOT deploy.
6. FOR EACH candidate of the `unknown-two-candidates` demo listing, THE parity test SHALL run the CLI on that listing with `npi` set to the candidate's NPI, run the same pick in the built Haunted_Directory, and pass only WHEN the two results are byte-identical in canonical JSON, before and after the spec 02 change. (Added in revision 2.)

### Requirement 4: Directory cards that show the verdict without hiding it

**User Story:** As a patient, I want each card to look like what the records say about it, so that I can scan the directory and see which listings to doubt.

#### Acceptance criteria

1. THE Haunted_Directory SHALL show the six demo listings as six Listing_Cards, each with the listing as shown: name, specialty, address, phone, state, NPI or "No NPI shown", and, when given, the last update date in the UI date form and the accepting status. WHERE the Simple view is on and the address holds the state as a word, the state SHALL be shown within the address and not again on its own. (Changed in revision 6.)
2. WHEN a result has label `GHOST`, THE Listing_Card SHALL render its card surface translucent and drifting, as the ghost state of design-system.md ("Listing card states"), with its label, score and the reason that fired.
3. WHEN a result has label `GHOST` and the `npi_deactivated` reason fired, THE Listing_Card SHALL render as a tombstone carrying the epitaph of 04:4.12 or 04:4.13. (Changed in revision 2: the date comes from the structured field of the spec 02 change, not from a Deactivation File row the page reads.)
4. WHEN a result has label `LIKELY_GHOST`, THE Listing_Card SHALL render in the likely ghost state of design-system.md, less translucent than a ghost, with its label, score and every reason that fired.
5. WHEN a result has label `RECORDS_MATCH`, THE Listing_Card SHALL render opaque and still with no accent and the label "Records match", as design-system.md and decision 0003 require.
6. WHEN a result has label `UNKNOWN`, THE Listing_Card SHALL render in the unknown state of design-system.md and say why in one plain sentence taken from the result.
7. THE Listing_Card SHALL carry the label as a word in every state, so that translucency, drift, the tombstone shape and color never carry a verdict alone.
8. THE Listing_Card SHALL apply translucency and drift to the card surface only, and SHALL keep every text on the card at a contrast of at least 4.5:1, as design-system.md ("Accessibility") requires.
9. WHEN a visitor activates a Listing_Card's control "Show the reasons", THE Listing_Card SHALL open its Reason_Panel, and WHEN the visitor activates "Hide the reasons", THE Listing_Card SHALL close it.
10. THE Haunted_Directory SHALL use only the tokens and rules of `.kiro/steering/design-system.md`: `--accent` only as a fill for the one primary action (the Verified state does not occur on this page, because no call outcome exists), `--accent-line` for accent lines and text, `--radius` 0, no gradients, glass, resting shadows, hairline boxes, pill navigation or eyebrow labels.
11. WHEN the verdict of a ghost card lands during the checks started by "Check the directory", THE Haunted_Directory SHALL fade that card with the signature move of design-system.md (400 ms, `--ease-in-out`, opacity plus a 2 px blur), one card at a time, in the order the verdicts land. (Changed in revision 2: the move follows the visitor's action, not the engine becoming ready.)
12. WHILE the `npi_deactivated` reason of a result carries no `deactivated_on` value (before the spec 02 change), THE Listing_Card SHALL show the epitaph exactly "Deactivated, per the CMS Deactivation File. Still listed." (Added in revision 2.)
13. WHEN the `npi_deactivated` reason of a result carries a `deactivated_on` value (after the spec 02 change), THE Listing_Card SHALL show the epitaph exactly "Deactivated {date}, per the CMS Deactivation File. Still listed.", with {date} the `deactivated_on` value in the UI date form ("Deactivated Mar 14, 2025, per the CMS Deactivation File. Still listed." for the `ghost-deactivated` demo listing). (Added in revision 2.)
14. THE Haunted_Directory SHALL build the epitaph only from the fixed words of 04:4.12 or 04:4.13 and the `deactivated_on` value of the cited reason, SHALL parse no `detail` sentence, SHALL read no Deactivation File row itself, and SHALL add no word about a person. (Added in revision 2.)
15. WHILE a demo listing has not been checked, THE Listing_Card SHALL render opaque and still, as an ordinary directory card with no verdict state, so that the six cards look like an ordinary directory before "Check the directory" is activated. (Added in revision 2.)
16. WHEN the verdict of a demo listing lands, THE Listing_Card SHALL change from the unchecked card of 04:4.15 to the state of its label: translucent for `GHOST`, a tombstone for `GHOST` with `npi_deactivated` fired, the likely ghost state for `LIKELY_GHOST`, the unknown state for `UNKNOWN`, and unchanged opaque and still for `RECORDS_MATCH`. (Added in revision 2.)
17. WHERE the visitor's system asks for reduced motion, THE Listing_Card SHALL show the end state of 04:4.16 at once when its verdict lands, with the same label, score, reasons and epitaph as with motion. (Added in revision 2.)
18. UNDER the heading "The demo directory", THE Haunted_Directory SHALL show a legend of the four labels, each by its plain name of 04:2.1 with one sentence from `content/haunted-directory/page.json`, in the order Ghost, Likely ghost, Records match, Unknown, followed by one sentence giving the Ghost Score's range of 0 to 100 and the two thresholds spec 02 sets (02:8). (Added in revision 9.)
19. THE Listing_Card SHALL show the score as "Ghost Score {score} of 100", and the live region announcement of 04:14.3 SHALL use the same words; THE Report_Builder SHALL keep its own score words, so that the report text does not change. (Added in revision 9.)
20. WHEN a result has label `GHOST` or `LIKELY_GHOST`, THE Listing_Card SHALL show one next-step line from `content/` after the reasons found and before its actions, and SHALL show none for any other label. (Added in revision 9.)

### Requirement 5: Two candidates, pick or skip

**User Story:** As a patient whose listing shows no NPI and a common name, I want to see the candidates and choose, so that the page never checks the wrong person for me.

#### Acceptance criteria

1. WHEN a result has resolution status `ambiguous`, THE Listing_Card SHALL say "{total} candidates, pick or skip", list every candidate in `resolution.candidates` with its name and NPI, and offer one control "Check with this NPI" per candidate and one control "Skip".
2. THE Haunted_Directory SHALL choose no candidate itself, and SHALL show no score, label or reason computed from a candidate's record before the visitor picks one.
3. WHEN the visitor picks a candidate whose lookup by number is a recorded request, THE Check_Engine SHALL rerun the check on the same listing with `npi` set to that candidate's NPI, and THE Listing_Card SHALL show the new result and say "Checked with the NPI you picked, {npi}."
4. WHEN the visitor picks a candidate whose lookup by number is not a recorded request, THE Check_Engine SHALL rerun the check on the same listing with `npi` set to that candidate's NPI, which spec 02 answers with `UNKNOWN` (`NOT_RECORDED`, 02:13.3), and THE Listing_Card SHALL say "This demo has no recorded registry reply for NPI {npi}, so it cannot check it. The page does not contact the registry."
5. WHEN the visitor activates "Skip", THE Listing_Card SHALL keep the `UNKNOWN` result unchanged and THE Ghost_Guide SHALL name the next step of 04:7.5 for `UNKNOWN`.
6. WHEN a rerun of 04:5.3 or 04:5.4 completes, THE Listing_Card SHALL offer "Go back to the candidates", which restores the `ambiguous` result without a new check.
7. WHILE the replay set records no lookup by number for 3000000067 and 3000000075 (before the spec 02 change), THE Haunted_Directory SHALL answer a pick of either candidate by 04:5.4. (Added in revision 2.)
8. WHEN the replay set records the lookups by number for 3000000067 and 3000000075 (after the spec 02 change), THE Haunted_Directory SHALL answer a pick of either candidate by 04:5.3, with one candidate's result labelled `RECORDS_MATCH` and the other's labelled otherwise, each equal to the expected label and score the spec 02 change records in the demo manifest. (Added in revision 2.)

### Requirement 6: Paste one listing

**User Story:** As a curious visitor, I want to paste a listing of my own making and see the check run on it, so that I can test the rules, and I want the page to say plainly when it has no record to check against.

#### Acceptance criteria

1. THE Haunted_Directory SHALL offer a text field labelled "Paste a listing as JSON", with the spec 02 listing form shown beside it as an example built from a demo listing, and a control "Check this listing".
2. WHEN the visitor activates "Check this listing", THE Paste_Reader SHALL accept the text only if it is at most 16,384 bytes in UTF-8, is valid JSON, is one object, has only keys from `name`, `specialty`, `address`, `phone`, `state`, `npi`, `last_updated_on` and `accepting`, and has only strings, numbers, booleans or `null` as values.
3. IF the pasted text fails 04:6.2, THEN THE Paste_Reader SHALL run no check and SHALL show what was wrong with its location: the byte count and the limit, the line and column of a JSON syntax error, the unknown key, or the key whose value is an object or an array.
4. WHEN a pasted listing passes 04:6.2 and 04:6.10, THE Check_Engine SHALL check it by 04:1.4 and THE Haunted_Directory SHALL show the result in a Listing_Card as for a demo listing. (Changed in revision 2: 04:6.10 is checked first.)
5. WHEN a pasted listing's NPI is valid by 02:1.2 and its lookup by number is not a recorded request, THE Listing_Card SHALL show the result spec 02 returns (`UNKNOWN`, with the registry signals not checked, `NOT_RECORDED`) and say "This demo has no recorded registry reply for NPI {npi}, so it cannot check it. The page does not contact the registry."
6. WHEN a pasted listing has no valid NPI and its name search is not a recorded request, THE Listing_Card SHALL show the result spec 02 returns (`UNKNOWN`, resolution `failed`, `NOT_RECORDED`) and say "This demo has no recorded registry search for this name and state, so it cannot look up an NPI. It will not guess one from the name."
7. THE Paste_Reader SHALL treat the pasted text as untrusted input (security.md, "Untrusted input"): THE Haunted_Directory SHALL insert every pasted value and every value of a result into the page as text, never as HTML, markup, a URL or a style.
8. WHEN a pasted listing is checked, THE Haunted_Directory SHALL replace any earlier pasted listing's card, so that at most one pasted listing is on the page.
9. WHEN the visitor activates "Clear the pasted listing", THE Haunted_Directory SHALL empty the text field and remove the pasted listing's card and result from memory.
10. IF a pasted listing passes 04:6.2 and its `npi` value, as a string or a number written in digits, starts with the digit 1 or 2, THEN THE Paste_Reader SHALL run no check, SHALL show the page state "paste refused" of 04:8.1, and SHALL say "This demo checks synthetic listings only, and every synthetic NPI starts with 3." (Added in revision 2.)
11. THE paste box SHALL offer a form of the eight listing fields of 04:6.2, each with a visible label, filled with the example listing on load; WHEN the visitor activates "Check this listing", THE Haunted_Directory SHALL build the listing from the fields, leaving out each empty field, and pass its JSON text through the Paste_Reader of 04:6.2, so that every validation, refusal and message stays the same; the JSON text field of 04:6.1 SHALL stay available inside a closed `details` element. (Added in revision 9.)

### Requirement 7: A ghost that guides

**User Story:** As a first-time visitor, I want a friendly voice that tells me the one thing to do next, so that I never wonder what the page wants from me.

#### Acceptance criteria

1. THE Ghost_Guide SHALL show exactly one next step for the current page state, as one short sentence that names an action on the page or outside it.
2. WHEN the page state is an error or empty state (04:8.1), THE Ghost_Guide SHALL show two lines: a first line in the ghost's playful voice, and a second plain line that says what happened and what to do, as copy.md ("Errors and states") requires.
3. THE Ghost_Guide SHALL keep the plain line of 04:7.2 visible whenever the playful line is visible, so that the joke never replaces the plain line.
4. THE Ghost_Guide SHALL make no joke about a clinician, a provider, a patient, a person's health or a person's insurance, and SHALL describe listings and records only.
5. THE Ghost_Guide SHALL use these lines, or lines that keep their meaning and pass 04:7.6, for the states named (changed in revision 2: the not checked and checks queued lines replace the empty line, the candidates line names records instead of people, and a paste refused line is added):
   - not checked (no demo listing checked yet): "This directory has not been checked yet." then "Select Check the directory to check the six listings against the public records, or paste your own below."
   - checks queued: "I will start as soon as the checker loads." then "Your six checks are queued. Loading the checker: {loaded} of {total} MB."
   - `GHOST`: "The records say this listing is wrong." then "Read the reasons, then copy the report for your insurer or state regulator."
   - `LIKELY_GHOST`: "Several small things do not add up." then "Read the reasons, then copy the report for your insurer or state regulator."
   - `RECORDS_MATCH`: "The records agree with this listing." then "Records cannot show that the office answers or takes new patients. Call the office and ask before you rely on it."
   - `UNKNOWN` with candidates: "More than one registry record matches this name. I will not guess." then "Pick the NPI that matches the listing, or skip it."
   - `UNKNOWN` for an unrecorded request: "I have no record for this one." then the sentence of 04:5.4, 04:6.5 or 04:6.6 that applies.
   - invalid paste: "That is not a listing I can read." then "Paste the JSON form shown below." followed by the location of 04:6.3.
   - paste refused: "I only check synthetic listings." then the sentence of 04:6.10.
   - engine failed: "I could not wake up the checker." then the plain message of 04:8.6.
6. THE Haunted_Directory SHALL keep every line of page copy, including the Ghost_Guide lines, in files under `content/`, so that the `copy-rules` hook (`.kiro/hooks/copy-rules.json`, with the matcher of 04:7.9) and `scripts/kiro/copy_lint.py` check them. (Changed in revision 2: the hook's scope is set by 04:7.9.)
7. THE page copy SHALL pass `scripts/kiro/copy_lint.py` with no findings: sentence case, no emojis, no em dashes, no en dashes, no exclamation marks, US English, none of copy.md's words to avoid, and neither "fake" nor "fraud".
8. THE page copy SHALL never describe a `RECORDS_MATCH` result with "verified", "confirmed", "real", "legitimate" or any word that says someone confirmed the listing (decision 0003).
9. THE `copy-rules` hook SHALL match every saved file under `apps/web/` or `content/` whose name ends in `.md`, `.tsx` or `.json`, outside `node_modules/` and the build output, and SHALL keep matching `services/letters/templates/`; its matcher in revision 1 of this spec, `(^|[\\/])(content|services[\\/]letters[\\/]templates)[\\/].*\.(md|tsx|json)$`, does not match `apps/web/`. (Added in revision 2.)
10. WHEN `scripts/kiro/copy_lint.py` runs with no path, THE script SHALL check `apps/web/` (outside `node_modules/` and the build output) as well as `content/` and `services/letters/templates/`. (Added in revision 2.)
11. THE Haunted_Directory SHALL take every text a visitor can read in every page state of 04:8.1, text alternatives and accessible names included, from one of the sources below, and its TypeScript source SHALL hold no visitor-facing text; THE Web_Build SHALL run a test that proves both. The matcher of 04:7.9 and the scope of 04:7.10 stay unchanged and include no `.ts` file. The sources are: (Added in revision 4.)
    - an entry in a file under `content/`, with its placeholders filled;
    - a value of the Check_Engine's result, the listing as shown included, or the exit code or error class of 04:8.7;
    - a value of a file the Web_Build writes from repository files, where 04:2.8, 04:11.3 or 04:19.5 shows one.

### Requirement 8: Every state says what to do

**User Story:** As a visitor on a slow phone, I want the page to tell me what it is doing at every moment, so that I never stare at a blank screen.

#### Acceptance criteria

1. THE Haunted_Directory SHALL define these page states, each with a heading or status sentence and the Ghost_Guide line of 04:7.5: engine loading, not checked (no demo listing checked yet, with the engine loading or ready), checks queued, checking, `GHOST`, `GHOST` with a tombstone, `LIKELY_GHOST`, `RECORDS_MATCH`, `UNKNOWN` with candidates, `UNKNOWN` for an unrecorded request, invalid paste, paste refused, and engine failed. (Changed in revision 2: "empty" is now "not checked", and "checks queued" and "paste refused" are added.)
2. WHILE the engine state is `loading`, THE Haunted_Directory SHALL show the first screen of requirement 9, the six Listing_Cards with their listing text, and a progress sentence of the form "Loading the checker: {loaded} of {total} MB", updated at least once every 2 seconds and whenever a file completes.
3. WHILE a demo listing has not been checked, THE Listing_Card SHALL show "Not checked yet" in place of a verdict, so that no card looks like a result before its check has run. (Changed in revision 2: applies until the card is checked, not only while the engine loads.)
4. Retired in revision 2: checks no longer start when the engine becomes ready; the visitor starts them (04:8.10 to 04:8.12).
5. WHILE a check runs, THE Listing_Card of that listing SHALL show "Checking this listing" and THE Haunted_Directory SHALL keep every other control usable.
6. IF the Check_Engine cannot become `ready` (a file fails to load, a SHA-256 differs by 04:1.6, Pyodide fails to start, or the engine timeout set from the spike measurement in design.md passes without the engine becoming ready), THEN THE Haunted_Directory SHALL show what failed, which file or step, that the listings shown are still the demo listings, and a control "Try loading the checker again". (Changed in revision 2: the timeout is set from the spike measurement in design.md; revision 1 proposed 60 seconds.)
7. IF a check returns an error instead of a result (the entry point exits with code 1 or 2, or raises), THEN THE Listing_Card SHALL say "The check could not finish for this listing." with the exit code or error class, and offer "Run this check again".
8. THE Haunted_Directory SHALL show no blank region taller than one viewport in any page state of 04:8.1, as house rule 7 of design-system.md requires.
9. WHILE the engine state is `loading` or `failed`, THE Haunted_Directory SHALL show the controls that need the Check_Engine, other than "Check the directory", as unavailable, each with a sentence saying why, and SHALL not hide them. (Changed in revision 2: "Check the directory" stays usable while loading, by 04:8.12.)
10. THE Check_Engine SHALL start no check until the visitor activates "Check the directory", a control of requirement 5 or "Check this listing", while the engine payload may load from page load onward by 04:16.4. (Added in revision 2.)
11. WHEN the visitor activates "Check the directory" while the engine state is `ready`, THE Check_Engine SHALL check the six demo listings one at a time in the demo manifest's order, and THE Haunted_Directory SHALL show "Checked {n} of 6 listings" as each completes. (Added in revision 2.)
12. WHEN the visitor activates "Check the directory" while the engine state is `loading`, THE Haunted_Directory SHALL queue the six checks, show the page state "checks queued" with the progress sentence of 04:8.2, and start the checks by 04:8.11 when the engine state becomes `ready`. (Added in revision 2.)
13. IF the engine state becomes `failed` while the six checks are queued, THEN THE Haunted_Directory SHALL keep the six cards at "Not checked yet", show 04:8.6, and run the queued checks by 04:8.11 WHEN "Try loading the checker again" brings the engine to `ready`. (Added in revision 2.)
14. WHEN every demo Listing_Card holds a verdict, THE Haunted_Directory SHALL show under the heading "The demo directory", in place of the progress sentence of 04:8.11, the payoff line "At least {count} of {total} listings look like ghosts" at the display size, where {count} is the number of demo results labelled `GHOST` or `LIKELY_GHOST` and {total} the number of demo listings, and under it one line at body size giving the count for each label by its plain name of 04:2.1, in the order Ghost, Likely ghost, Records match, Unknown; WHILE any demo check is queued, running or not yet run, or ended in an error, it SHALL show the progress sentence of 04:8.11 and no payoff line. "At least" stays, because a records-only count is a lower bound (product.md). (Added in revision 7.)
15. UNDER the heading "The demo directory", THE Haunted_Directory SHALL show one note saying that the listings are made up for the demo and that every name ends in Synthetic so none can be mistaken for a real office, opening with the "Synthetic stand-in" badge of 04:11.2. (Added in revision 9.)

### Requirement 9: The first screen passes the 30-second test

**User Story:** As a first-time visitor, I want to understand in 30 seconds what this page does, who it is for and why it matters, so that I decide whether to keep reading.

#### Acceptance criteria

1. THE first screen SHALL hold the page's only `h1`, which opens the story in at most 32 characters, in the second person, and holds no number and no glossary term. (Changed in revision 9: revision 8 said the `h1` says what the page does.)
2. UNDER the `h1`, THE first screen SHALL tell the story (one opening line, three failed calls and one closing line, each failed call one of the outcome kinds the Senate release names: a non-working number, an unreturned call, an inaccurate listing), then show the answer lead naming Unghost, then at most two sentences saying that it checks directory listings against public federal records and what a visitor gets. (Changed in revision 9: the story and the answer lead come first.)
3. THE first screen SHALL say that every listing and record on the page is synthetic demonstration data.
4. THE first screen SHALL show exactly two world numbers, "18 percent" and "33 percent", with the plain meaning of each: in the Senate Finance Committee secret shopper study, staff could make an appointment 18 percent of the time, and 33 percent of the listings they called were inaccurate, non-working numbers or unreturned calls.
5. THE first screen SHALL cite under the two numbers the source as "Senate Finance Committee, secret shopper study of 12 Medicare Advantage plans in 6 states, 120 calls, released at the committee hearing of May 3, 2023 (S.Hrg. 118-574)", with a link to the URL recorded in `docs/sources/senate-finance-2023-secret-shopper.md`. (Changed in revision 2: the date is given as the hearing date with its record.)
6. THE first screen SHALL offer one primary action, "Check the directory", which starts the six checks by 04:8.11 or 04:8.12 and moves focus and the view to the Listing_Cards. (Changed in revision 2: the action starts the checks and is renamed from "Check the six demo listings".)
7. THE Haunted_Directory SHALL show no world number other than those of 04:9.4, 04:9.5 and 04:10.4 unless its primary source is recorded in a file under `docs/sources/` or in a row of `.kiro/steering/legal.md` marked verified.
8. THE first screen SHALL carry an Info_Button of requirement 21 whose id exists in `content/glossary.json` on the first appearance of each of these terms: ghost network, NPI, federal provider registry (NPPES), in-network. (Changed in revision 8: the InfoDot is the Info_Button of requirement 21, and it shows the entry's short `tip`.)
9. THE Haunted_Directory SHALL leave the line "One therapist. Ten offices. Zero appointments." off every page state, because product.md's opening-line rule waits for a source recorded under `docs/sources/` and a decision record in `docs/decisions/`. (Changed in revision 2: the line is left off this page.)
10. WHERE the viewport is at least 1200 px wide and at least as tall as the first screen, THE first screen SHALL stay in view beside the Listing_Cards while they scroll (`position: sticky`); WHERE the first screen is taller than the viewport, it SHALL scroll with the page. (Added in revision 7.) The sticky first screen SHALL end with the directory and SHALL never overlap a later section. (Changed in revision 9.)
11. THE `h1`, the story, the answer lead and "Check the directory" SHALL be inside the first viewport at 390 by 844, 768 by 1024 and 1440 by 900 px. (Added in revision 9.)
12. DIRECTLY under "Check the directory", THE first screen SHALL say in one sentence that the check runs in the browser with no server. (Added in revision 9.)

### Requirement 10: Report this listing

**User Story:** As a patient who found a ghost, I want a short plain report I can copy and send to my insurer or my state's insurance regulator, so that I can ask them to fix the listing without writing it myself.

#### Acceptance criteria

1. WHEN a result has label `GHOST` or `LIKELY_GHOST`, THE Listing_Card SHALL offer the control "Show the report for this listing", which opens the report panel of 04:10.13 in the card. (Changed in revision 9, built in task 16.7: revision 8 offered a control that copied the report at once.)
2. WHEN the visitor opens the report panel, THE Report_Builder SHALL build a plain-text report in the browser from the result alone, with no network request. (Changed in revision 9, built in task 16.7.)
3. THE Report_Builder SHALL include in the report: the listing as shown (each raw field of the result's `listing`), the label in plain words and the score, and for each reason with status `fired`, its plain name, its `detail`, its public source by 04:2.6, the date of 04:2.7 and its evidence hash.
4. THE Report_Builder SHALL include in the report the sentence "Federal law requires plans and issuers to verify and update provider directory information at least once every 90 days (42 U.S.C. 300gg-115(a)(2)(A))." and no other legal claim, citing the section exactly as `.kiro/steering/legal.md` cites it.
5. THE Report_Builder SHALL include in the report the short disclaimer of `.kiro/steering/legal.md`, verbatim: "This is a template, not legal advice. Unghost is not a law firm. Check the facts and the plan documents before you send it."
6. THE Report_Builder SHALL describe the listing and the records only, SHALL name no person as the subject of a finding, and SHALL make no claim of intent, error by a person, or a remedy.
7. WHEN the report is built from a demo listing or from a result whose `replay` object says `recorded: true`, THE Report_Builder SHALL begin the report with "Sample report built from synthetic demonstration data. Do not send it." so that every report this page can build is marked as a sample.
8. WHEN the visitor activates the copy control of 04:10.13 and the clipboard is available, THE Report_Builder SHALL copy the report to the clipboard and THE Haunted_Directory SHALL say "The report is copied. Paste it into an email or a complaint form." (Changed in revision 9, built in task 16.7.)
9. IF the clipboard is unavailable or the copy fails, THEN THE Haunted_Directory SHALL keep the full report in the read-only, selectable text area of the report panel and show the sentence "Select the text below and copy it." (Changed in revision 9, built in task 16.7.)
10. THE Haunted_Directory SHALL send the report nowhere: no request, no form submission, no `mailto:` link that carries the report.
11. WHEN a result has label `RECORDS_MATCH`, THE Listing_Card SHALL offer no report and SHALL show in its place "No report: the records agree with this listing. Records cannot show that the office answers, so call before you rely on it."
12. WHEN a result has label `UNKNOWN`, THE Listing_Card SHALL offer no report and SHALL show in its place "No report: the records could not settle this listing." followed by the next step of 04:7.5.

13. THE report panel SHALL hold, in this order, one sentence saying the report is a sample built from made-up data ("This is the report the page builds for this listing. It comes from made-up data, so it is a sample and not for sending."), the full report in a read-only text area of 12 rows, and a secondary control "Copy the report"; WHILE the panel is open, the control of 04:10.1 SHALL read "Hide the report", carry `aria-expanded="true"` and name the panel with `aria-controls`, and activating it SHALL close the panel. (Added in revision 9 as a pending change, built in task 16.7. The criteria 04:10.1, 04:10.8 and 04:10.9 keep one quote each, because the report tests read the page's words from them.)
### Requirement 11: What is stitched together

**User Story:** As a judge, I want to see which public sources and which technology the check combines, so that I understand the build at a glance.

#### Acceptance criteria

1. THE Haunted_Directory SHALL show a section "What is stitched together" with exactly four items, drawn as four panels in this order, each with its name, one sentence on what it is, one sentence on what it adds to a verdict, and a one-line note on what this page uses in its place (changed in revision 7: what it is and what it adds are added to the note):
   - the NPPES Monthly NPI Deactivation File (an XLSX workbook in a zip), here a synthetic file in the same layout, which dates every deactivated NPI;
   - the NPPES NPI Registry API (JSON, version 2.1), here recorded synthetic replies played back, which gives the live record for an NPI;
   - taxonomy classes, here synthetic `SYN` codes in place of the NUCC code set, which say whether a registered specialty is mental health care;
   - Python running in the browser (Pyodide, with its version), which runs the same `unghost.check` code as the command line.
2. THE section "What is stitched together" SHALL say for each item, in a plain badge reading "Real" or "Synthetic stand-in" beside the note of 04:11.1, whether the page uses the real source or a synthetic stand-in, and SHALL never present a synthetic stand-in as real data. (Changed in revision 7: the words are a badge, and "Real source" is now "Real".)
3. THE section "What is stitched together" SHALL show the Pyodide version and the commit of the `unghost` package the Web_Build used.
4. THE Haunted_Directory SHALL say that the NUCC code set is not used or shipped on this page, and SHALL carry no NUCC code, NUCC text or file derived from it.
5. WHILE the page shows results from the build-time fallback, THE section "What is stitched together" SHALL replace the fourth item with "Python at build time, which ran the same `unghost.check` code through the command line when the page was built", and SHALL show no Pyodide version. (Added in revision 2.)
6. THE four panels of 04:11.1 SHALL be joined by visible stitches drawn in CSS between each pair of neighbouring panels, marked as decoration and hidden from assistive technology, and every text in the section SHALL be at the body size or larger, with no text in `--ink-muted` under 16 px. (Added in revision 7.)
7. UNDER the four panels, THE section SHALL show one line saying what the stitching makes possible: the same Python check that runs on the command line runs in this page, with no server. (Added in revision 7.)

### Requirement 12: Wording and privacy

**User Story:** As anyone who opens the page, I want it to keep nothing about me and to say nothing about a real person, so that using it carries no risk.

#### Acceptance criteria

1. THE Haunted_Directory SHALL word every verdict, reason and report as a statement about a listing or a record, never about a person.
2. THE Web_Build SHALL ship only synthetic listings, replies, codes and files: every NPI starts with 3 and passes the check digit, every last name and street line contains "Synthetic", and every phone is in 555-0100 to 555-0199, as 02:13.15 and 02:13.16 define.
3. THE Haunted_Directory SHALL keep pasted text and every result in memory only, and SHALL write no result, listing or pasted text to `localStorage`, `sessionStorage`, IndexedDB, the Cache API, cookies or the Pyodide persistent file system.
4. THE Haunted_Directory SHALL load no analytics, tracking, advertising or error-reporting script, and SHALL send no request other than GET requests for its own static files.
5. THE Haunted_Directory SHALL keep listings and results out of the URL: no query string, fragment or history entry SHALL carry a listing, an NPI, a pasted text or a result.
6. THE Haunted_Directory SHALL store only the visitor's theme and Simple or Technical choice (design-system.md) in `localStorage`, and the one value of 04:22.4 in `sessionStorage`, and SHALL store nothing else. (Changed in revision 8: the session value of the "New here?" strip is added.)
7. THE Haunted_Directory SHALL send `noindex` in a `<meta name="robots" content="noindex">` element on every page. (Changed in revision 2: GitHub Pages sends no `X-Robots-Tag`, as 04:13.3 records.)
8. THE Haunted_Directory SHALL write nothing about a listing or a result to the browser console.
9. THE Haunted_Directory SHALL send no request to a third-party origin: every HTML, script, style, font, image, WebAssembly and data file, Pyodide and its packages included, comes from the own origin. (Added in revision 2.)
10. WHEN the page loads with no stored theme choice, THE Haunted_Directory SHALL show the light theme, whatever `prefers-color-scheme` says; THE dark theme SHALL apply only from the stored choice of 04:12.6, set through the header toggle, and a stored choice SHALL be applied before the first paint. (Added in revision 9.)

### Requirement 13: Security headers and policy

**User Story:** As the maintainer, I want the page to run under the strictest policy the host allows, so that a pasted text or a bad build cannot run code or leak anything.

#### Acceptance criteria

1. THE Haunted_Directory SHALL run under a Content Security Policy with no inline script and no `unsafe-inline` for scripts, `default-src 'self'`, `connect-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, `worker-src 'self'`, `object-src 'none'`, `base-uri 'none'` and `form-action 'none'`, and with any further allowance Pyodide needs named and justified in the spec 04 design.
2. THE Haunted_Directory, hosted on GitHub Pages, SHALL deliver the policy of 04:13.1 in a `<meta http-equiv="Content-Security-Policy">` element as the first element of `<head>`, and `Referrer-Policy: strict-origin-when-cross-origin` in a `<meta name="referrer">` element. (Changed in revision 2: GitHub Pages is the only host.)
3. THE spec 04 design SHALL list each header of security.md ("Web") that GitHub Pages does not send and the reason: `frame-ancestors` (ignored in a meta policy), `X-Content-Type-Options`, `X-Robots-Tag`, and HSTS unless GitHub Pages sends it. (Changed in revision 2: GitHub Pages is the only host.)
4. Retired in revision 2: AWS Amplify Hosting is not used (decision 1 of revision 2), so no host sets these headers.
5. THE Web_Build SHALL fail when a built HTML file contains an inline `<script>` element with content, an inline event handler attribute, or a `javascript:` URL.
6. THE Web_Build SHALL put in the `<head>` of every built HTML page one `<link rel="icon">` whose `href` is a `data:image/svg+xml` URI drawn in the light theme's `--ground` and `--ink` values of `src/styles/tokens.css`, so that the browser requests no `/favicon.ico` and the icon costs no request; THE policy of 04:13.1 SHALL allow `data:` in `img-src` and in no other directive. (Added in revision 12.)

### Requirement 14: Accessibility

**User Story:** As a visitor who uses a keyboard, a screen reader or reduced motion, I want the whole page to work for me, so that the haunted style never stands between me and the verdict.

#### Acceptance criteria

1. THE Haunted_Directory SHALL meet WCAG 2.2 level AA in the light and the dark theme, in every page state of 04:8.1.
2. THE Haunted_Directory SHALL make every control reachable and operable with the keyboard alone, in a logical order, with a skip link to the Listing_Cards and a visible focus ring of 2 px at a 2 px offset (design-system.md).
3. WHEN a verdict appears or changes on a Listing_Card, THE Haunted_Directory SHALL announce through a polite live region the listing's name, the plain label and the score, and the count of reasons that fired.
4. WHEN a Reason_Panel opens, THE Reason_Panel SHALL expose every reason, its status, its source, its date and its evidence hash as text in the accessibility tree.
5. THE Haunted_Directory SHALL give every interactive target a size of at least 44 by 44 CSS pixels.
6. WHERE the visitor's system asks for reduced motion (`prefers-reduced-motion: reduce`), THE Haunted_Directory SHALL show no drift, blur, fade or other motion, and SHALL show every label, reason, source, date and epitaph it shows with motion. (Changed in revision 2: "tombstone date" is now the epitaph of 04:4.12 or 04:4.13.)
7. THE Listing_Card SHALL keep every text and every reason readable at its full contrast in the ghost, likely ghost and tombstone states, with body text at 7:1 and secondary notes at 4.5:1 on the surface behind them (design-system.md, "Contrast").
8. THE Haunted_Directory SHALL give the tombstone and the ghost figure a text alternative that states the verdict and, for the tombstone, the epitaph of 04:4.12 or 04:4.13, and SHALL mark decoration that carries no information as decorative. (Changed in revision 2: the tombstone's alternative carries the epitaph, which has a date only after the spec 02 change.)
9. THE Haunted_Directory SHALL zoom to 200 percent at 1280 px wide with no horizontal scroll and no loss of content.
10. THE Haunted_Directory SHALL show no horizontal overflow at viewport widths of 360, 390, 768 and 1440 px. (Changed in revision 2: 1280 px dropped from the width list.)
11. WHEN the payoff line of 04:8.14 first appears on a page load, THE Haunted_Directory SHALL announce it once, with its label counts, through the polite live region of 04:14.3, in the same write as the announcement of the verdict that completed the demo checks, and SHALL not also announce it through any other live region. (Added in revision 7.)
12. THE Haunted_Directory SHALL leave the same vertical gap between each pair of neighbouring top-level sections at a given width, measured from the bottom of the taller column where two sections sit side by side, and no gap between them larger than the largest section margin of the stylesheet. (Added in revision 7.)

### Requirement 15: Accessibility and parity proved in CI

**User Story:** As the maintainer, I want accessibility and parity checked on every change, so that a regression fails the build instead of reaching a visitor.

#### Acceptance criteria

1. THE Web_Build SHALL run an axe check in a headless Chromium on the built page in every page state of 04:8.1, in the light and the dark theme, at 390, 768 and 1440 px wide, and SHALL fail on any axe violation of any impact. (Changed in revision 9: the three widths.)
2. THE Web_Build SHALL include a fast-check property test in `properties/04-haunted-directory/`, run by Vitest with `--run` and `numRuns: 200` in CI, whose name starts with `P4.` and its validated criteria, which generates spec 02 results from the result schema (every label, every status, 0 to 10 candidates, 0 to 3 notes, reasons with 0 to 3 record references, and text with markup characters, non-ASCII letters and up to 2,000 characters) and asserts that every reason's plain name, status word, source name, date and evidence hash appears in the accessible text of the rendered Listing_Card and Reason_Panel.
3. THE property test of 04:15.2 SHALL also assert that every generated string that contains markup characters appears in the rendered output as text and creates no element.
4. THE Web_Build SHALL write the Vitest results as JUnit XML to `reports/junit/vitest.xml`, so that the `pbt-failure-to-evidence` hook reads them (testing.md).
5. THE Web_Build SHALL run the parity test of requirement 3 and the accessibility check of 04:15.1 in the CI workflow `.github/workflows/ci.yml` or a workflow beside it, on every push and pull request.
6. THE Web_Build SHALL run a test that fails when, during the six demo checks, one pasted check and closing and reopening the "New here?" strip, the page writes to any storage of 04:12.3 other than the choices of 04:12.6, or changes the URL. (Changed in revision 8: the strip's session value is allowed, and the test closes and reopens the strip.)
7. THE Web_Build SHALL run a test that fails when, during page load, the six demo checks and one pasted check, the page sends any request to an origin other than the own origin.
8. THE Web_Build SHALL run a test that fails when, during page load, the six demo checks and one pasted check, in the light and the dark theme, the browser logs any console message of type error, the page throws an uncaught error, any response has a status of 400 or more, or the page requests `/favicon.ico`. (Added in revision 12.)

### Requirement 16: Performance budget

**User Story:** As a visitor on a phone, I want to read the page before the checker has loaded, so that a large engine never costs me the first screen.

#### Acceptance criteria

1. THE Web_Build SHALL keep the files needed for the first screen (HTML, CSS, JavaScript and the one font file, excluding the engine payload) at most the first-screen budget set from the spike measurement in design.md, transferred with compression. (Changed in revision 2: revision 1 proposed 200 KB.)
2. THE Haunted_Directory SHALL reach Largest Contentful Paint within 2.5 seconds and a Lighthouse performance score of at least 90 under Lighthouse's default mobile throttling (simulated slow 4G, 4 times CPU slowdown), as house rule 11 of design-system.md requires.
3. THE Haunted_Directory SHALL render the first screen with no dependency on any engine payload request: WHEN every engine payload request is blocked, THE first screen SHALL still render completely and reach Largest Contentful Paint within the budget of 04:16.2.
4. THE Haunted_Directory SHALL start the first engine payload request only after the first screen has rendered.
5. THE Web_Build SHALL keep the engine payload, transferred with compression, at most 15 MB, or at most the budget a decision record sets by 04:16.8, and SHALL fail when a build exceeds it. (Changed in revision 2: revision 1 proposed 15 MB. Changed in revision 3: the budget is 15 MB, and only a decision record of 04:16.8 raises it.)
6. WHEN the engine state is `ready`, THE Check_Engine SHALL return the result of one demo check within the per-check budget set from the spike measurement in design.md, in the CI headless Chromium with no throttling. (Changed in revision 2: revision 1 proposed 3 seconds.)
7. THE Web_Build SHALL record, for each build, the first-screen size, the engine payload size, the time from navigation to engine `ready` and the slowest demo check time in CI headless Chromium, in the CI job summary.
8. IF the engine payload, measured with the `ssl` shim of 04:1.12 in place, still exceeds 15 MB transferred with compression, THEN a decision record in `docs/decisions/` SHALL record the measured engine payload size in bytes, the date and build commit of the measurement, and the new budget, and THE Web_Build SHALL use that budget for 04:16.5. (Added in revision 3.)
9. THE Web_Build SHALL fail when its engine payload budget is above 15 MB and either no decision record of 04:16.8 sets that budget or the `ssl` shim of 04:1.12 is not in place. (Added in revision 3.)
10. THE Web_Build SHALL run the tests of 04:16.3 and 04:16.4 and a test that the progress sentence of 04:8.2 appears and updates while the engine payload loads, on every build and under whichever engine payload budget is in force, so that a raised budget never makes the first screen wait for the engine or leaves the loading state without progress. (Added in revision 3.)
11. THE Web_Build SHALL write the page in two parts: the first screen of 04:16.1 (`index.html`, `styles.css`, `main.js` and the font) and the later part (`later.js`, `later.css` and `later.html`), which `main.js` requests only after the first screen has painted, from the page's own origin; `index.html` SHALL hold the heading of every later section, so the skip link, anchors and screen readers find them before the later part loads; and the later part SHALL fill each section in place without moving any element of the first viewport. (Added in revision 10, decision 0004.)

### Requirement 17: Static hosting, replay only

**User Story:** As the maintainer, I want the page deployed as static files with nothing secret and nothing live, so that anyone can open it and nobody's data is at risk.

#### Acceptance criteria

1. THE Web_Build SHALL build `apps/web` into static files and deploy them from GitHub Actions to GitHub Pages, and SHALL create no AWS resource. (Changed in revision 2: GitHub Pages is the only host.)
2. THE Web_Build SHALL use no stored secret: the GitHub Pages deploy uses only the workflow token with the `pages: write` and `id-token: write` permissions `actions/deploy-pages` needs. (Changed in revision 2: the Amplify branch is removed.)
3. Retired in revision 2: AWS Amplify Hosting is not used (decision 1 of revision 2), so no Amplify app, headers or tags are defined.
4. THE Web_Build SHALL serve Pyodide, the Python standard library, every wheel and Pyodide package, the replay set and every font file from the own origin, vendored into the build, and SHALL load nothing from a CDN. (Changed in revision 2: font files are named.)
5. THE Haunted_Directory SHALL be replay only: THE Check_Engine SHALL always pass `--replay`, SHALL never pass a `transport` keyword to the entry point, and THE page's own JavaScript and TypeScript code SHALL contain no HTTP client for any URL outside the own origin. (Changed in revision 2: the claim covers the page's own code and what runs; the wheel's contents are stated by 04:17.10.)
6. THE Web_Build SHALL run a test that patches `unghost.common.http_safe.SafeTransport` in the Check_Engine to raise on construction, runs the six demo checks and one pasted check, and fails if it is constructed.
7. THE Web_Build SHALL pin every JavaScript dependency in `apps/web/package-lock.json` and every Python wheel of the engine payload with its SHA-256, and SHALL fail on a high or critical `npm audit` finding unless a dated exception is recorded in `docs/decisions/` (security.md).
8. THE Web_Build SHALL fail when the built files contain a file whose name or content matches the NUCC code set or a file under `docs/sources/nucc/`.
9. THE Web_Build SHALL fail when the built files contain any NPI field value that starts with 1 or 2, so that no real NPI ships.
10. THE Web_Build SHALL ship the `unghost` wheel unchanged, with the `SafeTransport` class of `unghost.common.http_safe` present in it, and THE spec 04 design and the Technical view SHALL say that the class is present in the wheel and is never constructed on the page, as 04:17.6 tests. (Added in revision 2.)

### Requirement 18: Design inspector

**User Story:** As the maintainer, I want one repeatable design review that has the haunter agent look at the page in every theme and width and run the accessibility check, started by hand and logged, so that design review costs credits only when I ask for it and no hook file claims to do something it does not.

#### Acceptance criteria

1. Retired in revision 2: the `.json` hook format of the existing hooks (`"version": "v1"`) has no manual trigger; requirement 18 now chooses between a `.kiro.hook` file and a documented command by 04:18.9.
2. Retired in revision 2: replaced by the firing attempt and the two branches of 04:18.9 to 04:18.12.
3. WHEN a Design_Inspector_Run runs, THE Design_Inspector_Run SHALL instruct the haunter agent (`.kiro/agents/haunter.md`) to capture the running page with the Playwright MCP server at 1440, 768 and 390 px wide in the light and the dark theme, as haunter.md and design-system.md require, and also with `prefers-reduced-motion: reduce` at 390 and 1440 px in both themes, in the page states engine loading, not checked, checks queued, each verdict, `GHOST` with a tombstone, invalid paste, paste refused and engine failed. (Changed in revision 2: haunter widths, reduced motion at 390 and 1440 px, 360 and 1280 px dropped.)
4. WHEN a Design_Inspector_Run runs, THE Design_Inspector_Run SHALL instruct the agent to run the axe check of 04:15.1 on the same captures and to list every violation. (Changed in revision 2: subject is the run, in either branch.)
5. THE Design_Inspector_Run SHALL instruct the agent to save each capture as `.taste-skill/haunted-directory/<state>/<width>-<theme>.png`, the haunter.md form under one folder per page state, with `-reduced-motion` added before `.png` for the reduced motion captures, and THE `.gitignore` SHALL hold the entry `.taste-skill/`, so that no screenshot is committed. (Changed in revision 2: haunter.md file form, `.gitignore` entry required.)
6. THE Design_Inspector_Run SHALL instruct the agent to ask the user to start the development server when the page is not reachable, and never to start a long-running process itself (haunter.md). (Changed in revision 2: subject is the run.)
7. WHEN a Design_Inspector_Run ends, THE Design_Inspector_Run SHALL instruct the agent to append exactly one line to the Kiro evidence log by running `python scripts/kiro/evidence.py --kind hook --ref "apps/web" --sentence "<captures taken, axe violations by impact, top three problems found>"` in branch A, or the same command with `--kind surface` in branch B, and never to edit `.kiro/EVIDENCE.md` directly. (Changed in revision 2: both branches log through `evidence.py`.)
8. THE Design_Inspector_Run SHALL instruct the agent to change no file outside `apps/web/**` and `content/**`, as haunter.md limits it. (Changed in revision 2: subject is the run.)
9. WHEN requirement 18 is built, THE maintainer's firing attempt SHALL create `.kiro/hooks/design-inspector.kiro.hook` with the `userTriggered` trigger and an agent prompt carrying 04:18.3 to 04:18.8, fire it once by hand in this Kiro install, and record in one Kiro evidence log line (`evidence.py --kind hook`) whether the agent run was seen to start. (Added in revision 2.)
10. WHERE the firing attempt saw the agent run start (branch A), THE Design_Inspector_Hook SHALL stay in `.kiro/hooks/` as the way to start a Design_Inspector_Run. (Added in revision 2.)
11. IF the firing attempt did not see the agent run start (branch B), THEN THE maintainer SHALL delete `.kiro/hooks/design-inspector.kiro.hook`, and `.kiro/README.md` SHALL give, in a section "Design inspector", the command that runs the haunter agent by hand with the prompt of 04:18.3 to 04:18.8. (Added in revision 2.)
12. THE `.kiro/hooks/` directory SHALL hold no file that describes a hook that has not been seen to fire in this Kiro install. (Added in revision 2.)

### Requirement 19: How this was built

**User Story:** As a judge, I want to see from the repository's own records how the page was built with Kiro, so that the build story is checkable and not a claim.

#### Acceptance criteria

1. THE Haunted_Directory SHALL show a section "How this was built" (the Build_Panel) below the Listing_Cards and the section "What is stitched together".
2. THE Web_Build SHALL read, at build time and at the commit the page is built from, `.kiro/EVIDENCE.md` and the "Revision history" table of every `.kiro/specs/*/requirements.md`, `design.md` and `tasks.md` file that has one.
3. THE Build_Panel SHALL show the count of property test failures the hooks logged, computed as the number of table rows in `.kiro/EVIDENCE.md` whose second cell (kind) is exactly `pbt-failure`, with the label "Property test failures logged by the pbt-failure-to-evidence hook".
4. THE Build_Panel SHALL show the count of spec revisions, computed as the number of spec revision rows (glossary) summed over every file of 04:19.2, with the count for each file listed beside it.
5. THE Build_Panel SHALL show the last ten table rows of `.kiro/EVIDENCE.md` in file order as a list, each with its timestamp (the date in the UI date form and the time in UTC), its kind as a small label, and its sentence, inserted as text by 04:6.7, and its reference in the Technical view; WHEN a sentence is longer than 160 characters and holds more than one sentence, THE Build_Panel SHALL show its first sentence, which ends at the first full stop, question mark, exclamation mark or colon followed by a space, and put the rest, unchanged, inside a closed `details` element, so the two parts joined are the sentence as logged. (Changed in revision 7: the list form, the small label, the cut and the reference in the Technical view.)
6. FOR EACH count, THE Build_Panel SHALL show the path of every file it was computed from and the full 40-character commit hash of the build.
7. THE Web_Build SHALL read `.kiro/EVIDENCE.md` and each spec file of 04:19.2 as committed at the build commit (HEAD), never from the working copy, and IF the working copy of any of those files differs from its committed copy, THEN a local build SHALL print a warning naming each such file and continue, and a build in CI SHALL fail and publish nothing. (Changed in revision 4: a local build reads the committed copy and warns; only the CI build fails on a difference. Revision 3 failed every build on a difference.)
8. THE Web_Build SHALL compute the counts of 04:19.3 and 04:19.4 at build time into one static file holding each count, its source paths and the commit, and THE Haunted_Directory SHALL compute no count in the browser.
9. THE Build_Panel SHALL state only what the files of 04:19.2 say: every sentence it shows is a row of `.kiro/EVIDENCE.md` or a fixed label from `content/`, and no label calls a logged failure a bug.
10. THE Web_Build SHALL ship from `.kiro/EVIDENCE.md` only the counts and the ten rows of 04:19.5, and SHALL ship no other row and no copy of the whole file.
11. IF `scripts/kiro/pii_lint.py` (its `scan_text` patterns with the allowlist) finds anything in the text the Build_Panel ships, THEN THE Web_Build SHALL fail, name the row and the kind of finding, and publish nothing.
12. IF the text the Build_Panel ships contains an absolute path inside a user home directory (`C:\Users\`, `/home/` or `/Users/`) or a NUCC taxonomy code, THEN THE Web_Build SHALL fail, name the row, and publish nothing.
13. WHERE the repository URL is set in the build config, THE Build_Panel SHALL link to the specs (`.kiro/specs/`), the hooks (`.kiro/hooks/`) and the steering files (`.kiro/steering/`) in that repository at the build commit, as tree URLs of the form `{repositoryUrl}/tree/{commit}/{path}`. (Changed in revision 3: the URL is the one value of 04:19.16. Changed in revision 7: the URL form is stated.)
14. WHILE the repository URL is unset in the build config, which only a local build allows by 04:19.15, THE Build_Panel SHALL show the paths of 04:19.13 as text with no link, and the sentence "Links to the repository appear here once it is published." (Changed in revision 3: an unset URL is allowed only in a local build.)
15. IF the deploy workflow runs while the repository URL is unset in the build config, or set to a URL other than the repository the workflow runs in (`$GITHUB_SERVER_URL/$GITHUB_REPOSITORY`), THEN THE Web_Build SHALL fail and SHALL deploy nothing. (Added in revision 3.)
16. THE repository URL SHALL be one value in the build config, the URL of the one repository that holds this code and that GitHub Pages deploys from, and no other file under `apps/web/` SHALL hold a repository URL. The value stays unset until the repository is published; this spec records no URL. (Added in revision 3.)
17. THE Build_Panel SHALL show the counts of 04:19.3 and 04:19.4 as figures at the display size, each with its label and one plain sentence from `content/` on what it counts, and SHALL put the per-file counts, the source paths and the commit of 04:19.6 inside a `details` element that is closed when the page loads. (Added in revision 7.)

### Requirement 20: This check's evidence lines in the Technical view

**User Story:** As a technical judge, I want to see the evidence lines the check wrote for one listing, so that I can see the evidence chain mechanism work without mistaking it for the product record.

Priority: scheduled last in spec 04, and the first part cut if time runs short.

#### Acceptance criteria

1. WHEN a check completes, THE Check_Engine SHALL read the evidence lines the spec 02 Check_Coordinator appended in the check's in-memory `--out` directory together with the result, before discarding the directory by 04:1.5.
2. WHERE the Technical view is on, THE Reason_Panel SHALL show the evidence lines of its check as text, in their order, under the heading "This check's evidence lines".
3. WHERE the Technical view is on, THE Reason_Panel SHALL show under that heading the sentence "These lines were kept in memory for this check and discarded with it. They are not the product evidence chain."
4. WHERE the Technical view is off, THE Reason_Panel SHALL show no evidence line.
5. THE Haunted_Directory SHALL keep the evidence lines in memory only, by 04:12.3, and SHALL remove them with their result.

### Requirement 21: Info buttons for every word a newcomer might not know

**User Story:** As a first-time visitor or a judge who has never heard of ghost networks, I want a small "i" button next to every term, label and control I might not know, so that I understand each part of the page without leaving it.

Added in revision 8.

#### Acceptance criteria

1. THE Haunted_Directory SHALL place one Info_Button right after each place listed in the design's "Info button places" table: the terms, labels, verdict names, figures, badges, section headings and controls a newcomer might not know, on the first screen, the stitched panels, the directory, every Listing_Card and Reason_Panel, the candidate prompt, the payoff line, the report control, the paste box and the Build_Panel.
2. THE Info_Button SHALL be a `button` element of type `button` whose accessible name is "About {term}", filled from the `button` template of `content/glossary.json` and the entry's `term`, with `aria-expanded` and `aria-controls` naming its popover, and with no `title` attribute.
3. WHEN the pointer rests on an Info_Button for 400 ms, or at once while another popover is open, WHEN it receives keyboard focus, WHEN the visitor presses Enter or Space on it, or WHEN the visitor taps or clicks it, THE Info_Button SHALL open its popover and set `aria-expanded` to `true`.
4. WHEN the visitor presses Escape, THE Haunted_Directory SHALL close every open popover and leave focus where it is; WHEN a pointer press lands outside an open Info_Button and its popover, THE Haunted_Directory SHALL close that popover; WHEN keyboard focus moves to any element, THE Haunted_Directory SHALL close every popover other than that element's own, so that an open popover never covers the focused control (WCAG 2.2, 2.4.11); WHEN the visitor taps or clicks an Info_Button whose popover a tap or click opened, THE Haunted_Directory SHALL close it. (Changed in revision 8 during task 15.5: the focus rule replaces "the Info_Button loses focus while no pointer rests on it", after the focus test found a popover held open by a resting pointer over the next control.)
5. THE popover SHALL open below the line of its Info_Button, SHALL not overlap the element or text the Info_Button follows, and SHALL stay inside the viewport from 320 px wide up.
6. THE popover SHALL hold, as text and only while it is open, the `tip` of the entry of `content/glossary.json` whose `id` the Info_Button carries, and the Info_Button SHALL name the popover in `aria-describedby`.
7. EACH `tip` SHALL be plain words in one or two sentences of fewer than 30 words, SHALL pass `scripts/kiro/copy_lint.py`, and THE Web_Build SHALL fail when a `tip` breaks this or an Info_Button names an id with no entry.
8. THE Haunted_Directory SHALL draw every Info_Button and its popover with one component in `apps/web/src/ui/infodot.ts`, and the Web_Build SHALL write the build-time Info_Buttons of `index.html` with the same markup.
9. THE Info_Button SHALL be a target of at least 44 by 44 CSS pixels with the focus ring of 04:14.2, and SHALL not move the text it sits in.

### Requirement 22: The "New here?" strip

**User Story:** As a first-time visitor, I want three short steps above the main action that say what the page does, what to press and how to read the result, so that I can start without reading the whole page.

Added in revision 8.

#### Acceptance criteria

1. THE first screen SHALL show, after the citation of 04:9.5, a region with the heading "New here?" and three numbered steps from `content/haunted-directory/first-screen.json`: what this page does, what to press, and how to read the result. (Changed in revision 10, task 16.3: revision 8 put it above "Check the directory", where it pushed the button below the first viewport at 390 by 844 px against 04:9.11; the user's design prompt of Dec 3, 2026 places it after the citation.)
2. THE region SHALL offer the control "Close these steps", and WHEN the visitor activates it, THE Haunted_Directory SHALL hide the three steps, show the control "Show the three steps" in its place, and move focus to it.
3. WHEN the visitor activates "Show the three steps", THE Haunted_Directory SHALL show the three steps again, remove the value of 04:22.4, and move focus to "Close these steps".
4. WHEN the region is closed, THE Haunted_Directory SHALL write the value `closed` under the key `unghost-newcomer` in `sessionStorage`, and WHEN the page loads with that value, THE Haunted_Directory SHALL show the region closed, so it stays closed for the browser session.
5. THE region SHALL keep its size when it closes or opens, so that no other element of the page moves.
6. THE region SHALL not be a primary action: "Check the directory" stays the first screen's one primary action (04:9.6).

### Requirement 23: Established usability principles, checked by tests

**User Story:** As a judge, I want the page to follow established usability and accessibility principles, with each one checked by a test where a test can express it, so that the design is intentional and not a claim.

Added in revision 8.

#### Acceptance criteria

1. THE spec 04 design SHALL hold one table of the principles applied: Nielsen's ten usability heuristics, WCAG 2.2 AA (target size, focus not obscured, contrast, reflow at 320 px), one primary action per screen, and plain-language results first with details on demand; for each, where the page meets it and the test that checks it, or why no test can.
2. THE Haunted_Directory SHALL give every interactive target at least 24 by 24 CSS pixels (WCAG 2.2, 2.5.8) and keep 04:14.5.
3. WHEN any control receives keyboard focus, THE Haunted_Directory SHALL keep it at least partly in view and not covered by another element of the page (WCAG 2.2, 2.4.11).
4. THE Haunted_Directory SHALL show no horizontal overflow and lose no content at 320 px wide (WCAG 2.2, 1.4.10).
5. THE Haunted_Directory SHALL have exactly one primary action, "Check the directory", styled as the one accent fill.
6. THE Listing_Card SHALL show the plain label before any technical value, with the reasons in a closed Reason_Panel and the raw values in the Technical view, which is off by default.

### Requirement 24: A real listing

**User Story:** As a patient with a real listing in hand, I want the page to tell me honestly why it cannot check it and how I can, so that I am not left with a tool that refuses every real NPI.

Added in revision 9 (numbered 21 in the prompt of Dec 3, 2026; 21 to 23 were already used by revision 8).

#### Acceptance criteria

1. THE Web_Build SHALL write a section "Check a real listing" (`section.real-listing`, `h2#real-listing-heading`), placed after the paste box and before "What is stitched together", with its words from `content/haunted-directory/real-listing.json`: its heading in `index.html` and its body in the later part of 04:16.11, which fills it in place. (Changed in revision 10: revision 9 said the whole section was in `index.html` and needed no script.)
2. THE section SHALL say that the page checks made-up listings only, that a web page cannot ask the federal provider registry (NPPES) itself because the registry accepts no requests from other websites, and that the taxonomy code set's licence keeps it off the page; and SHALL say, as its own sentence, what the tool sends and to whom.
3. THE section SHALL give the steps of the README section "Check a real listing" as an ordered list, each command in a code block, with `{repositoryUrl}` filled from the build config, and a link to that README section; WHILE the repository URL is unset, it SHALL show the `noRepository` sentence of 04:19.14 in place of the clone line and the link.
4. THE section SHALL add no request to the page: it holds text and links only, and names no real provider, NPI, office or person.
5. WHEN `uv run unghost check` runs with `--report`, THE command SHALL print after the verdict the same plain-text report the Report_Builder builds for a `GHOST` or `LIKELY_GHOST` result, and the page's `noReportRecordsMatch` or `noReportUnknown` line otherwise; a replay result (`replay.recorded: true`) SHALL start with the sample marker of 04:10.7 and a live result SHALL not.
6. THE report of 04:24.5 SHALL take its words only from `content/haunted-directory/report.json`, `labels.json`, `signals.json`, `sources.json`, `dates.json` and `page.json` (the score, NPI, listing and source date words the page's report uses), read from the repository root, and IF one is missing, THEN the command SHALL fail with a plain message naming the file, before it checks or writes anything; 04:10.4 to 04:10.6 hold for it. (Changed in revision 10, task 16.11: `page.json` added, as the task 16 notes found.)
7. THE Web_Build SHALL run a test that, for every demo listing and for one pasted synthetic listing that gives only a name, an NPI and a state, compares the text of 04:24.5 with the report text the page builds, byte for byte. (Changed in revision 11, task 17.1: the pasted listing with missing fields is added.)

### Requirement 25: The close and motion feedback

**User Story:** As a visitor who reached the end of the page, I want it to end with the name, what it does and where to go next, and I want every control to answer my press, so that the page feels finished.

Added in revision 9 (numbered 22 in the prompt of Dec 3, 2026).

#### Acceptance criteria

1. THE Web_Build SHALL write after `</main>` a `footer.page-close`, filled by the later part of 04:16.11, with the name "Unghost" at the display size, one sentence from `content/haunted-directory/page.json` `close`, and two links: to `#real-listing-heading` and to the repository URL, or the `noRepository` sentence while it is unset. (Changed in revision 10: the footer's contents come from the later part.)
2. WHEN the payoff line of 04:8.14 shows, THE primary button SHALL take the secondary style with its words unchanged.
3. WHEN "Check the directory" is activated with a pointer and reduced motion is off, THE page SHALL scroll smoothly to the directory; WHEN it is activated from the keyboard, THE page SHALL move there at once.
4. WHERE the visitor's system asks for reduced motion, THE motion of 04:25.2 and 04:25.3, the button transitions, the popover entrance and the payoff entrance SHALL not run, by 04:14.6.

## Not in scope

From product.md and decision 0002:

- Live NPPES requests, or any request to a registry, issuer or other host, from the page. The page is replay only (04:17.5).
- Real provider data of any kind: real listings, real NPIs, real registry replies, the real Deactivation File, the NUCC code set.
- Accounts, sign-in, developer keys and the console.
- Saving, sharing or linking results (product.md's 30-day shareable results belong to a later spec).
- The public API and the MCP server (deferred by decision 0002).
- Verification calls and the Verified state (spec 07).
- Screenshots or pasted free text turned into listings (spec 03). This page reads only the spec 02 JSON listing form.
- One insurer's audit and its Ghost Rate (spec 05). This page shows no Ghost Rate.
- The No Surprises Act letter, regulator complaint and delisting letter (spec 06). The report of requirement 10 is a short copyable summary, not one of those letters.
- Any AWS resource (decision 1 of revision 2).
- Moving `FetchResult`, `Hop` and `Limits` out of `unghost.common.http_safe` (decision 2 of revision 2).
- The spec 02 change itself. It is written and approved in spec 02 (requirements revision 8, design revision 7); this spec only consumes it.

## Open questions of revision 1, all closed in revision 2

Each question keeps its revision 1 text, followed by its answer.

1. **GitHub Pages or AWS Amplify Hosting.** Pages: no AWS cost or CDK, but no response headers, so `frame-ancestors`, `X-Content-Type-Options`, `X-Robots-Tag` and a custom HSTS cannot be set (04:13.3), and the repository has no GitHub remote yet (`.kiro/README.md`). Amplify: all headers (04:13.4) through a custom headers file, but it needs CDK under `infra/`, which does not exist yet, GitHub OIDC, tags and a budget line. Recommendation: Pages for the hackathon build, with the meta policy of 04:13.2.

   **Closed in revision 2.** GitHub Pages, with the meta policy of 04:13.2. No AWS resource. Changed: 04:12.7, 04:13.2, 04:13.3, 04:17.1, 04:17.2. Retired: 04:13.4, 04:17.3.

2. **Modules on the replay check path under Pyodide.** Read from the import lines on Nov 26, 2026. The replay check path (`cli/main.py`, `check/*`, `common/*`, `evidence/*` and the `puf` modules they import) imports:
   - `common/http_safe.py` at module level, from `check/nppes.py` and `check/replay.py` (for `FetchResult`, `Hop`, `Limits`) and from `puf/fetch.py`, which `check/nppes.py` imports for `TRANSIENT_ERRORS`. `http_safe.py` imports `socket`, `ssl` and `urllib3` at module level. Under Pyodide, `socket` imports but cannot connect, `ssl` is an optional Pyodide package that must be loaded (it brings OpenSSL and adds to the engine payload), and `urllib3` is a Pyodide package. Replay never constructs `SafeTransport` (`cli/main.py` imports it inside `main` on the live path only, line 134), so these modules are imported and never called. Options: load `ssl` and `urllib3` (simplest, larger payload), or an import shim for `ssl` (04:1.9). Either way the wheel still contains the `SafeTransport` class, so "the bundle contains no live transport" holds for the page's own code and for what runs (04:17.5, 04:17.6), not for the bytes of the wheel. Removing it from the wheel needs `FetchResult`, `Hop` and `Limits` moved out of `http_safe.py`, a spec 02 change.
   - `common/storage.py`: `LocalBlobStore.put_if_absent` writes with `os.link` (a hard link) from a temporary file, and `put_if_match` retries `os.replace` with `time.sleep(0.02)` on `PermissionError`. Whether Emscripten's in-memory file system supports `os.link` is not known here; if it does not, every store write fails and the check cannot run through `main`. This is the highest risk: a spike in design must try it. The fallback is a browser store passed to `run_check` directly, which would no longer be the demo command path of 04:1.2 and would need 04:1.2 and 04:3.1 changed. `boto3` and `botocore` are imported only inside `S3BlobStore`, so they are not needed. `threading.Lock` (in `storage.py`, `clock.py`, `nppes.py`) works in Pyodide, which has locks but cannot start threads; the check starts no thread.
   - `check/deactivation.py` and `puf/parse.py` import `openpyxl` at module level, and `puf/workbook.py` imports `defusedxml`. `openpyxl` (with `et_xmlfile`) is a Pyodide package; `defusedxml` and `rfc8785` (`common/hashing.py`) are pure Python wheels to vendor. `zipfile`, `bisect`, `csv`, `hashlib`, `unicodedata`, `uuid`, `importlib.resources` and `weakref` are in the standard library and work in Pyodide.
   - `pyarrow` is imported only by `puf/table.py`, which only `puf/coordinator.py` imports; the check path does not import it, so it is left out (04:1.8). The wheel's metadata lists `boto3`, `pyarrow` and the rest as dependencies, so the wheel must be installed without its dependencies and the needed ones installed one by one.
   - Python version: `requires-python` is `>=3.12,<3.13`. Pyodide 0.27.x ships Python 3.12.7 (Pyodide change log); later Pyodide releases are expected to move to Python 3.13 and would need the constraint widened. Pin 0.27.x (04:1.7).
   - `time.sleep` is reached only by `SystemClock.sleep` (never called in replay, design "Two clocks") and the Windows retry above.

   **Closed in revision 2.** A spike is the first task (04:1.13). 04:1.1 and 04:1.2 stay. A missing `os.link` is provided by an import shim listed in the design (04:1.9) instead of leaving the demo command path. `ssl` and `urllib3` load as Pyodide packages first (04:1.11); `ssl` becomes a shim only if the measured payload breaks the budget (04:1.12). `FetchResult`, `Hop` and `Limits` stay in `http_safe.py`; the `SafeTransport` class is present in the wheel and never constructed on the page (04:17.5, 04:17.10). If the spike fails even with shims, the build-time fallback applies, recorded in a decision record (04:1.14 to 04:1.17, 04:11.5).

3. **Picking a candidate gives `UNKNOWN` with the demo set as committed.** The replay manifest has no lookup by number for 3000000067 or 3000000075, so 04:5.4 always applies. Should spec 02's demo set gain two recorded replies (a spec 02 change, generated by the Demo_Generator, with their sidecars), so that picking shows a resolved check, for example one `RECORDS_MATCH` and one that is not? Until then "pick" demonstrates the refusal to guess, which is honest but less instructive.

   **Closed in revision 2.** Yes. The spec 02 change adds lookups by number for 3000000067 and 3000000075, one that comes out `RECORDS_MATCH` and one that does not. Before it lands: 04:5.7. After: 04:5.8. Parity for both phases: 04:3.6.

4. **The tombstone date is in prose only.** A spec 02 result carries the deactivation date only inside the `npi_deactivated` reason's `detail` ("... deactivated on 2025-03-14.") and in the Deactivation File row its `source_record_ref` cites (a `locator` such as `row 3`). 04:4.3 asks for the date of the cited row. Should the page read that row from the in-memory index, or should spec 02 add a structured date to the reason (a spec 02 change that alters result bytes, so parity tests and P2.18 would move together)? Parsing the `detail` sentence is not proposed.

   **Closed in revision 2.** The spec 02 change adds a structured deactivation date to the `npi_deactivated` reason, named `deactivated_on` here as a placeholder until spec 02 requirements revision 8 fixes the name. The page parses no sentence and computes nothing (04:4.14). Before it lands the epitaph has no date (04:4.12); after, it has the date (04:4.13). Items 3 and 4 are one spec 02 change, approved before any code, built test first, with the demo files regenerated once and the parity and P2.18 expectations updated together. It is its own task group after the plain page works.

5. **Performance numbers are proposed, not measured.** 200 KB for the first screen (04:16.1), 15 MB for the engine payload (04:16.5) and 3 seconds per demo check (04:16.6). The Pyodide 0.27 runtime and standard library alone are several MB compressed, and loading `ssl` adds OpenSSL. The 60 second engine timeout of 04:8.6 is also proposed. Measure in the design spike and confirm or change.

   **Closed in revision 2.** The spike measures payload and timing, and design.md sets the budgets from the measurement (04:16.1, 04:16.5, 04:16.6, 04:8.6). The first screen never waits for the engine (04:16.3, 04:16.4), and LCP 2.5 seconds and Lighthouse 90 stay (04:16.2).

6. **Manual trigger name for the hook.** The existing hooks in `.kiro/hooks/` all use the `"version": "v1"` format with triggers `PostFileSave`, `PostToolUse`, `PreToolUse` and `PostTaskExec`; none is manual, so the repository has no convention for one. The trigger list of this hook format, as the hook tool documents it, has no manual trigger; `userTriggered` is the manual trigger of Kiro's other hook file format (`.kiro.hook`). Which one should `design-inspector` use: a `.json` hook with a trigger name to be confirmed, or a `.kiro.hook` file with `userTriggered`?

   **Closed in revision 2.** Try a `.kiro.hook` file with `userTriggered`, fired once by hand. If it is seen to run, keep it (branch A); if not, create no hook file, document the command that runs the haunter agent by hand, and log each run through `scripts/kiro/evidence.py` (branch B). No file in `.kiro/hooks/` may describe a hook that never fires. Requirement 18 rewritten: 04:18.1 and 04:18.2 retired, 04:18.3 to 04:18.8 changed, 04:18.9 to 04:18.12 added.

7. **Viewport conflict with the haunter agent.** `haunter.md` and design-system.md ("House rules", rule 1 and rule 5) capture at 1440, 768 and 390 px, saved as `.taste-skill/<route>/<width>-<theme>.png`. This spec asks for 360 and 1280 px, plus reduced motion and a state in the file name (04:18.3, 04:18.5). 04:14.10 checks overflow at all five widths. Should the hook use 360 and 1280 only, add 1440, 768 and 390, or should haunter.md and design-system.md change to 360 and 1280?

   **Closed in revision 2.** haunter.md and design-system.md stay: 1440, 768 and 390 px, light and dark, plus reduced motion captures at 390 and 1440 px (04:18.3). 360 px stays only in the overflow check (04:14.10). 1280 px is dropped from the capture and overflow widths. `.taste-skill/` is required in `.gitignore` (04:18.5).

8. **The product opening line.** product.md asks every surface that tells a story to open with "One therapist. Ten offices. Zero appointments." It reads as numbers about the world, and no source for it is recorded in `docs/sources/`. 04:9.4 allows exactly two world numbers on the first screen. Should the line be left off this page, shown below the first screen as a story with a source to be recorded, or exempted by a decision record?

   **Closed in revision 2.** Left off this page (04:9.9). product.md's opening-line rule waits for a recorded source, and a decision record will settle it.

9. **The Senate figures come from Medicare Advantage plans.** `docs/sources/senate-finance-2023-secret-shopper.md`: both figures and the study size were confirmed on the page as requested (12 plans, 6 states, 120 calls, 18 percent, 33 percent). The release paragraph says "12 different plans"; the chair's remarks on the same page say they were Medicare Advantage plans. 04:9.5 therefore names them as Medicare Advantage plans, which the requested wording did not. The release date, May 3, 2023, is not printed in the page text as fetched; it comes from the hearing record (S.Hrg. 118-574, May 3, 2023) and the search index. Confirm both.

   **Closed in revision 2.** Confirmed. The plans are named as Medicare Advantage plans, and the date is given as the hearing date, May 3, 2023 (S.Hrg. 118-574) (04:9.5). The source record says so and records the user's confirmation.

10. **Pasted real data.** 04:12.2 keeps real data out of what the page ships, but a visitor can paste a listing with a real name or a real NPI. It is checked in memory, answered `UNKNOWN` (`NOT_RECORDED`), and shown back only to that visitor. Should the Paste_Reader instead refuse an NPI that starts with 1 or 2, as 02:13.12 refuses one in a replay manifest, with a sentence that this demo checks synthetic listings only?

    **Closed in revision 2.** Yes. The Paste_Reader refuses it and runs no check (04:6.10), with the sentence "This demo checks synthetic listings only, and every synthetic NPI starts with 3."

11. **The in-memory evidence chain.** Each in-browser check runs the spec 02 Check_Coordinator, which appends evidence lines and publishes an anchor into the in-memory `--out` directory. The page discards them (04:1.5) and shows no evidence chain. Should the Technical view show the in-memory evidence lines for the check, labelled as not part of the product evidence chain, or nothing?

    **Closed in revision 2.** Shown in the Technical view only, labelled as this check's lines, kept in memory and discarded, not the product evidence chain (requirement 20). Scheduled last, and the first part cut if time runs short.

## Additions in revision 2

- A, the signature moment: no check runs until "Check the directory" (04:8.4 retired, 04:8.10 to 04:8.13, 04:9.6, 04:4.11, 04:4.15 to 04:4.17).
- B, the epitaph is the evidence: 04:4.3, 04:4.12 to 04:4.14, 04:14.6, 04:14.8.
- C, the "How this was built" panel: requirement 19.
- No third-party request, fonts and Pyodide from the own origin: 04:12.9, 04:17.4.
- The copy-rules hook pointed at `apps/web/` and `content/`: 04:7.6, 04:7.9, 04:7.10.

## Open questions after revision 2, all closed in revision 3

Each question keeps its revision 2 text, followed by its answer.

1. **Repository URL.** `git remote -v` shows no remote on Nov 26, 2026, so the Build_Panel shows paths without links (04:19.14). Where should the URL be recorded once the repository is published (for example a field in the `apps/web` build config), and is it the same repository GitHub Pages deploys from?

   **Closed in revision 3.** One repository, and GitHub Pages deploys from it. The URL is one value in the `apps/web` build config (04:19.16). A local build may leave it unset and shows the paths as text (04:19.14); the deploy workflow fails if it is unset or names another repository (04:19.15). No URL is recorded here. Changed: 04:19.13, 04:19.14. Added: 04:19.15, 04:19.16.

2. **Paste in the build-time fallback.** 04:1.16 makes the paste control unavailable if the fallback is used, because no checker runs in the browser. Confirm, or name another behavior.

   **Closed in revision 3.** Confirmed: unavailable, with the sentence of 04:1.16, unchanged.

3. **Zoom width.** 04:14.9 keeps the WCAG zoom check at 1280 px wide, because it is a reflow test, not a capture width. Confirm that "drop 1280" applies only to captures and the overflow list.

   **Closed in revision 3.** Confirmed in part: only the captures at 1280 px were dropped (04:18.3). The 200 percent zoom check at 1280 px stays (04:14.9), unchanged. 04:14.10 keeps the overflow widths of revision 2.

## Additions in revision 3

From the answers to the design open questions of design revision 1:

- Evidence hashes of built files: 04:2.8 and 04:2.9 changed, 04:2.13 and 04:2.14 added, with the glossary entries stored listing, built file and source file. The rule fits the real `ghost-deactivated` result (Introduction, "Facts from that result").
- The repository URL: 04:19.13 and 04:19.14 changed, 04:19.15 and 04:19.16 added, with the glossary entry build config.
- The engine payload budget: 04:1.12 and 04:16.5 changed, 04:16.8 to 04:16.10 added.
- The font, Source Sans 3, is a design choice; no criterion names a font, so 04:17.4 is unchanged.

## Open questions after revision 3

None.

## Changes in revision 4

From the user's answers of Nov 26, 2026 to the questions of tasks revision 1:

- Answer 2: a local build reads the committed copy of `.kiro/EVIDENCE.md` and of each spec file and warns about each file whose working copy differs; only the CI build fails (04:19.7 changed).
- Answer 3: every text a visitor can read comes from `content/` or from a value of the result, and a test proves it; `.ts` is not added to the copy lint or the copy-rules matcher (04:7.11 added; 04:7.9 and 04:7.10 unchanged).

## Open questions after revision 4

None.

## Changes in revision 5

From the user's decision 2 of Nov 26, 2026:

- 04:2.6 names all six `source` values spec 02 emits. `state-licence` (the `licence_expired` reason) and `directory` (the `many_addresses` reason) are added, with the words already in `content/haunted-directory/sources.json`: "the state license records (state licensing board files)" and "the insurer's whole directory (every listing in the issuer's directory file)" (04:2.6 changed).

## Open questions after revision 5

None.
