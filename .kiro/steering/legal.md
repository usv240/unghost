---
inclusion: fileMatch
fileMatchPattern: ["letters/**", "calling/**", "services/letters/**", "services/calls/**", "content/legal/**"]
---

# Legal: Unghost

Unghost produces template letters and makes disclosed verification calls. It does not give legal or medical advice. Every citation below has a verification status. Cite only rows marked verified; an unverified row is a task, not a citation.

## Statutes and rules

| Citation | What it says, in plain words | Used in | Status |
|---|---|---|---|
| 42 U.S.C. 300gg-115(a)(2)(A) (PHS Act 2799A-5) | Plans and issuers verify and update provider directory information at least once every 90 days | "Stale" definition, report card, complaint letter, directory-reliance letter | verified against law.cornell.edu/uscode/text/42/300gg-115, Nov 7, 2026; quoted from govinfo.gov (USC 2024 edition), Dec 4, 2026 |
| 42 U.S.C. 300gg-115(a)(2)(C) | The directory database is updated within 2 business days of receiving provider information | Complaint letter | verified, same source |
| 42 U.S.C. 300gg-115(a)(3)(A) | A plan answers an enrollee's network-status question within 1 business day | Trust page, letters | verified, same source |
| 42 U.S.C. 300gg-115(b)(1) and (b)(2)(A) | If an enrollee relied on a directory that listed a provider as in network, cost sharing and deductibles are those that apply in network | NSA letter, directory-reliance letter | verified, same source; (b)(1)(A) quoted from govinfo.gov (USC 2024 edition), Dec 4, 2026 |
| 29 U.S.C. 1185i(b) and 26 U.S.C. 9820(b) | The parallel provisions for ERISA group plans and the Internal Revenue Code | NSA letter, chosen by plan type | cross-referenced in 42 U.S.C. chapter 6A; read the sections before first use |
| 42 U.S.C. 300gg-139 (PHS Act 2799B-9) | Provider duties on directory information, including refunds | Delisting letter | not yet verified |
| FCC Declaratory Ruling FCC 24-17 (Feb 2024) | AI-generated voices are "artificial" voices under the TCPA | Calling rules, Trust page | verify the ruling text before quoting |
| California AB 489 (2025) | AI systems may not imply they hold a health care licence | Call script, copy | verify chaptered text and section before quoting |
| Texas disclosure requirement (30 seconds) | Disclosure of an automated caller within 30 seconds | Call script | source not yet recorded; we disclose in the first sentence regardless |

Regulatory status: HHS said plans must comply in good faith pending rulemaking (FAQs Part 49, 2022). Check for later rulemaking before finalising any letter template.

## How to cite

- By section, with the U.S.C. form first: "42 U.S.C. 300gg-115(b)". Never "the law says" without a section.
- Quote statute text only from an official or Cornell LII source, with the retrieval date in the template's front matter.
- Letter templates live in `services/letters/templates/*.md`. Each template's front matter lists every citation it uses and the verification date.

## Disclaimer text (use verbatim)

Short form, on every letter and result page that mentions a law:

> This is a template, not legal advice. Unghost is not a law firm. Check the facts and the plan documents before you send it.

Long form, on the Trust page and the letters page:

> Unghost fills in template letters using public records and the details you enter. It does not know your full situation and cannot tell you what your rights are in your case. The statutes cited are federal; your state may give you more protection. If a lot of money is at stake, talk to your state's Department of Insurance consumer help line or a lawyer.

## Letter rules

- Template language only. The model fills placeholders; it does not add arguments, threats, deadlines or remedies the template does not contain.
- A post-render checker confirms: every statute in the template front matter is present, amounts are consistent (billed minus in-network equals the requested refund), no sentence outside the template, the disclaimer is present.
- Bedrock Guardrails deny medical advice and legal advice beyond the template.
- Every letter embeds the evidence bundle id and the source versions.

## Calling rules (summary; full rules in `calling-rules.md`)

- Business office numbers from the directory file only. Never residential or mobile lines.
- Disclose the automated assistant in the first sentence, before any question.
- Never imply licensure. The assistant is "an automated verification assistant".
- Never speak a patient name, condition or identifier.
- Honour opt-out immediately and permanently.
