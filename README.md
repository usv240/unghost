# Unghost

Unghost checks a health plan's directory listing against federal public records and says whether the listing looks like a ghost: a provider who is not where the directory says, is not who it says, or does not exist. Every reason names the record it came from, so you can check the answer yourself.

It comes in two forms that run the same Python check. The Haunted Directory is a web page that runs the check inside your browser, with no server, on six synthetic directory listings. The `unghost` command-line tool runs it on your own machine, offline, on the same listings.

## Judges: try it

1. Open the Haunted Directory at https://usv240.github.io/unghost/. There is no login, no account and nothing to install.
2. Press "Check the directory". The page loads the checker (Python running in the browser through Pyodide) and checks the six listings one at a time. When all six are done, the line under "The demo directory" says how many look like ghosts, with "at least" because records alone cannot see every ghost.
3. Press "Show the reasons" on any listing to see each reason, the record it came from and that record's SHA-256 hash. The "Technical details" toggle at the top shows the raw values.

What each label on the page means:

| Label | What it means |
|---|---|
| Ghost | The records show the listing is wrong: the provider number (NPI) was deactivated, no provider has that NPI, or the provider is registered for a different kind of care. A deactivated NPI is drawn as a tombstone with its date. |
| Likely ghost | Several smaller signs add up: a different address or phone, an old listing, or an old record for someone said to accept new patients. |
| Records match | Every record check agrees with the listing. It does not mean anyone confirmed the office answers or takes patients. |
| Unknown | The records could not settle it, for example because two providers share the name and Unghost will not guess between them. |

Nothing about a real provider is shown. Every listing, NPI, registry reply and code on the page is synthetic: the NPIs start with 3, which NPPES never issues, the names and streets contain the word Synthetic, and the phones are in the fictional 555-0100 to 555-0199 range. The page sends no request beyond its own files and stores nothing but your theme and view choice.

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

## Where things are

- Specs, with requirements, design and tasks for each slice: `.kiro/specs/`.
- Kiro hooks: `.kiro/hooks/`, described in `.kiro/README.md`.
- The Kiro evidence log, written only by hooks: `.kiro/EVIDENCE.md`.
- Plan and design documents: `docs/plan/`.
- How the numbers are made: `docs/methodology.md`.
- Verified facts about the sources: `docs/sources/`.

## Data sources and attribution

- CMS Machine-Readable URL Public Use File, NPPES NPI Registry API and the NPPES Monthly NPI Deactivation File: public data published by the Centers for Medicare & Medicaid Services.
- Uses the Health Care Provider Taxonomy code set, copyright American Medical Association on behalf of the NUCC. Not endorsed by the AMA or the NUCC. The code set is not included in this repository; `python scripts/nucc_classes.py` downloads it from the NUCC.

## License

Apache-2.0, see `LICENSE`. The license covers this repository's code and documents, not the third-party data above.
