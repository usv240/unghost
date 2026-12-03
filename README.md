# Unghost

Unghost checks a health plan's directory listing against federal public records and says whether the listing looks like a ghost: a provider who is not where the directory says, is not who it says, or does not exist. Every reason names the record it came from, so you can check the answer yourself.

It comes in two forms that run the same Python check. The Haunted Directory is a web page that runs the check inside your browser, with no server, on six synthetic directory listings. The `unghost` command-line tool runs it on your own machine, offline, on the same listings.

## Judges: try it

1. Open the Haunted Directory at https://usv240.github.io/unghost/. There is no login, no account and nothing to install.
2. Press "Check the directory". The page loads the checker (Python running in the browser through Pyodide) and checks the six listings one at a time. When all six are done, the line under "The demo directory" says how many look like ghosts, with "at least" because records alone cannot see every ghost.
3. Press "Show the reasons" on any listing to see each reason, the record it came from and that record's SHA-256 hash. The "Technical details" toggle at the top shows the raw values.
4. On a Ghost or Likely ghost card, press "Show the report for this listing". The card opens the plain-text report a patient could send to the insurer or the state regulator, marked as a sample, with "Copy the report". `uv run unghost check ... --report` prints the same text, byte for byte, which a test checks for every demo listing.
5. Further down, "Check a listing of your own" offers a form of the eight listing fields (made-up listings only). "Check a real listing" holds the "Check a real NPI" box: type a real NPI from any directory, after "Check the directory" has loaded the checker, and press "Check this NPI". The page sends only that NPI to one Unghost server function, which asks the federal registry and returns its answer, and the same Python check runs on it in your browser. The section also says how to run the full check on your own computer.

What each label on the page means:

| Label | What it means |
|---|---|
| Ghost | The records show the listing is wrong: the provider number (NPI) was deactivated, no provider has that NPI, or the provider is registered for a different kind of care. A deactivated NPI is drawn as a tombstone with its date. |
| Likely ghost | Several smaller signs add up: a different address or phone, an old listing, or an old record for someone said to accept new patients. |
| Records match | Every record check agrees with the listing. It does not mean anyone confirmed the office answers or takes patients. |
| Unknown | The records could not settle it, for example because two providers share the name and Unghost will not guess between them. |

The page shows nothing about a real provider unless you type a real NPI into the "Check a real NPI" box. Every listing, NPI, registry reply and code it ships is synthetic: the NPIs start with 3, which NPPES never issues, the names and streets contain the word Synthetic, and the phones are in the fictional 555-0100 to 555-0199 range. The page sends no request beyond its own files, except the one request of the "Check a real NPI" box when you press its button. It stores only your theme and view choice, and, for the browser session, whether you closed the "New here?" steps.

## Check a real NPI on the page

The NPPES NPI Registry API sends no CORS header, so a web page cannot read its answer. The NPI forwarder is one AWS Lambda function URL that takes `POST {"npi": "<10 digits>"}`, checks the NPI check digit, asks `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>` once, and returns the registry's JSON unchanged:

```text
https://suapjngyddrtnaudoqmhf4onyu0mrekb.lambda-url.us-east-1.on.aws/
```

It stores nothing and logs only counts, never the NPI, an IP address or a body (`services/npi-forwarder/handler.py`). Its guards are in `infra/npi-forwarder/template.json`: a role that can write only its own logs and traces, reserved concurrency 2, CORS from `https://usv240.github.io` only, 10 checks a minute per client and 60 per instance, logs kept 1 day, and the AWS account's budget alerts. The page runs the same Python check on the returned JSON, as a live check with that one reply (`apps/web/src/engine/live.ts`). The page has neither the NUCC code set (its license forbids redistribution) nor the Deactivation File, so the specialty, and whether an NPI the registry does not know was deactivated, show as not checked; the command-line tool below checks both. Decision 0005 (`docs/decisions/0005-mcp-server-and-npi-forwarder.md`) records why it exists.

To deploy your own copy, with the AWS CLI, from the repository root (it was deployed this way on Dec 3, 2026):

```text
aws cloudformation package --template-file infra/npi-forwarder/template.json --s3-bucket <a bucket you own> --use-json --output-template-file out/npi-forwarder-packaged.json
aws cloudformation deploy --template-file out/npi-forwarder-packaged.json --stack-name unghost-npi-forwarder --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND
```

