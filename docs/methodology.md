# Methodology

This page grows with each spec. Each section names the spec that defines it.

## Ghost check of one listing (spec 02)

A listing is checked against three sources: the NPPES NPI Registry API v2.1, the NPPES Monthly NPI Deactivation File, and the NUCC Health Care Provider Taxonomy code set sorted into three classes (mental health, not mental health, unclear). Facts about each source, with dates and SHA-256 values, are in `docs/sources/nppes-verified.md`.

- Hard signals (any one makes the listing a ghost, score at least 90): the NPI was deactivated, the NPI belongs to no provider, or the listing claims a mental health specialty while every taxonomy on the record is outside mental health.
- Soft signals add points: address not on the record (25), phone not on the record (10), listing not updated in 90 days (15), "accepting new patients" on a record not updated in 3 years (10), name not on the record (15). Fifty points or more is "likely ghost".
- "Records match" means every signal was checked and none fired. It is not "verified": records cannot show that an office answers or accepts patients. Only a call outcome is shown as verified.
- A lookup that fails is "not checked", never a ghost. A name that matches more than one provider is "unknown" with the candidates, never a guess.

Taxonomy descriptions shown on a result come from the NPPES record itself.

Uses the Health Care Provider Taxonomy code set, copyright American Medical Association on behalf of the NUCC. Not endorsed by the AMA or the NUCC.
