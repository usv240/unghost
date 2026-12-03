# Implementation plan: 08 full Kiro toolbox

Generated from `requirements.md` (revision 1) and `design.md` (revision 1), approved in advance by the user on Dec 3, 2026.

How to work through it:

- Property tests first, seen to fail with `NotImplementedError`, then the code (`.kiro/steering/testing.md`).
- Property tests live in `properties/08-full-kiro-toolbox/`, Python functions named `test_p8_<n>_<slug>`, TypeScript tests named `P8.<n> | Validates: ...`.
- Locally run only the test files a subtask touches; Vitest with `--no-file-parallelism --maxWorkers=1`.
- The Kiro CLI does not report a finished task to the `task-complete-commit` hook, so `python scripts/kiro/task_commit.py` is run by hand after each finished task, as in spec 04. Each top-level task is complete when its commit is pushed and ci is green; the run URL goes in its notes.
- Synthetic data only. No real NPI in any file.

- [x] 1. The spec and decision 0005
  - [x] 1.1 Write requirements, design and tasks, and decision 0005 (the MCP server is no longer deferred; the NPI forwarder in SAM in us-east-1)
    - _Requirements: 08:1.1, 08:1.2, 08:2.7_

- [x] 2. The project's own MCP server
  - [x] 2.1 Write the property tests P8.1 to P8.5
    - `properties/08-full-kiro-toolbox/test_mcp_server.py`. The server module raises `NotImplementedError` until 2.2.
    - _Requirements: 08:2.1 to 08:2.6_
    - _Properties: P8.1, P8.2, P8.3, P8.4, P8.5_
  - [x] 2.2 Implement `services/mcp` (`unghost_mcp`, console script `unghost-mcp`), add it to the uv workspace, enable it in `.kiro/settings/mcp.json`
    - P8.1 to P8.5 pass (17 tests at the ci profile, 65 s). Example test for 08:2.7. The code went into the 2.1 commit, since task_commit.py stages everything; this commit only checks the task.
    - _Requirements: 08:2.1 to 08:2.7_
  - [x] 2.3 Call the server from a Kiro CLI session in a real task and save the call log
    - `docs/agent-runs/mcp-2026-12-03.md` with the transcript and the call log lines.
    - _Requirements: 08:2.8_

- [x] 3. The ghost-check power
  - [x] 3.1 Write the example test P8.6 and the power file tests
    - _Requirements: 08:3.1, 08:3.3, 08:3.4_
    - _Properties: P8.6_
  - [x] 3.2 Write `powers/ghost-check/`
    - _Requirements: 08:3.1 to 08:3.4_
  - [x] 3.3 Install it with `kiro-cli powers install`, use it once from chat on one synthetic listing, save the transcript; try one published AWS power
    - `docs/agent-runs/power-2026-12-03.md`.
    - _Requirements: 08:3.5, 08:3.6_

- [x] 4. The courtroom
  - [x] 4.1 Write the property test P8.7 and the agent file tests
    - _Requirements: 08:4.1, 08:4.2, 08:4.5, 08:4.6_
    - _Properties: P8.7_
  - [x] 4.2 Convert prosecutor, defender, verifier and juror to the CLI JSON format, with prompts, the `SessionStart` and `Stop` hooks, `courtroom_context.py`, `agent_stop.py`, `courtroom.py` and the manual steering file `courtroom.md`
    - A probe with a temporary agent (deleted after) showed that SessionStart, agentSpawn and UserPromptSubmit all fire in `kiro-cli chat --agent <name> --no-interactive --agent-engine v3`, and their output reaches the agent. The first SessionStart run of `courtroom_context.py` failed on Windows: it wrote to the cp1252 console code page and met a byte order mark. It now reads `utf-8-sig` and writes UTF-8 bytes.
    - _Requirements: 08:4.1, 08:4.2, 08:4.3, 08:4.6, 08:4.7_
  - [x] 4.3 Run the courtroom on `ghost-deactivated` and `records-match`; save the transcripts; record and test any disagreement
    - Both juror rulings equal the checker (GHOST, RECORDS_MATCH), so there is no disagreement finding. `test_saved_courtroom_rulings_equal_the_checker` pins the saved transcripts to the checker labels and to 4 SessionStart and 4 Stop hook lines each.
    - Findings about the courtroom itself, recorded and not changed: the verifier struck D1 of ghost-deactivated ("the provider was real" from a record that says only "issued"), and in records-match struck P2 (a count of practice locations the result does not hold) and D5 (the 90-day threshold, which the `clear` detail does not state; the threshold is in `data-rules.md`, so this strike is stricter than the rules require). In the ghost-deactivated defender session the CLI printed "MCP servers were still connecting after 30000ms; continuing without their tools"; the tools loaded later in the same turn.
    - _Requirements: 08:4.4, 08:4.5_

