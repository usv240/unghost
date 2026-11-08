# Unghost: product plan

Track: Frankenstein. Target: 1st overall, floor Best Frankenstein, plus Best Kiro Crew App, Best Demo, Blog, Social. Shared rules in `../shared/`. Research and sources in `../../research_findings.md` and `../../ideas.md` Part 1.

## 1. The promise

Unghost finds therapists on your insurance plan who actually exist, actually take your insurance and are actually accepting patients, then proves it. It reads your insurer's own directory, removes the dead listings against the federal registry, has a disclosed AI assistant phone the rest to confirm, and writes the letter that reprices your bill if the directory already burned you.

## 2. The problem in plain words (landing page, section 2)

Your insurer gives you a list of "in-network" therapists. You call ten. Most are dead, retired, moved, do not take your insurance, or are not accepting patients. The industry calls these ghost networks. People give up and go without care, or they see someone the directory called in-network and get a bill they never expected.

Numbers for the page, each with an InfoDot and a reference number:
- Fewer than 1 in 4 calls to listed psychiatrists and psychologists ends in an appointment; 56 percent of listings carry wrong information (JAMA Health Forum, Oct 2026, 5,800 calls, 5 states).
- 18 percent success and one provider listed at ten offices (Senate Finance Committee secret shopper study, 2023).
- 86 percent of listed providers unreachable, not in network, or not accepting (ProPublica on state regulator findings, Oct 2026).
- About 1 in 5 US adults lives with a mental illness; about half receive no treatment.
- The law: under the No Surprises Act (42 U.S.C. 300gg-115) a plan must verify its directory every 90 days, and if you relied on a wrong listing your cost sharing is capped at the in-network amount.

Story to open with: "One therapist. Ten offices. Zero appointments."

## 3. Who it is for

| Audience | What they get | First action |
|---|---|---|
| A patient looking for a therapist on a plan | A verified shortlist instead of a list; who to call first | Paste a screenshot of the insurer's results page |
| A patient who already got a surprise bill | The No Surprises Act letter with the dollar amounts and the evidence | Enter the bill and the listing |
| A provider listed wrongly | A delisting letter with evidence | Search their own NPI |
| A journalist, regulator or researcher | The per-insurer Ghost Rate report card, the rerunnable audit, the data | Open the report card; run the API |
| A developer | The API and the MCP server | Create a key, run the live console |

## 4. Scope as measured limits (Trust page)

- US only. Sources are federal.
- Audit mode covers ACA Marketplace issuers, whose machine-readable files are public by law. Paste mode covers any US plan because the cross-check is against the federal registry, not the insurer file.
- Verification calls go only to office numbers from the directory, disclose the assistant, ask two questions, store no patient identity. The public judge build dials a whitelist and otherwise plays a recorded sample.
- Mental health specialties first; the pipeline is specialty-agnostic.
- International plans and non-US registries are out of scope.

## 5. What ships (features)

### 5.1 Paste mode (anyone, 30 seconds)
Screenshot or paste a directory results page. The model extracts listings (name, specialty, address, phone, NPI if present). Each listing is resolved to an NPI (never guessed; ambiguity is shown as "3 candidates, pick or skip"), then scored. Results: cards that are solid (verified records), translucent (ghost by records, with the reason and the date), or marked "unknown, verify by call". A "Call these first" order. Save or share as an unlisted link.

### 5.2 Audit mode (bulk, ACA issuer files)
Pick state, issuer, plan. The pipeline streams the insurer's `providers.json`, filters to the chosen specialties, scores everything, and shows the Haunted Directory, the Ghost Rate for the plan, the duplicates ("listed at N addresses"), the stale share (older than 90 days), and exports (evidence CSV, corrected directory JSON patch, regulator complaint draft).

### 5.3 Verification calls (the thorough solve)
Pick up to N "unknown" listings and tap Verify. During local office hours a disclosed AI assistant (Amazon Nova 2 Sonic through Amazon Connect) calls the office, asks whether the provider is accepting new patients and whether the office takes the plan, and records a structured outcome. The card updates: Verified with a timestamp, Not accepting, Not in network (ghost with evidence), or Unreachable after a retry. The exact sentence the outcome was based on is shown. Audio and transcript are kept 30 days for evidence, then deleted.

### 5.4 Letters
- No Surprises Act cost-sharing letter: patient to plan, cites 42 U.S.C. 300gg-115, attaches the evidence bundle, states the out-of-network amount billed and the in-network amount owed.
- Regulator complaint: to the state Department of Insurance or CMS, with counts and evidence hashes.
- Provider delisting letter: provider to plan.
Every letter: template language, statute by section, "not legal advice" note, downloadable PDF and DOCX, copy to clipboard.

### 5.5 Ghost Rate report card
Public page per insurer and plan: Ghost Rate, stale share, duplicate share, deactivated-with-date count, sample size, data version, last run. Shareable image for social. Regenerated nightly by the Crew. Methodology link on every number.

