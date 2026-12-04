# Unghost

People who finally call for help deserve a real therapist on the line. Senate staff got an appointment only 18 percent of the time. (Senate Finance Committee secret shopper study, 120 calls to 12 Medicare Advantage plans, May 3, 2023: "Staff could only make appointments 18% of the time"; `docs/sources/senate-finance-2023-secret-shopper.md`.)

## More than 8 in 10

listed, in-network mental health providers that Senate Finance Committee staff tried to reach were ghosts: unreachable, not taking new patients or not in the network (the same study: "More than 80% of the listed, in-network, mental health providers staff attempted to contact were therefore "ghosts""). Unghost checks a directory listing against federal records before you call, and cites the record behind every reason.

On Dec 4, 2026, its unchanged check read 300 real Florida Marketplace directory listings and found at least **54 of 300** naming a mental health specialty that the provider's federal record does not hold (`docs/field-study.md`). The people it can help: 23.1 million people picked a Marketplace plan for 2026 (CMS, Mar 27, 2026; `docs/sources/cms-2026-open-enrollment.md`), and federal law asks their plans to verify directory information at least every 90 days (42 U.S.C. 300gg-115(a)(2)(A)).

Open https://usv240.github.io/unghost/ and press "Check the directory", or type any real NPI into "Check a real NPI".

Tagline: checks therapist listings against federal records.

## What runs live today, what is a labelled example, what comes next

| Part | Status | Where |
|---|---|---|
| The ghost check (ten signals, the Ghost Score, cited reasons) | Live: the same Python function in the page (Pyodide), the command line and the MCP server | `services/pipeline/src/unghost/check/` |
| "Check a real NPI" on the page | Live: the real NPPES API and the current NPPES Deactivation File, through one guarded Lambda function | `services/npi-forwarder/`, `infra/npi-forwarder/template.json` |
| The field study of 300 real Florida listings and 200 control NPIs | Live, measured Dec 4, 2026; counts only | `docs/field-study.md`, `docs/field-study/*.json` |
| The letter to your plan, citing 42 U.S.C. 300gg-115, with a dated reliance record | Live, written in your browser and sent nowhere | `apps/web/src/letter/` |
| The six demo listings of "The demo directory" | Labelled example: synthetic listings and recorded registry replies, every name ending in Synthetic | `fixtures/check-demo/` |
| The courtroom of four Kiro agents | Labelled example: run on two synthetic listings | `docs/agent-runs/courtroom-2026-12-03-*.md` |
| A disclosed verification phone call (spec 07) | Next: records find at least the ghosts above; a call finds offices that do not answer | `.kiro/steering/product.md` |
| A whole insurer's Ghost Rate (spec 05) and the public API with keys | Next | `docs/decisions/0002-spec-order-after-scope-cut.md` |

## Measured on real records: a held-out evaluation

The check ran unchanged, as the page runs it, on records it had never seen: 300 behavioral health listings drawn at random (seed 20261203) from the public provider directories of 9 Florida Marketplace issuers, and 200 control NPIs drawn the same day from the federal registry (NPPES) and its Deactivation File. No issuer, provider or address is named (`docs/field-study.md`, decision 0006).

| Result on 300 real listings | Listings |
|---|---|
| Ghost: the listing names a mental health specialty, and the provider's federal record holds none | 54 of 300 (18 percent) |
| Likely ghost: smaller mismatches add up to 50 points or more | 26 of 300 (9 percent) |
| Records match | 19 of 300 (6 percent) |
| Records leave it open (UNKNOWN), a listing for a call to settle | 201 of 300 (67 percent) |
| NPI on the Deactivation File | 0 of 300 |

| Controls | Measured | What it teaches |
|---|---|---|
| 100 NPIs from the Deactivation File | 100 of 100 called ghosts | every deactivated NPI is caught |
| 100 active NPIs from the registry (psychologists, counselors, social workers) | 0 of 100 called ghosts or likely ghosts; 46 records match; 54 left open | 53 of the 54 use registry specialty wording that is next to add to the checker's synonyms list; 1 holds a specialty outside mental health |
| 100 active psychiatry NPIs from the registry, run Dec 4, 2026 at 16:26 UTC (`docs/field-study/controls-psychiatry.json`) | 0 of 100 called ghosts or likely ghosts; the specialty signal fired 0 times; 63 records match; 37 left open | 44 of the 54 directory ghosts are listed as psychiatry; on psychiatrists listed as their own records show them, the signal stays quiet, so it fires on a disagreement between directory and registry, not on psychiatry itself |

