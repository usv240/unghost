# 0007: The page checks a real NPI, and the forwarder answers from the Deactivation File too

Status: accepted, Dec 3, 2026, by the user, with spec 09 (`.kiro/specs/09-real-records/`). Reverses the choice of spec 04 that the page refuses real NPIs.

## Question

Spec 04 built the page so that it refused real NPIs and showed only synthetic listings (04:12, the privacy requirement, and the demo note). Spec 08 added the "Check a real NPI" box and the NPI forwarder (decision 0005) without a decision that reverses the refusal. The judge's round 2 review asks that a judge can check a real listing from the page, against the real federal deactivation list. The user approved this on Dec 3, 2026, on the condition that no real NPI, name, address or phone is ever written to the repository, logs or build output.

## Decision

1. The page accepts a real NPI in one place, the "Check a real NPI" box. Everywhere else the page stays synthetic, and says so.
2. Only the NPI leaves the browser, on a press, to the forwarder. The name, address and phone the visitor types stay on the page.
3. The forwarder also answers whether the current NPPES Deactivation File lists the NPI, in response headers, with the file's name and SHA-256. It reads the file from CMS into memory at a cold start, and again after 24 hours. It writes no NPI to storage or logs; its log lines hold counts only (P8.10).
4. The page shows that answer as a cited line beside the check's card. The card's label stays the checker's, on the NPPES answer alone.

## Why

- A deactivated NPI is the strongest records-only ghost signal, and NPPES returns nothing for it, the same as for an NPI never issued (`data-rules.md`). Without the file the box could only say "not checked" for the case that matters most.
- Shipping the file in the page would put real NPIs in the build output, which the approval forbids. Holding it in the function's memory does not.

## Consequences

- The forwarder's memory rises from 128 MB to 1,024 MB and its timeout from 10 to 30 seconds for the first parse. Measured on Dec 4, 2026: a cold start with the parse took 26.7 seconds at 512 MB and 13.8 seconds at 1,024 MB; a warm request took 0.3 seconds. The cost stays in the free tier at its rate limits.
- `e2e/real-npi.spec.ts` mocks the forwarder with synthetic NPIs; no test sends a real NPI.