- [x] 5. Check a real NPI
  - [x] 5.1 Write the property tests P8.8 to P8.11 and the template example tests
    - `properties/08-full-kiro-toolbox/test_npi_forwarder.py`, `test_npi_forwarder_template.py`.
    - _Requirements: 08:6.1 to 08:6.4_
    - _Properties: P8.8, P8.9, P8.10, P8.11_
  - [x] 5.2 Implement `services/npi-forwarder/handler.py` and `infra/npi-forwarder/template.json`
    - _Requirements: 08:6.1 to 08:6.4_
  - [x] 5.3 Write the property tests P8.12 and P8.13
    - `properties/08-full-kiro-toolbox/npi-box.test.ts`, `live-check.test.ts`.
    - _Requirements: 08:6.6, 08:6.7_
    - _Properties: P8.12, P8.13_
  - [x] 5.4 Implement the box, the worker's live message and the build changes (CSP, `build-info.json`, content)
    - The box takes the NPI and, optionally, the name, address and phone as shown; only the NPI is sent. `e2e/real-npi.spec.ts` runs the flow in Chromium with the forwarder mocked by a route answering the synthetic reply for 3000000059: passed locally (45 s), axe found nothing in the box. Because the page holds neither the NUCC code set nor the Deactivation File, `specialty_mismatch` is not checked, so a live check's best label here is UNKNOWN; the box says so in its words. The red phase of 5.3 logged five P8.12 and P8.13 lines (issues #17 to #21), expected: the stubs threw inside `fc.assert`.
    - _Requirements: 08:6.5, 08:6.6, 08:6.7_
  - [x] 5.5 Deploy the function, test it once with an NPI found in the public NPPES API at run time (written to no file), put the URL in the README and the build config
    - `docs/agent-runs/npi-forwarder-2026-12-03.md` records the deploy and the test without the NPI.
    - Stack `unghost-npi-forwarder` in us-east-1. The published AWS Security Analyzer power scanned it: X-Ray tracing was turned on (aws.md), the other five findings are recorded with reasons in the run record.
    - ci run 47160479963 (commit eae5a07) failed in `test/build-output.test.ts`: the build-info key list did not have `npiForwarderUrl`. Fixed in this commit. ci run 47156407715 (commit e5c805a, no web change) failed on a 1-pixel difference in `stitched-1440-dark.png`; the next commit, 5cdc3b4, passed the same spec unchanged (run 47156910963), so it is recorded as a rendering flake, not changed.
    - _Requirements: 08:6.8, 08:6.9_

- [x] 6. A second Kiro surface
  - [x] 6.1 Run one cloud session on the public repository with the README's "Judges: try it" job, or record the exact message; try Crew
    - `docs/agent-runs/cloud-2026-12-03.md`.
    - _Requirements: 08:5.1, 08:5.2_
  - [x] 6.2 Fix what the cloud session finds, or record why not
    - Nothing to fix: the session never reached the README. Connecting GitHub at https://app.kiro.dev/settings/general is on the "Needs confirmation" list; with it, the same command reruns the job.
    - _Requirements: 08:5.1_

- [x] 7. Hooks, steering, specs and properties used to the full
  - [x] 7.1 Write `property_coverage.py` with its example tests, the deferred-properties table in spec 01's design, and the CI step
    - First run: 19 spec 01 properties had no test, P1.23 to P1.60, every one in tasks 10.1 to 15.1, deferred by decision 0002. They are listed in spec 01 design revision 7 and the script counts them as waiting; nothing was invented to fill them.
    - _Requirements: 08:7.3_
  - [x] 7.2 Trace lines for `copy_lint.py --hook` and `fixture_check.py --hook`; see each fire once; remove `call-script-change-reverify` and `design-inspector`; add `design-inspection.md` (manual)
    - `copy_lint.py --hook` and `fixture_check.py --hook` now write a trace line. `schema-validate-fixtures` fired on an edit-tool save of a fixture in this session. `copy-rules` did not seem to fire at first: a probe hook (deleted after) with the same matcher fired, which showed the matcher was fine and my trace edit had not applied (`copy_lint.py` has CRLF line ends in the working copy); with the trace in place, it fired in a fresh CLI session. Hooks load at session start in CLI V3, so a hook file changed mid-session takes effect in the next session.
    - `spec-change-regenerate-properties` fired on the save of this spec's requirements.md (evidence line 2026-12-03T16:24:09Z). `pbt-failure-to-evidence` and `phi-pii-linter` fired on every shell command. `task-complete-commit` is kept: it has IDE runs, and in this CLI run `task_commit.py` was run by hand after each task, since tasks were checked by editing tasks.md, not by the spec task tool that sends Post Task Execution.
    - _Requirements: 08:7.1, 08:7.2_

  - [x] 7.3 Make the stitched-strip screenshots independent of the commit under test
    - Found in this spec's ci runs: `e2e/visual.spec.ts` masked the commit in the stitched strip, but the 40-character hash, set in a proportional face, changed the strip's line breaks with every commit: ci run 47156407715 (e5c805a) failed by 1 pixel at 1440 px dark, ci run 47161341441 (a63e6ed) by 13,805 pixels at 390 px, and 5cdc3b4 passed. The test now writes 40 zeros into the commit before the screenshot (the mask still hides it). The six Linux stitched baselines are removed for the `visual-baselines-linux` job to write again with that text; the win32 baselines are left as they were (CI runs Linux only). The six new Linux baselines are the ones the `visual-baselines-linux` job of ci run 47163996986 (workflow_dispatch on f60a289) wrote and uploaded; no local screenshot was committed.
    - _Requirements: 08:7.3_

- [ ] 8. The write-up
  - [ ] 8.1 README "How Kiro built this", `.kiro/README.md`, and `../../submission/unghost.md` "How Kiro was used", "Unexpected uses" and "Needs confirmation"
    - _Requirements: 08:8.1, 08:8.2, 08:8.3_
  - [ ] 8.2 Run the auditor agent on the README section and fix what it blocks
    - _Requirements: 08:8.3_
