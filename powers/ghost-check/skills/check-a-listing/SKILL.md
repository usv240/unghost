---
name: check-a-listing
description: Check one provider directory listing for signs it is a ghost, with the Unghost MCP tools, and explain the Ghost Score with the record behind every reason. Use when someone asks whether a directory listing, therapist or NPI is real, current or a ghost.
---

# Check a listing

## Step 1: Get the listing

Take the listing as the directory shows it, in these fields: `name`, `npi` (10 digits as text, or null), `specialty`, `address` ("Street, City, ST 12345"), `phone`, `state`, `last_updated_on` (YYYY-MM-DD), `accepting` ("accepting", "not_accepting" or null). Leave out a field the directory does not show. Never fill in an NPI from a name.

For a demo, call `list_demo_listings` and use an id.

## Step 2: Check it

Call `check_listing` with `listing_id` or `listing`. It reads the recorded synthetic replies by default and uses no network. Only for a real listing, and only when the person asks, pass `live: true`: the server then asks the live NPPES API (`references/nppes.md`).

The result is the checker's JSON, unchanged. Read `score`, `label` and `reasons`.

## Step 3: Explain it

Call `explain_score` with the same `listing_id`, or with `result` set to the JSON from step 2. It lists each fired reason and its points, the hard-signal floor, and the rule that decided the label. The rules are in `references/signals.md`.

## Step 4: Say it

Follow the steering `cited-verdicts.md`:

1. The label and score first, in one sentence.
2. Each fired reason: its `detail` sentence, and the record it cites (`source_record_ref[].key` and the first 12 characters of `sha256`).
3. What was not checked, and why (each `not_checked` reason's `detail`).
4. For `RECORDS_MATCH`: the records agree; no one has phoned the office.

Never say "fake" or "fraud". Never change the score.
