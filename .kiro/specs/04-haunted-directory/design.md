# Design Document

Spec 04, haunted-directory. Design for requirements revision 3.

## Revision history

| Revision | Date | Change | Status |
|---|---|---|---|
| 1 | Nov 26, 2026 | First draft, for requirements revision 2 | Superseded by revision 2 |
| 2 | Nov 26, 2026 | For requirements revision 3: the six open questions of revision 1 closed. Evidence hashes of built files, found from the `version=` segment and the matching `source_versions` entry of the real `ghost-deactivated` result, shown with the source file's SHA-256 (P4.1 changed, P4.13 added). The repository URL is one value in `apps/web/build.config.json`, and the deploy fails without it. The engine payload budget is 15 MB, the `ssl` shim first, a decision record with the measured number second. Source Sans 3 replaces Inter, with its licence file, tabular figures confirmed and SHA-256 recorded before vendoring. Paste stays unavailable under the fallback, and the zoom check stays at 1280 px | Approved Nov 26, 2026 by the user |

Numbering rule, as in the requirements: a property number is never reused. Properties are numbered `P4.<n>` and each ends with a `Validates:` line citing `04:<req>.<criterion>`, per `testing.md`.

## Overview

The Haunted Directory is one static web page under `apps/web/`, built to static files and hosted on GitHub Pages. It shows the six synthetic demo listings of spec 02 as directory cards and runs the real spec 02 check on each of them in the visitor's browser, through Pyodide (Python compiled to WebAssembly) in replay mode. No server, no account, no network traffic other than loading the page's own static files, fonts and Pyodide.

The design has three loads to carry:

1. Run `unghost.cli.main.main` unchanged under Pyodide, on the replay check path only, with every file served from the page's own origin.
2. Show each verdict and its cited reasons as a directory card that looks like what the records say, with the signature fade when the visitor checks the directory.
3. Prove, in CI, that the page and the command line agree byte for byte on every demo listing, and that the page is accessible, private and offline.

Two facts shape the whole design and are measured before any UI code is written:

- Whether the replay check runs through `main` under Pyodide with a small set of import shims. The first task is a spike that answers this. If it fails, a decision record switches the page to a build-time fallback (04:1.14 to 04:1.17).
- The engine payload size and the check timing. The engine payload budget is 15 MB (04:16.5); if the spike measures more, the `ssl` shim is tried first (04:1.12) and only a decision record with the measured number raises the budget (04:16.8, 04:16.9). The other budgets of requirement 16 are placeholders in this revision, with the revision 1 proposals as starting values, and the design gets a revision after the spike that replaces each with the measured number.

## Architecture

### The pieces

```mermaid
flowchart TD
  subgraph page[Main thread, apps/web]
    UI[Page controller and state machine]
    CARDS[Listing cards and reason panels]
    GUIDE[Ghost guide]
    PASTE[Paste reader]
    REPORT[Report builder]
    BUILD[Build panel, stitched strip]
  end
  subgraph worker[Web worker]
    ENG[Check engine: Pyodide + unghost wheel]
  end
  STATIC[(Own origin static files: HTML, CSS, JS, font, Pyodide, wheels, replay set, build data)]
  UI -->|listing + args| ENG
  ENG -->|CheckResult JSON| UI
  UI --> CARDS
  UI --> GUIDE
  PASTE --> UI
  CARDS --> REPORT
  STATIC --> UI
  STATIC --> ENG
```

- The main thread owns the DOM, the page state machine, and every control. It never blocks on a check.
- The check engine runs in a Web worker (04:1.10) so the page keeps responding while Pyodide loads and while a check runs. The main thread and the worker speak by `postMessage` with a small typed message protocol.
- Everything is served from the own origin (04:12.9, 04:17.4): the font, the Pyodide runtime and packages, the wheels, and the replay set are vendored into the build at a pinned version with a recorded SHA-256.

### Dependencies, kept to the floor

Per `security.md`, each dependency earns one line. The page ships zero runtime npm dependencies: the UI is plain TypeScript compiled to one script, with no framework.

Build and test tools (devDependencies, pinned in `apps/web/package-lock.json`):

| Tool | Why one line |
|---|---|
| `typescript` | Type checking and compilation of the page source. |
| `esbuild` | Bundles and minifies the TypeScript to one script and the worker to another; one binary, no plugin tree, reproducible output. |
| `vitest` | The TypeScript test runner `testing.md` names; runs the fast-check properties with `--run`. |
| `fast-check` | The property testing library `testing.md` names for TypeScript. |
| `@playwright/test` | Drives the built page in headless Chromium for the parity test (requirement 3) and the state captures; the browser the axe check needs. |
| `@axe-core/playwright` | Runs the axe check on every page state in both themes (04:15.1). |

Vendored at build time, not from npm, each pinned with a recorded SHA-256:

| Vendored | Source | Why |
|---|---|---|
| Pyodide 0.27.x runtime, standard library and the packages it installs | the pinned Pyodide release, unpacked into `apps/web/vendor/pyodide/` | runs the `unghost` wheel in the browser (04:1.7). Python 3.12.7 in 0.27.x satisfies `requires-python >=3.12,<3.13`. |
| The `unghost` wheel | built from `services/pipeline` by the build script | the check code itself, unchanged (04:1.1, 04:17.10). |
| `rfc8785`, `defusedxml` wheels | pure Python wheels, pinned with SHA-256 | imported on the replay check path (see the import graph); not Pyodide packages. |
| One variable font file, Source Sans 3 upright (SIL Open Font License 1.1), `.woff2`, subset to Latin if that helps the first-screen budget, with its licence file `OFL.txt` shipped beside it | the upstream Source Sans 3 release, self-hosted | a humanist sans with tabular figures (design-system.md, "Type"); one file, `font-display: swap`. |

The font is Source Sans 3, a humanist sans, variable, self-hosted, as design-system.md ("Type") asks. Before it is vendored, the build task:

1. confirms that the variable file carries tabular figures, the `tnum` OpenType feature, by reading its GSUB feature list, and stops if it does not (if `fontTools` does the reading and subsetting, it is a pinned development dependency of the build task with its one-line reason, and nothing from it ships);
2. records the licence file, `OFL.txt` from the same release, which ships beside the font in the build output, as the licence requires;
3. subsets the file to Latin (keeping the `tnum` feature and the variable axis) if the subset is smaller and the first-screen budget of 04:16.1 needs it, and confirms `tnum` again on the subset;
4. records the SHA-256 of the shipped font file and of `OFL.txt` in this design, in the revision that follows the build task, and in `build-info.json`; the build fails if either file's SHA-256 differs from the recorded value.

The page sets `font-variant-numeric: tabular-nums` on scores, counts, dates and hashes. The one `.woff2` counts against the first-screen budget.

### The build

A build script (Node, run from `apps/web`) produces the static site in a reproducible order:

1. Build the `unghost` wheel from `services/pipeline` with `uv build --wheel`, read its bytes, record its SHA-256. The wheel ships unchanged, with `SafeTransport` present in it (04:17.10).
2. Copy the replay set from `fixtures/check-demo/` into `apps/web/public/replay/`, unchanged and under the same file names: the replay manifest `replay-synthetic.json`, the recorded replies it names, `taxonomy-classes-synthetic.csv` and `deactivation-synthetic.zip`. Record the name and SHA-256 of each file in `replay-hashes.json` (04:1.6 compares against these, and 04:2.13 classifies evidence hashes with them). The names must not change: `unghost.cli.main` writes the Deactivation File's source URL as `file:` plus the base name of the `--deactivation-file` path, so a renamed copy would change the result bytes and break parity.
3. Run a Python extractor (see "Build panel") that reads `.kiro/EVIDENCE.md` and the spec revision tables at the build commit and writes one static JSON of counts and the last ten evidence rows, after the `pii_lint` gate (04:19.8, 04:19.11, 04:19.12).
4. Compile the TypeScript page and worker with esbuild, inline nothing into `<script>` (04:13.5), and write the font, the Pyodide vendor tree, the wheels and the replay set into the output.
5. Write a `build-info.json`: the full 40-character commit hash, the Pyodide version, the `unghost` wheel SHA-256, the font and `OFL.txt` SHA-256, the repository URL from the build config or `null`, the engine payload budget in force, and the measured sizes and timings for the CI job summary (04:16.7).

### The build config

`apps/web/build.config.json` is the one build config (glossary, requirements revision 3). It holds:

```jsonc
{
  "repositoryUrl": null,            // 04:19.16: unset until the repository is published; no URL is invented
  "enginePayloadBudgetBytes": 15000000,  // 04:16.5: 15 MB unless a decision record of 04:16.8 raises it
  "enginePayloadDecision": null      // path of that decision record under docs/decisions/, or null
}
```

- `repositoryUrl` is the only repository URL under `apps/web/` (04:19.16); a build scan fails on any other. Local builds may leave it `null`, and the Build_Panel then shows paths as text (04:19.14).
- The deploy job compares it with `$GITHUB_SERVER_URL/$GITHUB_REPOSITORY` before building and fails, deploying nothing, if it is `null` or differs (04:19.15). The repository that holds the code is the one GitHub Pages deploys from.
- The budget gate fails when `enginePayloadBudgetBytes` is above 15 MB and `enginePayloadDecision` is `null`, names a file that does not exist, or the `ssl` shim is not in place (04:16.9). 15 MB is taken as 15,000,000 bytes.

