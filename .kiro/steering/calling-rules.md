---
inclusion: fileMatch
fileMatchPattern: ["calling/**", "services/calls/**"]
---

# Calling rules: Unghost

Operational rules for verification calls (spec 07, one-recorded-call). The legal basis is in `legal.md`. Each rule below is both a runtime check that blocks the dial and a property test. A rule that cannot be checked before dialling is a design bug.

## Before any dial

All of these must pass, in this order, or the call is not placed and the reason is recorded:

1. The number came from an issuer directory file or the NPPES practice location for this listing, never from user input.
2. The number is in E.164 form and is a US number.
3. A line type lookup says the number is a fixed business line. Mobile, residential, VoIP of unknown type, and lookup failures are not dialled; the listing stays "unknown, verify by call" with the reason. Many solo practitioners list a mobile number; we do not call it.
4. `sha256(E.164)` is not on the opt-out list. The list is checked at dial time, not at schedule time.
5. No call set has gone to this office number in the last 30 days.
6. The office's local time (from the listing address time zone, DST aware) is within business hours. Default window until spec 07 sets the final one: Monday to Friday, 9:00 to 12:00 and 13:00 to 17:00, excluding US federal holidays.
7. The daily global call cap and the daily voice-minute cap (both declared in spec 07) are not reached.
8. In the public build, the number is on the whitelist. Otherwise the UI plays the recorded sample.

## Script

- Fixed, versioned system prompt in `services/calls/script/`. A change to it triggers the `call-script-change-reverify` hook.
- First sentence discloses the automated assistant and the reason, before any question. Draft wording, final in spec 07: "Hello, this is an automated verification assistant calling on behalf of Unghost to check a health plan directory listing."
- Two questions only: is the provider accepting new patients; does the office accept the plan (named by its marketing name).
- Thank, offer a callback number, end. Target under 60 seconds; hard stop at 90 seconds.
- Never speak a patient name, condition, member id or any identifier other than the provider's listed name and the plan name.
- Never claim or imply a licensed role. Never say doctor, nurse, therapist or clinician about the assistant.
- If asked to stop, to be removed, or who is calling: answer truthfully, call `request_opt_out()` when asked to stop, end politely.

## Tools the model may call

`record_outcome(accepting, in_network, next_available, heard_sentence, notes)`, `request_opt_out()`, `end_call()`. Nothing else.

## Outcomes

`VERIFIED_ACCEPTING_IN_NETWORK`, `NOT_ACCEPTING`, `NOT_IN_NETWORK`, `UNREACHABLE` (one retry next business day), `DECLINED` (opt-out written), `UNCLEAR` (human review queue, never shown as verified). An outcome without a `heard_sentence` is `UNCLEAR`.

## After the call

- The transcript must show the disclosure sentence before the first question; if not, the outcome is discarded, the call is flagged, and an alarm fires.
- Audio and transcript go to S3 with a 30-day lifecycle. The `heard_sentence` is shown in the UI next to the outcome.
- Alarms: any call outside business hours, any dial to a number that failed a pre-dial check, any call over 90 seconds. Each should be zero.