Records alone find at least these ghosts. Rerun in one line per study, from the repository root after `uv sync` and `python scripts/nucc_classes.py`:

```text
uv run python scripts/field_study.py controls --negative 100 --positive 100 --seed 20261203 --summary docs/field-study/controls.json
uv run python scripts/field_study.py directory --state FL --sample 300 --files-per-issuer 40 --prefix-mib 1 --seed 20261203 --summary docs/field-study/directory.json
```

## Safety, law and privacy

- Unghost is information about public records. It is not legal or medical advice, and it says nothing about any provider's care.
- The law it cites: the No Surprises Act provider directory rules, 42 U.S.C. 300gg-115 (plans verify directory information at least every 90 days, and a patient who relied on a wrong directory pays no more than in-network cost sharing).
- A ghost is a listing the records show to be wrong. Unghost claims no intent by anyone.
- Never stored: the NPI you type (the function holds it for one request and logs counts only), any patient identity, any member id, your IP address. The page keeps only your theme and view choice in the browser. The letter is written in your browser and sent nowhere.
- The field study publishes counts only, and its script refuses to write a summary holding a 10-digit run outside a hash, a foreign URL or an "@" (property P9.1).

## Use this in your own AWS project

`templates/guarded-function/` is the pattern behind the NPI forwarder, ready for your own work: one public Lambda function URL with a role that writes only its own logs, reserved concurrency (2), CORS to one origin, POST only, a request body cap (1,024 bytes) checked before parsing, a rate limit per client (10 a minute, keyed by a salted hash of the IP) and per instance (60 a minute), logs kept 1 day with counts only, and a monthly budget with an email alert at 80 percent (5 USD by default).

1. Copy `template.json`, `handler.py` and `test_handler.py`, and put your work in `work(body)` in `handler.py`.
2. `python -m pytest test_handler.py` (six tests, no network, no AWS; CI runs them too).
3. Deploy:

   ```text
   aws cloudformation package --template-file template.json --s3-bucket <your bucket> --use-json --output-template-file packaged.json
   aws cloudformation deploy --template-file packaged.json --stack-name <name> --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND --parameter-overrides FunctionName=<name> AllowOrigin=https://<your site> BudgetEmail=<your address>
   ```

The Kiro power `powers/guarded-function/` walks an agent through the same steps: `kiro-cli powers install ./powers/guarded-function`, then ask "deploy a guarded function". The check itself is a power too: `powers/ghost-check/` (see "Judges: try it", step 6).

Kiro friction found while building this, with steps and suggested fixes: `docs/kiro-feedback.md`.

## Judges: try it