## How `unghost.check` loads in Pyodide

### The replay check path import graph

Traced from `unghost.cli.main` through the modules that run when `--replay` is given and a listing is checked. The entry point imports at module load: `unghost.check.coordinator`, `unghost.check.replay`, `unghost.check.run_kind`, `unghost.check.taxonomy`, `unghost.common.clock`, `unghost.common.hashing`, `unghost.common.storage`. `SafeTransport` is imported inside `main` on the live path only (line 134), so replay never imports or constructs it.

First-party modules loaded on the replay path (from the wheel):

```
unghost.cli.main
unghost.check.coordinator, replay, run_kind, taxonomy, resolve, score, signals, listing, names, address, nppes, deactivation
unghost.common.clock, hashing, storage, jsonlog, retry, http_safe
unghost.puf.archive, workbook, fetch, config, normalize, parse
unghost.evidence.writer, chain
```

`unghost.check.nppes` imports `unghost.puf.fetch` for `TRANSIENT_ERRORS`, which imports `unghost.puf.archive`, `unghost.puf.workbook`, `unghost.puf.config` and `unghost.common.http_safe`. `unghost.check.deactivation` imports `unghost.puf.archive` and `unghost.puf.workbook`. `unghost.puf.normalize` is imported by `unghost.check.listing` for `STATE_CODES`, and it imports `unghost.puf.parse`. None of this reaches `unghost.puf.table` (which imports `pyarrow`) or `unghost.puf.coordinator`, so `pyarrow` is not on the path. `boto3` and `botocore` are imported only inside `S3BlobStore` methods, which replay never calls, so they are not needed either (04:1.8).

Standard library modules used on the path, all present in Pyodide: `argparse`, `json`, `sys`, `pathlib`, `csv`, `io`, `re`, `hashlib`, `bisect`, `stat`, `os`, `zipfile`, `struct`, `posixpath`, `unicodedata`, `uuid`, `importlib.resources`, `weakref`, `threading`, `time`, `ipaddress`, `socket`, `ssl`, `datetime`, `collections`, `dataclasses`, `email.utils`, `urllib.parse`, `math`, `random`, `typing`.

Third-party packages imported at module level on the path:

| Package | How it is imported | Load plan |
|---|---|---|
| `openpyxl` (with `et_xmlfile`) | `unghost.check.deactivation` and `unghost.puf.parse` import `from openpyxl import load_workbook` at module level | a Pyodide package; `load_package("openpyxl")` pulls `et_xmlfile` as its dependency. |
| `defusedxml` | `unghost.puf.workbook` imports `from defusedxml import ElementTree` | pure Python wheel, vendored, installed by micropip with `deps=False`. |
| `rfc8785` | `unghost.common.hashing` imports `rfc8785` | pure Python wheel, vendored, installed by micropip with `deps=False`. |
| `urllib3` | `unghost.common.http_safe` imports `urllib3` at module level | a Pyodide package, `load_package("urllib3")` (04:1.11). |
| `ssl` | `unghost.common.http_safe` imports `ssl` at module level | an optional Pyodide package; `load_package("ssl")` brings OpenSSL (04:1.11). It is imported and never used on the replay path, because `SafeTransport` is never constructed. |

`unghost.common.http_safe` is imported for `FetchResult`, `Hop` and `Limits` (dataclasses) by `check/nppes.py`, `check/replay.py` and `puf/fetch.py`. Its module body imports `socket`, `ssl` and `urllib3`, so they must be importable even though nothing on the replay path connects. `socket` imports under Pyodide but cannot connect; it is never called on the replay path.

### Installing the wheel

The worker:

1. `loadPyodide()` from the vendored runtime.
2. `await pyodide.loadPackage(["openpyxl", "ssl", "urllib3"])` from the vendored Pyodide package tree. `openpyxl` brings `et_xmlfile`.
3. `micropip.install([...], deps=False)` for the vendored `rfc8785` and `defusedxml` wheels and the `unghost` wheel, with `deps=False` so micropip does not try to resolve the wheel's metadata dependencies (`boto3`, `pyarrow`, and the rest), which are not on the path and are not shipped. Each wheel is fetched from the own origin by file URL.
4. Apply the import shims (below) before the first check.

### Import and file-system shims

Listed by module and function name, each marked for the spike to confirm. The spike applies each shim only if the bare import or call fails under Pyodide; a shim that proves unnecessary is removed and recorded in the design revision after the spike.

| Shim | Module and function | Reason | Status |
|---|---|---|---|
| `os.link` | `os.link`, used by `unghost.common.storage.LocalBlobStore.put_if_absent` for an atomic hard link from a temporary file | Emscripten's in-memory file system (MEMFS) may not implement hard links. If `os.link` is missing or raises, replace it with a function that renames the temporary file into place (`os.replace`), which is atomic enough in a single-threaded worker and keeps the write-once contract because `put_if_absent` first checks the target does not exist. | to be confirmed by the spike |
| `ssl` package size | replace the `ssl` Pyodide package with a stub module exposing the names `http_safe` reads at import (`SSLError`, `SSLCertVerificationError`, `create_default_context`, `CERT_REQUIRED`) | only if the measured engine payload with real `ssl` is over 15 MB (04:1.12), and always before the budget can be raised (04:16.8). The stub is never called on the replay path, so it only needs to import. | to be confirmed by the spike |

No other shim is expected. `threading.Lock` works in Pyodide (locks exist; threads cannot start, and the check starts none). `time.sleep` is reached only by `SystemClock.sleep` (never used in replay) and by the Windows `os.replace` retry in `put_if_match` (not reached when `os.link` succeeds or is shimmed to rename). `importlib.resources.files` reads data files packaged in the wheel (`check/data/*.csv`), which ship inside the wheel.

### Calling `main`

The worker runs each check exactly as a demo command does (04:1.2, 04:1.3):

- Build `argv` as a list of strings: `["check", "--listing", "<memfs path>", "--replay", "<memfs replay dir>", "--out", "<fresh memfs dir>", "--json"]`, with `--deactivation-file <memfs path>` added exactly when the listing's demo command has it (04:1.3) or for any pasted listing (04:1.4).
- Place the replay set in MEMFS once, at a fixed directory, from the vendored files. Place the listing JSON at a MEMFS path. The deactivation file is the vendored `deactivation-synthetic.zip`.
- Each check gets a fresh, empty MEMFS directory as `--out` (04:1.5). After the result is read, the worker removes that directory, so nothing from one check reaches another.
- Capture `sys.stdout` for the one JSON line `main` prints with `--json`, and `sys.stderr` for the log lines and any CLI message. `main` returns an `int` exit code; it does not call `sys.exit`, so the return value is read directly. A non-zero code, or a raised exception crossing the worker boundary, is reported to the main thread as a check error (04:8.7).
- The worker parses the captured stdout as JSON into a `CheckResult` and posts it to the main thread. The page computes no label, score or reason (04:2.3).

### SHA-256 gate on start

When the worker becomes ready, before the first check, it compares the SHA-256 of every replay set file in MEMFS against the value the replay manifest records (`requests[].sha256`, `classes.sha256`) and against the SHA-256 the build recorded for the same file in `fixtures/check-demo/` (04:1.6). Any mismatch puts the engine in `failed` with the file named.

### The in-memory evidence chain

Each check runs the spec 02 Check_Coordinator, which appends evidence lines and publishes an anchor into the `--out` MEMFS directory (seen in the probe: `evidence/chain/*.json`, `evidence/head.json`, `evidence/anchors/*.json`). The page reads those lines for the Technical view (requirement 20), then discards the directory. They are never the product evidence chain.

## The spike

The spike is the first task of spec 04 (04:1.13). It is a throwaway page plus a measurement script, not the product.

What it runs:

- Load Pyodide 0.27.x in a worker, load `openpyxl`, `ssl`, `urllib3`, install the three wheels with `deps=False`.
- Apply the `os.link` shim only if a bare `put_if_absent` fails.
- Place the replay set in MEMFS and run all six demo commands through `unghost.cli.main.main` with `--json`, plus one candidate pick.
- Compare each result's canonical JSON against a fresh `uv run unghost check` of the same command (the parity oracle).

What it measures:

- The engine payload transferred with compression (gzip or brotli as GitHub Pages serves): the Pyodide runtime, the standard library, each loaded package, each wheel, the replay set.
- The time from worker start to engine `ready`.
- The time of each demo check once ready, in CI headless Chromium with no throttling.

Pass rule: every demo result and the candidate pick match the command line byte for byte in canonical JSON, with the shims in place. If that holds, the spike passes and the design revision records the measured payload and timings and sets the budgets of requirement 16 from them.

Fail rule and the build-time fallback (04:1.14 to 04:1.17): if the replay check cannot run through `main` under Pyodide even with the shims, a decision record in `docs/decisions/` records that result, and the build switches to the fallback:

- The build runs the real CLI at build time on every command the page shows (the six demo checks and each candidate pick of requirement 5) and ships the canonical JSON results as static files in place of the Check_Engine.
- Every result the page shows is labeled "Computed at build time by the same engine" (04:1.15), and no text or control claims a check runs in the browser.
- The paste controls of 04:6.1 are shown as unavailable with the exact sentence of 04:1.16.
- The parity test compares each shipped result with a fresh run of the same command, byte for byte in canonical JSON (04:1.17).
- The stitched strip replaces its fourth item with the build-time wording and shows no Pyodide version (04:11.5).