### 5.6 Second opinion (AI debate)
For the borderline band (score 30 to 70) and on demand: Prosecutor argues ghost, Defender argues real, Judge rules with what would change the ruling. Citations only to the records shown.

### 5.7 Demo presets
Five presets, viewable and downloadable: a clear ghost (deactivated NPI with date), a clear verified listing, a "listed at nine addresses" case, a borderline specialty mismatch, and a full issuer audit (large file). Each with "what you are looking at".

### 5.8 Bring your own data
Upload or paste: a `providers.json` (CMS schema), a CSV of listings (template provided), a screenshot, or a URL to a public issuer index. Validation errors are line-level. Processed in session; deleted after 24 hours unless saved.

### 5.9 Developer API, MCP server, Power
Endpoints: `check_npi`, `score_listing`, `extract_listings` (image), `audit_plan` (async job), `plan_ghost_rate`, `draft_nsa_letter`, `draft_complaint`, `verify_listing` (whitelist or Research plan only). Self-serve keys, live console, OpenAPI, MCP install line, the Unghost Power for Kiro.

### 5.10 Judge tour
Eight steps, 90 seconds: the problem in one sentence, paste a page, ghosts fade with dates, verify by call (recorded consenting clinic), the letter with dollars, the report card, the numbers and the negative control, the Kiro evidence log and `.kiro/` tree.

## 6. The numbers we publish (Proof section)

| Number | What it is | How it is produced |
|---|---|---|
| Agreement with published studies | Our records-only ghost rate for the plans and states covered by the Senate (2023) and JAMA (2026) studies, beside their phone-verified rates, with the note that ours is a lower bound | `unghost eval --studies senate2023,jama2026` |
| Hard count on live issuer files | Listings scanned; deactivated NPIs with dates; NPI not found; specialty mismatches; duplicate addresses; stale over 90 days; for N issuers | `unghost audit --issuer <id>` for each, table generated |
| Negative control | Flag rate on the verified class (active NPI, mental health taxonomy, address and phone match, updated under 90 days) and on 50 hand-checked known-good clinics. Target 0 percent | `unghost eval --negative-control` |
| Named baseline | "Check the NPI exists via the API": the ghosts it misses (all deactivated, all specialty mismatches), as a count beside ours | `unghost eval --baseline npi-exists` |
| Call agreement | Agent outcome versus a human listener's label on 30 consenting-clinic calls; hang-up rate reported too | `unghost eval --calls` |
| Money and time | Worked NSA example from a real bill shape ("1,240 billed, 180 owed"); calls avoided per shortlist | on the page with the method |

## 7. Palette, idea and signature move

Palette (Midnight Electric, adapted): ground `#030407` dark / `#F4F5F7` light; ink `#F2F2F2` / `#0B0D12`; accent `#D4FF24` (the one accent: the primary action and the Verified state, because verified means alive); surfaces one and two tone steps from ground. Square corners. One typeface (a humanist sans with tabular figures).

Idea sentence: on this page, the insurer's directory becomes a haunted house where only the living are solid. Verified listings are opaque and still; ghost listings are translucent and drift a few pixels; a deactivated NPI is a tombstone with its date carved. The Ghost Rate is a dial. Translucency carries information (uncertainty), so the costume is the function.

Signature move: ghosts fade one by one as the checks complete (400ms, opacity and a 2px blur), the one slower motion on the page. Everything else follows the shared motion table.

One live thing in the hero: a paste box that accepts a listing line or a screenshot and returns a verdict in place.

## 8. Rubric map: how each criterion reaches the top score

| Criterion | What the judge sees | Where |
|---|---|---|
| Potential impact | Documented harm with five sources; a law with teeth; a verified shortlist, not a list; a letter with dollar amounts; real usage count and two quotes | Landing sections 2, 5, 6; Trust page |
| Technological implementation | 12 specs, 30 plus properties, 8 hooks, 6 agents, own MCP server used by Kiro during the build, Power, Workflows recipes, three crews plus a nightly crew, Nova 2 Sonic through Connect, Step Functions Distributed Map, Guardrails | README evidence table, `.kiro/`, write-up |
| Design | Haunted Directory where the costume is the function; light and dark; phone and desktop; InfoDot everywhere; judge tour; inspector 0 FAIL at three widths | The app; `.taste-skill/` screenshots in the repo |
| Innovation | First combination of insurer machine-readable files, the NPI deactivation join, disclosed AI verification calls and legal letters; the AI debate for borderline cases; Kiro as the first user of the product | Landing section 3 and 7; methodology |
| Presentation | Opens with the ten-offices story, shows a real paste, a real call, a real letter, ends with the numbers; clear, memorable, under three minutes | Video; submission page order |

## 9. Gaps where a judge could penalise us, and the fill

