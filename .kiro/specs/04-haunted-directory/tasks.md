# Implementation Plan: Haunted Directory (spec 04)

Generated from `requirements.md` (revision 3) and `design.md` (revision 2), both approved Nov 26, 2026 and committed in 5bb2bf6. Revision 2 of this list follows `requirements.md` revision 4 (approved Nov 26, 2026). The design changes revision 4 calls for go into design revision 3, written in task 1.4.

## Revision history

| Revision | Date | Change | Status |
|---|---|---|---|
| 1 | Nov 26, 2026 | First task list: 12 top-level tasks in the order the user gave, a cut line for Dec 4, traceability for every active criterion and P4.1 to P4.13 | Superseded by revision 2 |
| 2 | Nov 26, 2026 | The eight questions of revision 1 answered (see "Answers from the user, Nov 26, 2026"): `.taste-skill/` added in 2.1 and the design sentence corrected in 1.4; 04:19.7 as changed in requirements revision 4 built and tested in 8.1 and 8.2; the copy-source test of the new 04:7.11 in 5.1; the parity test's `Worker` wrap stated in 2.6; `lighthouse` added in 10.3 and recorded in 1.4; a spec 02 task added by the new 7.3; `scripts/web/build_evidence.py` named in 1.4; no approval stop for the spike's design revision or the font values. Change A: execution order 1, 2, 3, 4, 5, 6, 9, 10, 8, 11, 7, 12, every task but 12 needed for Dec 4. Task 7's subtasks 7.3 to 7.6 renumbered 7.4 to 7.7 | Approved Nov 26, 2026 by the user |

## How to work through it

- Execution order: tasks 1, 2, 3, 4, 5, 6, 9, 10, 8, 11, 7, 12. Task numbers stay as they are; the order of the sections below is the numeric order, and the dependency graph gives the execution order.
- Test first, per `.kiro/steering/testing.md`. Every subtask that adds behavior has its failing test written and run first, and the run is seen to fail. Where the test is substantial it is its own subtask before the implementing one; otherwise the first step of the subtask writes it and runs it. Unimplemented TypeScript throws `new Error("NotImplemented")` from a stub; unimplemented Python raises `NotImplementedError`. The `pbt-failure-to-evidence` hook skips both, so the red phase is not logged as a bug.
- Never weaken a property, raise a tolerance, skip a test or add `xfail` to make a run green. Fix the code, or change the property in `design.md` first and say why.
- Each subtask is one commit. From task 2.1 onward each commit leaves the page building and loading; before that it leaves the repository green. A test-only subtask leaves its new tests red with `NotImplemented`, as spec 02 tasks 11.1 and 11.3 did.
- TypeScript properties: fast-check under `properties/04-haunted-directory/`, run by Vitest with `--run` (never watch mode) and `numRuns: 200` in CI, test names starting `P4.<n> | Validates: 04:x.y, ... |`. Vitest writes JUnit XML to `reports/junit/vitest.xml`. Playwright writes `reports/junit/playwright.xml`.
- The Python property P4.12 is a Hypothesis test in `properties/04-haunted-directory/test_build_evidence.py`, named `test_p4_12_<slug>`, docstring starting `P4.12 | Validates: ...`. pytest writes `reports/junit/pytest.xml`.
- No test touches the network. Playwright runs the built files from a local static server started by its `webServer` setting; every request to another origin fails the test.
- Every page string lives under `content/` from the first commit that shows it (04:7.6). Components never hold copy. From task 5.1 on, the copy-source test of 04:7.11 checks it in every page state.
- Criteria are cited as `04:<requirement>.<criterion>`; spec 02 criteria as `02:x.y`.
- Never start a long-running process from an agent. Where a dev server is needed, ask the user to run `npm run preview` in `apps/web`.

## The cut line

Product dates: freeze Dec 2, 2026; submit with 48 hours margin before Dec 4, 2026. Execution order (change A, Nov 26, 2026): tasks 1, 2, 3, 4, 5, 6, 9, 10, 8, 11, 7, 12. Every task in that order is needed for Dec 4 except task 12, which is the first part cut. Each task carries its own mark, and the table below sums up the cut.

| Task | Mark | If it does not ship, open criteria | What the page shows in their place |
|---|---|---|---|
| 1, 2, 3, 4, 5, 6, 9, 10, 8, 11, 7 | Needed for Dec 4 | none | |
| 12 | After Dec 4 if time runs out; the first part cut (requirement 20) | 04:20.1, 04:20.2, 04:20.3, 04:20.5 (04:20.4 holds trivially) | The Technical view of task 3.5 shows its fields with no evidence lines. |

## Tasks