### Budgets

Three budgets are placeholders until the spike and are set from its measurement in the design revision that follows it; their revision 1 proposals are the ceilings the build fails against until replaced. The engine payload budget is fixed at 15 MB by requirements revision 3 and changes only by the steps below.

| Budget | Criterion | Value |
|---|---|---|
| First screen, compressed, excluding the engine payload | 04:16.1 | 200 KB, to be replaced by the measurement |
| Engine payload, compressed | 04:16.5, 04:16.8, 04:16.9 | 15 MB (15,000,000 bytes), raised only by a decision record |
| Per demo check, CI headless Chromium, no throttling | 04:16.6 | 3 seconds, to be replaced by the measurement |
| Engine load timeout before `failed` | 04:8.6 | 60 seconds, to be replaced by the measurement |

If the engine payload is over 15 MB:

1. The spike measures the payload with `ssl` loaded as a Pyodide package. If it is over 15 MB, the `ssl` stub of "Import and file-system shims" replaces the package, the parity check of the spike runs again with the stub in place, and the payload is measured again (04:1.12).
2. If it is still over 15 MB, a decision record in `docs/decisions/` records the measured payload in bytes, the date and build commit of the measurement, and the new budget; `build.config.json` gets the new budget and the record's path (04:16.8). The budget gate refuses a budget above 15 MB without that record or without the stub (04:16.9).
3. Either way the first screen never waits for the engine and the loading state shows progress: the tests of 04:16.3 and 04:16.4 and the progress sentence test of 04:8.2 run on every build under the budget in force (04:16.10).

LCP within 2.5 seconds and Lighthouse performance 90 stay fixed (04:16.2). The first screen never waits for the engine (04:16.3, 04:16.4): the first engine payload request starts only after the first screen has rendered.

## Components and interfaces

### Page state machine

The page state is held on the main thread. The engine state (`loading`, `ready`, `checking`, `failed`) is separate and arrives from the worker. The page states of 04:8.1 and their transitions:

```mermaid
stateDiagram-v2
  [*] --> engine_loading
  engine_loading --> not_checked: engine ready
  engine_loading --> checks_queued: Check the directory (while loading)
  engine_loading --> engine_failed: load fails / SHA mismatch / timeout
  not_checked --> checking: Check the directory (engine ready)
  checks_queued --> checking: engine becomes ready
  checks_queued --> engine_failed: engine fails while queued
  checking --> verdicts: each verdict lands
  engine_failed --> checks_queued: Try again, if checks were queued
  engine_failed --> not_checked: Try again, no checks queued
```

- "Check the directory" is usable while the engine loads (04:8.9, 04:8.12). Activating it while `loading` queues the six checks and shows the "checks queued" state with the loading progress sentence; the checks start in demo order when the engine becomes `ready` (04:8.11, 04:8.12).
- If the engine fails while checks are queued, the six cards stay at "Not checked yet", the failed state shows, and "Try loading the checker again" reruns the queued checks when the engine reaches `ready` (04:8.13).
- The verdict states (`GHOST`, `GHOST` with a tombstone, `LIKELY_GHOST`, `RECORDS_MATCH`, `UNKNOWN` with candidates, `UNKNOWN` for an unrecorded request) are per card, not page-wide; the page shows "Checked {n} of 6 listings" as each completes (04:8.11).
- The paste states (`invalid paste`, `paste refused`) belong to the pasted card.
- No page state shows a blank region taller than one viewport (04:8.8).

### Listing card and the signature moment

A `ListingCard` renders one listing and, once checked, its verdict. Its states are exactly those of design-system.md ("Listing card states"), minus Verified, which never occurs here because no call outcome exists (04:4.10):

- unchecked: opaque, still, ordinary directory card, "Not checked yet" in place of a verdict (04:4.15, 04:8.3).
- records match: opaque, still, no accent, label "Records match" (04:4.5).
- ghost: translucent, drifts, label, score, the reason that fired (04:4.2).
- ghost with a deactivated NPI: a tombstone carrying the epitaph (04:4.3).
- likely ghost: less translucent than a ghost, label, score, every fired reason (04:4.4).
- unknown: the unknown state, one plain sentence from the result (04:4.6), with candidates when the resolution is `ambiguous` (requirement 5).

The signature moment (04:4.11, 04:4.16, 04:4.17): cards start solid. When the visitor activates "Check the directory", each verdict lands in demo order, and a ghost card fades with the signature move (400 ms, `--ease-in-out`, opacity plus a 2 px blur), one card at a time in the order verdicts land. Under `prefers-reduced-motion`, the card shows the end state of its label at once, with the same label, score, reasons and epitaph (04:4.17, 04:14.6). Every state carries its label as a word, so translucency, drift, tombstone shape and color never carry a verdict alone (04:4.7). Translucency and drift apply to the card surface only; text stays at its full contrast (04:4.8, 04:14.7).

The epitaph is built only from fixed words and the cited reason's `deactivated_on` value, parsing no `detail` and reading no Deactivation File row (04:4.14):

- before the spec 02 change, when `npi_deactivated` carries no `deactivated_on`: "Deactivated, per the CMS Deactivation File. Still listed." (04:4.12).
- after it, with a `deactivated_on` value: "Deactivated {date}, per the CMS Deactivation File. Still listed.", with {date} in the UI date form, so "Deactivated Mar 14, 2025, per the CMS Deactivation File. Still listed." for `ghost-deactivated` (04:4.13).

### Reason panel

The `ReasonPanel` opens from a card's "Show the reasons" control (04:4.9). It lists every reason in the result's order, ten per spec 02 result (04:2.4), each with:

- a plain name for the `signal` from `content/` (04:2.5, 04:2.11), the status in words ("Found", "Clear", "Not checked", "Does not apply"), the points, and the `detail` sentence verbatim.
- the public source in plain words with the technical name second (04:2.6), from `content/`.
- for a reason that cites a record, the date of the cited source version in the UI date form; for a reason that cites none, the plain reason from `detail` (04:2.7).
- for each `source_record_ref` entry, the evidence hash: the full 64 hex characters available to assistive technology and to copy, with its origin by the case `classifyRef` finds (04:2.8, 04:2.13): the replay set file's name, "the listing as shown", or "built in your browser from {file}" with the full SHA-256 of the source file beside it; or, for an entry that fits no case, the sentence "This page cannot name the file this hash came from." and no file name (04:2.14).
- every note, including the replay note (04:2.10).

The Technical view adds each reason's `signal`, `status` and `source` values, the `source_record_ref` keys, and the result's `versions` and `source_versions` (04:2.12), and this check's evidence lines (requirement 20).

### Where an evidence hash comes from

`classifyRef(ref, result, replayHashes)` is a pure function. It reads only the reference's `key` and `sha256`, the result's `check_id` and `source_versions`, and `replay-hashes.json` (name to SHA-256 of each replay set file, written by the build). It reads no `detail`, no `locator` and no file. It tries three cases in order (04:2.13):

1. Replay set file: `ref.sha256` equals the SHA-256 of a replay set file. Origin: that file's name.
2. Stored listing: `ref.key` equals `checks/{result.check_id}/listing.json`. Origin: "the listing as shown".
3. Built file: `ref.key` matches `^sources/nppes/deactivation/version=([0-9a-f]{64})/index\.json$`, `result.source_versions` holds an entry with `sha256` equal to the captured {sha} and `url` equal to `file:{file}`, and `replayHashes[{file}]` equals {sha}. Origin: "built in your browser from {file}", with {sha} shown as the source file's SHA-256.

Anything else is `unnamed` (04:2.14). Each case needs every one of its conditions: a `version=` segment with no matching `source_versions` entry, an entry whose `url` is not a `file:` name of the replay set, or a replay set file whose recorded hash differs from the segment, all give `unnamed`.

The rule was fitted to the real result of the `ghost-deactivated` demo command, run with `--json` on Nov 26, 2026:

| Reason | `key` | `sha256` | Case |
|---|---|---|---|
| `npi_deactivated`, `no_such_provider` | `sources/nppes/deactivation/version=f0b2f19d30e3f091eb343831d8307bedc0ce518cb5b095b0b0851f04b344ccd1/index.json` | `b2ac22a6c41a193a2f7e90fd0292ed604773f891f414152dcef2c7b9be4cfd7f` | built file: the segment equals the `sha256` of the `source_versions` entry whose `url` is `file:deactivation-synthetic.zip`, and equals the SHA-256 of `fixtures/check-demo/deactivation-synthetic.zip` |
| `npi_deactivated` | `raw/nppes/api/3769ea69507ec6230f8f6457eab684b4a3ecb630514a47fb8a8d00c530d732b0/e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804.json` | `e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804` | replay set file: equals `fixtures/check-demo/replies/reply-empty-synthetic.json` |
| `listing_stale` | `checks/6695e6a0b6877af2/listing.json` | `f66b9e6431863008cfbb042254bd3751b27c11c19c4ff81d0f8a5fce8c6dae9f` | stored listing: the key holds the result's `check_id` |

The stored listing's bytes are the canonical JSON (RFC 8785) of the normalized listing, not the fixture listing file, so its hash differs from the fixture file's hash (`af0d1695a90071bdcb9855bb3ea672c419f2ebd3b0339bd0b4e39db927a4db07`). It is still recomputable from the repository by running the demo command, as 04:2.9 asks. Both structured fields, the `version=` segment and the `source_versions` entry, are required to agree, so the page never relies on either alone.

