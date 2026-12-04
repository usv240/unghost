# Implementation plan: 09 real records

Generated from `requirements.md` (revision 1) and `design.md` (revision 1), approved in advance by the user on Dec 3, 2026.

How to work through it:

- Property tests first, then the code (`.kiro/steering/testing.md`). Property tests live in `properties/09-real-records/`.
- Locally run only the test files a subtask touches; Vitest with `--no-file-parallelism --maxWorkers=1`.
- The Kiro CLI does not report a finished task to the `task-complete-commit` hook, so `python scripts/kiro/task_commit.py` is run by hand after each finished task. Each top-level task is complete when its commit is pushed and ci is green.
- No real NPI, name, address or phone in any file.

- [x] 1. The spec, the research and the field study
  - [x] 1.1 Research notes `docs/research/judge-2.md`; requirements, design and tasks; decisions 0006 and 0007
    - _Requirements: 09:1.8, 09:3.4_
  - [x] 1.2 Write the property tests P9.1 to P9.3
    - _Properties: P9.1, P9.2, P9.3_
  - [x] 1.3 `scripts/field_study.py`; run the directory study and the controls; publish `docs/field-study.md` and the two JSON summaries
    - _Requirements: 09:1.1 to 09:1.7_
    - Runs of Dec 4, 2026 (UTC): North Carolina first (13 issuers, 12 files of 4 MB each, 10 listings found: kept as `docs/field-study/directory-nc.json`), then Florida (26 issuers, 40 files of 1 MB each, 300 listings, 08:15 to 08:33) and the controls (08:35). P9.1 found a real bug on its first run: the URL pattern of `summary_is_safe` let the closing quote into a URL, so every summary with a source URL was refused (evidence line 2026-12-04T07:46:43Z, issue #22); fixed in the pattern, not the property.

- [x] 2. The opening and "Measured on real records"
  - [x] 2.1 First screen with the strong figure, the sentence, the personal line, the button and "New here?" under it; the measured section; tests and budget
    - _Requirements: 09:2.1 to 09:2.5, 09:5.3_

- [x] 3. A real listing from the page
  - [x] 3.1 Write the property tests P9.4 and P9.5
    - _Properties: P9.4, P9.5_
  - [x] 3.2 The forwarder's Deactivation File, headers and template; deploy; the box's cited line and engine start
    - _Requirements: 09:3.1 to 09:3.3_
    - Deployed with `aws cloudformation package` and `deploy` to stack `unghost-npi-forwarder` in us-east-1. Tested once with one active NPI and one deactivated NPI taken at run time from the NPPES API and the Deactivation File, held in memory and written to no file: 200, the right `x-unghost-deactivated-on` kind for each, CORS exposing both headers. The cold start took 26.7 s at 512 MB, so memory went to 1,024 MB (13.8 s); warm 0.3 s.

- [x] 4. The letter and the reliance record
  - [x] 4.1 Write the property tests P9.7 and P9.8
    - _Properties: P9.7, P9.8_
  - [x] 4.2 `letter.ts`, `letter.json`, the letter section on a ghost card
    - _Requirements: 09:4.1 to 09:4.4_

- [x] 5. The judge's design fixes
  - [x] 5.1 Write the property tests P9.6 and P9.9
    - _Properties: P9.6, P9.9_
  - [x] 5.2 Reason questions, build words, left column, InfoDots, tagline, tooltip, lazy engine, motion
    - _Requirements: 09:5.1 to 09:5.9_
    - The `copy-rules` and `spec-change-regenerate-properties` hooks fire on saves through the edit tool; files changed from the shell were checked by hand with `copy_lint.py` and one evidence line for the requirements revision 2 comparison (2026-12-04T08:36:23Z). The engine waits for a check on a phone or with Save-Data only (requirements revision 2); the e2e specs that need the engine at 390 px want it as a visitor does, by reaching the paste box (`e2e/support/want-engine.ts`).
  - [x] 5.3 Every changed state at 390, 768 and 1440 px in both themes; the Linux baselines from the `visual-baselines-linux` job
    - _Requirements: 09:7.1_
    - The stitched and payoff Linux baselines come from the `visual-baselines-linux` job of ci run 47304395692.

- [ ] 6. Everything a judge reads is current
  - [ ] 6.1 README, `.kiro/README.md`, the write-up and the demo script; issues #14 and #15; About website; the cloud review saved and its findings fixed
    - _Requirements: 09:2.4, 09:6.1 to 09:6.4_

- [x] 7. The opening order (requirements revision 3)
  - [x] 7.1 Change the order tests first (`test/first-screen.test.ts`, `e2e/first-screen.spec.ts`), then `first-screen.json`, `content.mjs`, `landing.mjs` and `styles.css`
    - _Requirements: 09:8.1, 09:8.2_
    - The `copy-rules` hook does not fire for shell edits in the CLI; `copy_lint.py` was run by hand on `first-screen.json`.

- [x] 8. For AWS and Kiro builders (requirements revision 3)
  - [x] 8.1 `templates/guarded-function/` with `test_handler.py` first, then `handler.py` and `template.json`; `powers/guarded-function/`; `docs/kiro-feedback.md`; the README sections
    - _Requirements: 09:9.1 to 09:9.5_
    - Not deployed from this run; the deployed instance of the pattern is the NPI forwarder.

- [x] 9. The judge's round 3 fixes (judge-r3-1)
  - [x] 9.1 The first screen's measured line in the lead block, the privacy and synthetic sentences that name the NPI box, the measured section's forward wording, the story gap; the number test lists the field study's figures first
    - _Requirements: 09:8.1, 09:2.4_
    - `copy_lint.py` run by hand on the content files (the `copy-rules` hook does not fire for shell edits). The 390 px payoff Linux baselines go for the `visual-baselines-linux` job to write again.
  - [x] 9.2 The README and write-up citations and forward wording the judge listed; `--negative-taxonomies` in `scripts/field_study.py` for a psychiatry negative control; the demo script v6 with two judge runs (`docs/agent-runs/script-judge-r3-2026-12-04.md`)
    - _Requirements: 09:6.1, 09:6.4, 09:9.5_
    - The psychiatry control ran on Dec 4, 2026 at 16:26 UTC (106 requests): 0 GHOST, 0 LIKELY_GHOST, 63 RECORDS_MATCH, 37 UNKNOWN, the specialty signal fired 0 times.
    - The stitched 390 px Linux baselines come from the `visual-baselines-linux` job of ci run 47375851064.