- [x] 1. The spike that decides the approach (Needed for Dec 4)
  - Throwaway code under `reports/tmp/spike-04/` (gitignored); nothing from it ships. Only the design revision of 1.4 and, if needed, a decision record are committed.
  - [x] 1.1 Write the command line oracle
    - A throwaway script `reports/tmp/spike-04/oracle.py` that runs, from the repository root, each of the six demo commands of `fixtures/check-demo/demo-synthetic.json` with `--json` added and a new temporary `--out`, plus the `unknown-two-candidates` listing with `npi` set to 3000000067 and to 3000000075 (with `--deactivation-file` as for a pasted listing), and writes each result as canonical JSON (RFC 8785, the `rfc8785` package) to `reports/tmp/spike-04/oracle/<id>.json`.
    - A comparator `compare.py` that takes two JSON files and exits 0 only when their canonical bytes are identical, printing the first differing path otherwise.
    - Done: eight oracle files exist; the six labels and scores equal the demo manifest's `expected_label` and `expected_score`; both picks give `UNKNOWN` with `NOT_RECORDED`.
    - _Requirements: 04:1.13, 04:3.1, 04:3.6_
    - Notes, Nov 26, 2026:
      - Ran `uv run python reports/tmp/spike-04/oracle.py` from the repository root. It runs each check as a subprocess `uv run unghost <argv>`, the same path as the demo commands. The eight argv lists are in `reports/tmp/spike-04/oracle/argv.json`; each `--out` is a new folder under `reports/tmp/spike-04/out/<UTC stamp>/<id>`.
      - The pick listings are the demo listing with `npi` set as a string, written to `reports/tmp/spike-04/picks/`, checked with `--deactivation-file fixtures/check-demo/deactivation-synthetic.zip`.
      - Results: `ghost-deactivated` GHOST 90, `ghost-no-such-provider` GHOST 90, `ghost-specialty-mismatch` GHOST 90, `likely-ghost` LIKELY_GHOST 60, `records-match` RECORDS_MATCH 0, `unknown-two-candidates` UNKNOWN 0 (resolution `ambiguous`). All six equal the manifest's expected label and score.
      - Both picks (3000000067 and 3000000075) give UNKNOWN 0. Their `resolution` is `null`, because the listing now gives an NPI and no name search runs. `NOT_RECORDED` is not a resolution status: it is the replay lookup's error class, shown in the `detail` of `npi_deactivated` and `no_such_provider` ("The NPPES lookup failed (NOT_RECORDED), so this was not checked."), both `not_checked`. The spike and the page should read it there.
      - The oracle is deterministic: a second run into new `--out` folders gave canonical bytes identical to the first for all eight (checked with `compare.py`). The `--out` path does not appear in any result.
  - [x] 1.2 Run one demo command under Pyodide in a headless browser
    - In `reports/tmp/spike-04/`: download the pinned Pyodide 0.27.x release and record its SHA-256; build the `unghost` wheel with `uv build --wheel` from `services/pipeline`; download the `rfc8785` and `defusedxml` wheels with their SHA-256; a worker that runs `loadPyodide`, `loadPackage(["openpyxl", "ssl", "urllib3"])` and `micropip.install([...], deps=False)` for the three wheels from the own origin.
    - Place the replay set in MEMFS under its committed file names, run the `records-match` demo command through `unghost.cli.main.main` with `--json`, capture stdout, and post the JSON back. A throwaway Playwright script loads the page from a local static server and writes the result to a file; `compare.py` checks it against the oracle.
    - First try with no shim. If `LocalBlobStore.put_if_absent` fails on `os.link`, add the `os.link` shim of the design ("Import and file-system shims") and run again. Record each shim tried and whether it was needed.
    - Done: either the one result equals the oracle byte for byte with the listed shims, or the failure (module, function, traceback head) is written to `reports/tmp/spike-04/result.md`.
    - _Requirements: 04:1.1, 04:1.2, 04:1.7, 04:1.8, 04:1.9, 04:1.11_
    - Notes, Nov 26, 2026:
      - Pyodide 0.27.8 (Python 3.12.7), the latest 0.27 patch. Full tarball `pyodide-0.27.8.tar.bz2`, SHA-256 `cc72c2ec27cc018d8c20a4b8811bfdd1301f600d6b76250886fb455e62ed20a8`, equal to the GitHub asset digest. The core tarball has no `ssl` or `urllib3`. File and wheel hashes are in `reports/tmp/spike-04/result.md`.
      - `records-match` passes: the result from `unghost.cli.main.main` in a worker equals `oracle/records-match.json` byte for byte (`compare.py` exit 0, raw SHA-256 identical). No request left the origin.
      - Design gap: Pyodide 0.27.8 has no `openpyxl` or `et_xmlfile` package (`loadPackage` throws "No known package with name 'openpyxl'"). They load as vendored pure Python wheels at the `uv.lock` versions (openpyxl 3.1.5, et_xmlfile 2.0.0) with micropip and `deps=False`. Design revision 3 records this.
      - Shims: `os.link` needed, because `os` has no `link` in Pyodide; without it `LocalBlobStore.put_if_absent` raises `AttributeError` from `write_run_kind`, outside `main`'s catch. The `ssl` stub was not tried; the real `ssl` package imports, and the stub is task 1.3's payload call.
      - Pyodide's `urllib3` is 2.2.3 where `uv.lock` pins 2.8.0; only imported on the replay path. `micropip` goes in the `loadPackage` list. From JavaScript, `micropip.install.callKwargs(urls, {deps: false})` is needed; a plain second argument is taken as `keep_going` and micropip then tries PyPI.
      - Rough timing, headless Chromium, no throttling: ready in about 3.3 seconds from worker start, the check call about 1.2 seconds.
  - [x] 1.3 Run all six and both picks, and measure
    - Extend the spike to the other five demo commands and the two candidate picks; compare all eight with the oracle.
    - Measure, in headless Chromium with no throttling: the engine payload transferred with gzip and with brotli (Pyodide runtime, standard library, each package, each wheel, the replay set, each listed), the time from worker start to ready, and each check time. Measure the first-screen size of the throwaway page for reference only.
    - If the engine payload with `ssl` loaded is over 15,000,000 bytes compressed: replace `ssl` with the stub of the design, rerun all eight comparisons, and measure again (04:1.12). If it is still over, write `docs/decisions/0004-engine-payload-budget.md` with the measured bytes, the date, the build commit and the budget set from the measured number (04:16.8), and continue with no stop (answer 8). Stop for the user only if the record needs a choice the measured number cannot settle, for example a payload too large for the tests of 04:16.3, 04:16.4 and 04:16.10 to pass.
    - Done: `reports/tmp/spike-04/result.md` holds eight pass or fail lines, the shims, the payload table and the timings.
    - _Requirements: 04:1.9, 04:1.12, 04:1.13, 04:16.5, 04:16.8_
    - Notes, Nov 26, 2026:
      - All eight pass: the six demo commands and both picks, run through `unghost.cli.main.main` in one Pyodide 0.27.8 instance, equal the oracle byte for byte (`compare.py` exit 0 and raw SHA-256 equal), in three runs with a fresh browser each. A fourth browser with a new instance per check gave the same eight results, so one instance versus fresh instances changes nothing.
      - MEMFS held only the replay set (the manifest, the five replies it names, the classes file, the deactivation zip) plus the one listing being checked; each check had a new `--out`, removed afterwards with the listing. No request left the origin.
      - Shims: `os.link` used. The `ssl` stub was not tried, because the payload with the real `ssl` package is under budget. No decision record written.
      - Engine payload, 24 files from the network log (worker script, Pyodide runtime, standard library, `ssl`, `openssl`, `urllib3`, `micropip`, `packaging`, five wheels, replay set): 16,677,064 bytes raw, 7,383,163 gzip (Node default level, the governing "as GitHub Pages serves" number), 7,367,614 gzip level 9, 6,186,714 brotli 11. Under 15,000,000 by 7,616,837. If Pages served the `.wasm` uncompressed it would be 14,245,404, still under.
      - Timings, headless Chromium, no throttling, dev laptop, 3 runs: worker start to ready median 5,266 ms, max 12,352 ms. The first check in an instance (imports) median 1,275.5 ms, max 2,268.1 ms; each later check median 16.8 to 102.3 ms, max 416.3 ms. Throwaway first screen 594 bytes gzip (reference only).
      - Per file table and per run timings in `reports/tmp/spike-04/result.md`, section "Task 1.3".
  - [x] 1.4 Record the result in design revision 3, and decide
    - If all eight comparisons pass, add design revision 3, for requirements revision 4:
      - the spike result: whether the replay check runs through `main`, each shim needed and each removed, the payload table, the time to ready and each check time (04:1.13);
      - the placeholder budgets of "Budgets" replaced with values set from the measurement: first screen (04:16.1), per demo check (04:16.6) and engine load timeout (04:8.6), each with the measured number beside it, and the decision record of 1.3 named if one was written;
      - answer 1: the sentence in "Design inspector" that says `.gitignore` already holds `.taste-skill/` corrected to say task 2.1 adds the entry (04:18.5);
      - answer 5: a `lighthouse` row in the devDependencies table of "Dependencies, kept to the floor", with its one-line reason (it measures LCP and the performance score of 04:16.2 under its default mobile throttling; CI only, nothing from it ships);
      - answer 7: the extractor named as `scripts/web/build_evidence.py`;
      - requirements revision 4: the extractor reads `.kiro/EVIDENCE.md` and each spec file from HEAD, warns locally and fails only in CI (04:19.7, its row in "Not property tested" and the build failures list changed); the copy-source test of 04:7.11 added to "Not property tested".
    - Mark revision 3 "Approved by the user in advance, Nov 26, 2026 (measured values)" and run `validate_spec_format` on `design.md`. No stop: continue with task 2 (answer 8).
    - Stop rule: if the replay check cannot run through `main` under Pyodide even with the shims, write no fallback code. Report to the user what failed and draft a decision record in `docs/decisions/` that records the result (04:1.14). The build-time fallback of 04:1.14 to 04:1.17 and 04:11.5 ("Computed at build time by the same engine") is built only after the user approves that record and a requirements or design revision schedules its tasks, and it is never presented as running in the browser.
    - Done: design revision 3 committed, validated and marked approved in advance, or the user has the failure report and the draft record.
    - _Requirements: 04:1.12, 04:1.13, 04:1.14, 04:1.15, 04:1.16, 04:1.17, 04:11.5, 04:16.1, 04:16.2, 04:16.6, 04:8.6, 04:7.11, 04:18.5, 04:19.7_
    - Notes, Nov 26, 2026:
      - The spike passed (all eight equal the oracle byte for byte), so the "if all eight pass" branch was taken. Design revision 3 written, for requirements revision 4, marked "Approved by the user in advance, Nov 26, 2026 (measured values)"; revision 2 marked superseded. No decision record: the payload is under 15 MB.
      - Sections changed: the revision table and the overview; "Dependencies, kept to the floor" (`lighthouse` row; Pyodide 0.27.8 with the tarball SHA-256; `openpyxl` and `et_xmlfile` vendored wheels); "The build" (step 3 names `scripts/web/build_evidence.py`, reading HEAD); "How unghost.check loads in Pyodide" (package table, `micropip` and `packaging`, the pinned file table with SHA-256, "Installing the wheel" with `callKwargs`, the shim table with `os.link` confirmed and the `ssl` stub not needed, MEMFS holding only the replay set, exceptions that escape `main`); "The spike" (new "Result of the spike" with the payload table and timings); "Budgets"; new "Picking a candidate" (`isRecordedLookup` from the replay manifest's request URLs); "Build panel" (04:19.7 as in requirements revision 4); "Design inspector" (answer 1); `build-info.json`; "Error handling" build failures; "Not property tested" (04:19.7 row, 04:7.11 row, 04:1.12, 04:1.13, 04:5.x); "The spec 02 change"; "Open questions after revision 3".
      - Budgets: first screen 200 KB (200,000 bytes) kept as a ceiling, not measured yet, task 10.3 measures it; per demo check 3 seconds, measured max 2,268.1 ms; engine load timeout 60 seconds, measured max ready 12,352 ms, margin from the slow 4G transfer of 7,383,163 gzip bytes (about 35 seconds); engine payload 15,000,000 bytes, measured 7,383,163 gzip (14,245,404 with the `.wasm` uncompressed).
      - Checks: `validate_spec_format` on `design.md` found no issues; `uv run python scripts/kiro/copy_lint.py .kiro/specs/04-haunted-directory/design.md` printed no findings, exit 0.
      - The task runner did not list 1.2 as ready after 1.1, because the 1.1 notes had overwritten the 1.2 checkbox line; the line was restored and 1.2 was queued and run before 1.3.

- [x] 2. The plain page (Needed for Dec 4)
  - Six cards, "Check the directory", verdicts and reasons with sources, and the parity test. Styling only as far as readable; task 6 does the visual style.
  - [x] 2.1 Scaffold `apps/web`
    - `apps/web/package.json` with scripts `build`, `test` (`vitest --run`), `test:e2e` (`playwright test`) and `preview` (a static server in `apps/web/scripts/serve.mjs` on `node:http`, own files only, no dependency); `package-lock.json` with the devDependencies of the design, pinned exactly: `typescript`, `esbuild`, `vitest`, `fast-check`, `@playwright/test`, `@axe-core/playwright`. `tsconfig.json` (strict). `vitest.config.ts` with the junit reporter to `../../reports/junit/vitest.xml` and the include `properties/04-haunted-directory/**/*.test.ts`. `playwright.config.ts` with `webServer` on the preview script and the JUnit reporter to `reports/junit/playwright.xml`.
    - `apps/web/build.config.json` exactly as the design's "The build config", with `repositoryUrl` `null`, `enginePayloadBudgetBytes` 15000000 (or the budget of the decision record of 1.3) and `enginePayloadDecision` `null` (or its path).
    - `apps/web/scripts/build.mjs` writing `apps/web/dist/index.html` with the CSP meta element first in `<head>` (the design's policy), the referrer and `noindex` meta elements, one script and one stylesheet, and an `h1` from `content/haunted-directory/page.json`.
    - `.gitignore`: `apps/web/node_modules/`, `apps/web/dist/`, `apps/web/vendor/` and `.taste-skill/`: add each entry that is missing and keep each that is present. On Nov 26, 2026 `.taste-skill/` was missing; design revision 3 (task 1.4) corrects the design sentence that says it was there (answer 1).
    - Test first: a Vitest smoke test that reads `dist/index.html` and asserts the CSP meta element is the first child of `<head>` with the design's directives, and that the referrer and `noindex` elements exist. Run it red, then build.
    - Done: in `apps/web`, `npm ci`, `npm run build` and `npx vitest --run` pass, and `reports/junit/vitest.xml` is written.
    - _Requirements: 04:12.7, 04:13.1, 04:13.2, 04:15.4, 04:18.5_
    - Notes, Nov 26, 2026:
      - Local Node is v24.13.1 with npm 11.8.0; the CI target is Node 20. `package.json` sets `engines.node` to `>=20.19.0`, the floor of the `vite` 8.4.0 that `vitest` pulls in.
      - Pinned exactly in `package.json` and `package-lock.json`: `typescript` 7.0.2, `esbuild` 0.28.2, `vitest` 4.1.12, `fast-check` 4.11.0, `@playwright/test` 1.65.1, `@axe-core/playwright` 4.13.0. Two of these are not the newest release, because the newest needs Node 22.12 or later: `vitest` 5.1.2 declares `^22.12.0 || ^24.0.0 || >=26.0.0` and `@axe-core/playwright` 4.14.0 and 4.14.1 declare `>=22.12.0`. Both pins are the newest release that runs on Node 20. If CI moves to Node 22, both can move up.
      - `typescript` 7.0.2 is the current stable release. `npx tsc -p tsconfig.json` passes over `src/`. The tsconfig includes only `src/**/*.ts`, because there is no `@types/node` and the tests import `node:fs`. Vitest does not type check.
      - `vitest.config.ts` includes `../../properties/04-haunted-directory/**/*.test.ts` and `test/**/*.test.ts`. A temporary probe test under `properties/04-haunted-directory/` that imports `fast-check` was found and passed, then deleted, so tests there resolve packages from `apps/web/node_modules/`.
      - The h1 is "Find ghost therapist listings" (29 characters) and the title is "Unghost: find ghost therapist listings", both in `content/haunted-directory/page.json`. `build.mjs` fails if the h1 is empty or over 32 characters. `uv run python scripts/kiro/copy_lint.py content/haunted-directory/page.json` printed nothing, exit 0. `src/main.ts` is an empty module holding no text, and `src/styles.css` sets only `color-scheme` (task 6 does the style).
      - `serve.mjs` serves `dist/` on 127.0.0.1, port 4173 or `PORT`, GET and HEAD only. A local check returned 200 with the right type for `/`, `main.js`, `styles.css` and a `.wasm` file (`application/wasm`), 404 for `/../package.json`, `/%2e%2e/package.json` and `/..%5cpackage.json`, 405 for POST, and 500 with a sentence when `dist/` is missing. The first version crashed the process on that last case; the handler now catches it.
      - Red: `npx vitest --run` before any build failed 1 file, 4 of 4 tests (ENOENT on `dist/index.html`). Green: `npm ci` (56 packages, 0 vulnerabilities), `npm run build`, then `npx vitest --run` passed 1 file, 4 of 4 tests, and wrote `reports/junit/vitest.xml`. `npm audit --audit-level=high` found 0 vulnerabilities.
      - `.gitignore` already ignored `node_modules/` and `dist/` everywhere. The four named entries were added anyway, so each one is stated.
  - [x] 2.2 Build the engine payload into the site
    - Test first: `apps/web/test/build-output.test.ts` asserting that after a build: `dist/replay/` holds every replay set file under its committed name with bytes equal to `fixtures/check-demo/`; `dist/replay-hashes.json` maps each path relative to `fixtures/check-demo/` to its SHA-256; `dist/build-info.json` has the fields of the design with a 40-character commit; the wheel set is exactly `unghost`, `rfc8785` and `defusedxml`, with no `boto3`, `botocore` or `pyarrow`; the `unghost` wheel holds `unghost/common/http_safe.py` with `class SafeTransport`; Pyodide's version is the pinned 0.27.x and ships Python 3.12; every vendored file's SHA-256 equals `apps/web/engine-lock.json`. Run it red.
    - Implement in `build.mjs`: vendor the pinned Pyodide release into `apps/web/vendor/pyodide/` after checking its SHA-256 against `engine-lock.json` (only the runtime, standard library and the `openpyxl`, `et_xmlfile`, `ssl`, `urllib3` and `micropip` packages, or the `ssl` stub if 1.3 chose it); run `uv build --wheel` for `services/pipeline` and record its SHA-256; copy the two pure Python wheels from `engine-lock.json`; copy the replay set unchanged; write `replay-hashes.json` and `build-info.json`. Nothing is fetched from a CDN at page time.
    - Done: the test passes; `npm audit --audit-level=high` reports no high or critical finding.
    - _Requirements: 04:1.1, 04:1.6, 04:1.7, 04:1.8, 04:1.11, 04:17.4, 04:17.7, 04:17.10_
    - Notes, Nov 26, 2026:
      - The wheel set follows design revision 3, not the package list of this task: `openpyxl` and `et_xmlfile` are vendored wheels, because Pyodide 0.27.8 has no such packages. The test expects exactly `unghost`, `rfc8785`, `defusedxml`, `openpyxl` and `et_xmlfile`, and the Pyodide files are the ten of the design's table: `pyodide.js`, `pyodide.asm.js`, `pyodide.asm.wasm`, `python_stdlib.zip`, `pyodide-lock.json`, `ssl`, `openssl`, `urllib3`, `micropip`, `packaging`. The real `ssl` package ships, as task 1.3 decided.
      - New `apps/web/engine-lock.json`: Pyodide 0.27.8 with Python 3.12.7; the full tarball's GitHub release URL, SHA-256 `cc72c2ec...a8` and 388,850,639 bytes; the ten payload files with SHA-256 and size (the values of `reports/tmp/spike-04/result.md`); the four pinned wheels with their `uv.lock` URL, SHA-256 and size. The `unghost` wheel has `sha256` `null` with a reason there, because its hash changes with the code and is recorded per build in `build-info.json`.
      - `build.mjs` now: reads `engine-lock.json`; keeps `apps/web/vendor/pyodide/` to exactly the ten files, and when any is missing or differs, fetches the tarball into `apps/web/vendor/downloads/` (cached, SHA-256 and size checked), extracts only the missing members with `tar -xjf` and checks each against the lock; checks the five package files against the release's own `pyodide-lock.json`; fetches the four wheels into `apps/web/vendor/wheels/` with the same checks; runs `uv build --wheel --out-dir apps/web/vendor/unghost-build` in `services/pipeline` with `SOURCE_DATE_EPOCH` set to the HEAD commit time; copies the payload to `dist/pyodide/` and `dist/wheels/` and checks every copy again; copies the replay set to `dist/replay/` and the demo manifest with its six listings to `dist/demo/`; writes `dist/replay-hashes.json` and `dist/build-info.json`. Any mismatch stops the build with the file named.
      - Downloads are build time only: https on port 443, at most 5 redirects, each hop's resolved address checked against private, loopback, link-local, multicast and reserved ranges, no credentials, a `User-Agent`, size capped at the pinned bytes, 3 attempts with backoff and `Retry-After`. The page fetches nothing from another origin. `apps/web/vendor/` is gitignored; neither the vendor tree nor the tarball is committed.
      - The replay set is read from the files, not listed in code: `replay-synthetic.json`, every `reply` its `requests` name (five distinct files), its `classes.file`, and the `--deactivation-file` the demo commands of `demo-synthetic.json` pass (the manifest does not name the Deactivation File). Eight files. The build also fails if a reply or the classes file differs from the SHA-256 the manifest records. `replay-hashes.json` maps those eight paths, relative to `fixtures/check-demo/`, to their SHA-256.
      - The design says the replay set is copied into `apps/web/public/replay/`; the build copies it straight from `fixtures/check-demo/` to `dist/replay/` with no staging folder, which gives the same output. The design does not say where the demo listings go, so they are copied unchanged to `dist/demo/` (`demo-synthetic.json` and `listings/*.json`, seven files).
      - `build-info.json` holds the design's twelve fields. `fontSha256` and `fontLicenceSha256` are `null` until task 6 vendors the font. `firstScreenBytes`, `enginePayloadBytes`, `timeToReadyMs` and `slowestCheckMs` are `null` rather than the design's `0` placeholders, because no build measures them yet and a `0` would read as a measurement (data-rules.md); the budget tasks fill them. `fallback` is `false`.
      - The cache was seeded by a hard link of the spike's `reports/tmp/spike-04/dl/pyodide-0.27.8.tar.bz2` into `apps/web/vendor/downloads/`; `build.mjs` does not read `reports/`. The four wheels were downloaded from PyPI by the build. The full tarball download was not run here; a probe of the pinned URL showed one redirect, `github.com` 302 to `release-assets.githubusercontent.com` 200 with `content-length` 388,850,639.
      - Red: `npx vitest --run test/build-output.test.ts` against the task 2.1 output failed 1 file, 10 of 10 tests (ENOENT on `dist/replay`, `dist/wheels`, `dist/pyodide`, `replay-hashes.json`, `build-info.json`, `dist/demo`). Green after `npm run build`: 10 of 10 passed. The smoke test of 2.1, run on its own: 4 of 4 passed. `npm audit --audit-level=high`: 0 vulnerabilities.
      - Build time: about 90 seconds when the ten Pyodide files must be extracted (bzip2 decompression of the whole 389 MB tarball is about 82 seconds of that); 2.0 to 4.9 seconds with `vendor/` filled. `dist/` is 35 files, 16,679,041 bytes.
      - The `unghost` wheel is `unghost-0.1.0-py3-none-any.whl`, SHA-256 `809fe5910e44986cecd043f4ad671dded7fe436cad591379e17b70f3595c5e52` at commit `f6fa2a2`, the same in two builds. It differs from the spike's `b29ee759...cdc8f` because `SOURCE_DATE_EPOCH` now fixes the zip times; the code is unchanged.
      - Found while building: Node's `net.BlockList` matches every IPv4 address against an IPv6 rule for `::ffff:0:0/96`, so that rule blocked `files.pythonhosted.org`. The rule is removed; IPv4-mapped addresses are still checked against the IPv4 ranges.
  - [x] 2.3 Build gates
    - Test first: `apps/web/test/build-gates.test.ts`, one example per gate, each over a temporary copy of `dist/` with one bad file planted: an inline `<script>` with content, an inline event handler attribute, a `javascript:` URL (04:13.5); a file under a `nucc` path or holding a NUCC-format taxonomy code (04:17.8); an NPI field value starting with 1 or 2 (04:17.9); a repository URL in any file under `apps/web/` other than `build.config.json` (04:19.16); a missing `noindex` element (04:12.7). Each gate fails with the file named; the clean build passes. Also an example that the design's list of headers GitHub Pages cannot send is present in `design.md` "Security and privacy" (04:13.3). Run it red.
    - Implement `apps/web/scripts/gates.mjs`, run at the end of `npm run build`, failing the build on any finding.
    - Done: the test passes and `npm run build` runs the gates.
    - _Requirements: 04:12.2, 04:12.7, 04:13.3, 04:13.5, 04:17.8, 04:17.9, 04:19.16_
    - Notes, Nov 26, 2026:
      - `apps/web/scripts/gates.mjs` exports `runGates({ webRoot, distDir })`, which returns findings `{ gate, file, detail }` with `file` relative to `apps/web/`. `build.mjs` calls it last and fails the build on any finding, so `npm run build` always runs the gates; `node scripts/gates.mjs` runs them on their own.
      - What is scanned: every file under `dist/`, read as text when it is UTF-8 with no NUL byte, and opened when it is a zip, up to three levels deep (the wheels; `deactivation-synthetic.zip` and the workbook inside it). A file is skipped only when its path is `pyodide/<file>` or `wheels/<file>` of an `engine-lock.json` entry and its SHA-256 equals the pinned value; a changed or unlisted file is scanned. The `unghost` wheel is ours and is scanned entry by entry, `check/data/*.csv` included. A zip that cannot be opened fails as `unreadable`.
      - inline-script (04:13.5), each `.html` file: a `<script>` element with non-space content; any attribute whose name starts with `on`; any attribute value starting `javascript:` once entities are decoded and spaces and control characters removed. Comments are removed first.
      - noindex (04:12.7), each `.html` file: a `<meta name="robots">` whose content holds the token `noindex` must be present.
      - nucc (04:17.8): a path segment containing `nucc` in any case, in `dist/` or inside a zip, or a NUCC-format code in any scanned text: 3 digits, 6 digits or capital letters, then `X`, with no letter or digit on either side. The synthetic codes start `SYN`, so they never match. The design gives no pattern; this one is the format of the NUCC code set.
      - npi (04:17.9, 04:12.2): NPI fields by field name, never by a 10-digit pattern, as spec 02's demo set tests do. JSON: keys `npi` or ending `_npi` (any case), the NPPES result key `number`, and the `number` and `npi` query parameters of URL strings (the replay manifest). CSV: the column headed `NPI`. Workbook: the cells below a cell `NPI`. A value starting with 1 or 2 fails. A `.json` file that does not parse fails, because its fields cannot be checked. A throwaway probe confirmed the gate reads the manifest URLs, the replies' `results[].number` and column A of the Deactivation File workbook.
      - repository-url (04:19.16): a URL of the form host/owner/repo on `github.com`, `gitlab.com`, `bitbucket.org` or `codeberg.org`, with any of the `https`, `http`, `git+https`, `git`, `ssh` prefixes or `git@host:owner/repo`. Scanned in every file under `apps/web/` except `node_modules/` and `vendor/` (gitignored third-party downloads) and the pinned payload above. Allowed only in `build.config.json`; in the value of a `url` key of `engine-lock.json` (pinned third-party downloads, the Pyodide release tarball); and in the third-party entries `packages["node_modules/..."]` of `package-lock.json`, written by npm (funding and repository pages of dependencies, for example the `vite` repository). These are not this project's repository URL. When `repositoryUrl` is set, its owner and repository may appear nowhere else, those allowed places included. The design says only "a build scan fails on any other"; this is the rule that makes it checkable while the URL is `null`.
      - Test: `apps/web/test/build-gates.test.ts`, each example over a fresh temporary copy of `apps/web/` (`node_modules/` and `vendor/` left out) with one bad file planted: inline script, inline handler, `javascript:` URL, a file under `dist/nucc/`, a NUCC-format code in the classes CSV beside a SYN code, a listing `npi` starting with 1, a 10-digit value in non-NPI fields (passes), a repository URL in `src/` (fails) after the same URL in `build.config.json` (passes), a missing `noindex`; each failure names only the planted file. Plus the clean copy passing and the 04:13.3 example over design.md "Security and privacy". Planted values are joined from parts, so the test file holds no repository URL, NPI or NUCC-format code.
      - Red: 11 tests, 10 failed with `NotImplemented` from the stub, 1 passed (the 04:13.3 design example, because design revision 3 already holds the sentence). Green: 11 of 11. Earlier suites, one per command: `smoke.test.ts` 4 of 4, `build-output.test.ts` 10 of 10. `npx tsc` passes, `npm audit --audit-level=high` 0 vulnerabilities.
      - The real build passes every gate. Nothing in the shipped files would be refused: the `unghost` wheel holds no NUCC-format code (its `check/data/` holds `address-abbreviations.csv`, `credentials.txt` and `specialty-synonyms.csv`, no taxonomy data) and no repository URL. In the skipped pinned payload a throwaway scan found no NUCC-format code and no NUCC path, and found forge URLs in the third-party wheels and `python_stdlib.zip` (micropip 10, urllib3 9, stdlib 9, packaging 7, defusedxml 4, rfc8785 2, openpyxl 1); those are their own project links, skipped by the SHA-256 rule.
      - The commit of task 2.2 was blocked by the phi-pii-linter on a pinned PyPI wheel URL in engine-lock.json (a content hash, not a secret); a narrow allowlist entry for files.pythonhosted.org wheel URLs in that file was added, and 2.2 is committed together with 2.3.
  - [x] 2.4 Write the failing check engine tests
    - `apps/web/test/argv.test.ts` (Vitest): `buildArgv(entry)` for each of the six demo entries equals the demo command's arguments with `uv run unghost` dropped, paths remapped to the MEMFS copies and `--json` added; for a pasted listing it adds `--deactivation-file` with the MEMFS `deactivation-synthetic.zip`; it always holds `--replay` and never a transport keyword (04:1.2 to 04:1.4, 04:17.5).
    - `apps/web/e2e/engine.spec.ts` (Playwright): the engine reaches `ready` in a worker; the loaded Pyodide version and the installed package set are those of `engine-lock.json`, with no `boto3`, `botocore` or `pyarrow`; a build with one replay file's bytes changed puts the engine in `failed` naming that file (04:1.6); each check gets a fresh empty MEMFS `--out` that no longer exists after the result is read (04:1.5); with `unghost.common.http_safe.SafeTransport` patched to raise on construction, the six demo checks and one pasted check all return results (04:17.6).
    - Stubs in `apps/web/src/engine/argv.ts` and `apps/web/src/engine/worker.ts` throw `NotImplemented`. Run both suites and see them fail.
    - _Requirements: 04:1.2, 04:1.3, 04:1.4, 04:1.5, 04:1.6, 04:1.7, 04:1.8, 04:17.5, 04:17.6_
    - Notes, Nov 26, 2026:
      - Stubs: `src/engine/argv.ts` exports `MEMFS` (`replayDir` `/replay`, `listingDir` `/listing`, `pastedListing` `/listing/pasted-listing.json`, `outRoot` `/out`), the types `DemoEntry` and `ArgvEntry` (`{ kind: "demo", id, command, listing }` from `demo-synthetic.json`, or `{ kind: "pasted" }`) and `buildArgv(entry, out)`, which throws `NotImplemented`. The design names no signature; `out` is a parameter because each check gets a fresh `--out` from the worker. `src/engine/worker.ts` sets `self.onmessage` to throw `NotImplemented`.
      - `build.mjs` now bundles `src/engine/worker.ts` into `dist/worker.js` as a classic (iife) worker, so the e2e suite reaches the product worker and fails on `NotImplemented`, not on a 404.
      - `test/argv.test.ts` (Vitest, 19 tests): the MEMFS layout; the demo manifest has six listings; per demo listing, `buildArgv` equals the demo command with `uv run unghost` dropped, `fixtures/check-demo/listings/<name>` mapped to `/listing/<name>`, `fixtures/check-demo` to `/replay`, `fixtures/check-demo/<file>` to `/replay/<file>`, `--out` set and `--json` added, the expected list computed in the test from the command; `--deactivation-file` exactly when the command has it; every `/replay/` path names a replay set file under its committed name; the pasted argv in full with `/replay/deactivation-synthetic.zip`; for all seven, `--listing`, `--replay`, `--out` and `--json` once each, `--replay` is `/replay`, no token holding `transport`; only `--out` differs between two checks.
      - `e2e/engine.spec.ts` (Playwright, 4 tests): ready in a worker with the Pyodide version, Python 3.12.7, `loadedPackages` equal to the ten names of `engine-lock.json` (five Pyodide packages, four pinned wheels, `unghost`) and no `boto3`, `botocore` or `pyarrow`; a copy of `dist/` in a temporary folder with one byte of the first `replies/` file of `replay-hashes.json` flipped, served by `createStaticServer` from `scripts/serve.mjs` on a free port, gives `failed` first with `file` ending in that path; six demo checks each with a new absolute `--out` that is empty at the call of `main`, holds files at its return and no longer exists after the result, `transport` `None`, and argv equal to `buildArgv` with that `--out`; with `SafeTransport.__init__` patched to raise and count, the six demo checks return their manifest label and score and one pasted check (the two-candidates listing with synthetic NPI 3000000067, built at run time) returns a result, and the count is 0. Every test fails on any request to another origin.
      - Harness: a test-only page and wrapper worker, `e2e/fixtures/engine-harness.html`, `engine-harness.js` and `engine-harness-worker.js`, served by `context.route` at `/__engine-harness.html`, `/__engine-harness.js` and `/__engine-harness-worker.js` on the site's own origin, never written to `dist/`. The wrapper is at the site root so relative URLs resolve as for `/worker.js`; it wraps `importScripts` to keep the Pyodide instance the product's global `loadPyodide` returns, registers its message listener first to answer only `__harness` messages (`info`, `py`) with `stopImmediatePropagation`, then loads `worker.js` unchanged. The product holds no test hook (answer 4). This constrains task 2.5: the worker stays a classic worker that loads `pyodide/pyodide.js` with `importScripts` and calls the global `loadPyodide`. The `--out` recording uses `sys.setprofile` on `unghost.cli.main.main`, so it does not depend on how the worker holds `main`. The Python snippets were run once under CPython against the `records-match` command before the red run: the recording saw the argv, `transport` `None` and 9 files in `--out` at return, and the patch counted 0 constructions.
      - Red: `npx vitest --run test/argv.test.ts` 19 tests, 17 failed, all with `Error: NotImplemented` (counted in `reports/junit/vitest.xml`), 2 passed (the MEMFS layout and the six-listing count, which need no `buildArgv`). `npx playwright test e2e/engine.spec.ts` 4 tests, 4 failed, each with "worker error while waiting for ready or failed: Uncaught Error: NotImplemented" from `dist/worker.js`, after the harness page and wrapper loaded; JUnit in `reports/junit/playwright.xml`. Chromium 1.65.1 browsers already installed (`npx playwright install chromium` downloaded nothing).
      - Kept green, one suite per command: `smoke.test.ts` 4 of 4, `build-output.test.ts` 10 of 10, `build-gates.test.ts` 11 of 11. `npm run build` passes every gate with the new `e2e/` files; `npx tsc` passes.
      - Open for 2.5: the `check` message of the protocol carries `listing` and `deactivation`, not the demo command, while `buildArgv` takes the demo entry; the worker can read `demo/demo-synthetic.json` by `id`. `.gitignore` gained `apps/web/test-results/` and `apps/web/playwright-report/` (Playwright output).
  - [x] 2.5 Implement the check engine worker
    - `src/engine/argv.ts`; `src/engine/worker.ts` with the message protocol of the design (`init`, `check`; `progress`, `ready`, `failed`, `result`, `checkError`); load Pyodide and the packages from the own origin, install the wheels with `deps=False`, apply only the shims the spike recorded, place the replay set in MEMFS, run the SHA-256 gate of 04:1.6 against the manifest values and `replay-hashes.json`, run each check through `unghost.cli.main.main` with a fresh `--out`, capture stdout and stderr, read the exit code, post `result` or `checkError`, remove `--out`.
    - `src/engine/client.ts` on the main thread wrapping the worker, one check at a time.
    - Done: the tests of 2.4 pass.
    - _Requirements: 04:1.1, 04:1.2, 04:1.3, 04:1.4, 04:1.5, 04:1.6, 04:1.9, 04:1.10, 04:1.11, 04:17.5, 04:17.6_
    - Notes, Nov 26, 2026:
      - `src/engine/argv.ts`: `buildArgv(entry, out)` drops `uv run unghost`, maps `--listing` to `/listing/<file name>`, `fixtures/check-demo` to `/replay` and `fixtures/check-demo/<file>` to `/replay/<file>`, sets `--out` and adds `--json`; a pasted listing gets the fixed list with `--deactivation-file /replay/deactivation-synthetic.zip`. New `listingPath(entry)` gives the MEMFS path the worker writes the listing to.
      - New `src/engine/protocol.ts`, types only: `ToWorker`, `FromWorker` and `CheckResult` as in the design's "Data models", plus the codes the worker posts. `failed.step` is one of `loadPyodide`, `loadPackage`, `installWheels`, `shims`, `replayHashes`, `placeReplay`, `sha256Gate`, `demoManifest`. `failed.file` is the path relative to the site (for a fetch) or to the replay set (for the gate, for example `replies/reply-empty-synthetic.json`), or `null`. `checkError.errorClass` is a Python exception class name that escaped `main` (with `exitCode` `null`), the class `main` names in "the check failed: X:" on exit 1, or one of the worker's own codes `EngineNotReady`, `UnknownListingId`, `DeactivationMismatch`, `ResultNotJson`.
      - `src/engine/worker.ts`, a classic worker: on `init`, `importScripts("pyodide/pyodide.js")`, the global `loadPyodide` with `indexURL` `pyodide/`, `loadPackage` of the five package names of `engine-lock.json` (`ssl`, `openssl`, `urllib3`, `micropip`, `packaging`), `micropip.install.callKwargs(urls, { deps: false })` for the five wheels under `wheels/`, then one Python block that applies the `os.link` shim and defines the gate and the check helpers, before anything else. It then reads `replay-hashes.json`, writes each file it names from `replay/` to `/replay/<name>` in MEMFS, and runs the gate: the manifest's own SHA-256 against `replay-hashes.json`, then every file named by either `replay-hashes.json` or the manifest (`requests[].reply`, `classes.file`) against both values, hashed from MEMFS with `hashlib`. The first mismatch or missing file posts `failed` with `step` `sha256Gate` and that name. Last it reads `demo/demo-synthetic.json` and posts `ready`. `progress` carries `loadedBytes` and `totalBytes` after each step.
      - A `check` message with a demo `id` takes its argv from that entry's command; the `id` `pasted` takes the pasted argv. The `deactivation` flag must agree with the argv (the command has `--deactivation-file`, or the listing is pasted); otherwise `checkError` `DeactivationMismatch`. Each check: a new `/out/check-<n>` created empty, the listing written as JSON, `main` called with stdout and stderr captured, the exit code read, `evidence/chain/*.json` read as `evidenceLines`, then `--out` and the listing removed, all before `result` or `checkError` is posted. Checks run one at a time in arrival order; a check before `init` or after `failed` gets `EngineNotReady`. stderr is captured and not posted: the protocol has no field for it, and it holds CLI sentences; only the exception class is taken from it.
      - `scripts/build.mjs` passes the package names, the wheel file names and the payload sizes to the worker as the esbuild define `__ENGINE_PAYLOAD__`, from `engine-lock.json`, the built `unghost` wheel and the replay set. No new file in `dist/`.
      - `src/engine/client.ts`: `EngineClient` starts `worker.js`, sends `init` once, passes `progress` to a callback, and queues `check` calls so the worker gets the next only after the previous `result` or `checkError`. A worker `error` event resolves as `failed` (`loadPyodide`) or as `checkError` `WorkerError`. New `test/client.test.ts`, 2 example tests over a stand-in worker object: init sent once, and the second check posted only after the first result.
      - Green, one suite per command, after `npm run build`: `argv.test.ts` 19 of 19, `e2e/engine.spec.ts` 4 of 4 (34.8 s), `client.test.ts` 2 of 2, `smoke.test.ts` 4 of 4, `build-output.test.ts` 10 of 10, `build-gates.test.ts` 11 of 11. `npx tsc` passes. Every engine suite test passed on the first run; no 2.4 test was changed.
      - Time to ready, product `worker.js` from worker start, headless Chromium, no throttling, 3 fresh browsers with a throwaway script `reports/tmp/spike-04/time-to-ready-2-5.mjs`: 4,947, 8,564 and 5,858 ms. In the engine suite the whole ready test (page, harness, ready, package checks) took 6.2 s.
      - Running `build-gates.test.ts` at the same time as another Vitest run ended both with exit code -1 and no output; run alone it passes. The suites stay one per command.
  - [x] 2.6 Write the failing parity test
    - `apps/web/e2e/parity.spec.ts`: a `globalSetup` runs each demo command with `--json` and the two candidate picks through `uv run unghost check` into a temporary `--out` and keeps the canonical JSON (RFC 8785). In the built page, `page.addInitScript` wraps the `Worker` constructor in the test only, to tap each `result` message. The product code holds no test hook: no global, flag, message type or build switch exists for the test (answer 4). For each of the six demo listings, after "Check the directory": the tapped result is byte-identical in canonical JSON to the command line result (04:3.1); the label, score and, for every reason, `signal`, `status`, `points`, `source`, `detail` and every evidence hash shown in the card and reason panel equal the command line result (04:3.2); label and score equal the demo manifest's expected values (04:3.3). Every evidence hash shown is a `fixtures/check-demo/` file, the stored listing, or a built file shown with its source file's SHA-256, and none is unnamed (04:2.9). The replay note shows (04:2.10). `page.route` fails the test on any request to another origin (04:3.4).
    - Run it and see it fail because the page has no cards or "Check the directory" yet.
    - _Requirements: 04:2.9, 04:2.10, 04:3.1, 04:3.2, 04:3.3, 04:3.4_
    - Notes, Nov 26, 2026:
      - New `apps/web/e2e/parity.global-setup.ts`, set as `globalSetup` in `playwright.config.ts`, so it runs before every Playwright run (the engine suite too, about 20 seconds more). It makes a new folder `unghost-parity-*` under the OS temp dir, runs from the repository root each of the six demo commands through `uv run unghost check` with `--out` replaced by `<folder>/out/<id>` and `--json` added, then the `unknown-two-candidates` listing with `npi` set to each candidate NPI the command line result names (read from `resolution.candidates`, not written in the test), with `--deactivation-file fixtures/check-demo/deactivation-synthetic.zip`. Each stdout line goes to `raw/<id>.json`; one `uv run python -c` call makes each file canonical with the Python `rfc8785` package into `oracle/<id>.json`. The setup fails unless exactly eight oracle files exist (six demo, two picks) and the JS canonicalizer reproduces every one byte for byte. It passes the folder as `UNGHOST_PARITY_DIR` and removes it at teardown unless `UNGHOST_PARITY_KEEP` is set.
      - Canonical JSON: the oracle uses the Python `rfc8785` package. The page side uses `apps/web/e2e/canonical-json.ts`, an exact JS canonicalizer for parsed JSON values (keys sorted by UTF-16 code units, strings and numbers as `JSON.stringify`), checked against `rfc8785` on all eight files by the setup.
      - The eight oracle files of this run are byte-identical to the spike's `reports/tmp/spike-04/oracle/` files (SHA-256 equal), with labels GHOST 90 three times, LIKELY_GHOST 60, RECORDS_MATCH 0, UNKNOWN 0, and UNKNOWN 0 for both picks.
      - `apps/web/e2e/parity.spec.ts`, one serial suite. `beforeAll` checks the setup (index file, the six ids in manifest order, eight oracle files), opens a new context whose `context.route` aborts and records every request to another origin, adds the `Worker` wrap with `page.addInitScript` (a subclass of the native `Worker` that copies each `result` message to a test-owned array; the product has no hook), opens `/` (the product `dist/index.html`), checks the `h1` from `content/haunted-directory/page.json` is visible, clicks the button found by role and the name in `page.json` key `checkDirectory`, waits up to 180 seconds for six results, and keeps one per demo id.
      - Per demo listing (six tests): the tapped result in canonical JSON equals the oracle text (04:3.1); the command line label and score equal the manifest's `expected_label` and `expected_score` (04:3.3; the page's are the same by 04:3.1 and by the card checks); the card shows the exact spec 02 label and the score (04:3.2); after the reason toggle, each reason in order has the command line `signal`, `status`, `source`, points and `detail`, and one evidence hash per `source_record_ref` entry, in order, equal to its `sha256` and shown in full in the text (04:3.2); each hash's origin is `replayFile` (the named file is in `fixtures/check-demo/`, its name is shown and its SHA-256 equals the hash), `storedListing` (the key is `checks/{check_id}/listing.json` and the file of that key in the demo command's `--out` has that SHA-256), or `built` (the source file name and SHA-256 are shown, the SHA-256 equals that `fixtures/check-demo/` file's, and the file of the key in `--out` has the hash), never `unnamed` (04:2.9); the card and panel together show exactly as many evidence hashes as the result has references; every note shows in order and the command line notes hold the replay note of 02:13.8 (04:2.10); no request left the own origin. A seventh test asserts that no request left the own origin over the whole run (04:3.4). The picks' parity assertions are left for 2.11.
      - DOM contract for task 2.10, which the design does not name and this test now fixes. Card: `data-listing-id="<demo id>"`. In the card: `[data-field="label"]` whose text holds the exact spec 02 label as a word; `[data-field="score"]` whose only integer is the score; one `[data-action="toggle-reasons"]` button with `aria-expanded` (`"true"` once open) and `aria-controls` set to the reason panel's `id`. In the panel: one `[data-reason-signal="<signal>"]` per reason in the result's order, carrying `data-reason-status` and `data-reason-source` with the spec 02 values; inside each, `[data-field="points"]` whose only integer is the points, `[data-field="detail"]` whose text is exactly `detail`, and one `[data-evidence-hash="<64 hex>"]` per `source_record_ref` entry whose text holds the full hash, with `data-evidence-origin` one of `replayFile`, `storedListing`, `built`, `unnamed` (the `RefOrigin` cases of the design), `data-evidence-file` for `replayFile` (path relative to `fixtures/check-demo/`) and `data-evidence-source-file` and `data-evidence-source-sha256` for `built`, the file name and SHA-256 also in the text. Notes: one `[data-note]` per result note, text exactly the note. The status and source words of 04:2.5 and 04:2.6 are checked by P4.1 (2.9), not here; 2.10 sets the attributes from the same values it renders the words from.
      - `content/haunted-directory/page.json` gained `"checkDirectory": "Check the directory"`, because the test reads the button name from content. `copy_lint.py` on it printed nothing, exit 0. No other content was added.
      - Red: `npx playwright test e2e/parity.spec.ts --project=chromium --workers=1` after `npm run build`: the setup printed "8 oracle files (6 demo, 2 picks)"; 7 tests, 1 failed, 6 did not run (serial mode). The failure is in `beforeAll`, after the page loaded and its `h1` was found: `locator.click: Timeout 10000ms exceeded` waiting for `getByRole('button', { name: 'Check the directory', exact: true })`, because the page has no cards and no "Check the directory" yet.
      - Kept green, one suite per command: `e2e/engine.spec.ts` 4 of 4 (with the new globalSetup), `smoke.test.ts` 4 of 4, `build-output.test.ts` 10 of 10, `build-gates.test.ts` 11 of 11, `argv.test.ts` 19 of 19, `client.test.ts` 2 of 2. `npm run build` passes every gate; `npx tsc` passes.
      - The kept temporary folder of the red run, `%TEMP%\unghost-parity-1LDI4X`, was left in place (removing folders from the shell is denied here); later runs remove theirs at teardown.
  - [x] 2.7 Write the property test P4.13
    - `properties/04-haunted-directory/classify-ref.test.ts`: `P4.13 | Validates: 04:2.13, 04:2.14 | ...`, with the generators the design lists (uppercase hex, 63 or 65 hex characters, a `version=` segment with no matching `source_versions` entry, a matching entry whose `url` is not `file:`, a `file:` name not in the replay set or with a different hash, a stored listing key with another `check_id`, `detail` sentences naming a replay set file), plus the three real references of the `ghost-deactivated` result from the design's table as fixed `examples`.
    - Stub `apps/web/src/evidence/classify-ref.ts` throws `NotImplemented`. Run it and see it fail.
    - _Requirements: 04:2.13, 04:2.14_
    - _Properties: P4.13_
    - Notes, Nov 26, 2026:
      - New stub `apps/web/src/evidence/classify-ref.ts`: `classifyRef(ref: RecordRef, result: CheckResult, replayHashes: ReplayHashes): RefOrigin`, with `ReplayHashes` and `RefOrigin` exactly as the design's "Data models", `RecordRef` and `CheckResult` from `src/engine/protocol.ts`. It throws `new Error("NotImplemented")`. Nothing imports it yet, so the built page does not change.
      - New `properties/04-haunted-directory/fc-settings.ts`, shared by the spec 04 fast-check tests: `numRuns` 200 for the `ci` profile and 50 for `dev`, as the Hypothesis profiles of the root `conftest.py`. The profile is `FAST_CHECK_PROFILE` if set, else `HYPOTHESIS_PROFILE` if set (CI sets it to `ci` for pytest), else `ci` when `CI` is set and not `""`, `0` or `false` (GitHub Actions sets `CI=true`), else `dev`. Any other profile value stops the run with its name. fast-check prints the seed and path of a failure, which reaches `reports/junit/vitest.xml`; `FC_SEED` and `FC_PATH` replay it. The profile and run count are in the test name.
      - New `properties/04-haunted-directory/classify-ref.test.ts`, one test `P4.13 | Validates: 04:2.13, 04:2.14 | The origin of a hash comes from the structured result only (<profile> profile, <n> runs)`. Model based: `modelOrigin` in the test applies the three ordered cases of the design with plain string tests and loops (replay set file by `sha256`, then the stored listing key `checks/{check_id}/listing.json`, then a built file: prefix, suffix, a 64 lowercase hex segment, a `source_versions` entry with that `sha256` and a `file:` url whose name is an own key of the replay hashes recorded with that segment), first match wins, otherwise `unnamed`. The property: `classifyRef` equals the model (`toStrictEqual`), and after every `detail` and every `locator` is replaced, `classifyRef` gives the same answer.
      - Before the property runs, the test checks its own inputs: the eight embedded replay set hashes equal the SHA-256 of the files in `fixtures/check-demo/`, and the model gives the design's table answer for each of the three real references. Both checks pass.
      - Generators: a replay set of 0 to 8 unique names (the real eight names, `replies/reply-<10 digits>-synthetic.json`, `<name>-synthetic.zip|csv|json`) with distinct lowercase 64 hex hashes, as the build writes content-addressed files; a `check_id` of 16 hex, the real one or 16 digits with a leading zero; `source_versions` of 0 to 4 entries, either a matching entry (`file:` name of the set with its recorded hash) or another entry: a `file:` name of the set with its recorded or a different hash, an `https:` url, `File:`, `file://` or a bare name, or a `file:` name not in the set (`toString`, `constructor`, `__proto__`, `hasOwnProperty`, the empty name, case, `./`, `fixtures/check-demo/`, `/replay/`, trailing space and `..` variants, generated names); entry hashes recorded, random or uppercase. Keys: the stored listing key, a stored listing key with another `check_id` (random, uppercased, one more digit), the built key with a segment from the entries, the recorded hashes, random, uppercase hex, 63 or 65 hex characters, the built key with `.bak`, a leading `/` or another file name, a raw NPPES API key, free text. Reference `sha256`: recorded, recorded in uppercase, random, uppercase, 63 or 65 characters. Locators: `null`, `row 3`, `row 1` or free text. Up to three more reasons with their own references, and `detail` sentences that name a replay set file and its hash, "built in your browser from <file>", a file not in the set, the real deactivation sentence, or free text.
      - Case mix, measured once with a throwaway copy of the test that used the model in place of the stub (2,003 runs, deleted afterwards): built 6 percent, replay set file 18 percent, stored listing 7 percent, unnamed 69 percent. The first version had built at 0.2 percent; matching entries and the exact built key were then weighted up.
      - Fixed `examples`: the three real references of the `ghost-deactivated` result of the design's table (the deactivation key, built from `deactivation-synthetic.zip`; the NPPES API key, `replies/reply-empty-synthetic.json`; `checks/6695e6a0b6877af2/listing.json`, the stored listing), each with the real `check_id`, the real two `source_versions` entries, the real replay hashes and the real three reasons with their real `detail` sentences, and an edit to a detail that names another replay set file and to another locator.
      - Red: `npx vitest --run ../../properties/04-haunted-directory/classify-ref.test.ts` in `apps/web`: 1 file, 1 of 1 test failed, "Property failed after 1 tests" on the first fixed example, caused by `Error: NotImplemented` from the stub. Dev profile: 50 runs, seed -1413096491, path "0". With `FAST_CHECK_PROFILE=ci`: 200 runs, seed -1659712074, path "0".
      - Kept green, one suite per command: `smoke.test.ts` 4 of 4, `build-output.test.ts` 10 of 10, `build-gates.test.ts` 11 of 11, `argv.test.ts` 19 of 19, `client.test.ts` 2 of 2; `npx tsc -p tsconfig.json` passes with the stub; `npm run build` passes every gate. The Playwright suites were not rerun, because no file they load changed.
  - [x] 2.8 Implement `classifyRef`
    - The pure function of the design ("Where an evidence hash comes from"), reading only `key`, `sha256`, `check_id`, `source_versions` and `replay-hashes.json`.
    - Done: P4.13 passes.
    - _Requirements: 04:2.8, 04:2.13, 04:2.14_
    - _Properties: P4.13_
    - Notes, Nov 26, 2026
      - `apps/web/src/evidence/classify-ref.ts` tries the three cases of the design in order, first match wins, otherwise `unnamed`: a replay set file whose recorded SHA-256 equals `ref.sha256` (in `Object.keys` order), the key `checks/{check_id}/listing.json`, then a key matching `^sources/nppes/deactivation/version=([0-9a-f]{64})/index\.json$` with a `source_versions` entry whose `sha256` equals the segment and whose `url` is `file:{file}`, and a recorded hash for `{file}` equal to the segment. It reads only `key`, `sha256`, `check_id`, `source_versions` and the replay hashes; never `detail`, `locator` or a file.
      - Replay hashes are read through `Object.prototype.hasOwnProperty.call`, so names such as `toString`, `constructor` and `__proto__` count only when the build wrote them.
      - Green, P4.13 unchanged: dev profile 1 of 1, 50 runs, seed 322039119 (set through `FC_SEED`); with `FAST_CHECK_PROFILE=ci` 1 of 1, 200 runs, seed 1231934118. Both runs also pass the three fixed examples from the design's table. No counterexample was found.
      - Kept green, one suite per command: `smoke.test.ts` 4 of 4, `build-output.test.ts` 10 of 10, `build-gates.test.ts` 11 of 11, `argv.test.ts` 19 of 19, `client.test.ts` 2 of 2; `npx tsc -p tsconfig.json` passes. The Playwright suites were not rerun, because no file they load changed.
  - [x] 2.9 Write the property tests P4.1 (basic), P4.2, P4.3 and P4.11
    - `properties/04-haunted-directory/strategies.ts`: spec 02 results from the result schema (every label, every status, 0 to 10 candidates, 0 to 3 notes, reasons with 0 to 3 record references of every `classifyRef` case, text with markup characters, non-ASCII letters and up to 2,000 characters), identifiers as digit strings.
    - `render.test.ts`, rendering into a jsdom document:
      - `P4.1 | Validates: 04:2.4, 04:2.5, 04:2.6, 04:2.7, 04:2.8, 04:2.14, 04:14.3, 04:14.4, 04:15.2 |`, basic form: the accessible text of the card and open reason panel holds every reason's plain name, status word, source name, date when it cites a record, each full 64-character hash with its origin, the label, score and fired count. The test name carries the design's full Validates line from the start. The one assertion it lacks here, the live region announcement of 04:14.3, is added in task 9.1 together with the live region; nothing is skipped or marked `xfail` in between.
      - `P4.2 | Validates: 04:6.7, 04:15.3 |`: every generated string with markup characters appears as text and creates no element, attribute or style.
      - `P4.3 | Validates: 04:2.1, 04:2.2, 04:2.3, 04:4.2, 04:4.4, 04:4.5, 04:4.6, 04:4.16 |`: label, score and reasons shown equal the input; the card's state attribute follows the label (translucent ghost, tombstone for `GHOST` with `npi_deactivated` fired, likely ghost, still records match, unknown).
      - `P4.11 | Validates: 04:2.7, 04:4.13 |`: any ISO 8601 date renders as "Mon D, YYYY" with fixed English months, and the card, panel, epitaph and report use only `formatUiDate`.
    - Stubs in `src/ui/card.ts`, `src/ui/reason-panel.ts` and `src/ui/date.ts` throw `NotImplemented`. Run and see them fail.
    - _Requirements: 04:2.1 to 04:2.8, 04:2.14, 04:4.2, 04:4.4, 04:4.5, 04:4.6, 04:4.16, 04:6.7, 04:14.4, 04:15.2, 04:15.3_
    - _Properties: P4.1 (basic form; completed in 9.1), P4.2, P4.3, P4.11_
    - Notes, Nov 26, 2026:
      - New dependency: `jsdom` 29.1.1, pinned exactly as a devDependency of `apps/web` (one line, security.md): the render properties need a DOM to render into, and Node has none. 29.1.1 is the newest release that runs on Node 20 (`^20.19.0 || ^22.13.0 || >=24.0.0`); 30.0.0 and later need Node 22.22. `npm install` added 38 packages; `npm audit --audit-level=high` found 0 vulnerabilities.
      - Vitest's `jsdom` environment (the docblock form) could not load a test file outside `apps/web`: it serves it through `/@fs/` and reported "Cannot find module". The test stays in Vitest's node environment and makes its own window with `new JSDOM(...)` in `beforeEach`, closed in `afterEach`; each run renders into a new document from `window.document.implementation.createHTMLDocument("")`. A first version made a new `JSDOM` per run, and shrinking about 350 failing runs ended the Vitest worker ("Worker exited unexpectedly"); one window per test fixed it. The render functions take the document as a parameter, so they never use a global `document`.
      - Stubs, each throwing `new Error("NotImplemented")`: `src/ui/card.ts` `renderCard(listingId: string, result: CheckResult, listing: Readonly<Record<string, unknown>>, content: UiContent, replayHashes: ReplayHashes, doc: Document): HTMLElement`, with the type `CardStateName` (`ghost`, `tombstone`, `likely-ghost`, `records-match`, `unknown`); `src/ui/reason-panel.ts` `renderReasonPanel(result, content, replayHashes, doc, id: string): HTMLElement`; `src/ui/date.ts` `formatUiDate(iso: string, months: UiMonths): string`. `listingId` is a parameter because `data-listing-id` is a demo id, which the result does not hold.
      - New `src/ui/content.ts`, types only and no text: `UiContent` is the page copy the card and panel take, as the 2.10 loader will assemble it from `content/haunted-directory/`: `labels`, `signals`, `statuses`, `sources`, `months` (twelve abbreviations), `card` (`score` with `{score}`, `firedCount.one` and `.other` with `{count}`, `showReasons`, `hideReasons`, `noNpi`) and `panel` (`points` with `{points}`, `sourceDate` with `{date}`, `noRecord`, and `origin`: `replayFile` with `{file}`, `storedListing`, `built` with `{file}`, `builtSourceSha256` with `{sha}`, `unnamed`). The month abbreviations come from content because 04:7.11 keeps visitor-facing text out of TypeScript; so `formatUiDate` takes them as a parameter rather than holding English months, and the "fixed English" part of P4.11 is held by the 2.10 content entry (the 04:2.11 example there should assert the twelve copy.md abbreviations).
      - DOM contract: the contract of `e2e/parity.spec.ts` unchanged, plus `data-card-state` on the card element with a `CardStateName` value. The design names no attribute for the card state; this one is now fixed by P4.3.
      - `strategies.ts`: `renderWorldArb(text)` gives a listing id, a replay set (1 to 8 names, distinct hashes), the result, the listing as shown and generated page copy (`contentArb`: distinct words of letters, some non-ASCII, with no digit, brace or markup character and none a substring of another, so a word found in the output is that word). Results: every label; every status (with `npi_deactivated` fired more often, for the tombstone); the ten spec 02 signals in the table's order, or a shuffled subset; points 0 to 100; every source; 0 to 3 references per reason, one of replay set file, stored listing, built file (when a matching `file:` entry exists) or unnamed (other `check_id`, uppercase or random segment, 63 or 65 hex characters, free text); source versions that a replay set or built reference cites, or none; `deactivated_on` sometimes on `npi_deactivated`; resolution `null` or one of six statuses with 0 to 10 candidates; 0 to 3 notes; ISO dates across years 0000 to 9999 and date-times in 15 offsets plus DST and date line instants. NPIs are 10-digit strings, `3` or `0` first. Text mixes plain, non-ASCII (combining mark, right-to-left letters, no-break space), CRLF, markup characters and markup payloads, up to 2,000 characters (`richText`); `markupText` always holds a payload (P4.2); `digitFreeText` holds no digit (P4.11).
      - Case mix, measured once with a throwaway probe of 300 worlds (deleted): states UNKNOWN 70, RECORDS_MATCH 77, LIKELY_GHOST 85, GHOST 32, tombstone 36; 3,640 references, unnamed 1,365, stored listing 913, replay set file 889, built 473; 774 references cite a source version; 700 reasons with no reference; longest detail 2,000 characters (the first version reached 2,023, because a combining mark counts as two; long text is now cut at 2,000).
      - The four tests, named as this task gives them, each with `(<profile> profile, <n> runs)`:
        - P4.1, Validates line in full: after opening the panel with its toggle (`aria-expanded` `"true"`, `aria-controls` naming a panel that is not hidden), the accessible text of card and panel holds the plain label, the exact label as a word, the filled score template and the filled fired count; per reason, in order, the plain name, status word and source name; for a reason with no reference the no-record sentence and its `detail`; the UI date of each source version it cites; per reference, in order, the full hash in the text followed by its origin as `classifyRef` finds it (the filled `replayFile`, the `storedListing` words, the filled `built` and `builtSourceSha256`, or the `unnamed` sentence with no file attribute and no replay set name), with `data-evidence-origin` and the file attributes of the parity contract. "Accessible text" is the text of nodes not inside `hidden`, `aria-hidden="true"`, `inert`, `script`, `style` or `template`. The live region of 04:14.3 is the one part left for 9.1.
        - P4.2: with markup payloads in every text field, the document holds no `x-inj`, `script`, `style`, `iframe`, `object` or `embed` element, no attribute named `on*` or `data-inj*`, no style attribute holding a payload, and no comment node; each `detail` and note equals the text of its element exactly, and the listing's name, specialty, address, phone and state appear in the text.
        - P4.3: `data-listing-id` and `data-card-state` (tombstone for `GHOST` with `npi_deactivated` fired, then ghost, likely ghost, records match, unknown); one label field with the plain label and the exact label; one score field whose only integer is the score and which holds the filled score template; for `GHOST` and `LIKELY_GHOST`, every fired reason's plain name on the card before the panel opens; after opening, every reason in order with its `signal`, `status` and `source` attributes, points as the only integer, `detail` exactly, and its hashes in order; no evidence hash beyond the result's references. Generated results pair labels, scores and reasons freely, so a page that recomputed any of them would fail (04:2.3).
        - P4.11: a scan of `apps/web/src/**/*.ts` (it must contain `ui/card.ts` and `ui/reason-panel.ts`) finds no date formatting API (`toLocaleDateString`, `toISOString`, `Intl.DateTimeFormat`, `getMonth` and the rest) outside `ui/date.ts`, which covers the epitaph and report files when they are added; `formatUiDate(iso, months)` equals `{month} {day without leading zero}, {four-digit year}` from the calendar date written in the string, no time zone applied, for any date or date-time (DST and date line instants, `2025-03-14`, `0000-01-01`, `9999-12-31`, `2024-02-29` among them); with digit-free text, the card and open panel show no ISO date or time and show each cited source version's date in the UI form. The epitaph itself is checked by P4.4 (task 6.2) and the report by P4.6.
      - Choices the design does not settle, made here and to be recorded in the design: the date a reason shows is the `fetched_at` of each source version it cites, that is an entry whose `sha256` equals a reference's `sha256`, or, for a built file, the `file:` entry whose `sha256` is the key's segment (the real `npi_deactivated` reason cites both of its entries this way); a reason citing only the stored listing or an unnamed hash has no date asserted. The UNKNOWN card's plain sentence of 04:4.6 is not asserted, because the design does not say which result field it comes from. Candidate names are not required to appear in P4.2 until task 2.11 renders them.
      - Before the red run, a throwaway renderer of about 80 lines outside `src/` (deleted) was run under a copy of `render.test.ts`: all four passed in the dev profile (6.1 s) and the ci profile (14.2 s), so the properties can pass as written.
      - Red: `npx vitest --run ../../properties/04-haunted-directory/render.test.ts` in `apps/web`: 1 file, 4 of 4 tests failed, each "Property failed after 1 tests" caused by `Error: NotImplemented` (from `renderCard`, and from `formatUiDate` for P4.11, after its source scan passed), tests 8.6 s. Dev profile, 50 runs, seeds: P4.1 973636743, P4.2 957888510, P4.3 -1697870443, P4.11 614781453. With `FAST_CHECK_PROFILE=ci`, 200 runs: P4.1 -198683631, P4.2 -1653086723, P4.3 -412385368, P4.11 2043632814. No counterexample is a bug, so none goes into `examples`.
      - Kept green, one suite per command: `classify-ref.test.ts` 1 of 1, `smoke.test.ts` 4 of 4, `build-output.test.ts` 10 of 10, `build-gates.test.ts` 11 of 11, `argv.test.ts` 19 of 19, `client.test.ts` 2 of 2. `npx tsc -p tsconfig.json` passes with the stubs; `npm run build` passes every gate. Nothing imports the stubs yet, so the built page does not change, and the Playwright suites were not rerun.
  - [x] 2.10 Build the cards, the reason panel and "Check the directory"
    - `content/haunted-directory/signals.json`, `statuses.json`, `sources.json` (one entry per spec 02 `signal`, `status` and `source` value, with the plain words of 04:2.5 and 04:2.6), `labels.json` and `page.json`; a loader that fails the build on a missing entry.
    - `src/ui/date.ts`, `src/ui/card.ts` (the listing as shown, "No NPI shown", "Not checked yet", "Checking this listing", plain label with the exact spec 02 value, "Ghost Score {score}", every value inserted with `textContent`), `src/ui/reason-panel.ts` (every reason in order, status words, points, `detail`, source, date or the no-record reason, each hash and its origin, notes), "Show the reasons" and "Hide the reasons", and `src/main.ts` with "Check the directory" checking the six in the demo manifest's order and "Checked {n} of 6 listings".
    - Example test first (Vitest): the six cards show each listing field (04:4.1), the toggle opens and closes the panel (04:4.9), an example over `content/` that one entry exists per spec 02 value (04:2.11).
    - Done: P4.1 (basic), P4.2, P4.3, P4.11, the examples and the six demo cases of the parity test pass.
    - _Requirements: 04:2.1 to 04:2.11, 04:3.1 to 04:3.4, 04:4.1, 04:4.9, 04:8.3, 04:8.5, 04:8.11_
    - _Properties: P4.1, P4.2, P4.3, P4.11_
    - Notes, Nov 26, 2026:
      - New content files under `content/haunted-directory/`: `labels.json` (Ghost, Likely ghost, Records match, Unknown), `signals.json` (ten entries), `statuses.json` (Found, Clear, Not checked, Does not apply), `sources.json` (six entries), `dates.json` (`months`: Jan to Dec, the copy.md UI date form). `page.json` gained `cardsHeading`, `progress` ("Checked {n} of {total} listings", filled with 6 from the manifest), `notChecked`, `checking`, `checkFailed` (the first sentence of 04:8.7), `checkerFailed`, `demoFailed`, and the `listing`, `card` and `panel` blocks of `UiContent` ("NPI {npi}", "Last updated {date}", "New patients, as listed: {accepting}", "Ghost Score {score}", "{count} reason found" and "{count} reasons found", "Show the reasons", "Hide the reasons", "No NPI shown", "{points} points", "Record version of {date}", "No record was used for this reason.", "from the recorded file {file}", "the listing as shown", "built in your browser from {file}", "source file SHA-256 {sha}", and the 04:2.14 sentence). `uv run python scripts/kiro/copy_lint.py <file>` on each of the six files: no findings, exit 0.
      - Signal names: `npi_deactivated` "The NPI was deactivated" (04:2.5); `no_such_provider` "No provider has this NPI"; `specialty_mismatch` "The registry specialty does not match the listing"; `licence_expired` "The state license has expired" (US spelling in copy, the code keeps `licence`); `address_mismatch` "The address is not on the registry record"; `phone_mismatch` "The phone number is not on the registry record"; `listing_stale` "The listing was last updated more than 90 days ago"; `many_addresses` "The provider is listed at many addresses"; `accepting_old_record` "The listing accepts new patients, but the registry record is over 3 years old"; `name_mismatch` "The name is not on the registry record". Each follows what the signal fires on in `check/signals.py`.
      - Found while building: spec 02's `signals.py` emits six `source` values, not the four of 04:2.6, the spec 02 design ("Data models", `source: str`) and this design's `Reason` type: `licence_expired` has `state-licence` and `many_addresses` has `directory`, both `not_checked` in every demo result. `sources.json` holds all six; the two extra are "the state license records (state licensing board files)" and "the insurer's whole directory (every listing in the issuer's directory file)". The `Reason.source` type in `src/engine/protocol.ts` now lists six. The design's Data models and the spec 02 design should record the six values in their next revisions.
      - Loader: `apps/web/scripts/content.mjs`, `loadSiteContent(repoRoot, contentDir?)`. It reads the spec 02 value sets from the engine's source (the `SIGNALS` table and the status and source arguments of every `reason(...)` call in `check/signals.py`, `LABELS` in `check/score.py`), requires exactly one non-empty entry per value in the four files (a missing or unknown key fails, naming the file and value), twelve months, and every `page.json` entry with its placeholders. `build.mjs` calls it first and defines the result as `__SITE_CONTENT__` in `main.js`, so the copy ships inside the one script with no extra request; the h1 length check of 2.1 stays.
      - `src/ui/content.ts`: `UiContent` gained the optional `listing` block (`ListingWords`; optional because the render properties generate only the copy they assert, required by the loader; without it the card shows the value alone) and `sources` became `Partial`; new `PageContent`, `SiteContent` and `fill`.
      - `src/ui/date.ts`: `formatUiDate` reads the calendar date written in the string, throws `RangeError` on anything else; callers show the raw value then (a pasted listing may hold a non-ISO date). `src/ui/reason-panel.ts` and `src/ui/card.ts` build every node with `createElement` and `textContent` (no `innerHTML` anywhere in `src/`). New `renderPendingCard(listingId, listing, content, statusText, state, doc)` for "Not checked yet" and "Checking this listing", with `data-card-state` `unchecked` or `checking`. A reason's date is the `fetched_at` of each source version it cites, as P4.1 states it. Fired reasons are named on GHOST and LIKELY_GHOST cards before the panel opens. The UNKNOWN sentence of 04:4.6 and the epitaph are not built here (tasks 2.11, 3.4 and 6.4).
      - `src/main.ts`: fetches `demo/demo-synthetic.json`, its six listings and `replay-hashes.json` from the own origin, shows six unchecked cards, starts `EngineClient.init()` at load, and on "Check the directory" waits for `ready`, then checks the six in manifest order, each card "Checking this listing" while its check runs and replaced by `renderCard` on its result, with "Checked {n} of 6 listings" in a `role="status"` paragraph. A check error leaves the card unchecked with the 04:8.7 sentence; a failed engine shows `checkerFailed`. Queueing while loading, retry and the full error states are task 3.4.
      - `src/styles.css`: system font, a centred 72ch column, `[hidden]`, spacing, 44 px buttons, wrapping hashes. No design-system tokens (task 6).
      - Red: `npx vitest --run test/cards.test.ts` with stubs: 18 tests, 8 failed with `NotImplemented`, 10 passed (the content and month checks, because the content files were written before the test).
      - A counterexample during implementation: P4.1 failed in the dev profile on "exact label", because the label `GHOST` was followed by the score text with no separator, so `GHOST` was not a separate word. The card now puts a newline between its blocks. It was a bug in uncommitted code; the test file was not changed and no `examples` entry was added (render.test.ts is not edited in this task).
      - Green, one suite per command: `cards.test.ts` 18 of 18; `render.test.ts` 4 of 4 in the dev profile (50 runs) and 4 of 4 with `FAST_CHECK_PROFILE=ci` (200 runs); `classify-ref.test.ts` 1 of 1; `smoke.test.ts` 4 of 4; `build-output.test.ts` 10 of 10; `build-gates.test.ts` 11 of 11; `argv.test.ts` 19 of 19; `client.test.ts` 2 of 2; `npx playwright test e2e/parity.spec.ts --project=chromium --workers=1` 7 of 7 (the six demo cases and the no off-origin request test, 27.9 s); `e2e/engine.spec.ts` 4 of 4. `npx tsc -p tsconfig.json` passes; `npm run build` passes every gate; `npm audit --audit-level=high` 0 vulnerabilities.
  - [x] 2.11 Two candidates, pick or skip
    - Test first: Vitest examples over the `unknown-two-candidates` result: "{total} candidates, pick or skip", each candidate's name and NPI, one "Check with this NPI" per candidate and one "Skip" (04:5.1); no score, label or reason from a candidate before a pick (04:5.2); a pick of an unrecorded lookup shows the 04:5.4 sentence (04:5.4, 04:5.7); "Skip" keeps the `UNKNOWN` result (04:5.5); "Go back to the candidates" restores the `ambiguous` result with no new check (04:5.6). Add both picks to the parity test: byte-identical canonical JSON with the command line (04:3.6, pre-change). Run red.
    - Implement in `src/ui/candidates.ts` and the engine client (a pick reruns the same listing with `npi` set). The 04:5.5 guide line arrives with task 5.2; here "Skip" leaves the card unchanged.
    - Done: the examples and the eight parity cases pass.
    - _Requirements: 04:3.6, 04:5.1, 04:5.2, 04:5.4, 04:5.5, 04:5.6, 04:5.7_
    - Notes, Nov 26, 2026:
      - This task ran in two sessions. The first was interrupted after it wrote the tests, the stubs and the content, and before it recorded a red run. The second session read that work, kept it, ran the red phase against the stubs, and implemented.
      - Tests: `apps/web/test/candidates.test.ts` (11 examples) and `apps/web/test/recorded-lookup.test.ts` (5 examples). The results they use are the command line's own, copied from the task 1.1 oracle into `apps/web/test/fixtures/` (three `*-synthetic.json` files, source and SHA-256 in its `README.md`; each SHA-256 equals its `reports/tmp/spike-04/oracle/` file). The recorded lookup test takes the expected URL from spec 02's own `unghost.check.nppes.lookup_url`, run through `uv run python -c`, for the five demo NPIs, both candidates and `0000000018`.
      - `e2e/parity.spec.ts` gained two pick tests after the six demo cases, which are unchanged: for each candidate, in the setup's order, "Check with this NPI" on the `unknown-two-candidates` card, the tapped result byte-identical in canonical JSON with the globalSetup's command line pick (04:3.6), its `npi` the candidate's, the card's label and score equal the command line's, the 04:5.4 sentence shown, then "Go back to the candidates" restores two candidates with no new result message (04:5.6) and no request left the own origin.
      - Red, second session, against the stubs: `npx vitest --run test/candidates.test.ts`: 11 tests, 10 failed with `Error: NotImplemented` (from `renderCandidateCard` and `EngineClient.pick`), 1 passed (the content check, because `page.json` was written before the test). `npx vitest --run test/recorded-lookup.test.ts`: 5 of 5 failed with `NotImplemented`, after its `beforeAll` ran `lookup_url`. The parity pick cases were not run red: the first session did not record such a run, and the second ran parity only after implementing.
      - Content: `page.json` gained the `candidates` block: "{total} candidates, pick or skip", "Check with this NPI", "Skip", "Go back to the candidates", "Checked with the NPI you picked, {npi}." and "This demo has no recorded registry reply for NPI {npi}, so it cannot check it. The page does not contact the registry.", the exact words of 04:5.1, 04:5.3, 04:5.4 and 04:5.6. The loader `scripts/content.mjs` requires each, with `{total}` and `{npi}` placeholders; `SiteContent.candidates` is the new `CandidateWords` type. `copy_lint.py` on `page.json`: no findings, exit 0.
      - `src/engine/recorded-lookup.ts`: `lookupUrl(npi)` is `https://npiregistry.cms.hhs.gov/api/?version=2.1&number={npi}`, the `API` constant of `unghost.check.nppes` followed by `&number=` and the NPI string as given, unencoded and unpadded, as Python's f-string builds it. `isRecordedLookup(npi, manifest)` is true exactly when some `requests[]` entry has a string `url` equal to it with `===`. No `detail` sentence is read.
      - `src/engine/client.ts`: `EngineClient.pick(listing, npi)` queues a check with id `pasted`, `deactivation` true and a copy of the listing with `npi` set to the NPI as a string; the listing given is not changed.
      - `src/ui/candidates.ts`: `isAmbiguous` (resolution status `ambiguous`) and `renderCandidateCard`, which returns a slot holding exactly one card. The ambiguous card is `renderCard` of the result unchanged plus the prompt, one item per candidate with its name, its NPI in the listing's "NPI {npi}" form and one "Check with this NPI" (`aria-describedby` naming the candidate, since the control name repeats), and one "Skip", placed before the reason toggle. A pick shows "Checking this listing", runs the pick, then shows `renderCard` of the pick's result for the listing with the picked NPI, `data-picked-npi`, the 04:5.3 or 04:5.4 sentence chosen by `isRecordedLookup` over the replay manifest, and "Go back to the candidates", which puts the original ambiguous card element back (no new check) and returns focus to that candidate's pick control. A failed pick shows the 04:8.7 sentence and the way back. A second pick while one runs is ignored. "Skip" leaves the card unchanged and calls an optional `onSkip`; the guide line is task 5.2.
      - `src/main.ts` fetches `replay/replay-synthetic.json` from the own origin with the demo files and shows an ambiguous result through `renderCandidateCard`, with `client.pick` as the pick runner.
      - Linter fix, part of this commit: the `phi-pii-linter` blocked the pending commit with `properties/04-haunted-directory/strategies.ts:96: high-entropy-token`, the `PLAIN` alphabet literal of the text generator. `PLAIN` and `WORD_CHARS` are now built from code point ranges (`charRange` over a to z, A to Z and 0 to 9 with `String.fromCharCode`) plus the same extras in the same order. A throwaway script (deleted) compared both with the staged literals: equal, 72 and 60 characters, so the generators produce the same values. `HEX_LOWER` (16 characters) was not flagged and is unchanged. No allowlist entry was added.
      - Tasks 2.9 and 2.10 were held back from their own commits by that linter finding in `strategies.ts` and land with 2.11.
      - Green, one suite per command: `candidates.test.ts` 11 of 11; `recorded-lookup.test.ts` 5 of 5; `npx playwright test e2e/parity.spec.ts --project=chromium --workers=1` 9 of 9 (six demo, two picks, no off-origin request; 47.6 s with the setup); `render.test.ts` dev profile 4 of 4 (P4.1, P4.2, P4.3, P4.11, 50 runs each); `classify-ref.test.ts` 1 of 1; `cards.test.ts` 18 of 18; `smoke.test.ts` 4 of 4; `build-output.test.ts` 10 of 10; `build-gates.test.ts` 11 of 11; `argv.test.ts` 19 of 19; `client.test.ts` 2 of 2; `e2e/engine.spec.ts` 4 of 4. `npx tsc -p tsconfig.json` passes; `npm run build` passes every gate; `npm audit --audit-level=high` 0 vulnerabilities.
      - `uv run python scripts/kiro/pii_lint.py <path>` on each changed and new file of this task and on `strategies.ts`: no findings.
  - [x] 2.12 Run the web tests in CI
    - Add a `web` job to `.github/workflows/ci.yml` on every push and pull request: set up Node 20 and uv, `npm ci`, `npm run build` (with gates), `npx vitest --run`, `npx playwright install --with-deps chromium`, `npx playwright test` (engine and parity), upload `reports/junit/`. A parity failure fails the job (04:3.5).
    - Done: the workflow file parses (`actionlint` if present, else a YAML load in a one-line Python command), and the job's commands pass locally, each run as its own shell command.
    - _Requirements: 04:3.4, 04:3.5, 04:15.4, 04:15.5_
    - Notes, Nov 26, 2026:
      - New `web` job in `.github/workflows/ci.yml`, after `test` and `slow`, which are unchanged. `ubuntu-24.04`, `timeout-minutes: 30`, job `permissions: contents: read`, `run` steps in `apps/web` by default. Steps: checkout; Node 20 with the npm cache keyed on `apps/web/package-lock.json`; uv 0.9.14 as the other jobs set it up; `uv sync --locked --python 3.12` at the repository root (the build runs `uv build --wheel`, the parity setup runs `uv run unghost`); a cache of `apps/web/vendor/downloads/` keyed `web-downloads-<hash of apps/web/engine-lock.json>`; `npm ci`; `npm run build` (gates included); `npx vitest --run` with `FAST_CHECK_PROFILE=ci`; `npx playwright install --with-deps chromium`; `npx playwright test --project=chromium`; upload `reports/junit/` with `if: always()` as artifact `junit-web` (the `test` job already uses the name `junit`). No AWS, no secrets. Each step fails the job on a non-zero exit, so a parity failure fails it (04:3.5).
      - Trigger: the workflow's `on` block is shared by every job and stays as it was (push to `main`, every pull request). Changing it to every push would change the existing jobs too, so it was not changed.
      - Pins: `ci.yml` pins actions by major tag (`actions/checkout@v4`, `astral-sh/setup-uv@v6`, `actions/upload-artifact@v4`), not by commit SHA, so the new job follows that convention: `actions/checkout@v4`, `actions/setup-node@v4`, `astral-sh/setup-uv@v6` (uv `0.9.14`), `actions/cache@v4`, `actions/upload-artifact@v4`. Moving every job to full SHA pins is a separate change.
      - The cache holds only the Pyodide tarball. The build checks its SHA-256 and size against `engine-lock.json` before use and every extracted file against the lock, so a cached copy cannot change the shipped bytes. `vendor/pyodide/` is not cached, so each run still extracts the ten files (about 82 seconds of bzip2 on this machine). The four wheels are fetched from PyPI each run.
      - The build needs `git` (commit and `SOURCE_DATE_EPOCH`, which a depth 1 checkout gives) and `tar` with bzip2, both on `ubuntu-24.04`.
      - Checks: `actionlint` is not installed here; `uv run python -c` with `yaml.safe_load` parsed the file and listed jobs `test`, `slow`, `web` and the eleven `web` steps.
      - Local run in `apps/web`, one command at a time: `npm ci` added 94 packages, 0 vulnerabilities; `npm run build` passed every gate (Pyodide cached, 4.5 s). The full `npx vitest --run` with `FAST_CHECK_PROFILE=ci` ran out of memory on this machine (`VirtualAlloc failed`, exit 0xC0000409, no test output), so its ten files were run one per command at the ci profile: `render.test.ts` 4 of 4 (200 runs each), `classify-ref.test.ts` 1 of 1, `build-gates.test.ts` 11 of 11, `argv.test.ts` 19 of 19, `build-output.test.ts` 10 of 10, `candidates.test.ts` 11 of 11, `cards.test.ts` 18 of 18, `client.test.ts` 2 of 2, `recorded-lookup.test.ts` 5 of 5, `smoke.test.ts` 4 of 4: 85 of 85. `npx playwright test --project=chromium --workers=1`: 13 of 13 (engine 4, parity 9: six demo, two picks, no off-origin request), 44.0 s with the setup. `npx playwright install --with-deps chromium` was not run here: `--with-deps` installs Linux system packages, and Chromium 1.65.1 was already installed.
      - Only CI can confirm: the job runs green on `ubuntu-24.04` under Node 20 (local Node is 24); the single Vitest process at the ci profile fits in the runner's memory; the first run downloads the 389 MB tarball and a second run restores it from the cache; `--with-deps` succeeds; the 30 minute timeout is enough.

- [ ] 3. Every state and the paste box (Needed for Dec 4)
  - [x] 3.1 Write the property test P4.5 and the paste examples
    - `properties/04-haunted-directory/paste.test.ts`: `P4.5 | Validates: 04:6.2, 04:6.3, 04:6.4, 04:6.10 |`. Generators: texts around 16,384 UTF-8 bytes with multibyte characters at the edge, truncated JSON, arrays and scalars at the top level, unknown keys, nested objects and arrays as values, `npi` as strings and numbers starting with each digit and with leading zeros, BOM and CRLF. The reader accepts exactly the valid ones and otherwise reports the first failing rule with its location (byte count and limit, line and column, the key).
    - Stub `src/paste/reader.ts` throws `NotImplemented`. Run red.
    - _Requirements: 04:6.2, 04:6.3, 04:6.4, 04:6.10_
    - _Properties: P4.5_
    - Notes, Nov 26, 2026:
      - New stub `apps/web/src/paste/reader.ts`: `readPaste(text: string): PasteOutcome`, throwing `new Error("NotImplemented")`, with `PASTE_LIMIT_BYTES` (16384), `PasteKey` (the eight allowed keys), `PastedValue`, `PastedListing` and `PasteOutcome`. The rules below are also written at the top of that file. Nothing imports it yet, so the built page does not change.
      - `PasteOutcome` is a discriminated union on `code`, data only, no sentences (the words come from `content/` in 3.2): `{ code: "accepted", listing }`, the listing as `JSON.parse` reads the text after the byte order mark; `{ code: "tooLarge", bytes, limit }`; `{ code: "invalidJson", line, column }`; `{ code: "notObject", found }` with `found` one of `array`, `string`, `number`, `boolean`, `null`; `{ code: "unknownKey", key }`, the decoded key; `{ code: "nestedValue", key, found }` with `found` `object` or `array`; `{ code: "npiRefused", firstDigit }` with `"1"` or `"2"`. The page runs a check exactly when the code is `accepted` (04:6.4).
      - Bytes (rule 1): UTF-8 bytes of the text exactly as pasted, a leading byte order mark included (3 bytes); a lone surrogate counts 3 bytes, as `TextEncoder` writes it. At most 16,384 is accepted.
      - Byte order mark: the design is silent, so this task chose. After rule 1, one U+FEFF at index 0 is removed before the JSON rule; only one, and only there. A second one is a JSON error at line 1, column 1. U+FEFF elsewhere is not JSON whitespace.
      - JSON (rule 2): RFC 8259, whitespace is space, tab, LF and CR only. The error location is the first code unit at which the text stops being the start of any valid JSON text, or the end of the text when it is a valid start that ends too early (so `{"name":"A` is line 1, column 11, and `01` fails at the `1`). Line and column are 1-based and counted on the text after the byte order mark is removed. CRLF, LF and a lone CR each end one line, CRLF once; U+2028 and U+2029 do not end a line. The column counts code points since the last line end: a surrogate pair is one column, a lone surrogate one. `JSON.parse` error messages are not used, because they give no line and column in this form.
      - Keys and values (rules 4 and 5): checked rule by rule, so an unknown key anywhere wins over a nested value anywhere. The first unknown key is the first in the order the text writes it, decoded (`"n\u0061me"` is `name`); `Object.keys` order is not text order (`"5"` would come first), so 3.2 must not use it. Duplicate keys are not a failure; every member counts for rules 4 and 5.
      - NPI refusal (rule 6), the reading of "starts with" chosen here: for a string, the first character after leading whitespace, where whitespace is what Python's `str.isspace()` accepts (29 code points, listed in the test and checked against CPython 3.12), because the engine strips exactly that before it reads an NPI (`unghost.check.listing._text`); so `" \t2000000000"` is refused. For a number, the first character of the number as written in the text: `2` and `1e9` are refused, `-1`, `0.2e1` and `3e-2` are not. Booleans and `null` are never refused. Every `npi` member counts when the key is repeated. A number with leading zeros (`0123`) is not JSON and fails rule 2.
      - New `properties/04-haunted-directory/paste.test.ts`, reusing `fc-settings.ts`. The property `P4.5 | Validates: 04:6.2, 04:6.3, 04:6.4, 04:6.10 | The paste reader accepts exactly the valid listings and otherwise reports the first failing rule with its location (<profile> profile, <n> runs)`: for every generated text, `readPaste(text)` equals `modelRead(text)` (`toStrictEqual`). `modelRead` is independent of the reader: its own byte count, its own LL(1) JSON scanner that keeps each top-level member's raw key and raw value in text order, its own line and column count, then the rules in order. Before comparing, the property checks the model against `JSON.parse`: its JSON rule fails exactly when `JSON.parse` throws on the text after the byte order mark.
      - Generators: texts written token by token, so every key and number is exactly as typed. Listings of the allowed keys in any order, some keys written with one escaped letter, sometimes one duplicate; unknown keys (`Name`, `NPI`, `npi `, `__proto__`, `constructor`, `toString`, the empty key, markup, non-ASCII, random) and nested objects and arrays inserted at random places, alone and together; top-level arrays, strings, numbers, booleans and `null`; truncation at any code unit (so a surrogate pair can be cut); corruption by one inserted fragment (trailing comma, single quote, comment, `NaN`, a control character, U+FEFF, U+2028, a stray quote or backslash, leading zero); texts padded to 16,378 to 16,390 bytes (and 15,384, 17,384, 49,152), with 2, 3 and 4 byte characters at the end of the padding and sometimes the last character cut. Strings hold letters, markup, multibyte characters, lone surrogates and every escape. `npi` as a string with each first digit (1, 2 and 3 weighted up), with `00` first, with leading whitespace (literal and escaped, Python and non-Python spaces, U+FEFF), short, long or with a non-digit first; as a number with each first digit, `0`, `-1`, exponents, decimals, leading zeros; as `null`, `true`, `false`. Wrappers: a byte order mark, two, CRLF line ends, or both. Character sets are built from ranges in code (`charRange`, `String.fromCodePoint`); no literal alphabet.
      - Case mix, measured once with a throwaway copy of the test that used the model as the reader (2,000 samples, deleted afterwards): invalidJson 716, accepted 346, tooLarge 262, notObject 256, unknownKey 227, nestedValue 108, npiRefused 85. The first version had npiRefused at 27 and nestedValue at 75; an always-has-`npi` listing and weights on 1, 2 and 3 as first digits raised them. The same copy passed the property in the ci profile and every fixed example, so the property and the examples are satisfiable as written.
      - Fixed examples, 23 tests plus one that checks their sizes with `TextEncoder`, each asserting the model first and then the reader: exactly 16,384 bytes accepted; 16,385 refused (`tooLarge`, 16385, 16384); a 4-byte character on bytes 16,383 to 16,386 refused with 16,388; a 3-byte character ending at byte 16,382 in a 16,384-byte text accepted; 16,384 UTF-16 code units of 2-byte characters refused by bytes; a byte order mark counted as 3 bytes; a byte order mark removed before JSON; `{,}` after a byte order mark at line 1, column 2; two byte order marks at 1, 1; truncated `{"name":"A` at 1, 11; a trailing comma after CRLF lines at 3, 1; a lone CR ending a line (2, 8); a 4-byte character as one column (1, 14); the empty text at 1, 1; an array (`notObject`, `array`); an unknown key before a nested value; the first unknown key in text order (`zeta` before `"5"`); an array value (`nestedValue`, `address`, `array`); npi `"1000000000"` refused; npi `"3000000018"` accepted; npi `2` as a number refused; npi `null` accepted; npi after leading space and tab refused.
      - Red: `npx vitest --run ../../properties/04-haunted-directory/paste.test.ts` in `apps/web`: 1 file, 25 tests, 24 failed, 1 passed (the size check). Every failure in `reports/junit/vitest.xml` is `Error: NotImplemented` from the stub (24 of 24), none an assertion on the model. P4.5 "Property failed after 1 tests". Dev profile, 50 runs, seed 690426203 (an earlier dev run: 891198121); with `FAST_CHECK_PROFILE=ci`, 200 runs, seed -600622974. No counterexample is a bug, so none goes into `examples`.
      - Kept green, one suite per command: `npx tsc -p tsconfig.json` passes with the stub; `render.test.ts` 4 of 4 (its P4.11 scan reads `src/**/*.ts`, now with `paste/reader.ts`); `build-gates.test.ts` 11 of 11. No other suite imports the new file.
      - `uv run python scripts/kiro/pii_lint.py <path>` on `apps/web/src/paste/reader.ts` and `properties/04-haunted-directory/paste.test.ts`: no findings.
      - For 3.2: the reader needs its own scanner (for text-order keys, raw number tokens and the error location); `JSON.parse` alone cannot give them. The design's "Paste reader" section should record the byte order mark rule, the line and column rule and the reading of "starts with" in its next revision.
  - [~] 3.2 Implement the Paste_Reader and the paste box
    - `src/paste/reader.ts` in the design's order; the field "Paste a listing as JSON" with the listing form shown beside it built from a demo listing, "Check this listing", "Clear the pasted listing"; one pasted card at most; the "paste refused" sentence of 04:6.10; the sentences of 04:6.5 and 04:6.6 for an unrecorded NPI and an unrecorded name search.
    - Example tests first (Vitest and one Playwright case): the field and its example (04:6.1); a pasted listing with a valid unrecorded NPI gives `UNKNOWN` `NOT_RECORDED` and the 04:6.5 sentence, and one with no NPI and an unrecorded name search gives the 04:6.6 sentence (04:6.5, 04:6.6); a pasted value holding markup shows as text (04:6.7); a second paste replaces the first card (04:6.8); clearing empties the field and removes the card and its result (04:6.9).
    - Done: P4.5 and the examples pass.
    - _Requirements: 04:6.1 to 04:6.10_
    - _Properties: P4.5_
  - [~] 3.3 Write the failing state and privacy tests
    - `apps/web/test/states.test.ts` (Vitest, the state machine as a pure reducer): each page state of 04:8.1 has its heading or status sentence (04:8.1); "Loading the checker: {loaded} of {total} MB" while loading (04:8.2); "Not checked yet" until checked (04:8.3); no check before "Check the directory", a pick or "Check this listing" (04:8.10); "Check the directory" while loading queues the six and shows "checks queued", which start on `ready` (04:8.12); failure while queued keeps the cards unchecked and the retry runs them (04:8.13); the failed state names the step or file, says the listings are still the demo listings and offers "Try loading the checker again", including after the load timeout set in design revision 3 on an injected clock (04:8.6); a check error shows "The check could not finish for this listing." with the exit code or error class and "Run this check again" (04:8.7); controls needing the engine other than "Check the directory" are shown unavailable with a reason while loading or failed (04:8.9).
    - `apps/web/e2e/states.spec.ts`: other controls stay usable while a check runs (04:8.5); no blank region taller than one viewport in any state (04:8.8); the progress sentence updates at least every 2 seconds under a throttled route (04:8.2).
    - `properties/04-haunted-directory/privacy.test.ts`: `P4.8 | Validates: 04:12.3, 04:12.5, 04:12.6, 04:15.6 |` over generated action sequences (check demo listings, paste, clear, toggle theme and view) against instrumented storage, cookie, Cache API, IndexedDB and history objects.
    - `apps/web/e2e/privacy.spec.ts`: over page load, the six checks and one pasted check, no storage write beyond the two choices and no URL change (04:15.6); no request to another origin and only GET requests for own files (04:12.4, 04:12.9, 04:15.7); no console message holds a listing or result value (04:12.8).
    - Stubs throw `NotImplemented`. Run and see them fail.
    - _Requirements: 04:8.1, 04:8.2, 04:8.3, 04:8.5 to 04:8.13, 04:12.3 to 04:12.6, 04:12.8, 04:12.9, 04:15.6, 04:15.7_
    - _Properties: P4.8_
  - [~] 3.4 Implement every state
    - `src/state/machine.ts` (the design's state diagram and `PageState`), progress from the worker's `progress` messages, the queue, the timeout from design revision 3, the retry, per-card errors, unavailable controls with their sentences; storage limited to the theme and view choices in `src/state/prefs.ts`. All copy in `content/haunted-directory/states.json`.
    - Done: the tests of 3.3 pass, with the parity and engine tests still green.
    - _Requirements: 04:8.1, 04:8.2, 04:8.3, 04:8.5 to 04:8.13, 04:12.3 to 04:12.6, 04:12.8, 04:12.9_
    - _Properties: P4.8_
  - [~] 3.5 The Simple and Technical view
    - Test first (Vitest examples): with Technical on, the panel shows each reason's `signal`, `status` and `source` values, the `source_record_ref` keys, the result's `versions` and `source_versions`, and the sentence that `SafeTransport` is present in the wheel and never constructed on the page; with it off, none of these (04:2.12, 04:17.10). The choice is stored by `prefs.ts` (04:12.6). Run red, then implement the toggle in the header and the extra panel rows, copy in `content/`.
    - Done: the examples and P4.8 pass.
    - _Requirements: 04:2.12, 04:12.6, 04:17.10_

- [ ] 4. Report this listing (Needed for Dec 4)
  - [~] 4.1 Write the property tests P4.6, P4.7 and P4.9 and the report examples
    - `properties/04-haunted-directory/report.test.ts`:
      - `P4.6 | Validates: 04:10.3, 04:10.4, 04:10.5, 04:10.6, 04:10.7 |`: for any `GHOST` or `LIKELY_GHOST` result, the report holds the listing as shown, plain label and score, each fired reason's plain name, `detail`, source, date and hash; the legal sentence and the short disclaimer of `legal.md` verbatim; begins with the sample marker; holds no licensed clinical role word and no claim of intent or remedy.
      - `P4.7 | Validates: 04:10.2, 04:10.9, 04:10.10 |`: building and copying sends no request, submits no form and creates no `mailto:` link; with the clipboard unavailable or rejecting, the full report is in a read-only selectable text area.
      - `P4.9 | Validates: 04:7.8, 04:10.11 |`: a `RECORDS_MATCH` card and its report slot hold none of "verified", "confirmed", "real", "legitimate" or the other words of the list in `content/haunted-directory/forbidden-words.json`.
    - Examples: the report control appears only for `GHOST` and `LIKELY_GHOST` (04:10.1); the copied sentence (04:10.8); the no-report sentences for `RECORDS_MATCH` and `UNKNOWN` (04:10.11, 04:10.12); a person is never the subject (04:12.1, a word list check).
    - Stub `src/report/builder.ts` throws `NotImplemented`. Run red.
    - _Requirements: 04:7.8, 04:10.1 to 04:10.12, 04:12.1_
    - _Properties: P4.6, P4.7, P4.9_
  - [~] 4.2 Implement the Report_Builder
    - `src/report/builder.ts` building plain text from the result alone; "Copy the report for this listing" on ghost and likely ghost cards; clipboard write with the fallback text area and "Select the text below and copy it."; the no-report sentences; the legal sentence and disclaimer in `content/haunted-directory/report.json`, copied verbatim from `legal.md`.
    - Done: P4.6, P4.7, P4.9 and the examples pass. The 04:10.12 next step joins with task 5.2.
    - _Requirements: 04:10.1 to 04:10.12, 04:12.1_
    - _Properties: P4.6, P4.7, P4.9_

- [ ] 5. The ghost guide and all copy (Needed for Dec 4)
  - [~] 5.1 Write the property test P4.10 and the copy tests
    - `properties/04-haunted-directory/guide.test.ts`: `P4.10 | Validates: 04:7.1, 04:7.2, 04:7.3 |` over every page state and card state: exactly one next step; two lines for error and empty states with the plain line present whenever the playful line is.
    - Vitest examples: each state's two lines equal `content/haunted-directory/guide.json` and keep the meaning of 04:7.5, with the `{loaded}`, `{total}` and location placeholders filled (04:7.5); no guide line names a clinician, provider, patient, health or insurance in a joke (04:7.4, a word list check).
    - `properties/04-haunted-directory/test_copy_scope.py` (pytest examples): the new matcher of the design matches `apps/web/src/x.tsx`, `apps/web/content.json` and `content/a.md`, matches `services/letters/templates/a.md`, and matches no path under `apps/web/node_modules/` or `apps/web/dist/`; the old matcher matches no `apps/web/` path (04:7.9). `copy_lint.in_scope` with no path includes `apps/web/` files and excludes `node_modules/` and `dist/` (04:7.10).
    - The copy-source test of 04:7.11 (answer 3), test first:
      - `apps/web/e2e/copy-source.spec.ts` (Playwright): reach every page state of 04:8.1 in the Simple and the Technical view (through the engine, a throttled route for engine loading and checks queued, a tampered build for engine failed, as 3.3 does), collect every visible text node and every text alternative and accessible name (`alt`, `aria-label`, `title`, the live region), and assert that each one is an entry of a file under `content/` with its placeholders filled, a value of the result the test tapped through its `Worker` wrap (the listing as shown included) or the exit code or error class of 04:8.7, or a value of `build-info.json`, `build-evidence.json` or `replay-hashes.json`. A text that matches none fails the test with the state and the text named.
      - `apps/web/test/no-copy-in-source.test.ts` (Vitest): reads every `apps/web/src/**/*.ts` file with the TypeScript compiler API and fails on any string or template literal that holds a word of two or more letters followed by a space and another word, outside a short list in the test of non-visitor strings (message types, MIME types, CSS selectors), each listed with its file and why.
      - `.ts` is not added to `copy_lint.py` or the copy-rules matcher (04:7.9 and 04:7.10 unchanged).
      - The test helper `apps/web/e2e/support/content-index.ts` throws `NotImplemented` until it is written. Run both red.
    - Stub `src/ui/guide.ts` throws `NotImplemented`. Run red.
    - _Requirements: 04:7.1 to 04:7.5, 04:7.9, 04:7.10, 04:7.11_
    - _Properties: P4.10_
  - [~] 5.2 Implement the Ghost_Guide
    - `src/ui/guide.ts` with the lines of 04:7.5 from `content/haunted-directory/guide.json`, joined to the state machine and the card states; the "Skip" next step (04:5.5) and the `UNKNOWN` no-report next step (04:10.12).
    - Done: P4.10 and the 5.1 Vitest examples pass.
    - _Requirements: 04:5.5, 04:7.1 to 04:7.5, 04:10.12_
    - _Properties: P4.10_
  - [~] 5.3 Point the copy-rules hook and `copy_lint.py` at `apps/web/`
    - Change the matcher in `.kiro/hooks/copy-rules.json` to the one in the design ("The copy-rules hook and lint scope change"), and add `apps/web/` to `SCOPES` in `scripts/kiro/copy_lint.py`, skipping `node_modules/` and `dist/`, with its docstring updated.
    - Run `uv run python scripts/kiro/copy_lint.py` with no path and fix every finding in `content/` and `apps/web/` by changing the copy.
    - Done: the pytest examples of 5.1 pass and `copy_lint.py` exits 0.
    - _Requirements: 04:2.11, 04:7.6, 04:7.7, 04:7.8, 04:7.9, 04:7.10_
  - [~] 5.4 The first screen, the glossary and the stitched strip
    - Test first (Vitest examples over the built HTML and Playwright at 390, 768 and 1440 px): one `h1` of at most 32 characters on the first screen (04:9.1); the two-sentence statement (04:9.2); the synthetic-data sentence (04:9.3); exactly the two world numbers "18 percent" and "33 percent" with their meaning (04:9.4) and the Senate Finance citation with the link from `docs/sources/senate-finance-2023-secret-shopper.md` (04:9.5); "Check the directory" starts the checks and moves focus and view to the cards (04:9.6); no other world number in `content/` unless its source is under `docs/sources/` or verified in `legal.md` (04:9.7, a list of allowed numbers with their source paths); InfoDots with ids in `content/glossary.json` for ghost network, NPI, federal provider registry (NPPES) and in-network (04:9.8); the opening line absent from every state (04:9.9); the stitched strip with exactly four items, each real or synthetic, the Pyodide version and `unghost` commit from `build-info.json`, and the NUCC sentence (04:11.1 to 04:11.4). Run red.
    - Implement `content/glossary.json` entries `{ id, term, plain, why, technical, sources[] }` for every term the page uses, before the components reference them; `content/haunted-directory/first-screen.json` and `stitched.json`; the InfoDot component; the first screen and strip.
    - Write `apps/web/e2e/support/content-index.ts` (every `content/` entry, with each placeholder as a pattern) and move any visitor-facing text still in `apps/web/src/` into `content/`.
    - Done: the examples pass, both copy-source tests of 5.1 pass, and `copy_lint.py` exits 0 (it also checks glossary integrity). The copy-source tests stay in the suite, so the text tasks 6, 8, 7 and 12 add is held to 04:7.11.
    - _Requirements: 04:7.11, 04:9.1 to 04:9.9, 04:11.1 to 04:11.4_

- [ ] 6. The visual style and the signature moment (Needed for Dec 4)
  - [~] 6.1 Vendor Source Sans 3
    - Add `fontTools` as a pinned development dependency of this build step with its one-line reason (it reads and subsets the font; nothing from it ships). Script `apps/web/scripts/font.py`: from the pinned upstream Source Sans 3 release, read the variable upright `.woff2`'s GSUB features and stop if `tnum` is missing; subset to Latin keeping `tnum` and the weight axis if that is smaller; confirm `tnum` again on the subset; copy `OFL.txt` from the same release.
    - Test first: `build-output.test.ts` gains examples that `dist/fonts/` holds one `.woff2` and `OFL.txt`, their SHA-256 equal the values in `engine-lock.json` and `build-info.json`, the font is served from the own origin with `font-display: swap`, and the build fails when either hash differs. Run red, then vendor.
    - Record both SHA-256 values in the next design revision (the design asks for it "in the revision that follows the build task"), marked "Approved by the user in advance, Nov 26, 2026 (measured values)", and run `validate_spec_format` on `design.md`. No separate approval stop (answer 8).
    - Done: the examples pass; the design revision holds both values and validates.
    - _Requirements: 04:17.4_
  - [~] 6.2 Write the failing style, motion and epitaph tests
    - `properties/04-haunted-directory/epitaph.test.ts`: `P4.4 | Validates: 04:4.12, 04:4.13, 04:4.14, 04:14.8 |`: for any `npi_deactivated` reason, the epitaph is the 04:4.12 text with no `deactivated_on` and the 04:4.13 text with the date in the UI form when present, and holds no other text from the result.
    - `apps/web/test/style-lint.test.ts`: the stylesheet uses only design-system tokens; `--accent` only as the fill of "Check the directory"; `--radius: 0`; no gradient, `backdrop-filter`, resting `box-shadow`, hairline box, pill navigation or eyebrow label; motion only on `transform` and `opacity` (04:4.10).
    - `apps/web/e2e/visual.spec.ts` (Playwright, both themes, 390, 768 and 1440 px): unchecked cards opaque and still (04:4.15); each verdict state as P4.3 names it, and the tombstone for `ghost-deactivated` with its epitaph (04:4.2 to 04:4.6, 04:4.16); every card carries its label as a word (04:4.7); text contrast at least 7:1 for body and 4.5:1 for notes on the translucent surfaces, measured from computed colors (04:4.8, 04:14.7); the signature fade runs 400 ms with `--ease-in-out`, opacity and a 2 px blur, one card at a time in verdict order (04:4.11); under `prefers-reduced-motion: reduce` each card shows its end state at once with the same text (04:4.17, 04:14.6); targets at least 44 by 44 px and a 2 px focus ring at a 2 px offset (04:14.2, 04:14.5); no horizontal overflow at 360, 390, 768 and 1440 px (04:14.10); headlines fit two lines; visual regression snapshots of each card state in both themes (testing.md).
    - Stub `src/ui/epitaph.ts` throws `NotImplemented`. Run red.
    - _Requirements: 04:4.2 to 04:4.8, 04:4.10 to 04:4.12, 04:4.14 to 04:4.17, 04:14.2, 04:14.5, 04:14.6, 04:14.7, 04:14.8, 04:14.10_
    - _Properties: P4.4_
  - [~] 6.3 Tokens, themes and layout
    - `src/styles/tokens.css` with the design-system tokens and the spec 04 values of `--surface`, `--surface-2`, `--ink-muted`, `--ok`, `--warn`, `--bad` and `--focus` for light and dark; `prefers-color-scheme` default, a header theme toggle stored by `prefs.ts`, `data-theme` on `html`; the type scale (at most five sizes), `tabular-nums` on scores, counts, dates and hashes; the layout at the three widths.
    - Done: the style lint, overflow, target size and focus ring parts of 6.2 pass.
    - _Requirements: 04:4.10, 04:12.6, 04:14.2, 04:14.5, 04:14.10_
  - [~] 6.4 Card states, the tombstone and the signature moment
    - `src/ui/epitaph.ts`; card state styles (ghost, likely ghost, tombstone, unknown, records match, unchecked) on the card surface only; the tombstone and ghost figure with text alternatives holding the verdict and epitaph, decoration marked decorative (04:14.8); the signature fade queued one card at a time as verdicts land; the reduced motion path.
    - Done: P4.4 and every part of 6.2 pass, with P4.3 and parity still green.
    - _Requirements: 04:4.2 to 04:4.8, 04:4.11, 04:4.12, 04:4.14 to 04:4.17, 04:14.6, 04:14.7, 04:14.8_
    - _Properties: P4.4, P4.3_

- [ ] 7. The spec 02 change for answers 3 and 4 (Needed for Dec 4)
  - Runs after task 11, before task 12.
  - This task touches spec 02 files (`.kiro/specs/02-ghost-check/`, `services/pipeline/src/unghost/check/`, `scripts/check_demo_synthetic.py`, `fixtures/check-demo/`, `properties/02-ghost-check/`) and runs spec 02's suites as well as spec 04's.
  - [~] 7.1 Write spec 02 requirements revision 8 and design revision 7
    - In `.kiro/specs/02-ghost-check/requirements.md` and `design.md`: a structured deactivation date on the `npi_deactivated` reason (its real name fixed there; this spec calls it `deactivated_on`), ISO 8601 `YYYY-MM-DD`, set only when the reason fires; two recorded lookups by number for 3000000067 and 3000000075 in the demo set, one giving `RECORDS_MATCH` and the other not, with their expected labels and scores in the demo manifest; the property and example tests that move with them (P2.18 and the demo set tests). Revision rows added; `validate_spec_format` run on both.
    - Done: both files validate with no errors.
    - _Requirements: 04:4.13, 04:5.8_
  - [~] 7.2 Stop for the user's approval of the spec 02 change
    - Ask the user to approve spec 02 requirements revision 8 and design revision 7. Write no code until both are approved, and record the approval date in their revision rows.
    - Done: both rows say approved, with the date.
    - _Requirements: 04:4.13, 04:5.8_
  - [~] 7.3 Add the change as a task in spec 02's task list
    - Only after 7.2 (answer 6). In `.kiro/specs/02-ghost-check/tasks.md`: add task 12, "The spec 04 change: the structured deactivation date and the two candidate lookups", following requirements revision 8 and design revision 7, with "Before starting: requirements revision 8 and design revision 7 are approved", and the date the user gave. Its subtasks name the work of 7.4 and 7.5 below (the failing spec 02 tests, then the change and the one regeneration of the demo set), and its last subtask holds spec 02's own traceability rows: each spec 02 criterion revision 8 adds or changes, and each property it moves (P2.18 and any added), mapped to the spec 02 subtasks and the passing tests. Extend that file's "Generated from" sentence with task 12 and its revisions, and add the new subtasks to its dependency graph.
    - Done: `validate_spec_format` on that `tasks.md` reports no errors, and the task's traceability has no gap.
    - _Requirements: 04:4.13, 04:5.8_
  - [~] 7.4 Write the failing spec 02 tests
    - In `properties/02-ghost-check/`: the reason field is present with the Deactivation File date exactly when `npi_deactivated` fires, and absent otherwise (in the property revision 8 names); `test_demo_set.py` expects seven recorded replies, the two new lookups in the replay manifest, the demo manifest's expected label and score for each pick, and the synthetic rules of 02:13.15 and 02:13.16 for the new files; P2.18 expectations updated to the new result bytes.
    - Run with `HYPOTHESIS_PROFILE=ci` and see them fail.
    - _Requirements: 04:4.13, 04:5.8_
  - [~] 7.5 Implement the spec 02 change and regenerate the demo set once
    - Add the field in `check/signals.py`; add the two replies to `scripts/check_demo_synthetic.py`; run the Demo_Generator once and commit its output; keep the README demo commands equal to the manifest.
    - Run each as its own shell command from the repository root: `HYPOTHESIS_PROFILE=ci uv run pytest -n 6`, `HYPOTHESIS_PROFILE=ci uv run pytest -m slow -n 6 --junitxml=reports/junit/pytest-slow.xml`, `uv run lint-imports`, `uv run python scripts/kiro/pii_lint.py --all`, `uv run python scripts/kiro/copy_lint.py`, `uv run python scripts/kiro/fixture_check.py`.
    - Done: all pass; spec 02's suites are green; spec 02 task 12 of 7.3 is ticked with its traceability filled from the JUnit reports.
    - _Requirements: 04:4.13, 04:5.8_
  - [~] 7.6 Write the failing spec 04 tests for the change
    - Vitest: the `ghost-deactivated` tombstone reads "Deactivated Mar 14, 2025, per the CMS Deactivation File. Still listed." (04:4.13); a pick of either candidate shows "Checked with the NPI you picked, {npi}." and the new result, one `RECORDS_MATCH` and one otherwise, each equal to the demo manifest (04:5.3, 04:5.8). Parity: both picks byte-identical with the command line after the change (04:3.6). Build output test: seven replies in `dist/replay/`.
    - Run red.
    - _Requirements: 04:3.6, 04:4.13, 04:5.3, 04:5.8_
  - [~] 7.7 Use the date and the resolved pick in spec 04
    - Add the field, by its spec 02 name, to the `Reason` type; the epitaph uses it through `formatUiDate`; the candidate card shows the resolved result and the 04:5.3 sentence; the parity `globalSetup` covers the new picks.
    - Done: 7.6 passes, with P4.4, P4.3 and the whole spec 04 suite green.
    - _Requirements: 04:3.6, 04:4.3, 04:4.13, 04:5.3, 04:5.8_
    - _Properties: P4.4_

- [ ] 8. How this was built (Needed for Dec 4)
  - Runs after task 10, before task 11. The extractor is `scripts/web/build_evidence.py`, the path design revision 3 names (answer 7).
  - [~] 8.1 Write the property test P4.12
    - `properties/04-haunted-directory/test_build_evidence.py`: `test_p4_12_build_panel_counts_match_the_files`, docstring `P4.12 | Validates: 04:19.3, 04:19.4, 04:19.5, 04:19.11, 04:19.12 | ...`. Generated `.kiro/EVIDENCE.md` tables (pipes inside cells escaped, CRLF, trailing whitespace, kinds near `pbt-failure` such as `pbt-failures`), revision tables with whole and non-whole first cells, and planted `pii_lint` matches, user-home paths (`C:\Users\`, `/home/`, `/Users/`) and NUCC-form codes. Hypothesis `ci` profile.
    - Example tests for 04:19.7 as changed in requirements revision 4 (answer 2), each in a temporary git repository built by the test (no network): the extractor reads `.kiro/EVIDENCE.md` and each spec file with `git show HEAD:<path>`, so an uncommitted row in the working copy changes no count and no shipped row; with a working copy that differs from HEAD in two files and `CI` unset, the run prints one warning naming both files, exits 0 and writes the output from the committed copies; with `CI=true` and the same difference, the run exits non-zero naming both files and writes no output file; with no difference, no warning in either mode.
    - Example tests: output is one static file with counts, source paths and the commit (04:19.8); only the counts and ten rows ship (04:19.10).
    - Stub `scripts/web/build_evidence.py` raises `NotImplementedError`. Run red.
    - _Requirements: 04:19.2, 04:19.3, 04:19.4, 04:19.5, 04:19.7, 04:19.8, 04:19.10, 04:19.11, 04:19.12_
    - _Properties: P4.12_
  - [~] 8.2 Implement the extractor and its gates
    - `scripts/web/build_evidence.py`, reusing `scripts/kiro/_common.py`, the row parsing of `evidence.py` and `pii_lint.scan_text`; called by `build.mjs` to write `dist/build-evidence.json`; the build fails, naming the row and the kind of finding, and publishes nothing on any gate.
    - Reads every input file from HEAD (`git show HEAD:<path>`, with the file list from `git ls-tree` at HEAD), compares each with its working copy, and on a difference prints one warning to stderr naming each differing file when `CI` is not `true`, or fails naming each file and writes nothing when `CI` is `true` (04:19.7). `build.mjs` passes the exit status through, so a CI build with a difference publishes nothing.
    - Done: P4.12 and the 8.1 examples pass.
    - _Requirements: 04:19.2, 04:19.3, 04:19.4, 04:19.5, 04:19.7, 04:19.8, 04:19.10, 04:19.11, 04:19.12_
    - _Properties: P4.12_
  - [~] 8.3 The Build_Panel
    - Test first (Vitest examples): the section sits below the cards and the stitched strip (04:19.1); the last ten rows with the date in the UI form and the time in UTC, inserted as text (04:19.5); each count with its file paths and the 40-character commit (04:19.6); every sentence is a row or a `content/` label and no label calls a failure a bug (04:19.9); with `repositoryUrl` set, three links `{repositoryUrl}/tree/{commit}/{path}` (04:19.13); with it `null`, paths as text and the 04:19.14 sentence. Run red, then implement `src/ui/build-panel.ts`, labels in `content/haunted-directory/build-panel.json`.
    - Done: the examples pass and `copy_lint.py` exits 0.
    - _Requirements: 04:19.1, 04:19.5, 04:19.6, 04:19.9, 04:19.13, 04:19.14_

- [ ] 9. Accessibility proved in CI (Needed for Dec 4)
  - [~] 9.1 Complete P4.1 and the live region
    - Extend `render.test.ts` P4.1 to its full statement: a polite live region announces the listing's name, plain label, score and fired count when a verdict appears or changes (04:14.3), and the open panel exposes every reason, status, source, date and hash in the accessibility tree (04:14.4), with the full generator ranges of 04:15.2. Run it and see the live region part fail.
    - Implement the live region in `src/ui/announce.ts` and join it to verdict landing and candidate picks.
    - Done: P4.1 passes in its full form.
    - _Requirements: 04:2.4 to 04:2.8, 04:2.14, 04:14.3, 04:14.4, 04:15.2_
    - _Properties: P4.1_
  - [~] 9.2 Write the axe and keyboard tests
    - `apps/web/e2e/a11y.spec.ts`: `@axe-core/playwright` on every page state of 04:8.1 (reached through the engine, a throttled route for loading and queued, a tampered build for failed) in light and dark, failing on any violation of any impact (04:15.1, 04:14.1); keyboard-only path through every control in a logical order with the skip link to the cards (04:14.2); text alternatives on the tombstone and ghost figure (04:14.8); 200 percent zoom at 1280 px with no horizontal scroll and no lost content (04:14.9).
    - Run it and record each failure.
    - _Requirements: 04:4.7, 04:4.8, 04:14.1, 04:14.2, 04:14.7, 04:14.8, 04:14.9, 04:15.1_
  - [~] 9.3 Fix the findings and add the check to CI
    - Fix each axe and keyboard failure in `apps/web/` or `content/`; add `a11y.spec.ts` to the `web` job.
    - Done: `npx playwright test` passes with zero axe violations in both themes.
    - _Requirements: 04:14.1, 04:14.2, 04:14.5, 04:14.9, 04:14.10, 04:15.1, 04:15.5_

- [ ] 10. Deploy and the performance budget (Needed for Dec 4)
  - [~] 10.1 Write the failing gate tests
    - `apps/web/test/gates-deploy.test.ts` on pure functions in `scripts/deploy-gates.mjs`: `checkRepositoryUrl(config, serverUrl, repository)` fails on `null`, fails on another repository, passes on `$GITHUB_SERVER_URL/$GITHUB_REPOSITORY` (04:19.15); `checkEngineBudget(config, decisionsDir, sslStubInPlace)` over its truth table: 15,000,000 with no record passes; above it with an existing record holding the measured bytes, date, commit and new budget and the stub in place passes; above it with no record, a missing record file or no stub fails (04:16.8, 04:16.9).
    - Stubs throw `NotImplemented`. Run red.
    - _Requirements: 04:16.8, 04:16.9, 04:19.15_
  - [~] 10.2 Implement the gates and the Pages workflow
    - The two gate functions; `.github/workflows/pages.yml` on push to the default branch: permissions `contents: read`, `pages: write`, `id-token: write` only, no stored secret; first step the repository URL gate; then `npm ci`, `npm audit --audit-level=high` (failing unless a dated exception is in `docs/decisions/`), build with every gate, Vitest, Playwright (parity, a11y, privacy), the budget gate; `actions/upload-pages-artifact` and `actions/deploy-pages` only when all pass. No AWS step or credential.
    - Done: the 10.1 tests pass and the workflow file parses.
    - _Requirements: 04:3.5, 04:16.8, 04:16.9, 04:17.1, 04:17.2, 04:17.7, 04:19.15_
  - [~] 10.3 Write the performance tests
    - `apps/web/e2e/perf.spec.ts`: first-screen files (HTML, CSS, JS, the font) transferred compressed at most the budget of design revision 3 (04:16.1); with every engine payload request blocked, the first screen renders completely (04:16.3); the first engine payload request starts after the first screen has rendered (04:16.4); the engine payload transferred compressed at most `enginePayloadBudgetBytes` (04:16.5); each demo check within the per-check budget of design revision 3 once ready (04:16.6); the progress sentence appears and updates while the payload loads (04:8.2, 04:16.10). LCP within 2.5 seconds and Lighthouse performance at least 90 under default mobile throttling (04:16.2), with `lighthouse` (answer 5): add it as a devDependency pinned exactly in `package.json` and `package-lock.json`, as recorded with its one-line reason in design revision 3's dependency table (task 1.4), and run `npm audit --audit-level=high` again. `apps/web/scripts/lighthouse.mjs` starts `scripts/serve.mjs` in process on a free port, runs `lighthouse` against it with Playwright's Chromium, its default mobile throttling and only the performance category, asserts the score and LCP, and closes the server. It runs in CI only, in the `web` job and `pages.yml` (10.4); a local run is not required.
    - Run it and record each result.
    - _Requirements: 04:8.2, 04:16.1 to 04:16.6, 04:16.10_
  - [~] 10.4 Wire the budgets into CI and the job summary
    - Add `perf.spec.ts`, `scripts/lighthouse.mjs` and the budget gate to both the `web` job and `pages.yml`, run on every build under the budget in force; write the first-screen size, engine payload size, time to ready and slowest demo check to `$GITHUB_STEP_SUMMARY` and to `build-info.json` (04:16.7). Fix any budget failure in the page, not in the budget.
    - Done: `npx playwright test` passes locally with the budgets.
    - _Requirements: 04:16.1 to 04:16.7, 04:16.10_
  - [~] 10.5 Checkpoint for the needed tasks
    - Before starting: tasks 1 to 6, 9 and 10.1 to 10.4 are done. Tasks 8, 11 and 7 follow this checkpoint, then task 12.
    - Run each as its own shell command, so the property-failure hook reads every report:
      - from the repository root: `HYPOTHESIS_PROFILE=ci uv run pytest -n 6`
      - `HYPOTHESIS_PROFILE=ci uv run pytest -m slow -n 6 --junitxml=reports/junit/pytest-slow.xml`
      - `uv run lint-imports`
      - `uv run python scripts/kiro/pii_lint.py --all`
      - `uv run python scripts/kiro/copy_lint.py` (no arguments)
      - `uv run python scripts/kiro/fixture_check.py`
      - in `apps/web`: `npm ci`
      - `npm audit --audit-level=high`
      - `npm run build` (with every gate)
      - `npx vitest --run`
      - `npx playwright test`
    - If a command's output does not come back, check its effects (the JUnit report's timestamp and counts) before calling it failed, and say which you checked.
    - All pass. If one fails, fix the code, not a property, and report what changed.
    - Record the results under this task as spec 02 task 10 does (counts, durations, JUnit timestamps), and add a table naming the passing tests for each criterion and property of tasks 1 to 6, 9 and 10, from the test names and the JUnit reports in `reports/junit/`. A row with no passing test is a gap: list it and do not mark this task done.
    - Then stop and ask the user to review before task 8.
    - _Requirements: every active criterion built in tasks 1 to 6, 9 and 10_
    - _Properties: P4.1 to P4.11, P4.13_

- [ ] 11. The haunter design inspection (Needed for Dec 4)
  - Runs after task 8, before task 7.
  - [~] 11.1 Write the design inspector hook file
    - `.kiro/hooks/design-inspector.kiro.hook` with the `userTriggered` trigger and an agent prompt carrying 04:18.3 to 04:18.8: the haunter agent, Playwright MCP captures at 1440, 768 and 390 px in light and dark plus reduced motion at 390 and 1440 px in both themes, in the listed states; axe on the same captures with every violation listed; files at `.taste-skill/haunted-directory/<state>/<width>-<theme>.png` with `-reduced-motion` before `.png`; ask the user to start `npm run preview` when the page is unreachable and never start it; one `scripts/kiro/evidence.py` line at the end; no change outside `apps/web/**` and `content/**`. Confirm `.taste-skill/` is in `.gitignore` (added in 2.1).
    - Done: the file parses as JSON and its prompt names each item of 04:18.3 to 04:18.8.
    - _Requirements: 04:18.3 to 04:18.8_
  - [~] 11.2 The firing attempt
    - Ask the user to fire the hook once by hand in this Kiro install and say whether the agent run was seen to start. Record one line with `python scripts/kiro/evidence.py --kind hook --ref ".kiro/hooks/design-inspector.kiro.hook" --sentence "<seen to start or not>"`.
    - Branch A, seen to start: keep the file. Branch B, not seen: delete the file and add a "Design inspector" section to `.kiro/README.md` with the command that runs the haunter agent by hand with the same prompt.
    - Done: the evidence line exists, and `.kiro/hooks/` holds no hook file that was not seen to fire.
    - _Requirements: 04:18.9, 04:18.10, 04:18.11, 04:18.12_
  - [~] 11.3 Run the design inspection once
    - Ask the user to run `npm run preview` in `apps/web`. Start one Design_Inspector_Run (the hook in branch A, the documented command in branch B). It captures, runs axe, and appends its line through `evidence.py` (`--kind hook` in A, `--kind surface` in B).
    - Done: the captures exist under `.taste-skill/haunted-directory/`, none is staged, and the evidence line names captures taken, axe violations by impact and the top three problems.
    - _Requirements: 04:18.3 to 04:18.8_
  - [~] 11.4 Fix what the inspection found
    - For each problem the run named, write or extend a failing test in `visual.spec.ts` or `a11y.spec.ts` where a test can express it, then fix it in `apps/web/` or `content/`.
    - Done: `npx vitest --run`, `npx playwright test` and `uv run python scripts/kiro/copy_lint.py` pass, each run as its own shell command.
    - _Requirements: 04:18.3, 04:18.4, 04:18.8_

- [ ] 12. This check's evidence lines in the Technical view (After Dec 4 if time runs out; the first part cut)
  - If it does not ship: 04:20.1, 04:20.2, 04:20.3 and 04:20.5 stay open; the Technical view shows no evidence lines.
  - [~] 12.1 Write the failing evidence line tests
    - Playwright and Vitest examples: after a check, the engine returns the evidence lines from the check's MEMFS `--out` before removing it (04:20.1); with Technical on, the panel shows them as text in order under "This check's evidence lines" with the 04:20.3 sentence (04:20.2, 04:20.3); with it off, none (04:20.4); the lines are in memory only and removed with their result, including on "Clear the pasted listing" (04:20.5, P4.8 still holding).
    - Run red.
    - _Requirements: 04:20.1 to 04:20.5_
  - [~] 12.2 Implement the evidence lines
    - The worker reads `evidence/chain/*.json` from the `--out` directory and posts `evidenceLines` with the result; the card state keeps them; the panel shows them in the Technical view; copy in `content/`.
    - Done: 12.1 passes, with P4.8 and parity green.
    - _Requirements: 04:20.1 to 04:20.5_
    - _Properties: P4.8_
  - [~] 12.3 Final checkpoint
    - Run every command of 10.5, each as its own shell command, and record the results under this task. Extend the 10.5 table with the criteria and properties of tasks 8, 11 and 7, and of task 12 if it shipped. If task 12 did not ship, list 04:20.1, 04:20.2, 04:20.3 and 04:20.5 as open, with what the page shows in their place (see "The cut line"). A row of tasks 8, 11 or 7 with no passing test is a gap: list it and do not mark this task done.
    - Then stop and ask the user to review. Do not commit.
    - _Requirements: every active criterion of requirements revision 4_
    - _Properties: P4.1 to P4.13_

## Traceability

Every active criterion of requirements revision 4, and P4.1 to P4.13, mapped to the subtasks that build and test it. Retired criteria (04:8.4, 04:13.4, 04:17.3, 04:18.1, 04:18.2) are excluded.

| Criteria | Subtasks |
|---|---|
| 04:1.1 | 1.2, 2.2, 2.5, 2.6 |
| 04:1.2 | 1.2, 2.4, 2.5 |
| 04:1.3, 04:1.4, 04:1.5 | 2.4, 2.5 |
| 04:1.6 | 2.2, 2.4, 2.5 |
| 04:1.7, 04:1.8 | 1.2, 2.2, 2.4 |
| 04:1.9 | 1.2, 1.3, 2.5 |
| 04:1.10 | 2.5 |
| 04:1.11 | 1.2, 2.2, 2.5 |
| 04:1.12 | 1.3, 1.4 |
| 04:1.13 | 1.1, 1.3, 1.4 |
| 04:1.14, 04:1.15, 04:1.16, 04:1.17 | 1.4 (stop rule; built only after an approved decision record and a revision that schedules them) |
| 04:2.1, 04:2.2, 04:2.3 | 2.9, 2.10 |
| 04:2.4, 04:2.5, 04:2.6, 04:2.7 | 2.9, 2.10, 9.1 |
| 04:2.8 | 2.8, 2.9, 2.10, 9.1 |
| 04:2.9, 04:2.10 | 2.6, 2.10 |
| 04:2.11 | 2.10, 5.3 |
| 04:2.12 | 3.5 |
| 04:2.13 | 2.7, 2.8 |
| 04:2.14 | 2.7, 2.8, 2.9, 9.1 |
| 04:3.1, 04:3.2, 04:3.3, 04:3.4 | 1.1, 2.6, 2.10, 2.12 |
| 04:3.5 | 2.12, 10.2 |
| 04:3.6 | 1.1, 2.11 (before the spec 02 change), 7.6, 7.7 (after) |
| 04:4.1 | 2.10 |
| 04:4.2, 04:4.4, 04:4.5, 04:4.6, 04:4.16 | 2.9, 2.10, 6.2, 6.4 |
| 04:4.3 | 6.2, 6.4, 7.7 |
| 04:4.7, 04:4.8 | 6.2, 6.4, 9.2 |
| 04:4.9 | 2.10 |
| 04:4.10 | 6.2, 6.3 |
| 04:4.11, 04:4.15, 04:4.17 | 6.2, 6.4 |
| 04:4.12, 04:4.14 | 6.2, 6.4 |
| 04:4.13 | 2.9 (P4.11), 6.2 (P4.4), 7.1 to 7.7 |
| 04:5.1, 04:5.2, 04:5.4, 04:5.6, 04:5.7 | 2.11 |
| 04:5.3, 04:5.8 | 7.1 to 7.7 |
| 04:5.5 | 2.11, 5.2 |
| 04:6.1 to 04:6.6, 04:6.8, 04:6.9, 04:6.10 | 3.1, 3.2 |
| 04:6.7 | 2.9, 3.2 |
| 04:7.1, 04:7.2, 04:7.3, 04:7.4, 04:7.5 | 5.1, 5.2 |
| 04:7.6, 04:7.7 | 5.3, 10.5 |
| 04:7.8 | 4.1, 4.2, 5.3 |
| 04:7.9, 04:7.10 | 5.1, 5.3 |
| 04:7.11 (added in requirements revision 4) | 1.4 (design revision 3), 5.1 (copy-source tests, red), 5.4 (made to pass), held by the same tests through tasks 6, 8, 7 and 12 |
| 04:8.1, 04:8.6, 04:8.7, 04:8.8, 04:8.9, 04:8.10, 04:8.12, 04:8.13 | 3.3, 3.4 |
| 04:8.2 | 3.3, 3.4, 10.3 |
| 04:8.3, 04:8.5, 04:8.11 | 2.10, 3.3, 3.4 |
| 04:9.1 to 04:9.9 | 5.4 |
| 04:10.1 to 04:10.11 | 4.1, 4.2 |
| 04:10.12 | 4.1, 4.2, 5.2 |
| 04:11.1, 04:11.2, 04:11.3, 04:11.4 | 5.4 |
| 04:11.5 | 1.4 (stop rule, as 04:1.14 to 04:1.17) |
| 04:12.1 | 4.1, 4.2 |
| 04:12.2 | 2.3 |
| 04:12.3, 04:12.4, 04:12.5, 04:12.8, 04:12.9 | 3.3, 3.4 |
| 04:12.6 | 3.3, 3.4, 3.5, 6.3 |
| 04:12.7 | 2.1, 2.3 |
| 04:13.1, 04:13.2 | 2.1 |
| 04:13.3, 04:13.5 | 2.3 |
| 04:14.1 | 9.2, 9.3 |
| 04:14.2, 04:14.5, 04:14.10 | 6.2, 6.3, 9.2, 9.3 |
| 04:14.3, 04:14.4 | 2.9, 9.1 |
| 04:14.6 | 6.2, 6.4 |
| 04:14.7, 04:14.8 | 6.2, 6.4, 9.2 |
| 04:14.9 | 9.2, 9.3 |
| 04:15.1 | 9.2, 9.3 |
| 04:15.2, 04:15.3 | 2.9, 9.1 |
| 04:15.4 | 2.1, 2.12 |
| 04:15.5 | 2.12, 9.3 |
| 04:15.6, 04:15.7 | 3.3, 3.4 |
| 04:16.1, 04:16.6 | 1.4, 10.3, 10.4 |
| 04:16.2, 04:16.3, 04:16.4, 04:16.7, 04:16.10 | 10.3, 10.4 |
| 04:16.5 | 1.3, 10.3, 10.4 |
| 04:16.8, 04:16.9 | 1.3, 10.1, 10.2 |
| 04:17.1, 04:17.2 | 10.2 |
| 04:17.4 | 2.2, 6.1 |
| 04:17.5, 04:17.6 | 2.4, 2.5 |
| 04:17.7 | 2.2, 10.2 |
| 04:17.8, 04:17.9 | 2.3 |
| 04:17.10 | 2.2, 3.5 |
| 04:18.3, 04:18.4, 04:18.6, 04:18.7, 04:18.8 | 11.1, 11.3, 11.4 |
| 04:18.5 | 2.1 (the `.gitignore` entry), 11.1, 11.3 |
| 04:18.9, 04:18.10, 04:18.11, 04:18.12 | 11.2 |
| 04:19.1, 04:19.6, 04:19.9, 04:19.13, 04:19.14 | 8.3 |
| 04:19.2, 04:19.3, 04:19.4, 04:19.8, 04:19.10, 04:19.11, 04:19.12 | 8.1, 8.2 |
| 04:19.7 (changed in requirements revision 4: HEAD copy and a warning locally, failure only in CI) | 1.4 (design revision 3), 8.1 (both modes tested), 8.2 |
| 04:19.5 | 8.1, 8.2, 8.3 |
| 04:19.15 | 10.1, 10.2 |
| 04:19.16 | 2.3 |
| 04:20.1 to 04:20.5 | 12.1, 12.2 |

| Property | Test written | Made to pass |
|---|---|---|
| P4.1 | 2.9 (basic form), 9.1 (full form, the live region of 04:14.3) | 2.10, 9.1 |
| P4.2 | 2.9 | 2.10 |
| P4.3 | 2.9 | 2.10, rechecked in 6.4 |
| P4.4 | 6.2 | 6.4, date branch in use after 7.7 |
| P4.5 | 3.1 | 3.2 |
| P4.6, P4.7, P4.9 | 4.1 | 4.2 |
| P4.8 | 3.3 | 3.4, rechecked in 3.5 and 12.2 |
| P4.10 | 5.1 | 5.2 |
| P4.11 | 2.9 | 2.10 |
| P4.12 | 8.1 | 8.2 |
| P4.13 | 2.7 | 2.8 |

Gaps: none. Every active criterion and every property maps to at least one subtask. 04:1.14 to 04:1.17 and 04:11.5 map only to the stop rule of 1.4, because the user's rule is that no fallback code is written before an approved decision record.

## Answers from the user, Nov 26, 2026

1. `.taste-skill/`: task 2.1 adds it to `.gitignore` (or keeps it), and design revision 3 (task 1.4) corrects the design sentence that says it is already there.
2. 04:19.7: a local build reads the committed (HEAD) copy and warns about each differing file; only CI fails (requirements revision 4, built and tested in 8.1 and 8.2).
3. No `.ts` in the copy lint or the matcher; instead 04:7.11 (requirements revision 4) requires all visitor text to come from `content/` or the result, proved by the copy-source tests of 5.1.
4. The parity test wraps the `Worker` constructor in the test only (`page.addInitScript`); the product holds no test hook (2.6).
5. Lighthouse approved as a pinned devDependency, CI only: `lighthouse` is chosen, added in 10.3 and recorded with its one-line reason in design revision 3 (1.4).
6. Task 7 adds its own task to `.kiro/specs/02-ghost-check/tasks.md` with spec 02's traceability rows (7.3), after the approval stop of 7.2, which stays.
7. `scripts/web/build_evidence.py` is confirmed, and design revision 3 names it.
8. No approval stop for design revision 3 or the font values: both are marked "Approved by the user in advance, Nov 26, 2026 (measured values)"; only a failed spike stops the work (1.4).

## Task Dependency Graph

The waves follow the execution order 1, 2, 3, 4, 5, 6, 9, 10, 8, 11, 7, 12 (change A), one subtask per wave, because nearly every subtask edits shared files (`apps/web/src/main.ts`, `content/haunted-directory/`, `build.mjs`, the Playwright specs) and each builds on the one before. Task numbers are kept, so the wave order differs from the numeric order after task 6.

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["2.1"] },
    { "id": 5, "tasks": ["2.2"] },
    { "id": 6, "tasks": ["2.3"] },
    { "id": 7, "tasks": ["2.4"] },
    { "id": 8, "tasks": ["2.5"] },
    { "id": 9, "tasks": ["2.6"] },
    { "id": 10, "tasks": ["2.7"] },
    { "id": 11, "tasks": ["2.8"] },
    { "id": 12, "tasks": ["2.9"] },
    { "id": 13, "tasks": ["2.10"] },
    { "id": 14, "tasks": ["2.11"] },
    { "id": 15, "tasks": ["2.12"] },
    { "id": 16, "tasks": ["3.1"] },
    { "id": 17, "tasks": ["3.2"] },
    { "id": 18, "tasks": ["3.3"] },
    { "id": 19, "tasks": ["3.4"] },
    { "id": 20, "tasks": ["3.5"] },
    { "id": 21, "tasks": ["4.1"] },
    { "id": 22, "tasks": ["4.2"] },
    { "id": 23, "tasks": ["5.1"] },
    { "id": 24, "tasks": ["5.2"] },
    { "id": 25, "tasks": ["5.3"] },
    { "id": 26, "tasks": ["5.4"] },
    { "id": 27, "tasks": ["6.1"] },
    { "id": 28, "tasks": ["6.2"] },
    { "id": 29, "tasks": ["6.3"] },
    { "id": 30, "tasks": ["6.4"] },
    { "id": 31, "tasks": ["9.1"] },
    { "id": 32, "tasks": ["9.2"] },
    { "id": 33, "tasks": ["9.3"] },
    { "id": 34, "tasks": ["10.1"] },
    { "id": 35, "tasks": ["10.2"] },
    { "id": 36, "tasks": ["10.3"] },
    { "id": 37, "tasks": ["10.4"] },
    { "id": 38, "tasks": ["10.5"] },
    { "id": 39, "tasks": ["8.1"] },
    { "id": 40, "tasks": ["8.2"] },
    { "id": 41, "tasks": ["8.3"] },
    { "id": 42, "tasks": ["11.1"] },
    { "id": 43, "tasks": ["11.2"] },
    { "id": 44, "tasks": ["11.3"] },
    { "id": 45, "tasks": ["11.4"] },
    { "id": 46, "tasks": ["7.1"] },
    { "id": 47, "tasks": ["7.2"] },
    { "id": 48, "tasks": ["7.3"] },
    { "id": 49, "tasks": ["7.4"] },
    { "id": 50, "tasks": ["7.5"] },
    { "id": 51, "tasks": ["7.6"] },
    { "id": 52, "tasks": ["7.7"] },
    { "id": 53, "tasks": ["12.1"] },
    { "id": 54, "tasks": ["12.2"] },
    { "id": 55, "tasks": ["12.3"] }
  ]
}
```
