# NPPES and NUCC sources, verified

Checked Nov 15, 2026 (UTC 17:01). Every number below was read from the downloaded bytes, not from a description. Spec 02 (`ghost-check`) relies on these facts; re-check them before changing anything that depends on them.

## NPPES Monthly NPI Deactivation File (V2)

| Fact | Value |
|---|---|
| Listing page | https://download.cms.gov/nppes/NPI_Files.html, section "Monthly NPI Deactivation File Version 2 (V.2)" |
| File | https://download.cms.gov/nppes/NPPES_Deactivated_NPI_Report_110926_V2.zip |
| Page label | "NPPES Data Dissemination V.2 - Monthly Deactivation Update - November 09, 2026", ZIP format (2,630 KB) |
| HTTP | 200, `Content-Type: application/zip`, `Last-Modified: Mon, 09 Nov 2026 07:01:06 GMT` |
| Retrieved | 2026-11-15T17:01Z |
| Bytes | 2,693,475 |
| SHA-256 of the zip | `3bc64ebb331b72d2fc80a15c4b4a89d57810c69991b33985c5bc31b763504190` |
| Entries | one: `NPPES Deactivated NPI Report 20261109.xlsx`, 5,671,593 bytes expanded |
| Worksheet | one, `DeactivatedNPIs` |
| Row 1 | a title cell, "NPPES Deactivated Records as of Nov 09 2026" |
| Row 2 (header) | `NPI`, `NPPES Deactivation Date` |
| Data rows | 360,673, from row 3 |
| `NPI` cells | text, all exactly 10 digits, all distinct |
| `NPPES Deactivation Date` cells | text in the form `MM/DD/YYYY`, all parse |
| Date range | earliest 05/23/2005, latest 11/08/2026 (the day before the file date) |
| Sorted | newest date first |

Rows per year of deactivation date: 2005: 267, 2006: 2,844, 2007: 4,531, 2008: 7,637, 2009: 11,339, 2010: 6,307, 2011: 7,306, 2012: 10,427, 2013: 10,045, 2014: 12,148, 2015: 13,203, 2016: 13,989, 2017: 15,937, 2018: 19,665, 2019: 21,990, 2020: 25,628, 2021: 23,241, 2022: 29,451, 2023: 28,192, 2024: 30,734, 2025: 34,213, 2026 (to Nov 8): 31,579.

**Cumulative: yes, by the evidence in the file.** The dates run from May 23, 2005, the day NPPES began issuing NPIs, to the day before the file date, with rows in every year between, and the title says "Deactivated Records as of Nov 09 2026". A monthly delta would hold about one month of dates. The listing page does not say in words that the file is cumulative; this conclusion is drawn from the contents.

Not established by this check:

- Whether an NPI that was deactivated and later reactivated is removed from the file. The title ("records as of") suggests the file lists NPIs deactivated on that date, but nothing here proves it. Spec 02 does not depend on it: the live API wins over the file (02:3.6).
- The reason for a deactivation. The file has no reason column, so a deactivation is reported with its date only, never with a cause.

Spot check: the first NPI in the file (deactivated 11/08/2026) returned `{"result_count":0,"results":[]}` from `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>` (HTTP 200, `application/json`) on Nov 15, 2026. This matches the quirk in `data-rules.md`: a deactivated NPI returns nothing.

Size note for the design: the workbook has 360,673 rows, far above spec 01's 10,000-row workbook limit. Spec 02 needs its own limits for this file and should read it in streaming mode (`openpyxl` `read_only=True`).

## NPPES NPI Registry API v2.1

From the API page (https://npiregistry.cms.hhs.gov/api-page and https://npiregistry.cms.hhs.gov/demo-api, checked Nov 14, 2026): at most 200 results per request (`limit`, default 10), `skip` up to 1,000, so at most 1,200 records per query over six requests. Two community reports measured in September 2026 say `skip` past 1,000 returns pages that overlap earlier ones without an error; the API page does not say what happens. A lookup by `number` for an NPI that is not active returns HTTP 200 with `result_count` 0.

## NUCC Health Care Provider Taxonomy code set

| Fact | Value |
|---|---|
| Listing page | https://www.nucc.org/index.php/code-sets-mainmenu-41/provider-taxonomy-mainmenu-40/csv-mainmenu-57 |
| Version | 26.1, effective 7/1/26 (the newest on the page) |
| File | https://www.nucc.org/images/stories/CSV/nucc_taxonomy_261.csv |
| HTTP | 200, `Content-Type: text/csv`, `Last-Modified: Mon, 20 Jul 2026 18:34:07 GMT` |
| Retrieved | 2026-11-15 |
| Bytes | 529,245 |
| SHA-256 | `0615cce1dac2fae75e8a0497657fd3ad81f9505c829fb6129a6551583f4fe0fb` |
| Columns | `Code`, `Grouping`, `Classification`, `Specialization`, `Definition`, `Notes`, `Display Name`, `Section` |
| Codes | 883 (sections `Individual` and `Non-Individual`) |
| Local copy | `docs/sources/nucc/nucc_taxonomy_261.csv`, gitignored and never committed: the code set is copyright American Medical Association on behalf of the NUCC, and its terms forbid changes, derivative works and distribution outside the US. `python scripts/nucc_classes.py` downloads it and checks this SHA-256 |

Mental health classes for spec 02 are written by `python scripts/nucc_classes.py` to `docs/sources/nucc/taxonomy-classes-26.1.csv` (`code,class,rule`, gitignored like the code set; SHA-256 `f454869aadbb5900e49b2bce36f866f88f5c6e8447b10d2d245ec8049cf81843`): every one of the 883 codes is `mental_health` (68), `unclear` (212) or `not_mental_health` (603), with the rule that put it there. The guiding rule: a code a licensed mental health clinician could plausibly be registered under is never `not_mental_health`. For example, `2084P0804X` (child and adolescent psychiatry) is `mental_health`, and `104100000X` (social worker) and `163W00000X` (registered nurse), both with no specialization, are `unclear`. Facilities and agencies are `mental_health` when their name says psychiatric, mental health, behavioral, substance or addiction (12), and `unclear` otherwise (173). The rules live in the script; a class change is a rule change there.

Changes: Nov 15, 2026, first classes (SHA-256 `a2da5633…a9d25`, 68, 211, 604, with a display-name column). Nov 15, 2026, review: `163W00000X` moved from `not_mental_health` to `unclear` by the no-specialization rule, and the display-name column dropped so the file holds no NUCC text.