The `file:` name in `source_versions` comes from `unghost.cli.main` (`f"file:{Path(args.deactivation_file).name}"`), which is why the build keeps the replay set's file names unchanged.

### Paste reader

`PasteReader` validates pasted text before the engine sees it (04:6.2), in this order:

1. at most 16,384 bytes in UTF-8; else report the byte count and the limit.
2. valid JSON; else report the line and column of the syntax error.
3. one object; else report what was found.
4. only keys from `name`, `specialty`, `address`, `phone`, `state`, `npi`, `last_updated_on`, `accepting`; else name the unknown key.
5. only strings, numbers, booleans or `null` as values; else name the key whose value is an object or array.

Then the 1/2 NPI refusal (04:6.10, checked before any check per 04:6.4): if the `npi` value, as a string or a number written in digits, starts with 1 or 2, run no check, show the "paste refused" state, and say "This demo checks synthetic listings only, and every synthetic NPI starts with 3."

A listing that passes both is checked by 04:1.4 (with `--deactivation-file`) and shown in a card like a demo listing. At most one pasted card exists: a new paste replaces the earlier one (04:6.8). "Clear the pasted listing" empties the field and removes the card and result from memory (04:6.9). Pasted text is untrusted (04:6.7): every pasted value and every result value enters the page as text, never as HTML, markup, a URL or a style.

For a valid NPI whose lookup is not recorded, and for a name search that is not recorded, the page shows the `UNKNOWN` result spec 02 returns and the exact sentence of 04:6.5 or 04:6.6.

### Report builder

`ReportBuilder` builds a plain-text report in the browser from the result alone, with no network request (04:10.2), for a `GHOST` or `LIKELY_GHOST` result (04:10.1). The report contains:

