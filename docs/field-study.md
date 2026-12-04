# Field study: the check on real records, counts only

Run on Dec 4, 2026 (UTC; the directory study from 08:15 to 08:33) by `scripts/field_study.py` (spec 09, decision 0006). Every number below is copied from the two summaries the script wrote, `docs/field-study/directory.json` and `docs/field-study/controls.json`; the page's "Measured on real records" section is filled from the same files at build time. No issuer, provider, NPI, name, address, phone or URL of a sampled page is in this repository, and the raw downloads were deleted at the end of each run.

## What was measured

| Run | Listings | Result |
|---|---|---|
| Directory study, Florida | 300 behavioral health listings, from 9 Marketplace issuers' public provider files | 54 GHOST (18 percent), 26 LIKELY_GHOST (9 percent), 19 RECORDS_MATCH (6 percent), 201 UNKNOWN, the "cannot tell" share (67 percent) |
| Positive control | 100 NPIs sampled from the current NPPES Deactivation File | 100 GHOST: every one has the hard signal `npi_deactivated` |
| Negative control | 100 active NPIs from the NPPES API, each listing built from its own record | 0 GHOST, 0 LIKELY_GHOST; 46 RECORDS_MATCH, 54 UNKNOWN ("cannot tell") |

Records alone find at least these ghosts. A ghost whose records look right (an office that never answers) is invisible to this check, so the ghost share is a lower bound.

### The directory study in detail

Every hard signal in the Florida sample is the same one: `specialty_mismatch`, a listing that names a mental health specialty while every taxonomy on the provider's federal record is outside mental health. By the specialty the issuer's file lists: Psychiatry 44, Professional Counselor 8, Psychiatry, Child & Adolescent 2. No sampled listing used a deactivated NPI (0 of 300), and no NPI was missing from the registry (0 of 300).

