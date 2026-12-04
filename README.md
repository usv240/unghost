# Unghost

Unghost checks a therapist listing in your insurer's directory against federal records before you call, and cites the record behind every reason.

- Live site, no login: https://usv240.github.io/unghost/
- Demo video: https://youtu.be/s4U9_mtjcD4
- Code: https://github.com/usv240/unghost

## Why it matters

"People who finally call for help deserve a real therapist on the line. Senate staff got an appointment only 18 percent of the time."

- More than 8 in 10 listed, in-network mental health providers that Senate Finance Committee staff tried to reach were ghosts: "More than 80% of the listed, in-network, mental health providers staff attempted to contact were therefore "ghosts"". Of 120 listings called, "33% were inaccurate, non-working numbers, or unreturned calls", and "Staff could only make appointments 18% of the time". Source: U.S. Senate Committee on Finance, secret shopper study, May 3, 2023, https://www.finance.senate.gov/chairmans-news/wyden-calls-for-action-to-get-rid-of-ghost-networks-releases-secret-shopper-study (`docs/sources/senate-finance-2023-secret-shopper.md`).
- "On average, in Medicare Advantage, 55 percent of behavioral health providers listed in plans' networks did not provide a single service to enrollees in 2023." Source: HHS Office of Inspector General, Data Brief OEI-02-23-00540, October 2025, https://oig.hhs.gov/documents/evaluation/11233/OEI-02-23-00540.pdf (`docs/sources/oig-2025-behavioral-health-networks.md`).
- 23.1 million people selected a Marketplace plan for 2026. Source: CMS press release, Mar 27, 2026, https://www.cms.gov/newsroom/press-releases/exchange-coverage-remains-near-record-high-23-1-million-enroll-2026-reflecting-continued-strength (`docs/sources/cms-2026-open-enrollment.md`). Federal law asks their plans to verify directory information at least every 90 days (42 U.S.C. 300gg-115(a)(2)(A)).
- Measured by this project on Dec 4, 2026: the unchanged check read 300 real Florida Marketplace directory listings and found at least 54 of 300 naming a mental health specialty that the provider's federal record does not hold (`docs/field-study.md`).

## Judges: try it in 2 minutes

1. Open https://usv240.github.io/unghost/. No login and nothing to install. The first screen says what Unghost does, with the sourced numbers above.
2. Press "Check the directory". The checker (Python in WebAssembly) checks six synthetic listings one at a time. Each card gets a label: Ghost, Likely ghost, Records match or Unknown. A deactivated NPI is drawn as a tombstone with its date. The line under "The demo directory" then says how many look like ghosts, with "at least".
3. Press "Show the reasons" on any card. Each reason reads as a question and its answer ("Was the NPI deactivated? Yes."), with the record it came from. "Show the record hashes" opens their SHA-256 values, and "Technical details" shows each reason as the checker returned it.
4. In "Check a listing of your own", press "Fill in the example listing", change a field (for example the phone) and press "Check this listing". The check runs again on your edit.
5. In "Check a real listing", type any real 10-digit NPI from a directory into "Check a real NPI" and press "Check this NPI". Only that NPI leaves your browser, to one small Unghost function that asks the federal registry and the current NPPES Deactivation File. The card shows the label on the registry's answer. When the result looks like a ghost, "What you can do" offers "Write the letter": a letter to your plan citing 42 U.S.C. 300gg-115, with a dated reliance record, written in your browser and sent nowhere.
6. Scroll to "Measured on real records" for the field study, and to "How this was built" for the Kiro story.

## Features

- The ghost check: ten signals from the federal provider registry (NPPES), the NPPES Deactivation File and the NUCC taxonomy, scored as a Ghost Score from 0 to 100 with a label and one cited reason per signal (`services/pipeline/src/unghost/check/`).
- The same Python function runs in the web page (Pyodide in a Web Worker), on the command line and in the MCP server; CI checks that the page and the command line agree byte for byte (`apps/web/e2e/parity.spec.ts`).
- Never guesses an NPI from a name: two candidates stay Unknown until you pick one.
- Check a real NPI from the page, through one guarded AWS Lambda function that stores nothing (`services/npi-forwarder/`).
- A letter to your plan under the No Surprises Act directory rules, written in the browser (`apps/web/src/letter/`).
- Records-only counts always say "at least", because an office that never answers can still match its records.
- An MCP server and a Kiro power, so an agent can run the check (`services/mcp/`, `powers/ghost-check/`).

What runs live, what is a labelled example and what comes next: `docs/results.md`.

## The research

The field study (`docs/field-study.md`, decision `docs/decisions/0006-field-study-on-real-records.md`) ran the check unchanged, as the page runs it, on Dec 4, 2026 (UTC). It drew 300 behavioral health listings at random (seed 20261203) from the public provider files of 9 Florida Marketplace issuers, plus control NPIs from NPPES and its Deactivation File. It publishes counts only: no issuer, provider or address is named.