- the listing as shown (each raw field of the result's `listing`), the plain label and the score.
- for each reason with status `fired`: its plain name, its `detail`, its public source, the date, and its evidence hash (04:10.3).
- the one legal sentence, verbatim from `legal.md`: "Federal law requires plans and issuers to verify and update provider directory information at least once every 90 days (42 U.S.C. 300gg-115(a)(2)(A))." and no other legal claim (04:10.4).
- the short disclaimer from `legal.md`, verbatim (04:10.5).
- the sample marker, because every report this page builds is from synthetic data or a `recorded: true` result: "Sample report built from synthetic demonstration data. Do not send it." at the top (04:10.7).

The report describes listings and records only, names no person as the subject of a finding, and makes no claim of intent or remedy (04:10.6). It is copied to the clipboard when available, with the confirmation sentence (04:10.8); if the clipboard is unavailable, it is shown in a read-only selectable text area with the fallback sentence (04:10.9). The report is sent nowhere: no request, no form, no `mailto:` carrying it (04:10.10). A `RECORDS_MATCH` or `UNKNOWN` card offers no report and shows the fixed sentence in its place (04:10.11, 04:10.12).

### Ghost guide

`GhostGuide` shows exactly one next step for the current page state, as one short sentence (04:7.1). Its lines come from `content/` (04:7.6) and are the lines of 04:7.5. For an error or empty state it shows two lines: a playful first line and a plain second line that says what happened and what to do, with the plain line always visible when the playful line is (04:7.2, 04:7.3). It makes no joke about a clinician, provider, patient, health or insurance, and describes listings and records only (04:7.4).

### The stitched strip

"What is stitched together" lists exactly four items with a one-line note each (04:11.1): the Deactivation File (synthetic stand-in), the NPPES API v2.1 (recorded synthetic replies), the taxonomy classes (synthetic `SYN` codes in place of NUCC), and Python in the browser (Pyodide, with its version and the `unghost` commit). Each says real or synthetic and never presents a stand-in as real (04:11.2, 04:11.3). It states the NUCC code set is not used or shipped and carries no NUCC code or file (04:11.4, enforced by 04:17.8). Under the build-time fallback the fourth item is replaced and no Pyodide version is shown (04:11.5).

### Build panel

"How this was built" sits below the cards and the stitched strip (04:19.1). A Python extractor at build time (the one place a Python helper fits the task, so it reuses `scripts/kiro/_common.py`, `evidence.py` row parsing and `pii_lint.scan_text`) reads, at the build commit, `.kiro/EVIDENCE.md` and the "Revision history" table of every `.kiro/specs/*/requirements.md`, `design.md` and `tasks.md` that has one (04:19.2), and writes one static JSON holding each count, its source paths and the commit (04:19.8). The browser computes no count.

- pbt-failure count: table rows in `.kiro/EVIDENCE.md` whose second cell is exactly `pbt-failure` (04:19.3).
- spec revision count: the number of spec revision rows (first cell a whole number) summed over every file of 04:19.2, with each file's count beside it (04:19.4).
- the last ten rows of `.kiro/EVIDENCE.md` in file order, each with timestamp (date in the UI date form, time in UTC), kind, reference and sentence, inserted as text (04:19.5).
- for each count, the path of every file it was computed from and the full 40-character commit hash (04:19.6).

The build fails and publishes nothing if any file of 04:19.2 differs from its content at the build commit (04:19.7), if `pii_lint.scan_text` finds anything in the shipped text (04:19.11), or if the shipped text holds a user-home absolute path or a NUCC code (04:19.12). Only the counts and the ten rows ship, never the whole file (04:19.10). Every sentence shown is an evidence row or a fixed label from `content/`, and no label calls a logged failure a bug (04:19.9). Repository links come from `repositoryUrl` in `apps/web/build.config.json`, the one repository URL (04:19.16). When it is set, the panel links to `.kiro/specs/`, `.kiro/hooks/` and `.kiro/steering/` at the build commit, in the form `{repositoryUrl}/tree/{commit}/{path}` (04:19.13). When it is `null`, which only a local build allows, the paths show as text with the sentence of 04:19.14. The deploy job fails before building when it is `null` or differs from the repository the workflow runs in (04:19.15).

### Technical view and in-memory evidence lines (last)

Requirement 20 is scheduled last and the first part cut if time runs short. When a check completes, the engine reads the evidence lines the Check_Coordinator appended in the check's MEMFS `--out` directory together with the result, before discarding the directory (04:20.1, 04:1.5). With the Technical view on, the reason panel shows those lines as text, in order, under "This check's evidence lines", with the fixed sentence that they were kept in memory for this check and discarded, and are not the product evidence chain (04:20.2, 04:20.3). With the Technical view off, no evidence line shows (04:20.4). The lines live in memory only and are removed with their result (04:20.5, 04:12.3).

## Data models

The page holds no database and no persisted model. Its data is the spec 02 `CheckResult` (defined in the spec 02 design under "Data models"), a few in-memory UI types, the worker message protocol, and two build-time static files. Identifiers (NPI, score as text where shown, SHA-256, commit) are strings; leading zeros matter and are never parsed as numbers.

The page mirrors the spec 02 result shape in TypeScript as a read-only type, used only to read fields the page displays, never to recompute them:

```ts
type Status = "fired" | "clear" | "not_checked" | "not_applicable";
interface RecordRef { key: string; sha256: string; locator: string | null }
interface Reason {
  signal: string; kind: "hard" | "soft"; status: Status; points: number;
  source: "nppes-api" | "nppes-deactivation" | "nucc-taxonomy" | "listing";
  source_record_ref: RecordRef[]; detail: string;
  deactivated_on?: string;           // added by the spec 02 change, ISO 8601 date, placeholder name
}
interface CheckResult {
  check_id: string; checked_at: string; listing: Record<string, unknown>;
  npi: string | null; npi_source: "listed" | "resolved" | "none";
  resolution: { status: string; total: number; candidates: { npi: string; name: string }[]; queries: string[] } | null;
  score: number; label: "GHOST" | "LIKELY_GHOST" | "RECORDS_MATCH" | "UNKNOWN";
  reasons: Reason[]; source_versions: { url: string; fetched_at: string; sha256: string; bytes: number }[];
  versions: Record<string, string>; notes: string[];
  replay?: { recorded: boolean; manifest_sha256: string; as_of: string };
}
```

The origin of one evidence hash, returned by `classifyRef` (04:2.13, 04:2.14):

```ts
type ReplayHashes = Record<string, string>;   // path relative to fixtures/check-demo/ (for example "replies/reply-empty-synthetic.json") to SHA-256
type RefOrigin =
  | { case: "replayFile"; file: string }
  | { case: "storedListing" }
  | { case: "built"; sourceFile: string; sourceSha256: string }
  | { case: "unnamed" };
```

The UI state the page owns:

```ts
type EngineState = "loading" | "ready" | "checking" | "failed";
type CardState =
  | { kind: "unchecked" }
  | { kind: "verdict"; result: CheckResult; evidenceLines: string[] }
  | { kind: "error"; exitCode: number | null; errorClass: string | null }
  | { kind: "checking" };
interface PageState {
  engine: EngineState; loadedBytes: number; totalBytes: number;
  queued: boolean; checkedCount: number;
  theme: "light" | "dark"; view: "simple" | "technical";
  cards: Record<string, CardState>;    // six demo ids plus at most one "pasted"
  pasted: { card: CardState; refusal: string | null; invalid: string | null } | null;
}
```

The worker message protocol, a small tagged union each way:

```ts
// main thread to worker
type ToWorker =
  | { type: "init" }
  | { type: "check"; id: string; listing: unknown; deactivation: boolean };
// worker to main thread
type FromWorker =
  | { type: "progress"; loadedBytes: number; totalBytes: number }
  | { type: "ready" }
  | { type: "failed"; step: string; file: string | null }
  | { type: "result"; id: string; result: CheckResult; evidenceLines: string[] }
  | { type: "checkError"; id: string; exitCode: number | null; errorClass: string | null };
```

Three static files written at build time, `replay-hashes.json` (the `ReplayHashes` map above) and these two:

```jsonc
// build-info.json
{
  "commit": "<40 hex>", "pyodideVersion": "0.27.x", "unghostWheelSha256": "<64 hex>",
  "fontSha256": "<64 hex>", "fontLicenceSha256": "<64 hex>", "repositoryUrl": null,
  "enginePayloadBudgetBytes": 15000000,
  "firstScreenBytes": 0, "enginePayloadBytes": 0, "timeToReadyMs": 0, "slowestCheckMs": 0,
  "fallback": false
}
// build-evidence.json (Build panel; after the pii_lint gate)
{
  "commit": "<40 hex>",
  "pbtFailures": { "count": 0, "sources": [".kiro/EVIDENCE.md"] },
  "specRevisions": { "count": 0, "perFile": [{ "path": "...", "count": 0 }] },
  "lastRows": [{ "timestamp": "...", "kind": "task", "ref": "...", "sentence": "..." }]
}
```

## Copy

Every page string follows `copy.md`. Page copy lives in files under `content/`: the signal names, status words and source names (one entry per spec 02 `signal`, `status` and `source` value), the Ghost_Guide lines, the fixed labels and sentences, and the glossary at `content/glossary.json` (04:2.11, 04:7.6). No string is written inline in a component, so the `copy-rules` hook and `copy_lint.py` cover them all.

Page copy passes `copy_lint.py` with no findings (04:7.7) and never describes a `RECORDS_MATCH` result with "verified", "confirmed", "real", "legitimate" or any word that says someone confirmed the listing (04:7.8, decision 0003). Glossary entries exist before a term appears in a component (design-system.md): InfoDots on the landing terms (ghost network, NPI, federal provider registry, in-network) and on every column header and result-changing control.

### The copy-rules hook and lint scope change

The current `.kiro/hooks/copy-rules.json` matcher is:

```
(^|[\\/])(content|services[\\/]letters[\\/]templates)[\\/].*\.(md|tsx|json)$
```

It does not match `apps/web/`. Revision 2 of the requirements (04:7.9) widens it to add `apps/web/`, outside `node_modules/` and the build output:

```
(^|[\\/])(content|apps[\\/]web|services[\\/]letters[\\/]templates)[\\/](?!.*(?:[\\/]node_modules[\\/]|[\\/]dist[\\/])).*\.(md|tsx|json)$
```

And `copy_lint.py` `SCOPES` gains `apps/web/` (excluding `node_modules/` and the build output) so a run with no path checks it alongside `content/` and `services/letters/templates/` (04:7.10). These two changes are made when spec 04 is built; this design records the new matcher and scope so the change is traceable.

## Style

Tokens and rules from `design-system.md` only, referenced as tokens, never raw values (04:4.10). Both themes are first class: `prefers-color-scheme` by default, a header toggle, the choice stored per visitor, `data-theme` on `html`. `--accent` is used only as a fill for the one primary action ("Check the directory"); the Verified state never occurs here. `--accent-line` carries every accent line, text, border and the focus ring. `--radius` is 0. No gradients, glass, resting shadows, hairline boxes, pill navigation or eyebrow labels. Spec 04 sets `--surface`, `--surface-2`, `--ink-muted`, `--ok`, `--warn`, `--bad` and `--focus`, each passing the contrast rules in both themes. Motion animates `transform` and `opacity` only; the signature fade is the one slower motion. `prefers-reduced-motion` drops drift, blur and fade and shows end states at once (04:14.6). The font is Source Sans 3, one self-hosted variable `.woff2` with `OFL.txt` beside it, `font-display: swap`, with the system sans stack as the fallback; scores, counts, dates and hashes use `font-variant-numeric: tabular-nums`, which the build task confirms the file supports (`tnum`) before vendoring. Headlines fit two lines at 390, 768 and 1440 px; at most five type sizes; exactly one `h1`, on the first screen (04:9.1).

## Security and privacy

### Content Security Policy and meta headers

The policy is delivered in a `<meta http-equiv="Content-Security-Policy">` element as the first element of `<head>` (04:13.2), because GitHub Pages sends no response headers:

```
default-src 'self';
script-src 'self' 'wasm-unsafe-eval';
worker-src 'self';
connect-src 'self';
img-src 'self';
style-src 'self';
font-src 'self';
object-src 'none';
base-uri 'none';
form-action 'none'
```

`'wasm-unsafe-eval'` is the one allowance Pyodide needs: it compiles WebAssembly, which `script-src` otherwise blocks (04:13.1). There is no `'unsafe-inline'` and no inline script. `worker-src 'self'` allows the check-engine worker; `connect-src 'self'` allows fetching the wheels, Pyodide packages and replay set from the own origin, and nothing else. A `<meta name="referrer" content="strict-origin-when-cross-origin">` element sets the referrer policy, and `<meta name="robots" content="noindex">` keeps the page out of indexes (04:12.7).

Headers GitHub Pages cannot send, with the reason (04:13.3): `frame-ancestors` (ignored in a meta policy), `X-Content-Type-Options`, `X-Robots-Tag` (so `noindex` is a meta element instead, 04:12.7), and HSTS unless GitHub Pages sends it. The build fails if a built HTML file holds an inline `<script>` with content, an inline event handler attribute, or a `javascript:` URL (04:13.5).

### Privacy and no storage

The page keeps pasted text and every result in memory only, writing nothing to `localStorage`, `sessionStorage`, IndexedDB, the Cache API, cookies or the Pyodide persistent file system (04:12.3). It stores only the theme and the Simple or Technical choice (04:12.6). It loads no analytics, tracking, advertising or error-reporting script and sends no request other than GET for its own static files (04:12.4, 04:12.9). It keeps listings and results out of the URL (04:12.5) and writes nothing about a listing or result to the console (04:12.8). Every verdict, reason and report is worded about a listing or record, never a person (04:12.1). The build ships only synthetic data (04:12.2), and fails on any NPI field value starting with 1 or 2 (04:17.9) and on any NUCC file or code (04:17.8).

### Replay only

The page is replay only (04:17.5): the engine always passes `--replay`, never a `transport` keyword, and the page's own TypeScript holds no HTTP client for any URL outside the own origin. A test patches `unghost.common.http_safe.SafeTransport` to raise on construction, runs the six demo checks and one pasted check, and fails if it is constructed (04:17.6). The wheel ships unchanged with `SafeTransport` present and never constructed on the page, stated in the design and the Technical view (04:17.10).

## Accessibility

WCAG 2.2 AA in both themes, in every page state (04:14.1). Every control keyboard reachable and operable in a logical order, with a skip link to the cards and a 2 px focus ring at a 2 px offset (04:14.2). A polite live region announces, when a verdict appears or changes, the listing name, the plain label, the score and the count of fired reasons (04:14.3). An open reason panel exposes every reason, status, source, date and evidence hash as text in the accessibility tree (04:14.4). Interactive targets are at least 44 by 44 CSS px (04:14.5). Reduced motion shows no drift, blur or fade and shows every label, reason, source, date and epitaph it shows with motion (04:14.6). Ghost, likely ghost and tombstone text stays at full contrast (04:14.7). The tombstone and ghost figure carry a text alternative stating the verdict and, for the tombstone, the epitaph; decoration carrying no information is marked decorative (04:14.8). The page zooms to 200 percent at 1280 px wide with no horizontal scroll (04:14.9) and shows no horizontal overflow at 360, 390, 768 and 1440 px (04:14.10).

## Hosting and CI

The build deploys to GitHub Pages from GitHub Actions and creates no AWS resource (04:17.1). The deploy uses only the workflow token with `pages: write` and `id-token: write`, the permissions `actions/deploy-pages` needs, and no stored secret (04:17.2). Pyodide, the standard library, every wheel and package, the replay set and the font are served from the own origin, vendored, with nothing from a CDN (04:17.4). Every JavaScript dependency is pinned in `apps/web/package-lock.json` and every engine wheel with its SHA-256; the build fails on a high or critical `npm audit` finding without a dated exception in `docs/decisions/` (04:17.7).

A workflow beside `ci.yml`, or a job added to it, runs on every push and pull request (04:15.5): build the site, run Vitest with `--run` writing JUnit XML to `reports/junit/vitest.xml` (04:15.4), run the parity test (requirement 3) in headless Chromium with every non-own-origin request failing the test (04:3.4), run the axe check on every page state in both themes failing on any violation of any impact (04:15.1), run the no-storage and no-URL-change test (04:15.6), run the no-third-party-request test over page load and the checks (04:15.7), run the `SafeTransport`-not-constructed test (04:17.6), and check the performance budgets, recording the first-screen size, engine payload size, time to `ready` and slowest demo check in the job summary (04:16.7). A parity failure fails the build and blocks deploy (04:3.5). The same job runs the budget gate of 04:16.9 and, on every build under the budget in force, the first-screen and progress tests of 04:16.10.

GitHub Pages deploys from the one repository that holds the code. No GitHub remote exists yet (confirmed Nov 26, 2026), so `repositoryUrl` stays `null` and no URL is recorded in this design. The deploy job's first step fails, deploying nothing, if `repositoryUrl` is `null` or differs from `$GITHUB_SERVER_URL/$GITHUB_REPOSITORY` (04:19.15); local builds and the push and pull request job may leave it `null`.

Playwright writes its own JUnit XML beside Vitest's, under `reports/junit/`.

## Design inspector

The firing attempt (04:18.9): create `.kiro/hooks/design-inspector.kiro.hook` with the `userTriggered` trigger and an agent prompt carrying 04:18.3 to 04:18.8, fire it once by hand in this Kiro install, and record in one Kiro evidence log line (`evidence.py --kind hook`) whether the agent run was seen to start.

- Branch A (04:18.10): if the run was seen to start, the `.kiro.hook` file stays as the way to start a Design_Inspector_Run.
- Branch B (04:18.11): if it was not, delete the hook file and add a "Design inspector" section to `.kiro/README.md` giving the command that runs the haunter agent by hand with the prompt of 04:18.3 to 04:18.8.
- No file in `.kiro/hooks/` may describe a hook not seen to fire (04:18.12).

A Design_Inspector_Run instructs the haunter agent (`.kiro/agents/haunter.md`) to capture the running page with the Playwright MCP server at 1440, 768 and 390 px in light and dark, plus `prefers-reduced-motion: reduce` at 390 and 1440 px in both themes (04:18.3), in the states engine loading, not checked, checks queued, each verdict, `GHOST` with a tombstone, invalid paste, paste refused and engine failed; run the axe check on the same captures and list every violation (04:18.4); save each capture as `.taste-skill/haunted-directory/<state>/<width>-<theme>.png`, with `-reduced-motion` before `.png` for those captures (04:18.5); ask the user to start the dev server when the page is unreachable and never start a long-running process itself (04:18.6); append exactly one line through `evidence.py` at the end, `--kind hook` in branch A or `--kind surface` in branch B, never editing the log directly (04:18.7); and change no file outside `apps/web/**` and `content/**` (04:18.8). `.gitignore` already holds `.taste-skill/`; this spec keeps that entry so no screenshot is committed (04:18.5).

## The spec 02 change (requirements open questions 3 and 4)

Two groups of criteria depend on a change owned by spec 02, not by this spec (requirements, "Not in scope"). It is a separate spec 02 revision, requirements revision 8 and design revision 7, written and approved before any code, built test first, with the demo files regenerated once. At the interface level it does two things:

1. Adds a structured deactivation date to the `npi_deactivated` reason, named `deactivated_on` here as a placeholder until spec 02 fixes the real name: ISO 8601 `YYYY-MM-DD`. It changes result bytes, so the parity test and P2.18 expectations move together.
2. Adds two recorded lookups by number, for 3000000067 and 3000000075, to the demo replay set, with their sidecars and demo manifest expected label and score: one candidate comes out `RECORDS_MATCH`, the other does not.

What spec 04 does before and after it lands:

- Picking a candidate: before the change, neither candidate's lookup is recorded, so a pick is answered by 04:5.4 (the "no recorded reply" sentence). After, a pick is answered by 04:5.3 (a resolved check), one candidate `RECORDS_MATCH` and the other otherwise, matching the demo manifest (04:5.7, 04:5.8).
- The tombstone date: before the change the epitaph has no date (04:4.12); after, it has the date in the UI form (04:4.13). The page parses no sentence and reads no row either way (04:4.14).

The parity test covers both candidate picks before and after the change (04:3.6).

## Correctness properties

A property is a characteristic or behavior that should hold across all valid executions of a system: a formal statement about what the system should do, checkable against many generated inputs. The properties below are the bridge between the requirements and the tests.

PBT applies to this page because the parts that carry risk are pure transforms of structured input: rendering a result into accessible text, validating pasted JSON, building a report string, building an epitaph, extracting Build_Panel counts. The UI shell, the CSP, the hosting and the signature animation are not property shaped and are covered by example, snapshot, axe and parity tests in the testing strategy.

TypeScript properties are fast-check tests under `properties/04-haunted-directory/`, run by Vitest with `--run` and `numRuns: 200` in CI, each test named starting `P4.<n>` with its validated criteria, generating spec 02 results from the result schema (every label, every status, 0 to 10 candidates, 0 to 3 notes, reasons with 0 to 3 record references, and text with markup characters, non-ASCII letters and up to 2,000 characters). The one Python property (P4.12) is a Hypothesis test for the build-time extractor, in `properties/04-haunted-directory/` named `test_p4_12_...`.

### P4.1: Every reason, its source and the origin of each hash appear in the accessible text

For any generated spec 02 result and replay set hashes, with references of every case of 04:2.13 (replay set file, stored listing, built file) and references that fit none, the accessible text of the rendered listing card and reason panel contains, for every reason, its plain name, its status word, its source name, its date in the UI date form when it cites a record, and every evidence hash as the full 64 hex characters followed by its origin: the replay set file's name, "the listing as shown", or "built in your browser from {file}" with the full SHA-256 of that source file, or the sentence of 04:2.14 with no file name; and it contains the label, the score and the count of fired reasons. (Changed in design revision 2: the origin of each hash, including the built file case, is asserted.)

**Validates: 04:2.4, 04:2.5, 04:2.6, 04:2.7, 04:2.8, 04:2.14, 04:14.3, 04:14.4, 04:15.2**

### P4.2: Generated text renders as text, never as markup

For any generated result whose strings contain markup characters, every such string appears in the rendered output as text and creates no element, attribute or style.

**Validates: 04:6.7, 04:15.3**

### P4.3: The page shows the engine's label, score and reasons unchanged

For any generated spec 02 result, the label, score and every reason the card and panel display equal those of the input result, and the card state follows the label: translucent for `GHOST`, a tombstone for `GHOST` with `npi_deactivated` fired, less translucent for `LIKELY_GHOST`, opaque and still with no accent for `RECORDS_MATCH`, the unknown state for `UNKNOWN`.

**Validates: 04:2.1, 04:2.2, 04:2.3, 04:4.2, 04:4.4, 04:4.5, 04:4.6, 04:4.16**

### P4.4: The epitaph is fixed words plus the date only

For any `npi_deactivated` reason, the epitaph equals "Deactivated, per the CMS Deactivation File. Still listed." when the reason carries no `deactivated_on`, and "Deactivated {date}, per the CMS Deactivation File. Still listed." with {date} the `deactivated_on` value in the UI date form when it carries one, and contains no other text from the result and no word about a person.

**Validates: 04:4.12, 04:4.13, 04:4.14, 04:14.8**

### P4.5: Paste validation accepts exactly the valid listings

For any generated pasted text, the paste reader runs a check if and only if the text is at most 16,384 bytes in UTF-8, is valid JSON, is one object, has only keys from the allowed set, has only scalar or null values, and has no `npi` value starting with 1 or 2; otherwise it runs no check and reports the first failing rule with its location.

**Validates: 04:6.2, 04:6.3, 04:6.4, 04:6.10**

### P4.6: The report carries every fired reason, the law and the disclaimer, and no clinician claim

For any `GHOST` or `LIKELY_GHOST` result, the built report contains the listing as shown, the plain label and the score, and for every fired reason its plain name, detail, source, date and evidence hash; it contains the one legal sentence and the short disclaimer verbatim; it begins with the sample marker; and it contains no word that names a licensed clinical role and no claim of intent or remedy.

**Validates: 04:10.3, 04:10.4, 04:10.5, 04:10.6, 04:10.7**

### P4.7: The report leaves the browser nowhere

For any result for which a report is built, building and copying the report issues no network request, no form submission and no `mailto:` carrying the report, and when the clipboard is unavailable the full report appears in a read-only selectable text area.

**Validates: 04:10.2, 04:10.9, 04:10.10**

### P4.8: No listing or result reaches storage or the URL

For any sequence of generated actions (checking demo listings, pasting, clearing), the page writes nothing to `localStorage`, `sessionStorage`, IndexedDB, the Cache API, cookies or the Pyodide persistent file system other than the theme and the Simple or Technical choice, and changes no query string, fragment or history entry to carry a listing, NPI, pasted text or result.

**Validates: 04:12.3, 04:12.5, 04:12.6, 04:15.6**

### P4.9: A records match card never claims confirmation

For any `RECORDS_MATCH` result, the rendered card and its report-slot text contain none of "verified", "confirmed", "real" or "legitimate" and no other word that says someone confirmed the listing.

**Validates: 04:7.8, 04:10.11**

### P4.10: The ghost guide shows one step, and keeps the plain line

For any page state, the ghost guide shows exactly one next step; for an error or empty state it shows two lines, and the plain line is present whenever the playful line is.

**Validates: 04:7.1, 04:7.2, 04:7.3**

### P4.11: A date renders in the UI date form

For any ISO 8601 date, the UI renderer produces the fixed English month abbreviation, the day without a leading zero, a comma and the year, and this is the only date form the card, panel, epitaph and report use.

**Validates: 04:2.7, 04:4.13**

### P4.12: Build panel counts match the files

For any generated `.kiro/EVIDENCE.md` table and any set of spec revision tables, the extractor's pbt-failure count equals the number of rows whose kind cell is exactly `pbt-failure`, the revision count equals the number of spec revision rows summed over the files with each file's count beside it, and the shipped rows are the last ten in file order; and the extractor ships nothing when `pii_lint.scan_text` finds a match or the text holds a user-home path or a NUCC code.

**Validates: 04:19.3, 04:19.4, 04:19.5, 04:19.11, 04:19.12**

### P4.13: The origin of a hash comes from the structured result only

For any generated evidence reference, result (`check_id`, `source_versions`, reasons with any `detail` text) and replay set hashes, `classifyRef` returns the first case of 04:2.13 whose every condition holds, in the order replay set file, stored listing, built file, and returns `unnamed` otherwise; a built file's source file is the `file:` name of the `source_versions` entry whose `sha256` equals the key's `version=` segment and whose recorded replay set SHA-256 equals it too; and changing any `detail` or `locator` never changes the result. Generators include keys with uppercase hex, 63 or 65 hex characters, a `version=` segment with no matching `source_versions` entry, a matching entry whose `url` is not `file:`, a `file:` name not in the replay set or with a different recorded hash, a stored listing key with another `check_id`, and `detail` sentences that name a replay set file. (Added in design revision 2.)

**Validates: 04:2.13, 04:2.14**

### Property reflection

Removed before writing the final list: an earlier "adding a pasted card grows the card list" was subsumed by P4.3 (the card renders the result) and P4.5 (acceptance), and a separate "score 0 to 100" was subsumed by P4.3, which takes the score from the result unchanged. P4.1 and P4.3 were kept separate: P4.1 is about accessible text presence, P4.3 about faithfulness and card state. P4.7 and P4.8 were kept separate: one is about the report, the other about any action sequence. In design revision 2, P4.13 and the change to P4.1 were kept apart: P4.13 tests the pure classification against the rule, and P4.1 tests that whatever origin is found reaches the accessible text. 04:2.14 is validated by both, its classification by P4.13 and its sentence by P4.1. 04:2.9 stays an example, because it is a claim about the six committed demo results.

## Error handling

- Engine load failure, SHA-256 mismatch, Pyodide start failure, or the load timeout: page state `engine_failed` shows what failed, which file or step, that the listings shown are still the demo listings, and "Try loading the checker again" (04:8.6).
- A check that returns a non-zero exit code or raises: the card says "The check could not finish for this listing." with the exit code or error class, and offers "Run this check again" (04:8.7).
- Invalid paste: the "invalid paste" state with the location of the first failing rule (04:6.3).
- Build failures stop the deploy and publish nothing: a parity failure (04:3.5), a file differing from the build commit (04:19.7), a `pii_lint` finding or a forbidden path or code in Build_Panel text (04:19.11, 04:19.12), an inline script (04:13.5), a 1/2 NPI or a NUCC file in the output (04:17.8, 04:17.9), a budget exceeded (04:16.5), an engine payload budget above 15 MB without its decision record or without the `ssl` stub (04:16.9), a deploy with `repositoryUrl` unset or naming another repository (04:19.15), a repository URL anywhere under `apps/web/` other than the build config (04:19.16), a font or `OFL.txt` whose SHA-256 differs from the recorded value, a high or critical audit finding without an exception (04:17.7).
- An evidence reference that fits none of the cases of 04:2.13: the panel shows the hash with the sentence of 04:2.14 and names no file. For a demo listing this cannot happen with the committed demo set, and the example test of 04:2.9 fails if it does.
- Every error message follows `copy.md`: what happened and what to do, never blaming the user, never a bare "something went wrong" and never a jokey apology.

## Testing strategy

Properties first, per `testing.md`: write the property test, watch it fail, then implement. The dual approach pairs the thirteen properties above with example and integration tests for the parts a property cannot express.

- Parity (requirement 3): a Playwright test runs each of the six demo listings in the built site in headless Chromium and compares the page result against `uv run unghost check ... --json` of the same demo command, byte for byte in canonical JSON (RFC 8785), and asserts label, score and every reason field equal the command line and the demo manifest's expected label and score (04:3.1, 04:3.2, 04:3.3). It runs both candidate picks before and after the spec 02 change (04:3.6). Every request to an origin other than the own origin fails the test (04:3.4). Under the build-time fallback it compares shipped results against fresh runs (04:1.17).
- Accessibility: `@axe-core/playwright` runs on every page state in light and dark, failing on any violation of any impact (04:15.1). Visual regression of the listing card states in both themes, per `testing.md`.
- No-network and no-storage: a test fails on any request to a non-own origin over page load and the checks (04:15.7), and a test fails on any storage write beyond the two choices or any URL change (04:15.6).
- Example and smoke tests: the CSP meta element is first in `<head>`; the build fails on an inline script; the font loads; headlines fit two lines at the three widths; the engine timeout fires; the clipboard fallback shows the text area; the "paste refused" sentence is exact; the four stitched items; the Build_Panel with no repository URL shows paths without links.
- Runners write JUnit XML to `reports/junit/vitest.xml` (Vitest) and a Playwright JUnit file beside it, read by the `pbt-failure-to-evidence` hook. CI fails if a published number changes without an evidence line.

### Not property tested

Every active criterion of requirements revision 3 is covered by a property above or by a row here. Retired criteria (04:8.4, 04:13.4, 04:17.3, 04:18.1, 04:18.2) are excluded.

| Criteria | How it is tested instead | Why not a property |
|---|---|---|
| 04:1.1, 04:1.2, 04:1.7, 04:1.8, 04:1.11 | The parity test over the six demo commands; a smoke test asserting the loaded Pyodide version, the installed packages, and that `boto3`, `botocore` and `pyarrow` are not installed | Fixed configuration of one engine |
| 04:1.3, 04:1.4 | Example test: the argv the engine builds for each demo listing and for a pasted listing equals the demo command's arguments with paths remapped and `--json` added | Six fixed commands and one rule |
| 04:1.5 | Example test: each check gets a fresh empty MEMFS `--out`, removed after the result is read | One lifecycle |
| 04:1.6 | Example test: a tampered replay file drives the engine to `failed` naming the file | One fixed gate |
| 04:1.9, 04:1.10 | The parity test with every shim in place; a smoke test that the engine runs in a worker | Structural |
| 04:1.12 | Branch decided by the spike measurement against 15 MB, recorded in the design revision; a build check that the `ssl` stub is in place when the recorded measurement with real `ssl` is over 15 MB, and the parity test with whichever branch ships | Measurement driven |
| 04:1.13 | The spike result and measurements recorded in this design (the following revision) | A one-time investigation |
| 04:1.14, 04:1.15, 04:1.16, 04:1.17 | Only when the fallback is chosen: example tests of the labels, the unavailable paste controls with the exact sentence, and the byte-for-byte comparison | Conditional path |
| 04:2.9 | Example test over the six real demo results and both candidate picks: every evidence hash shown is a `fixtures/check-demo/` file, the stored listing (recomputed by running the demo command), or a built file shown with its source file's SHA-256, which equals the SHA-256 of that file in `fixtures/check-demo/`; no reference is `unnamed` | Fixed committed data |
| 04:2.10 | Example test: the replay note appears in the panel for a demo result | One fixed note |
| 04:2.11 | `copy_lint.py` over `content/`, plus an example that one entry exists per spec 02 `signal`, `status` and `source` value | Completeness check |
| 04:2.12, 04:20.1, 04:20.2, 04:20.3, 04:20.4, 04:20.5 | Example tests: the Technical view shows the extra fields and this check's evidence lines with the fixed sentence; off, it shows none; the lines are removed with the result | Fixed view, scheduled last |
| 04:3.1 to 04:3.6 | The parity test itself (described above) | Parity is the test |
| 04:4.1 | Example test: the six cards show each listing field or "No NPI shown" | Fixed rendering |
| 04:4.3 | Covered by P4.4 for the epitaph; an example renders the tombstone for `ghost-deactivated` | Rendering shape |
| 04:4.7, 04:4.8 | Example and axe tests: every state carries a word label; text contrast at least 4.5:1 on the card surface | Visual and contrast |
| 04:4.9 | Example test: "Show the reasons" opens the panel, "Hide the reasons" closes it | One toggle |
| 04:4.10 | A style lint and an example: only tokens, `--accent` only as the primary fill, radius 0, none of the banned surfaces | Static rule |
| 04:4.11, 04:4.17 | Example tests: the signature fade runs one card at a time in verdict order; reduced motion shows the end state at once | Animation timing |
| 04:4.15 | Example test: an unchecked card is opaque and still with "Not checked yet" | One state |
| 04:5.1, 04:5.2, 04:5.3, 04:5.4, 04:5.5, 04:5.6, 04:5.7, 04:5.8 | Example tests over the `unknown-two-candidates` listing: the candidate list and controls; no candidate chosen by the page; a pick reruns and shows the sentence of 04:5.3 or 04:5.4; skip keeps the result; "Go back to the candidates" restores; before and after the spec 02 change (parity covers the picks) | Fixed listing and a small set of picks |
| 04:6.1, 04:6.5, 04:6.6, 04:6.7, 04:6.8, 04:6.9 | 04:6.7 is P4.2; example tests for the field and example, the two "no recorded reply" sentences, replacing the earlier pasted card, and clearing | Fixed interface and two sentences |
| 04:7.4 | Example test: the ghost guide lines name no clinical role (a word list check) | Fixed copy |
| 04:7.5 | Example test: each state's two lines equal the `content/` lines | Fixed copy |
| 04:7.6, 04:7.9, 04:7.10 | `copy_lint.py` over `apps/web/` and `content/`; an example that the new hook matcher matches an `apps/web/` path and the old one does not | Tooling scope |
| 04:7.7 | `copy_lint.py` with no findings in CI | Tooling |
| 04:8.1, 04:8.2, 04:8.3, 04:8.5, 04:8.8, 04:8.9, 04:8.10, 04:8.11, 04:8.12, 04:8.13 | Example tests over the state machine: each state's heading and guide line; the loading progress sentence; "Not checked yet" until checked; other controls usable while one check runs; no blank region taller than a viewport; controls needing the engine shown unavailable while loading or failed; "Check the directory" usable while loading and queuing the six; the queued and failed-while-queued paths | A finite state machine with fixed transitions |
| 04:8.6, 04:8.7 | Example tests: the failed state names the step and offers retry; a non-zero exit or raise shows the card error and retry | Fixed error states |
| 04:9.1, 04:9.2, 04:9.3, 04:9.4, 04:9.5, 04:9.6, 04:9.7, 04:9.8, 04:9.9 | Example tests of the first screen: one `h1` at most 32 characters; the two sentences; the synthetic-data sentence; exactly the two world numbers with their meaning and the Senate Finance citation and link; the primary action starts the checks and moves focus; no other world number without a recorded source; the four InfoDots; the opening line left off | Fixed landing content |
| 04:10.1, 04:10.8, 04:10.11, 04:10.12 | 04:10.11 partly P4.9; example tests: the report control appears only for ghost labels; the copied confirmation sentence; the no-report sentences for records match and unknown | Fixed controls and sentences |
| 04:11.1, 04:11.2, 04:11.3, 04:11.4, 04:11.5 | Example tests: the four items and their real-or-synthetic notes; the Pyodide version and `unghost` commit; the NUCC-not-used sentence; the fallback wording when the fallback ships | Fixed strip content |
| 04:12.1, 04:12.2 | Example and build tests: wording about listings not people; the build ships only synthetic data | Wording and committed data |
| 04:12.4, 04:12.7, 04:12.8, 04:12.9 | Example and network tests: no analytics or error-reporting script; the `noindex` meta element; nothing about a listing to the console; no third-party request (04:15.7 covers requests) | Fixed policy |
| 04:13.1, 04:13.2, 04:13.3 | Example tests: the CSP meta element is first in `<head>` with the exact directives; the referrer meta element; the listed headers GitHub Pages cannot send are documented | Fixed policy text |
| 04:13.5 | Build test: an inline script, inline handler or `javascript:` URL fails the build | One gate |
| 04:14.1, 04:14.2, 04:14.5, 04:14.6, 04:14.7, 04:14.9, 04:14.10 | axe on every state in both themes; example and visual tests for keyboard order and skip link, 44 px targets, reduced motion, contrast, zoom to 200 percent, no overflow at the four widths | Accessibility and layout |
| 04:15.1, 04:15.4, 04:15.5, 04:15.6, 04:15.7 | The CI workflow itself: axe, the JUnit path, the parity and axe jobs, the storage and URL test, the third-party request test | CI wiring |
| 04:16.1, 04:16.2, 04:16.3, 04:16.4, 04:16.5, 04:16.6, 04:16.7 | Example and Lighthouse tests measuring the first-screen size, LCP, first-screen render with the engine payload blocked, the deferred first request, the engine payload size against the budget in `build.config.json`, the per-check time, and the job summary record | Measurement, not a property |
| 04:16.8, 04:16.9 | Example tests of the budget gate over its cases: budget 15 MB with no record passes; above 15 MB with a record that exists and holds the measured bytes, date, commit and new budget, and the `ssl` stub in place, passes; above 15 MB with no record, a missing record file, or without the stub, fails | A small fixed truth table |
| 04:16.10 | The CI job runs the tests of 04:16.3 and 04:16.4 and the progress sentence test of 04:8.2 on every build, under the budget in force | CI wiring |
| 04:17.1, 04:17.2, 04:17.4, 04:17.5, 04:17.7, 04:17.8, 04:17.9, 04:17.10 | Build and CI tests: no AWS resource; the deploy permissions and no secret; everything from the own origin; no outside HTTP client in the page code; `npm audit`; no NUCC file; no 1/2 NPI; the wheel holds `SafeTransport` | Build and hosting checks |
| 04:17.6 | Example test: `SafeTransport` patched to raise is never constructed over the demo and pasted checks | One fixed patch |
| 04:18.3 to 04:18.12 | The firing attempt and whichever branch results, recorded in a Kiro evidence log line; the run is a manual agent task, not an automated test | Manual design review |
| 04:19.1, 04:19.2, 04:19.6, 04:19.7, 04:19.8, 04:19.9, 04:19.10, 04:19.13, 04:19.14 | 04:19.3, 04:19.4, 04:19.5, 04:19.11, 04:19.12 are P4.12; example and build tests: the panel position; the files read; the paths and commit beside each count; the build fails on a changed file; counts computed to one static file; no label calls a failure a bug; only counts and ten rows ship; with `repositoryUrl` set, three links at the build commit; with it `null`, paths as text and the sentence of 04:19.14 | Build extraction and fixed layout |
| 04:19.15 | Example tests of the deploy gate: `repositoryUrl` `null` fails, a URL of another repository fails, the URL of `$GITHUB_SERVER_URL/$GITHUB_REPOSITORY` passes; a failing gate deploys nothing | Three fixed cases |
| 04:19.16 | Build scan: no repository URL under `apps/web/` outside `build.config.json` | One static scan |


## Open questions of revision 1, all closed in revision 2

Each question keeps its revision 1 text, followed by its answer.

1. **04:2.8 and 04:2.9 against the real demo results.** Running the demo listings shows that a `GHOST`-with-deactivation result cites the Deactivation File index at `sources/nppes/deactivation/version=<sha>/index.json`, whose SHA-256 is computed in the browser and is not a file in `fixtures/check-demo/`, and that listing-only reasons cite the in-memory `checks/<id>/listing.json`, which is the stored listing. So 04:2.8 ("the name of the replay set file whose bytes have that SHA-256, or 'the listing as shown' for the stored listing") has no replay set file for the index reference, and 04:2.9 ("a SHA-256 that equals the SHA-256 of a file in `fixtures/check-demo/` or of the stored listing") cannot hold for the index reference. Options: the page labels a non-fixture, deterministic reference as "built in your browser from <source file>" and shows its source file name (the deactivation zip), and 04:2.8 and 04:2.9 gain that third case in a requirements revision; or the panel shows only references that are a replay set file or the stored listing and names the others without a recomputable claim. This needs a requirements decision; the design cannot satisfy 04:2.9 verbatim as written.

   **Closed in revision 2.** The third case, a built file, is added in requirements revision 3 (04:2.8, 04:2.9 changed; 04:2.13, 04:2.14 added). The panel shows "built in your browser from deactivation-synthetic.zip" with the built hash and the source file's SHA-256. The page finds the source file from two structured fields that must agree, the key's `version=` segment and the `source_versions` entry with that `sha256` and a `file:` URL, checked against the real `ghost-deactivated` result ("Where an evidence hash comes from"). P4.1 changed, P4.13 added.

2. **Repository URL (carried from requirements open question 1).** No GitHub remote exists, so the Build_Panel shows paths without links. Where is the URL recorded once the repository is published, and is it the same repository GitHub Pages deploys from? A field in the `apps/web` build config is the proposed home.

   **Closed in revision 2.** One repository, and GitHub Pages deploys from it. The URL is `repositoryUrl` in `apps/web/build.config.json`, `null` until the repository is published; no URL is invented. Local builds may leave it `null`; the deploy job fails if it is `null` or names another repository (04:19.13 to 04:19.16, "The build config").

3. **Paste under the build-time fallback (carried from requirements open question 2).** 04:1.16 makes the paste control unavailable in the fallback. Confirmed as the intended behavior, or name another.

   **Closed in revision 2.** Confirmed: unavailable, with the sentence of 04:1.16.

4. **Font licensing line.** Inter is proposed as the one self-hosted font. If a different humanist sans with tabular figures is preferred, name it before the font is vendored, since its SHA-256 is pinned into the build.

   **Closed in revision 2.** Source Sans 3, variable, SIL Open Font License, not Inter. The build task confirms the `tnum` feature, ships `OFL.txt` beside the font, records both SHA-256 values, and subsets to Latin if that helps the 200 KB first-screen budget ("Dependencies, kept to the floor", "Style"). No criterion names the font, so 04:17.4 is unchanged.

5. **Spike budget revision.** The four budgets of requirement 16 are placeholders here. The design revision after the spike sets them from the measurement. If the measured engine payload is far above 15 MB, confirm whether the `ssl` shim of 04:1.12 is taken or the budget is raised with a decision record.

   **Closed in revision 2.** Both, in order. Over 15 MB, the `ssl` stub is tried first (04:1.12); if still over, a decision record in `docs/decisions/` with the measured number raises the budget (04:16.8, 04:16.9). Either way the first screen never waits for the engine and the loading state shows progress (04:16.10). The other three budgets stay placeholders until the spike ("Budgets").

6. **Zoom width (requirements open question 3 after revision 2).** Does "drop 1280" also drop the 200 percent zoom check at 1280 px?

   **Closed in revision 2.** No. Only the captures at 1280 px were dropped (04:18.3). The zoom check at 1280 px stays (04:14.9), as "Accessibility" describes.

## Open questions after revision 2

None.
