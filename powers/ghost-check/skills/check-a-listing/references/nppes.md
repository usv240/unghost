# NPPES: the federal provider registry

## The NPI Registry API

`https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>` returns JSON with `result_count` and `results`. A name search uses `first_name`, `last_name`, `state` and optionally `taxonomy_description`, `city` and `postal_code`, with `limit=200`.

- One request at a time, at least 1 second apart; back off on 429 and 5xx.
- The API sends no CORS header, so a web page cannot read it directly; it needs a server-side forwarder.
- The quirk that matters most: a deactivated NPI returns `result_count: 0`, the same answer as an NPI that was never issued. Never infer "no such provider" from an empty answer alone.

## The NPI check digit

An NPI is 10 digits. The last digit is a Luhn check digit computed over the prefix `80840` and the first nine digits. An NPI that fails it is never sent; the checker searches by name instead.

## The NPPES Monthly NPI Deactivation File

Published by CMS at https://download.cms.gov/nppes/NPI_Files.html, "Monthly NPI Deactivation File Version 2 (V.2)": a zip of an XLSX with one row per deactivated NPI and its deactivation date (`MM/DD/YYYY`). It is cumulative back to 2005.

| API answer | In the Deactivation File | Result |
|---|---|---|
| a record | any | the NPI is active: both hard registry signals clear |
| empty | yes, with a date | `npi_deactivated` fires, with the date |
| empty | no, and the file is cumulative | `no_such_provider` fires |
| empty | file not given | both not checked |

## Taxonomy

The record's taxonomy codes come from the NUCC Health Care Provider Taxonomy code set (copyright American Medical Association on behalf of the NUCC; it may not be redistributed). Unghost downloads it locally with `python scripts/nucc_classes.py` and never commits it. The demo uses synthetic `SYN` codes.
