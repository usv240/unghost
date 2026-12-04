# The ghost check on the command line

Moved from the root README on Dec 4, 2026, unchanged, so the README stays short. The README links here.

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