| Run | Result |
|---|---|
| 300 real Florida listings | 54 Ghost (18 percent), 26 Likely ghost (9 percent), 19 Records match (6 percent), 201 Unknown (67 percent) |
| 100 deactivated NPIs (positive control) | 100 of 100 called Ghost |
| 100 active psychologists, counselors and social workers (negative control) | 0 called Ghost or Likely ghost |
| 100 active psychiatry NPIs (negative control) | 0 called Ghost or Likely ghost; the specialty signal fired 0 times |

The data is in `docs/field-study/*.json` and the script is `scripts/field_study.py`; the rerun commands are in `docs/field-study.md`. Method notes: `docs/methodology.md`.

Public sources the check and the study read:

- CMS Machine-Readable URL PUF, the list of each Marketplace issuer's directory files: https://download.cms.gov/marketplace-puf/2026/machine-readable-url-puf.zip, from the Exchange PUFs page https://www.cms.gov/marketplace/resources/data/public-use-files (`docs/sources/mr-puf-verified.md`)
- NPPES NPI Registry API: https://npiregistry.cms.hhs.gov/api/?version=2.1 (`docs/sources/nppes-verified.md`)
- NPPES Monthly NPI Deactivation File: https://download.cms.gov/nppes/NPI_Files.html
- NUCC Health Care Provider Taxonomy code set, version 26.1: https://www.nucc.org/images/stories/CSV/nucc_taxonomy_261.csv
- No Surprises Act provider directory rules, 42 U.S.C. 300gg-115: https://www.law.cornell.edu/uscode/text/42/300gg-115

## Architecture

```mermaid
flowchart LR
  page[Web page on GitHub Pages] --> worker[Web Worker: Python check in WebAssembly]
  page -->|one NPI| fwd[NPI forwarder: AWS Lambda function URL]
  fwd --> api[NPPES NPI Registry API]
  fwd --> deact[NPPES Deactivation File]
  worker --> check[Ghost check, Python package]
  cli[Command line: unghost check] --> check
  mcp[MCP server: unghost-mcp] --> check
  cli --> api
  cli --> deact
  cli --> nucc[NUCC taxonomy code set]
  study[Field study script] --> check
  study --> files[Issuer directory files listed in the CMS PUF]
```

- The page is static files on GitHub Pages, built and deployed by `.github/workflows/pages.yml`. Its worker loads Pyodide and the `unghost` wheel from the same origin and checks the demo listings against recorded synthetic replies, with no server.
- The only server is the NPI forwarder (`services/npi-forwarder/handler.py`, `infra/npi-forwarder/template.json`), because the registry API sends no CORS header. Details: `docs/npi-forwarder.md`.
- The command line, the MCP server and the field study import the same `unghost.check` package. The NUCC code set is downloaded to your machine, never shipped, because its licence forbids redistribution.

## Testing instructions

For judges, on the live site: follow "Judges: try it in 2 minutes" above. The sample listing for "Check a listing of your own" is the page's own "Fill in the example listing"; the six demo listings are in `fixtures/check-demo/listings/`, and any of them can be pasted under "Paste the listing as JSON instead" (synthetic NPIs start with 3).