| Gap | Fill |
|---|---|
| "Only ACA plans" | Paste mode and calls work for any US plan; said as a measured scope |
| "Nobody uses it" | Public from week 3; posts in r/therapists, r/HealthInsurance, r/mentalhealth, Kiro Discord; usage counter and two quotes on the page |
| "The AI could mishear a call" | Call agreement number; the sentence it heard shown with the outcome; audio kept 30 days |
| "Is calling offices legal or polite" | Business numbers only, disclosure first, two questions under 60 seconds, caps, opt-out, FCC 24-17 scope and CA AB 489 cited; same activity insurers' own vendors perform |
| "Letters are legal advice" | Template language, statute by section, disclaimer, Guardrails; a lawyer-reviewed note if we can get one |
| "Where is the data from and how fresh" | Data version and fetch date on every result; status page shows freshness |
| "Can I run it myself" | `unghost audit` and `unghost eval` commands; presets downloadable; API live console |
| "Is the Kiro usage real" | EVIDENCE.md written by hooks; generated README table; one PBT failure with the diff |
| "US-centric judge from elsewhere" | The tour explains the US system in one sentence with InfoDots; the method generalises and we say how |

## 10. Bonus prizes

- Best Kiro Crew App: the nightly re-audit crew in its own repo (fetch, re-score, regenerate report card, run eval, open PR with evidence hashes; Prosecutor and Defender review; Auditor gate).
- Best Demo: automatic consideration; the video script below.
- Bonus Blog: "What the NPI registry does not tell you" on dev.to, with the PBT catches and the Kiro story, stating it is for Kiroween 2026.
- Social Blitz: post starting with #KiroweenHackathon26 with a ten-second clip of ghosts fading.
- Student, Startup, Ghost of Kiroween Past: claim only if eligible (confirm before submission).

## 11. Video (under three minutes)

0:00 The quote from a real person. "One therapist. Ten offices. Zero appointments."
0:12 Paste mode on a phone: a real insurer page screenshot, listings extracted, ghosts fade one by one with reasons and dates.
0:45 Tap Verify on three survivors. The real call (consenting clinic): disclosure, two questions, the answer, the card flips to Verified with the time. 25 seconds.
1:15 Audit mode: pick an issuer, the Ghost Rate dial, the duplicates, the report card.
1:35 The letter: billed amount, in-network amount, statute, evidence attached, download.
1:55 Kiro: the `.kiro/` tree, one spec and its properties, a property failure that caught a real bug, the Verifier agent calling the MCP server inside Kiro, three crews running, the nightly PR.
2:40 The numbers and the call agreement on screen. Repo and live URL.

Rules: no copyrighted music, own narration, show the product on the device it was built for (desktop and phone), public on YouTube.

## 12. Submission page order

1. Tagline. 2. Proof table above the fold. 3. The problem in 30 seconds with the person. 4. Four screenshots: ghost cards with dates, the call outcome, the letter, the report card. 5. How it works diagram. 6. Kiro usage table then five honest paragraphs. 7. Measured limits. 8. Links: repo with licence visible, live app, API docs, MCP install, Power, Crew app repo, blog, social post, video.

## 13. Four-week plan (Nov 7 to Dec 4)

| Week | Goal | Done when |
|---|---|---|
| 1 (Nov 7 to 13) | Repo, licence, `.kiro/` scaffold, all steering files, specs 01 to 05 and 12 with properties, CDK skeleton deployed, PUF plus NPPES plus deactivation file ingested for one issuer, Nova 2 Sonic outbound spike against our own phone | `unghost audit` prints a Ghost Rate; a test call records a structured outcome |
| 2 (Nov 14 to 20) | Scorer with PBT, MCP server and Verifier agent using it, three issuers cached, call scheduler with caps, opt-out and whitelist (properties on every limit), eval harness v1, consenting clinic arranged, quote obtained | The two numbers exist; a whitelisted call runs from the UI |
| 3 (Nov 21 to 27) | Paste mode with Bedrock vision, letters, report card, Haunted UI v1 in both themes, InfoDot and glossary, developer page with keys and console, three crews running, real clinic call recorded, call agreement on 30 calls, public launch and posts | End to end on a phone; first external users |
| 4 (Nov 28 to Dec 4) | Design gate to 0 FAIL, accessibility pass, load test, negative control and baseline runs, Power packaged, nightly crew repo, blog and social posted, video, submission page, README evidence table, freeze Dec 2 | Submitted with 48 hours margin |

Scope rule: if a whitelisted call does not run from the UI by Nov 20, ship verification as a recorded sample plus roadmap and put the week into Layer 1 polish and the numbers. The core demo never depends on the risky part.

## 14. Pre-flight checklist

- Kiro IDE, CLI and Crew installed; credits redeemed; user ID recorded.
- AWS account with Bedrock access to Claude and Nova 2 Sonic in us-west-2; Connect instance created; budget alarms set.
- Public GitHub repo `unghost`, Apache-2.0 visible in About, `.kiro/` committed from the first commit.
- CMS MR-PUF downloaded; three issuers with reachable index URLs chosen; NPPES monthly file and deactivation file in S3.
- The real person's sentence and permission.
- A therapist or clinic that consents to a recorded verification call.
