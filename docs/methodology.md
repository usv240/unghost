# Methodology

This page grows with each spec. Each section names the spec that defines it.

## Ghost check of one listing (spec 02)

A listing is checked against three sources: the NPPES NPI Registry API v2.1, the NPPES Monthly NPI Deactivation File, and the NUCC Health Care Provider Taxonomy code set sorted into three classes (mental health, not mental health, unclear). Facts about each source, with dates and SHA-256 values, are in `docs/sources/nppes-verified.md`.

- Hard signals (any one makes the listing a ghost, score at least 90): the NPI was deactivated, the NPI belongs to no provider, or the listing claims a mental health specialty while every taxonomy on the record is outside mental health.
- Soft signals add points: address not on the record (25), phone not on the record (10), listing not updated in 90 days (15), "accepting new patients" on a record not updated in 3 years (10), name not on the record (15). Fifty points or more is "likely ghost".
- "The NPI belongs to no provider" means NPPES returns no record for it and the cumulative Deactivation File does not list it. An NPI that fails the NPI check digit is treated as a likely typing error, not as proof: we search by name instead, the result says "The NPI shown fails the NPI check digit, so we searched by name.", and it adds no points.
- "Records match" means the record backs what a mental health listing claims: no signal fired, and the deactivation, specialty, address, phone, update date and name were all checked and agree. It is not "verified": records cannot show that an office answers or accepts patients. Only a call outcome is shown as verified. A listing that makes no mental health claim is not compared on specialty, so it stays "unknown" at best.
- A lookup that fails is "not checked", never a ghost. A name that matches more than one provider is "unknown" with the candidates, never a guess.

Taxonomy descriptions shown on a result come from the NPPES record itself.

Uses the Health Care Provider Taxonomy code set, copyright American Medical Association on behalf of the NUCC. Not endorsed by the AMA or the NUCC.