For developers. You need [uv](https://docs.astral.sh/uv/), Python 3.12 and, for the web page, Node 22.19 or later. From the repository root:

```text
uv sync
uv run pytest -n auto
uv run lint-imports
uv run python scripts/kiro/property_coverage.py
uv run python scripts/kiro/pii_lint.py --all
```

The web page, from `apps/web/`:

```text
npm ci
npm run build
npx vitest --run
npx playwright install chromium
npx playwright test --project=chromium
npm run preview
```

These six commands check the six synthetic listings offline against recorded registry replies, each with a different label:

```text
uv run unghost check --listing fixtures/check-demo/listings/ghost-deactivated-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-deactivated
uv run unghost check --listing fixtures/check-demo/listings/ghost-no-such-provider-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-no-such-provider
uv run unghost check --listing fixtures/check-demo/listings/ghost-specialty-mismatch-synthetic.json --replay fixtures/check-demo --out out/demo/ghost-specialty-mismatch
uv run unghost check --listing fixtures/check-demo/listings/likely-ghost-synthetic.json --replay fixtures/check-demo --out out/demo/likely-ghost
uv run unghost check --listing fixtures/check-demo/listings/records-match-synthetic.json --replay fixtures/check-demo --out out/demo/records-match
uv run unghost check --listing fixtures/check-demo/listings/unknown-two-candidates-synthetic.json --replay fixtures/check-demo --out out/demo/unknown-two-candidates
```

The first prints `Ghost Score 90 (GHOST). 10 reasons; see below.` The expected first line of each, and what the output means: `docs/command-line.md`.

In Kiro: `.kiro/settings/mcp.json` starts `unghost-mcp` with three read-only tools (`list_demo_listings`, `check_listing`, `explain_score`). After `uv sync`, open the repository in the Kiro CLI and ask "list the Unghost demo listings".

## Check a real listing

To check a whole real listing, specialty included, run the command line on your own machine. You need uv, Python 3.12 and a network connection.

1. Install: `uv sync`
2. Download the NUCC taxonomy classes (checked against a recorded SHA-256, gitignored): `uv run python scripts/nucc_classes.py`
3. Download the NPPES Monthly NPI Deactivation File, Version 2, from https://download.cms.gov/nppes/NPI_Files.html, for example `NPPES_Deactivated_NPI_Report_110926_V2.zip`.
4. Write the listing as the directory shows it into `listing.json`, with the fields of `fixtures/check-demo/listings/records-match-synthetic.json`.
5. Run the check, and add `--report` for a report you can copy:

   ```text
   uv run unghost check --listing listing.json --deactivation-file NPPES_Deactivated_NPI_Report_110926_V2.zip --out out/live
   uv run unghost check --listing listing.json --deactivation-file NPPES_Deactivated_NPI_Report_110926_V2.zip --out out/live --report
   ```

Every step in full, with what each one downloads: `docs/command-line.md`.

## How Kiro built this

- Specs: `.kiro/specs/` holds five specs (01, 02, 04, 08, 09), each with requirements, a design with numbered correctness properties, and tasks.
- Property-based tests: `properties/` holds the Hypothesis and fast-check tests, named by property id; `scripts/kiro/property_coverage.py` fails CI when a property has no test.
- Hooks: `.kiro/hooks/` holds six hooks (secrets and personal data block, property failures to evidence, property re-derivation, copy rules, fixture checks, task commit), described in `.kiro/README.md`.
- Steering: `.kiro/steering/` holds twelve files, including the product, data, copy, testing and courtroom rules.
- Custom agents: `.kiro/agents/` holds the prosecutor, defender, verifier and juror that run a courtroom on one listing, plus the auditor, haunter and scribe; transcripts in `docs/agent-runs/`.
- MCP: `services/mcp/` is this project's own MCP server, enabled in `.kiro/settings/mcp.json`; run record `docs/agent-runs/mcp-2026-12-03.md`.
- Powers: `powers/ghost-check/` and `powers/guarded-function/`; run record `docs/agent-runs/power-2026-12-03.md`.
- CLI: built in the Kiro IDE from Nov 7 and the Kiro CLI from Dec 2, 2026; the courtroom agents run as `kiro-cli chat --agent <name> --no-interactive`.
- Cloud session: one `kiro-cli chat --cloud` session started but could not reach GitHub from its sandbox (`docs/agent-runs/cloud-2026-12-03.md`).
- The Kiro evidence log `.kiro/EVIDENCE.md` is append-only and written only by hooks and agents.

In detail, with counts and run records: `docs/kiro.md`. Kiro friction found while building: `docs/kiro-feedback.md`. A reusable guarded Lambda function template: `docs/guarded-function.md`.

## Safety, law and privacy

- Unghost is information about public records, not legal or medical advice. A ghost is a listing the records show to be wrong; Unghost claims no intent by anyone.
- Never stored: the NPI you type, any patient identity, any member id, your IP address. The letter is written in your browser and sent nowhere.
- Every listing, NPI and registry reply the page ships is synthetic: NPIs start with 3, names contain "Synthetic", phones are 555-0100 to 555-0199.

## Third-party material and licence

All code and documents were written from Nov 7, 2026, the date of the first commit (691d882), inside the Oct 30 to Dec 4, 2026 submission period. Material not written for this project:

- Shipped in the page: Pyodide 0.27.8 (MPL-2.0; the Python standard library under the PSF License) and its packages, the Python wheels rfc8785, defusedxml, openpyxl and et_xmlfile, and the Source Sans 3 font (SIL Open Font License 1.1), all pinned by SHA-256 in `apps/web/engine-lock.json`.
- Used to run, build and test: the packages locked in `uv.lock` and `apps/web/package-lock.json`.
- Data: the CMS Machine-Readable URL PUF, the NPPES API and the NPPES Deactivation File are public CMS data. The NUCC taxonomy code set is copyright American Medical Association on behalf of the NUCC, is not included here, and this project is not endorsed by the AMA or the NUCC.

Every version and licence: `docs/third-party.md`.

## License

Apache-2.0, see `LICENSE`. The license covers this repository's code and documents, not the third-party data above.
