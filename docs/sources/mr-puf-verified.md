# CMS Machine-Readable URL PUF: verified facts

Checked on Nov 7, 2026 by downloading the files and reading the data dictionaries. Spec 01 must match this page, not the assumptions it was drafted with.

## Download

| Plan year | URL | Posted | Bytes | SHA-256 of the zip |
|---|---|---|---|---|
| 2026 | https://download.cms.gov/marketplace-puf/2026/machine-readable-url-puf.zip | May 20, 2026 | 18858 | 0e4defdf96866d41e9ddb76221ac726bb80dff95750754302271338548ec3dad |
| 2027 | https://download.cms.gov/marketplace-puf/2027/machine-readable-url-puf.zip | Oct 30, 2026 | 17791 | 5ea57d9db198f82f8d7cd8ec7d748e7a7a180d276d6c94591786056d353ff4de |

The pattern `https://download.cms.gov/marketplace-puf/<year>/machine-readable-url-puf.zip` holds for 2023 to 2027. Both URLs returned HTTP 200 with `Content-Type: application/zip`.

Data dictionaries: https://www.cms.gov/files/document/machinereadable-datadictionary-py26.pdf and https://www.cms.gov/files/document/machinereadable-datadictionary-py27.pdf. Exchange PUFs landing page: https://www.cms.gov/marketplace/resources/data/public-use-files.

## Format: the zip holds an XLSX, not a CSV

| | 2026 | 2027 |
|---|---|---|
| Zip entries | exactly one: `machine-readable-url-puf.xlsx` (21164 bytes) | exactly one: `machine-readable-url-puf.xlsx` (20146 bytes) |
| Worksheets | one, named `05.20.2026 MR PUF` | one, named `10.30.2026 MR PUF` |
| Header row | `State`, `Issuer ID`, `URL Submitted`, `Tech POC Email` | same |
| Data rows | 346 | 317 |
| `Issuer ID` cell type | Excel number (integer), all 346 are five digits | Excel number (integer), all 317 are five digits |
| States present | 30 | 29 (Oregon dropped out) |
| Distinct index URLs | 108 | 98 |
| Distinct hosts | 89 | 83 |
| `http:` URLs, empty URLs, duplicate state plus issuer rows | 0, 0, 0 | 0, 0, 0 |
| Tech POC emails | 346, personal work addresses of named staff | 317, same |

Consequences for spec 01:

1. Requirement 1.7 and all of Requirement 2 describe a CSV. Rewrite them for XLSX: exactly one `.xlsx` entry; open the first worksheet whatever its name (the sheet name carries a date and changes every release); the first non-empty row is the header; map headers case-insensitively after trimming.
2. `Issuer ID` arrives as a number because Excel stored it that way. The parser must render an integral numeric cell as its decimal digits and then apply the five-ASCII-digit rule. A text cell is trimmed and checked the same way. Never zero-pad: if CMS ever ships a four-digit number, that is an `INVALID_ISSUER_ID` finding, not a repair. The property "identifiers are strings" still holds for the output; the input rule changes.
3. Keep a CSV reader only if spec 02 or the eval harness needs one. Do not keep CSV requirements in spec 01 for a file that is not CSV.
4. The dictionary says the variable label for the last column is `Technical POC Email` but the header in the file is `Tech POC Email`. Match the file. Configure both spellings as accepted aliases.
5. Fixtures: do not commit the raw zip. It contains 346 personal work email addresses and committing it to a public repository republishes them. Commit a redacted copy (email column replaced by the domain, file name marked `redacted`) plus a `.source.json` sidecar carrying the real URL and the SHA-256 above, and a script that downloads the real file into `fixtures/puf/raw/` which is gitignored. Property tests use the redacted copy; the smoke test uses the real download.
6. Scale: 346 rows, 108 URLs and 89 hosts per plan year. One probe run is about a hundred requests. The 12 minute host budget and the Map state with concurrency 20 are fine but a single Lambda could do the whole probe; keep the Map for spec 02, where the files are large.

## Coverage

The dictionary states that the Exchange PUFs include states on the Federally-facilitated Exchange, states performing plan management functions, and State-based Exchanges on the federal platform, and exclude State-based Exchanges that run their own platform. In practice the 2026 file covers these 30 states:

AK, AL, AR, AZ, DE, FL, HI, IA, IN, KS, LA, MI, MO, MS, MT, NC, ND, NE, NH, OH, OK, OR, SC, SD, TN, TX, UT, WI, WV, WY

Not covered by audit mode: California, New York, New Jersey, Pennsylvania, Georgia, Virginia, Maryland, Massachusetts, Washington, Colorado, Minnesota, Nevada, New Mexico, Idaho, Kentucky, Maine, Vermont, Rhode Island, Connecticut, the District of Columbia, Illinois and Oregon from 2027. Paste mode covers them because the cross-check is against NPPES, not the insurer file. The Trust page states this with the count taken from the current file at build time, never typed by hand.

Both plan years are live at once during the hackathon: 2026 plans are in force and 2027 open enrollment runs Nov 1 to Jan 15. Audit mode defaults to 2026 and offers 2027.

## The preprint Kiro cited is real

"Analysis of Errors in Issuer-Side QHP APIs and ACA Marketplace Machine-Readable Files (MRFs) in the United States", Dmytro Nikolayev, medRxiv, posted Dec 7, 2025, doi 10.64898/2025.12.05.25341700, CC BY 4.0. It confirms the four variable names and documents, across 735 issuers: HTML returned instead of JSON (124 errors, 64 issuers), invalid or non-UTF-8 bytes (230 errors, 20 issuers, almost all in provider files), truncated JSON (3), TLS and network failures (18, concentrated at index endpoints), and issuer id mismatches between plan files and the MR-PUF (14,870). The outcome list in spec 01 covers all of these. The issuer id mismatch belongs to spec 02.
