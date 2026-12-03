# The ten signals and the Ghost Score

From the Unghost spec 02 design (`.kiro/specs/02-ghost-check/design.md`) and `services/pipeline/src/unghost/check/score.py`, scorer version `ghost-score-1`. A test in the Unghost repository (P8.6) fails if this table and the checker ever differ.

| `signal` | Kind | Points | Fires when |
|---|---|---|---|
| `npi_deactivated` | hard | 0 | NPPES returns no record and the Deactivation File lists the NPI, with its date |
| `no_such_provider` | hard | 0 | NPPES returns no record and the cumulative Deactivation File does not list the NPI |
| `specialty_mismatch` | hard | 0 | the listing claims a mental health specialty and every taxonomy code on the record is outside mental health |
| `licence_expired` | hard | 0 | never yet: state licence data is outside spec 02, so it is always not checked |
| `address_mismatch` | soft | 25 | the listed address matches no practice location on the record (after USPS abbreviations, units and ZIP+4 are normalized) |
| `phone_mismatch` | soft | 10 | the listed phone matches no phone on the record's addresses |
| `listing_stale` | soft | 15 | the listing's `last_updated_on` is more than 90 days before the check (the No Surprises Act verification window, 42 U.S.C. 300gg-115(a)(2)(A)) |
| `many_addresses` | soft | 20 | never yet: computed over an issuer's listings, so it is always not checked for one listing |
| `accepting_old_record` | soft | 10 | the listing says accepting new patients and the NPPES record was last updated more than 1,096 days before the check |
| `name_mismatch` | soft | 15 | the listed name matches no name on the record |

Each reason has a status: `fired`, `clear`, `not_checked` or `not_applicable`.

## The score

```
HARD_FLOOR = 90
LIKELY_GHOST_MIN = 50

soft  = sum of the points of fired soft signals
score = min(100, max(HARD_FLOOR, soft))   if a hard signal fired
        min(100, soft)                    otherwise
label = GHOST          if a hard signal fired
        LIKELY_GHOST   else if soft >= LIKELY_GHOST_MIN
        RECORDS_MATCH  else if nothing fired and these six are all clear:
                       `npi_deactivated`, `specialty_mismatch`, `address_mismatch`,
                       `phone_mismatch`, `listing_stale`, `name_mismatch`
        UNKNOWN        otherwise
```

So a listing whose NPI cannot be resolved (no NPI and a name that matches several providers) is `UNKNOWN`, scoring 0, or 15 when it is also stale. And a listing that moved, changed phone and is stale scores 25 + 10 + 15 = 50, exactly `LIKELY_GHOST`.