| Signal | Fired | Clear | Not checked or does not apply |
|---|---|---|---|
| `specialty_mismatch` (hard) | 54 | 239 | 7 (the record's taxonomy may cover mental health, so it was not decided) |
| `npi_deactivated` (hard) | 0 | 300 | 0 |
| `no_such_provider` (hard) | 0 | 300 | 0 |
| `address_mismatch` (soft, 25 points) | 220 | 80 | 0 |
| `phone_mismatch` (soft, 10) | 193 | 87 | 20 |
| `listing_stale` (soft, 15) | 44 | 256 | 0 |
| `accepting_old_record` (soft, 10) | 92 | 79 | 129 |
| `name_mismatch` (soft, 15) | 25 | 275 | 0 |
| `licence_expired`, `many_addresses` | never checked | | 300 each |

279 of 300 listings have at least one soft signal. An address the federal record does not hold adds 25 points and a phone 10, which together stay under the 50 points of LIKELY_GHOST; such a listing is UNKNOWN unless more signals add up.

How the sample was drawn (from `directory.json`, `sample`): the MR-PUF for plan year 2026 lists 26 Florida issuers. robots.txt disallowed this client for 4 index hosts and for the provider files of 1 more; 12 issuers' sampled files held no behavioral health listing by the checker's synonyms list; 9 issuers were sampled. From each, up to 40 provider files chosen at random (seed 20261203), the first 1 MB of each: 352 files, 335,463,317 bytes, 101,313 records, of which 11,474 were individual providers with an address in Florida and 437 were behavioral health listings. 300 were taken, one issuer at a time in turn.

### The controls

- Positive: 100 of 100 deactivated NPIs were labelled GHOST through `npi_deactivated`, as expected.
- Negative: no real, active provider was called a ghost or a likely ghost, as expected. 54 of 100 could not be told (UNKNOWN): for 53, the registry's own specialty wording is not on the checker's specialty synonyms list, so `specialty_mismatch` was not checked (`controls.json`, `specialty_not_checked_because`); for 1, the registry's primary specialty is not a mental health specialty, so the check does not apply. None of the 100 had a soft signal. This is a finding about the synonyms list, recorded and not changed in this run: the checker is not tuned to its result (decision 0006).

### A first attempt, North Carolina

The first run, on Dec 4, 2026 at 07:45 UTC, used North Carolina with 12 files per issuer and the first 4 MB of each. It found only 10 behavioral health listings: of 13 issuers, 4 index hosts and 1 issuer's provider files were disallowed by robots.txt, 1 index file was not JSON, and 5 issuers' sampled files held no behavioral health listing. Its counts are kept in `docs/field-study/directory-nc.json` (1 RECORDS_MATCH, 9 UNKNOWN, no hard signal). Florida, with twice the issuers, was run next with more, smaller samples per issuer.

## Sources

| Source | Version |
|---|---|
| CMS Machine-Readable URL PUF, plan year 2026 | https://download.cms.gov/marketplace-puf/2026/machine-readable-url-puf.zip, SHA-256 `0e4defdf96866d41e9ddb76221ac726bb80dff95750754302271338548ec3dad`, 18,858 bytes |
| NPPES Monthly NPI Deactivation File | https://download.cms.gov/nppes/NPPES_Deactivated_NPI_Report_110926_V2.zip, SHA-256 `3bc64ebb331b72d2fc80a15c4b4a89d57810c69991b33985c5bc31b763504190`, 2,693,475 bytes |
| NPPES API v2.1 | https://npiregistry.cms.hhs.gov/api/?version=2.1, one lookup per listing, live |
| Issuers' public provider files | the `provider_urls` of each issuer's index file; not named here |

The fetch times of each source are in the summaries.

## Method

- The check is `unghost.check.coordinator.run_check`, the same function `unghost check` and the page run, unchanged. The NUCC taxonomy classes come from the local, licence-restricted copy that `scripts/nucc_classes.py` builds (never committed).
- A listing is one individual provider record at one of its Florida addresses, chosen at random, with the record's NPI, name, the first mental health specialty it lists, that address and phone, `last_updated_on` and `accepting` as the issuer published them.
- Manners: the Unghost User-Agent, robots.txt read for every host (an unreachable one means nothing is allowed; 401 and 403 too), one request at a time, at least one second apart. A provider file is read only up to its first 1 MB; a cut-off last record is dropped.
- What leaves the run: the JSON summary of counts, dates, the seed and the source versions. The script refuses to write a summary that holds a run of 10 or more digits outside a SHA-256, a URL other than the sources above, or an "@" (property P9.1).

## Psychiatry control (Dec 4, 2026, 16:26 UTC)

44 of the 54 hard signals are listings marked psychiatry, while the first negative control sampled psychologists, counselors and social workers. A second negative control drew 100 active NPIs with the registry taxonomy description Psychiatry (North Carolina and Ohio, seed 20261204), each listed as its own record shows it: 0 GHOST, 0 LIKELY_GHOST, 63 RECORDS_MATCH, 37 UNKNOWN (their specialty wording is next to add to the synonyms list); the specialty signal fired 0 times (`docs/field-study/controls-psychiatry.json`, 106 requests). The signal fires when a directory and the registry disagree, not on psychiatry itself.

## Scope and next

- One state, one day, 300 listings, 9 issuers: a measurement of these files on that day, not a rate for any insurer. No issuer is named and no per-issuer rate is computed (that belongs to spec 05).
- A hard signal is a disagreement between the directory and the federal record. A provider listed under psychiatry whose federal record holds, for example, a primary care taxonomy may still see patients for mental health; the signal says the two records disagree, and the listing should be verified before anyone relies on it.
- Records cannot see an office that does not answer or does not take new patients. A phone call finds those; this study made none.
- The sample holds the listings whose specialty is on the checker's synonyms list; widening that list is next.
- State license data and the many-addresses signal come next, with the sources they need.
- Redirects from an issuer host to another host are followed without reading the second host's robots.txt.

## Rerun

From the repository root, with `uv sync` done and the NUCC classes built (`python scripts/nucc_classes.py`):

```text
uv run python scripts/field_study.py directory --state FL --sample 300 --files-per-issuer 40 --prefix-mib 1 --seed 20261203 --summary docs/field-study/directory.json
uv run python scripts/field_study.py controls --negative 100 --positive 100 --seed 20261203 --summary docs/field-study/controls.json
uv run python scripts/field_study.py controls --negative 100 --positive 0 --negative-taxonomies Psychiatry --seed 20261204 --summary docs/field-study/controls-psychiatry.json
```

The directory run takes about 20 minutes and makes about 700 requests; the controls about 5 minutes and 210 requests. Issuers update their files, so a rerun on another day reads other records.