Then put the `FunctionUrl` output in `apps/web/build.config.json` as `npiForwarderUrl`, and your page's origin in `AllowOrigins` in the template.

## Check a real listing

The web page only checks the six synthetic listings. To check a real listing from an insurer's directory, run the command-line tool in live mode on your own machine. You need [uv](https://docs.astral.sh/uv/), Python 3.12 and a network connection. Live mode reads only public data. Its only network requests are the two downloads below and the registry lookups.

1. Install, from the repository root:

   ```text
   uv sync
   ```

2. Download the provider taxonomy classes:

   ```text
   uv run python scripts/nucc_classes.py
   ```

   This downloads the NUCC Health Care Provider Taxonomy code set, version 26.1 (https://www.nucc.org/images/stories/CSV/nucc_taxonomy_261.csv), into `docs/sources/nucc/`, refuses it unless its SHA-256 matches the one recorded in `docs/sources/nppes-verified.md`, and writes the mental health classes the check uses. Licence note: the code set is copyright American Medical Association on behalf of the NUCC, and its terms forbid changes, derivative works and distribution outside the US. So it is downloaded to your machine, never committed (all three files are gitignored), and this project is not endorsed by the AMA or the NUCC.

3. Download the NPPES Monthly NPI Deactivation File (Version 2, a zip of about 2.6 MB) from the CMS page https://download.cms.gov/nppes/NPI_Files.html, section "Monthly NPI Deactivation File Version 2 (V.2)". The file name carries its date, for example `NPPES_Deactivated_NPI_Report_110926_V2.zip`. Without it the tool still runs, but it reports the deactivation check as not checked and never says "no such provider" from an empty registry answer.

4. Write the listing as you see it in the directory into a JSON file, for example `listing.json`. Use the fields of `fixtures/check-demo/listings/records-match-synthetic.json`: `name`, `npi` (10 digits, as text, or `null` if the directory shows none), `specialty`, `address`, `phone`, `state`, `last_updated_on` (YYYY-MM-DD) and `accepting`. Leave out anything the directory does not show.

5. Run the check:

   ```text
   uv run unghost check --listing listing.json --deactivation-file NPPES_Deactivated_NPI_Report_110926_V2.zip --out out/live
   ```

   The tool looks the provider up in the live NPPES NPI Registry API (https://npiregistry.cms.hhs.gov/api/?version=2.1), by NPI, or by name when the listing has no NPI, and never guesses an NPI from a name. The first run builds an index of the Deactivation File and says how long it took; later runs read the stored index.

It prints a verdict: the Ghost Score from 0 to 100 and the label, then one line per reason, each with its status and the record it came from. Add `--json` for the whole result, with the SHA-256 of every stored reply. Add `--report` to print, after the verdict and a blank line, the plain-text report the web page builds for a listing the check finds wrong (`GHOST` or `LIKELY_GHOST`), ready to copy; for any other label it prints the page's one line saying why there is no report. It reads its words from `content/haunted-directory/`, so run it from the repository root, for example `uv run unghost check --listing listing.json --deactivation-file NPPES_Deactivated_NPI_Report_110926_V2.zip --out out/live --report`. A live report carries no sample line; the offline demo's reports start with "Sample report built from synthetic demonstration data. Do not send it." The replies, the result and the evidence lines are written under `out/live/`, which git ignores. Live mode and the offline demo cannot share an `--out` folder; the tool refuses a folder used by the other mode. In the spec 02 task 9 rerun of the task 8 live check, one real listing checked this way, by NPI and again by name, took under 1 second with one NPPES request each (`docs/status.md`).

## Run the same check on the command line, offline

You need [uv](https://docs.astral.sh/uv/) and Python 3.12. From the repository root:

```text
uv sync
```

These six commands check the same six made-up listings against recorded replies from the federal provider registry (NPPES). They need no network, no AWS account and no download. Each command shows a different label.

```text
uv run unghost check --listing fixtures/check-demo/listings/ghost-deactivated-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-deactivated
uv run unghost check --listing fixtures/check-demo/listings/ghost-no-such-provider-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-no-such-provider
uv run unghost check --listing fixtures/check-demo/listings/ghost-specialty-mismatch-synthetic.json --replay fixtures/check-demo --out out/demo/ghost-specialty-mismatch
uv run unghost check --listing fixtures/check-demo/listings/likely-ghost-synthetic.json --replay fixtures/check-demo --out out/demo/likely-ghost
uv run unghost check --listing fixtures/check-demo/listings/records-match-synthetic.json --replay fixtures/check-demo --out out/demo/records-match
uv run unghost check --listing fixtures/check-demo/listings/unknown-two-candidates-synthetic.json --replay fixtures/check-demo --out out/demo/unknown-two-candidates
```

Add `--json` to any command to print the whole result as JSON. Each command writes its stored replies and results under its own `out/demo/` folder, which git ignores. A CI test checks on every push that the web page and these commands give the same result, byte for byte.

## What the output means

The first line is the Ghost Score, from 0 to 100, and the label. The lines after it are the reasons, one per check, each with its status: fired, clear, not checked or not applicable. A fired reason adds points or, for the serious ones, makes the listing a ghost on its own.

| Label | In plain words |
|---|---|
| `GHOST` | The records show this listing is wrong: the NPI was deactivated, no such provider exists, or the provider is registered for a different kind of care. |
| `LIKELY_GHOST` | Several smaller signs add up to 50 points or more: a different address or phone, an old listing, or an old record for someone said to accept new patients. |
| `RECORDS_MATCH` | Every record check was made and agrees with the listing. The records agree; it does not mean anyone confirmed the office answers or takes patients. |
| `UNKNOWN` | The records could not settle it, for example because two providers share the name and Unghost will not guess between them. |

Records cannot see every ghost: an office that never answers can still match its records. So a ghost count from records alone is a lower bound, and Unghost writes it as "at least". Each reason lists its source (`nppes-api`, `nppes-deactivation`, `nucc-taxonomy` or `listing`) and, in the JSON, the stored bytes and SHA-256 it was based on. In the offline demo the last line says the replies are recorded synthetic data.

## How Kiro built this

- Specs: `.kiro/specs/` holds three specs (01 ingest of the CMS file, 02 the ghost check, 04 the Haunted Directory; 03 paste mode and the later numbers are scheduled after submission, `docs/decisions/0002-spec-order-after-scope-cut.md`), each with requirements, a design and a task list, every change recorded as a dated revision row. The page's "How this was built" section counts those rows. Spec 04's round 3 (requirements 21 to 23, task 15) added the "i" buttons, the "New here?" steps and a table of usability principles, each tied to the test that checks it.
- Spec-driven compared with chat: spec 02 tasks 1 to 7 were first run in chat, not from the task list (commit 179f985, d997b00 before the history rewrite of `docs/history-rewrite.md`). The task hook never saw them, so they were committed by hand and have no evidence log line. Every later task ran from a task list, test first where a test can express it.
- Hooks: `.kiro/hooks/` holds eight hooks: commit each finished task, log property-test failures, block commits with secrets or personal data, lint product copy, validate fixtures, re-derive the properties when requirements change, re-verify the call script, and the design inspector. `.kiro/README.md` says which have run.
- Steering: `.kiro/steering/` holds ten files. Product, data rules, testing, AWS, copy and security load always; design system, API, legal and calling rules load when a matching file is open.
- Custom agents: `.kiro/agents/` defines seven: verifier, scribe, haunter, auditor, juror, prosecutor and defender. `.kiro/README.md` records which have run so far.
- MCP settings: `.kiro/settings/mcp.json` enables the AWS MCP server, Playwright and Context7, and lists the project's own server and two GitHub servers, disabled.
- Property-based tests: `properties/` holds the Hypothesis (Python) and fast-check (TypeScript) tests, each named by its property id, such as P4.14, with the criteria it validates. They are written before the code they test.
- `.kiro/EVIDENCE.md`: the Kiro evidence log, append-only and written only by hooks through `scripts/kiro/evidence.py`. The web page shows its count of property-test failures and its last ten lines.
- The last stretch, spec 04 tasks 7, 11.1, 13, 14, 15 and 16 from Dec 2 to Dec 3, 2026, was driven from the Kiro CLI. Task 16 kept the 200,000-byte first-screen budget by splitting the page: the first screen is `index.html`, `styles.css`, `main.js` and the font, 178,168 bytes compressed, and the rest loads after first paint from the page's own files (`docs/decisions/0004-first-screen-split.md`). IDE hooks that do not fire there were run by hand, `scripts/kiro/task_commit.py` after each task, as the task notes record.

## Where things are

- Specs, with requirements, design and tasks for each slice: `.kiro/specs/`.
- Kiro hooks: `.kiro/hooks/`, described in `.kiro/README.md`.
- The Kiro evidence log, written only by hooks: `.kiro/EVIDENCE.md`.
- Plan and design documents: `docs/plan/`.
- How the numbers are made: `docs/methodology.md`.
- Verified facts about the sources: `docs/sources/`.

## Third-party material and pre-existing work

All code and documents in this repository were written from Nov 7, 2026, the date of the first commit (691d882), inside the Oct 30 to Dec 4, 2026 submission period. No code written before then is included. The only material not written for this project is listed below: libraries, the Python runtime in the browser, one font and public data.

### Shipped in the web page

| Material | Version | Licence | Where it comes from |
|---|---|---|---|
| Pyodide (Python 3.12.7 compiled to WebAssembly, with the Python standard library) | 0.27.8 | Mozilla Public License 2.0; the standard library under the Python Software Foundation License | The release tarball, pinned by SHA-256 in `apps/web/engine-lock.json` and served from the page's own origin |
| Pyodide packages: micropip 0.9.0, packaging 24.2, urllib3 2.2.3, ssl 1.0.0, openssl 1.1.1w | as listed | micropip: MPL-2.0; packaging: Apache-2.0 or BSD-2-Clause; urllib3: MIT; ssl: Python Software Foundation License; openssl: OpenSSL License and SSLeay License | The same Pyodide release |
| Python wheels: rfc8785 0.1.4, defusedxml 0.7.1, openpyxl 3.1.5, et_xmlfile 2.0.0 | as listed | rfc8785: Apache-2.0; defusedxml: Python Software Foundation License; openpyxl: MIT; et_xmlfile: MIT | PyPI, pinned by SHA-256 in `apps/web/engine-lock.json` |
| Source Sans 3, variable upright font | 3.052R | SIL Open Font License 1.1, Reserved Font Name "Source"; shipped unchanged with its licence as `fonts/OFL.txt` | The adobe-fonts/source-sans release 3.052R on GitHub, pinned by SHA-256 |

### Used to run, build and test

| Package | Version | Licence |
|---|---|---|
| openpyxl, defusedxml, rfc8785 (also above) | 3.1.5, 0.7.1, 0.1.4 | MIT, PSF License, Apache-2.0 |
| pyarrow | 26.0.1 | Apache-2.0 |
| urllib3 | 2.8.0 | MIT |
| boto3 | 1.43.126 | Apache-2.0 |
| hatchling (build backend) | 1.25 or later | MIT |
| pytest, pytest-xdist | 8.4.2, 3.8.0 | MIT |
| Hypothesis | 6.170.15 | MPL-2.0 |
| import-linter | 2.16 | BSD-2-Clause |
| moto | 5.2.5 | Apache-2.0 |
| ruff | 0.16.4 | MIT |
| tzdata | 2026.6 | Apache-2.0 |
| fontTools, with brotli and zopfli (reads the font in a build check; nothing from it ships) | 4.69.1, 1.2.1, 0.4.3 | MIT, MIT, Apache-2.0 |
| esbuild | 0.28.2 | MIT |
| TypeScript | 7.0.2 | Apache-2.0 |
| Vitest | 4.1.12 | MIT |
| fast-check | 4.11.0 | MIT |
| jsdom | 29.1.1 | MIT |
| Playwright Test | 1.65.1 | Apache-2.0 |
| axe-core for Playwright | 4.13.0 | MPL-2.0 |
| Lighthouse | 13.6.0 | Apache-2.0 |

Versions are the locked ones in `uv.lock` and `apps/web/package-lock.json`, except hatchling, which `services/pipeline/pyproject.toml` asks for as 1.25 or later. The licences are those declared in each package's own metadata.

### Data

- CMS Machine-Readable URL Public Use File, the NPPES NPI Registry API and the NPPES Monthly NPI Deactivation File: public data published by the Centers for Medicare & Medicaid Services. `fixtures/puf/` holds small samples of the public use file with their source URL and SHA-256. The web page and the offline demo use synthetic stand-ins in the same formats, and no real NPI ships in the page.
- Health Care Provider Taxonomy code set: copyright American Medical Association on behalf of the NUCC. Not endorsed by the AMA or the NUCC. The code set is not included in this repository or the web page; `python scripts/nucc_classes.py` downloads it from the NUCC for the command-line tool. The demo uses synthetic `SYN` codes in its place.

## License

Apache-2.0, see `LICENSE`. The license covers this repository's code and documents, not the third-party data above.
