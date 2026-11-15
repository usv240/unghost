# Unghost

Unghost checks health plan directory listings against public records and shows which listings are ghosts: providers who cannot be reached, have left, or never practiced where the directory says. Every reason cites the record it came from.

- Plan and design documents: `docs/plan/`, specs in `.kiro/specs/`.
- How the numbers are made: `docs/methodology.md`.
- Verified facts about the sources: `docs/sources/`.

## Data sources and attribution

- CMS Machine-Readable URL Public Use File, NPPES NPI Registry API and the NPPES Monthly NPI Deactivation File: public data published by the Centers for Medicare & Medicaid Services.
- Uses the Health Care Provider Taxonomy code set, copyright American Medical Association on behalf of the NUCC. Not endorsed by the AMA or the NUCC. The code set is not included in this repository; `python scripts/nucc_classes.py` downloads it from the NUCC.

## License

Apache-2.0, see `LICENSE`. The license covers this repository's code and documents, not the third-party data above.