The web page needs only a browser. The command line needs [uv](https://docs.astral.sh/uv/) and Python 3.12 (`uv` downloads Python 3.12 if it is missing), and a network connection for `uv sync`; after that the demo checks run offline.

1. Open the Haunted Directory at https://usv240.github.io/unghost/. No login, no account, nothing to install. On a phone, the checker (about 17 MB of Python in WebAssembly, Pyodide) downloads only when you press "Check the directory"; on a wider screen it loads after the first screen.
2. Press "Check the directory". It checks six synthetic listings one at a time; the line under "The demo directory" then says how many look like ghosts, with "at least".
3. Press "Show the reasons" on any card. Each reason reads as a question and its answer ("Was the NPI deactivated? Yes."), with the record it came from; "Show the record hashes" opens their SHA-256 values.
4. In "Check a real listing", type a real NPI from any directory into "Check a real NPI" and press "Check this NPI". Only the NPI leaves your browser, to one Unghost server function that asks the federal registry and looks the NPI up in the current NPPES Deactivation File it holds in memory. The card shows the check's label on the registry's answer, with the Deactivation File's answer above it. For a listing that looks like a ghost, "What you can do" writes a letter to your plan, citing 42 U.S.C. 300gg-115, with a dated reliance record and its SHA-256, in your browser; it is sent nowhere.
5. On the command line, from a clone of this repository:

   ```text
   uv sync
   uv run unghost check --listing fixtures/check-demo/listings/ghost-deactivated-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-deactivated
   ```

   The first line it prints is `Ghost Score 90 (GHOST). 10 reasons; see below.` The other five demo commands are in "Run the same check on the command line, offline" below, and print:

   | Listing | First line |
   |---|---|
   | `ghost-deactivated` | `Ghost Score 90 (GHOST). 10 reasons; see below.` |
   | `ghost-no-such-provider` | `Ghost Score 90 (GHOST). 10 reasons; see below.` |
   | `ghost-specialty-mismatch` | `Ghost Score 90 (GHOST). 10 reasons; see below.` |
   | `likely-ghost` | `Ghost Score 60 (LIKELY_GHOST). 10 reasons; see below.` |
   | `records-match` | `Ghost Score 0 (RECORDS_MATCH). 10 reasons; see below.` |
   | `unknown-two-candidates` | `Ghost Score 0 (UNKNOWN). 10 reasons; see below.` |

   CI checks on every push that the page and these commands give the same result, byte for byte (`apps/web/e2e/parity.spec.ts`).
6. In Kiro: `.kiro/settings/mcp.json` enables this project's own MCP server, `unghost-mcp` (`services/mcp/`), with three read-only tools, `list_demo_listings`, `check_listing` and `explain_score`. Open the repository in the Kiro CLI after `uv sync` and ask "list the Unghost demo listings". The `ghost-check` power in `powers/ghost-check/` starts the same server from any folder: set `UNGHOST_REPO` to the path of your clone (PowerShell: `$env:UNGHOST_REPO = "C:\path\to\unghost"`; bash: `export UNGHOST_REPO=/path/to/unghost`), then `kiro-cli powers install ./powers/ghost-check`. Run records: `docs/agent-runs/mcp-2026-12-03.md` and `docs/agent-runs/power-2026-12-03.md`.
What each label on the page means:

| Label | What it means |
|---|---|
| Ghost | The records show the listing is wrong: the provider number (NPI) was deactivated, no provider has that NPI, or the provider is registered for a different kind of care. A deactivated NPI is drawn as a tombstone with its date. |
| Likely ghost | Several smaller signs add up: a different address or phone, an old listing, or an old record for someone said to accept new patients. |
| Records match | Every record check agrees with the listing. It does not mean anyone confirmed the office answers or takes patients. |
| Unknown | The records could not settle it, for example because two providers share the name and Unghost will not guess between them. |

The page shows nothing about a real provider unless you type a real NPI into the "Check a real NPI" box. Every listing, NPI, registry reply and code it ships is synthetic: the NPIs start with 3, which NPPES never issues, the names and streets contain the word Synthetic, and the phones are in the fictional 555-0100 to 555-0199 range. The page sends no request beyond its own files, except the one request of the "Check a real NPI" box when you press its button. It stores only your theme and view choice, and, for the browser session, whether you closed the "New here?" steps.

## Check a real NPI on the page

The NPPES NPI Registry API sends no CORS header, so a web page cannot read its answer. The NPI forwarder is one AWS Lambda function URL that takes `POST {"npi": "<10 digits>"}`, checks the NPI check digit, asks `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>` once, and returns the registry's JSON unchanged. Since spec 09 (decision 0007) it also answers, in the headers `x-unghost-deactivated-on` and `x-unghost-deactivation-file`, whether the current NPPES Deactivation File lists the NPI; it reads that file from CMS into memory at a cold start (360,673 rows in the Nov 9, 2026 file, `.kiro/specs/02-ghost-check/design.md`) and again after 24 hours, and writes no NPI anywhere:

```text
https://suapjngyddrtnaudoqmhf4onyu0mrekb.lambda-url.us-east-1.on.aws/
```

It stores nothing and logs only counts, never the NPI, an IP address or a body (`services/npi-forwarder/handler.py`). Its guards are in `infra/npi-forwarder/template.json`: a role that can write only its own logs and traces, reserved concurrency 2, CORS from `https://usv240.github.io` only, 10 checks a minute per client and 60 per instance, logs kept 1 day, and the AWS account's budget alerts. The page runs the same Python check on the returned JSON, as a live check with that one reply (`apps/web/src/engine/live.ts`). The page does not hold the NUCC code set (its license forbids redistribution), so the specialty shows as not checked there; the command-line tool below checks it. A cold start of the function, with the Deactivation File parse, took 13.8 seconds at 1,024 MB on Dec 4, 2026; later requests took 0.3 seconds (spec 09 task 3.2 notes in `.kiro/specs/09-real-records/tasks.md`). Decision 0005 (`docs/decisions/0005-mcp-server-and-npi-forwarder.md`) records why it exists.

To deploy your own copy, with the AWS CLI, from the repository root (it was deployed this way on Dec 3, 2026):

```text
aws cloudformation package --template-file infra/npi-forwarder/template.json --s3-bucket <a bucket you own> --use-json --output-template-file out/npi-forwarder-packaged.json
aws cloudformation deploy --template-file out/npi-forwarder-packaged.json --stack-name unghost-npi-forwarder --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND
```

Then put the `FunctionUrl` output in `apps/web/build.config.json` as `npiForwarderUrl`, and your page's origin in `AllowOrigins` in the template.

## Check a real listing

The page's demo directory holds six synthetic listings, and its "Check a real NPI" box checks one real NPI without the specialty. To check a whole real listing, specialty included, run the command-line tool in live mode on your own machine. You need [uv](https://docs.astral.sh/uv/), Python 3.12 and a network connection. Live mode reads only public data. Its only network requests are the two downloads below and the registry lookups.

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

Every feature below did a job in this repository, and each names the file and the run record a judge can open. Spec 08 (`.kiro/specs/08-full-kiro-toolbox/`) is the plan for the Dec 3, 2026 round that put the whole toolbox to work.

- Specs: `.kiro/specs/` holds five specs (01 ingest of the CMS file, 02 the ghost check, 04 the Haunted Directory, 08 the Kiro toolbox, 09 real records and the opening order; 03 paste mode and the later numbers are scheduled after submission, `docs/decisions/0002-spec-order-after-scope-cut.md`), each with requirements, a design with numbered correctness properties, and a task list, every change a dated revision row. Spec 02 tasks 1 to 7 were first run in chat, not from the task list (commit 179f985): the task hook never saw them, so they were committed by hand and have no evidence line. Every later task ran from a task list, test first.
- Property-based tests: `properties/` holds the Hypothesis and fast-check tests, each named by its property id with the criteria it validates. `scripts/kiro/property_coverage.py` runs in CI and fails when a property in any design has no test; its first run found 19 spec 01 properties whose tasks decision 0002 deferred, now listed as waiting in spec 01 design revision 7.
- Hooks: `.kiro/hooks/` holds six hooks. Five were seen to fire on their own in the Kiro CLI, with lines in `.kiro/EVIDENCE.md` or the trace `.cache/kiro-hooks/trace.log`: the secrets and personal data block before every commit, property failures turned into evidence lines and GitHub issues, the property re-derivation on every requirements save, and the copy rules and fixture checks on save. The sixth, the task commit, fired in the IDE and is run by hand in the CLI after each task. Two hooks that never ran were removed (`.kiro/README.md`).
- Steering: `.kiro/steering/` holds twelve files. Six load always, four on a file match, and two are manual: `courtroom.md`, the rules of evidence the courtroom agents load, and `design-inspection.md`, the procedure of a user-triggered hook the CLI cannot start.
- MCP: `services/mcp/` is this project's own MCP server, `unghost-mcp`, with three read-only tools over the Python checker (`list_demo_listings`, `check_listing`, `explain_score`; decision 0005). Two Kiro CLI sessions called it 19 times and every demo label agreed with the manifest: `docs/agent-runs/mcp-2026-12-03.md`, with the call log.
- Powers: `powers/ghost-check/` packages the check as a Kiro power: the NPPES and Deactivation File know-how, the ten signals with their points, steering that keeps verdicts cited, and the MCP server. Installed with `kiro-cli powers install`, it activated on keywords in a folder with no Kiro configuration and checked a synthetic listing end to end (`docs/agent-runs/power-2026-12-03.md`). The published AWS Security Analyzer power scanned the deployed NPI forwarder; one finding was fixed (`docs/agent-runs/npi-forwarder-2026-12-03.md`).
- Custom agents and agent hooks: the prosecutor, defender, verifier and juror are CLI agents (`.kiro/agents/*.json`) that run a courtroom on one listing, each in its own `kiro-cli chat --agent <name> --no-interactive` session. A `SessionStart` hook hands each agent the case file and the turns so far; a `Stop` hook checks the evidence log when the agent stops. Transcripts: `docs/agent-runs/courtroom-2026-12-03-ghost-deactivated.md` and `docs/agent-runs/courtroom-2026-12-03-records-match.md`. The auditor and juror also reviewed the submission draft (`docs/agent-runs/`).
- Kiro IDE and CLI: built in the Kiro IDE from Nov 7 to Dec 2, 2026, and in the Kiro CLI 3.8.1 from Dec 2. A cloud session (`kiro-cli chat --cloud`) started but could not reach GitHub from its sandbox (`docs/agent-runs/cloud-2026-12-03.md`); Kiro Crew is not installed.
- `.kiro/EVIDENCE.md`: the Kiro evidence log, append-only and written only by hooks and agents through `scripts/kiro/evidence.py`. The web page shows its count of property-test failures and its last ten lines.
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
