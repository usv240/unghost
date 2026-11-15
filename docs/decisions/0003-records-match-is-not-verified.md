# 0003: A records match is not "verified"

Status: accepted, Nov 15, 2026. Spec 02, requirements revision 2. Changes the rubric in `ideas.md` section 1.6.

## Question

The Ghost Score rubric in `ideas.md` section 1.6 ends with a negative control: "active NPI + mental-health taxonomy + address match + phone match + updated < 90 days ⇒ score 0, label VERIFIED". Spec 02 revision 1 copied it as 02:8.4. Review found two problems.

1. It contradicts itself. The five conditions say nothing about the name, so a listing can meet all five while its name does not match the NPPES record. 02:8.3 adds 15 points for that, so the same listing would be both score 0 and score 15.
2. It overclaims. Public records can show that a listing agrees with the registry. They cannot show that the office answers the phone, that the provider sees patients, or that the plan is accepted. `calling-rules.md` keeps "verified" for a call outcome (`VERIFIED_ACCEPTING_IN_NETWORK`), and `product.md` says records-only results are a lower bound on ghosts.

## Decision

- The records-only best label is `RECORDS_MATCH`, not `VERIFIED`. A listing gets it exactly when no signal fired and the deactivation, specialty, address, phone, staleness and name signals were all checked and clear. Its score is 0.
- Only a call outcome is shown as Verified. The accent Verified state in `design-system.md` belongs to a call outcome; a records-match card is solid and still, with no accent, labelled "Records match".
- The rubric's other rules stand as written, with the clarifications in spec 02: a hard signal gives `max(90, soft sum)`, capped at 100; soft points add up; 50 or more without a hard signal is `LIKELY_GHOST`.

## Change from the rubric

| `ideas.md` section 1.6 | Spec 02 |
|---|---|
| Negative control label `VERIFIED` | `RECORDS_MATCH` |
| Five conditions (NPI active, mental health taxonomy, address, phone, updated within 90 days) | Six signals checked and clear (adds the name), and no signal fired |
| Specialty mismatch when the record has "no mental-health code" | Fires only when every taxonomy on the record is `not_mental_health`; any `unclear` code makes it not checked |
