# Design Document

Spec 04, haunted-directory. Design for requirements revision 5.

## Revision history

| Revision | Date | Change | Status |
|---|---|---|---|
| 1 | Nov 26, 2026 | First draft, for requirements revision 2 | Superseded by revision 2 |
| 2 | Nov 26, 2026 | For requirements revision 3: the six open questions of revision 1 closed. Evidence hashes of built files, found from the `version=` segment and the matching `source_versions` entry of the real `ghost-deactivated` result, shown with the source file's SHA-256 (P4.1 changed, P4.13 added). The repository URL is one value in `apps/web/build.config.json`, and the deploy fails without it. The engine payload budget is 15 MB, the `ssl` shim first, a decision record with the measured number second. Source Sans 3 replaces Inter, with its licence file, tabular figures confirmed and SHA-256 recorded before vendoring. Paste stays unavailable under the fallback, and the zoom check stays at 1280 px | Approved Nov 26, 2026 by the user. Superseded by revision 3 |
| 3 | Nov 26, 2026 | For requirements revision 4, after the spike of tasks 1.1 to 1.3, which passed: all eight results (six demo commands, two candidate picks) equal the command line byte for byte under Pyodide 0.27.8. Recorded: the spike result, the `os.link` shim confirmed, the `ssl` stub not needed and kept as the documented fallback of 04:1.12, the payload table and the timings ("The spike", "Result of the spike"). Load plan corrected: `openpyxl` and `et_xmlfile` are vendored wheels, `micropip` and `packaging` are loaded, `callKwargs` from JavaScript, the full Pyodide tarball, Pyodide's `urllib3` 2.2.3, the shim applied before the first check ("How unghost.check loads in Pyodide"). Budgets set from the measurement ("Budgets"). How the page decides whether a candidate's lookup by number is recorded ("Picking a candidate"). Answers 1, 5 and 7 of tasks revision 1: `.taste-skill/` added to `.gitignore` by task 2.1, `lighthouse` added to the devDependencies, the extractor named `scripts/web/build_evidence.py`. Requirements revision 4: the extractor reads HEAD, warns locally and fails only in CI (04:19.7); the copy-source test of 04:7.11 | Approved by the user in advance, Nov 26, 2026 (measured values). Superseded by revision 4 |
| 4 | Nov 26, 2026 | For requirements revision 5 and the user's decisions of Nov 26, 2026 during task 3.2. `Reason.source` takes the six values spec 02 emits, `state-licence` and `directory` added, with their words from 04:2.6 ("Data models", "Reason panel"). The paste reader's byte order mark rule, line and column rule and reading of "starts with" for the npi refusal, as task 3.1 chose them ("Paste reader"). The 04:6.5 and 04:6.6 sentences decided by `recordGap(result, manifest)` from the engine's structured result and the replay manifest, replacing the approach of a JavaScript copy of spec 02's name rules, which is not built ("Paste reader") | Approved Nov 26, 2026 by the user. Superseded by revision 5 |
| 5 | Nov 27, 2026 | The user's decision of Nov 27, 2026 during task 4.2. P4.7: the text area's value equals the report after every CRLF and CR becomes LF, and nothing else differs, because the HTML standard turns CRLF and CR into LF in a text area's API value; the clipboard write still receives the report byte for byte; the test has an explicit timeout of 120,000 ms. P4.6 unchanged | Approved Nov 27, 2026 by the user. Superseded by revision 6 |
| 6 | Nov 27, 2026 | The new copy-rules matcher of 04:7.9 corrected: one lookahead at the start of the path skips every path under `apps/web/node_modules/` or `apps/web/dist/` ("The copy-rules hook and lint scope change") | Correction for the user's review: the revision 5 matcher did not skip node_modules or dist (found by test_copy_scope.py in task 5.1) |
| 7 | Dec 1, 2026 | Task 6.1, the font ("What task 6.1 found and shipped"). Source Sans 3 `3.052R` has no `tnum` feature; its default figures are tabular at every weight from 200 to 900, measured, so the `tnum` check becomes a check of the digit widths. The font ships unchanged, not subset, because of the Reserved Font Name "Source". The release tag's `LICENSE.md` ships as `OFL.txt` with its bytes unchanged. The build takes the font from the pinned asset, and the `font` gate checks both files. The SHA-256 values of the shipped font and `OFL.txt` are recorded, and the first screen is measured at 190,546 bytes | Approved Dec 1, 2026 by the user. SHA-256 values approved in advance, Nov 26, 2026 (measured values) |
| 8 | Dec 1, 2026 | Tasks 6.2 to 6.4, the visual style and the signature moment ("What tasks 6.2 to 6.4 built"): the spec 04 token values with measured contrast, the type scale and layout, the card surface as `::before`, the fade queue, the figures, the theme toggle, and the two open questions | Approved Dec 1, 2026 by the user |
| 9 | Dec 1, 2026 | For requirements revision 6, from the user's design review of task 6 ("Design review fixes"): card states that read at a glance, the card order, the actions row, the guide beside its card, two columns at 1440px, the Senate numbers at display size, a lighter dark surface, a 2px border in place of the 1px asked for (design-system.md), and the Linux snapshot job and skip. P4.3 reworded for 04:2.1; the 04:4.1 example row extended | Approved Dec 1, 2026 by the user |
| 10 | Dec 2, 2026 | For requirements revision 7, from the user's design review round 2 (task 13, "Design review round 2"): the payoff line from `payoffLine` and its one announcement, the four stitched panels with CSS cross stitches, the Build_Panel as a story with `cutRow`, the section rhythm and the sticky first screen, the visual specs and the Linux baselines. P4.14 and P4.15 added; P4.1 to P4.13 unchanged | Approved in advance by the user, Dec 2, 2026, on four conditions: no verdict, score, reason text or ghost guide wording changes; the first screen stays within the 200,000-byte budget; axe stays at zero violations; no new network request beyond the page's own files |
| 11 | Dec 3, 2026 | For requirements revision 8, from the user's round 3 review for first-time visitors and judges (task 15, "Round 3: first-time visitors and judges"): one Info_Button component on the toggletip pattern in `src/ui/infodot.ts`, its places and short `tip` texts from `content/glossary.json`, the "New here?" strip with its one session value, the principles table of 04:23.1, and properties P4.16 and P4.17 | Approved in advance by the user, Dec 3, 2026, on the four conditions of requirements revision 8 |
| 12 | Dec 3, 2026 | For requirements revision 9, from the user's design review round 3 of Dec 3, 2026 (task 16, "Design review round 3"): the CORS finding that keeps real listings off the page, the "Check a real listing" section and `--report`, the story opening, light on every first visit (P4.8 changed), the legend, the score's range and the next step, the demo note, the report panel (P4.7's text area is the panel's), the paste form, the axe widths, the close and motion, and the measured first-screen bytes that decide which of them ship | Approved in advance by the user, Dec 3, 2026, on the six conditions of requirements revision 9 |
| 13 | Dec 3, 2026 | For requirements revision 10 and decision 0004 ("The page split at the first screen"): the first screen keeps `index.html`, `styles.css`, `main.js` and the font; the directory's code, the paste form, "Check a real listing", "What is stitched together", "How this was built", the report panel, the close and their styles and copy move to `later.js`, `later.css` and `later.html`, loaded after first paint under headings `index.html` holds. A row for 04:16.11 in "Not property tested". P4.1 to P4.17 unchanged | Approved by the user, Dec 3, 2026 (decision 0004) |
| 14 | Dec 3, 2026 | For requirements revision 11 (task 17, two bugs found on the live page): the report's listing lines come from each field's raw value in the card's order, a missing field as "not listed" (04:10.14, "Report builder"; P4.6 changed, its generator now gives the result's listing in the spec 02 shape of `unghost.check.listing`, field objects and the two derived keys, where it gave plain values); a fired hard reason carries the scoring rule of 02:8.2 filled with the result's score (04:2.15, "Reason panel"; P4.1 changed). The 04:24.5 to 04:24.7 row of "Not property tested" names the pasted listing with missing fields | Asked for by the user, Dec 3, 2026 |
| 15 | Dec 3, 2026 | For requirements revision 12 (task 18, the 404 for `/favicon.ico` on the live page): `img-src 'self' data:`, the one allowance the inline icon needs, with its reason ("Content Security Policy and meta headers"); the icon drawn by `faviconLink` in `scripts/landing.mjs` from the light `--ground` and `--ink` of `tokens.css` into the head of `index.html` and `later.html` (04:13.6); `console.spec.ts` (04:15.8). Rows for 04:13.6 and 04:15.8 in "Not property tested". P4.1 to P4.17 unchanged | Asked for by the user, Dec 3, 2026 |

Numbering rule, as in the requirements: a property number is never reused. Properties are numbered `P4.<n>` and each ends with a `Validates:` line citing `04:<req>.<criterion>`, per `testing.md`.

## Overview

The Haunted Directory is one static web page under `apps/web/`, built to static files and hosted on GitHub Pages. It shows the six synthetic demo listings of spec 02 as directory cards and runs the real spec 02 check on each of them in the visitor's browser, through Pyodide (Python compiled to WebAssembly) in replay mode. No server, no account, no network traffic other than loading the page's own static files, fonts and Pyodide.

The design has three loads to carry:

1. Run `unghost.cli.main.main` unchanged under Pyodide, on the replay check path only, with every file served from the page's own origin.
2. Show each verdict and its cited reasons as a directory card that looks like what the records say, with the signature fade when the visitor checks the directory.
3. Prove, in CI, that the page and the command line agree byte for byte on every demo listing, and that the page is accessible, private and offline.

Two facts shape the whole design and are measured before any UI code is written:

- Whether the replay check runs through `main` under Pyodide with a small set of import shims. The first task is a spike that answers this. If it fails, a decision record switches the page to a build-time fallback (04:1.14 to 04:1.17).
- The engine payload size and the check timing. The engine payload budget is 15 MB (04:16.5); if the spike measures more, the `ssl` shim is tried first (04:1.12) and only a decision record with the measured number raises the budget (04:16.8, 04:16.9). The other budgets of requirement 16 are set from the spike measurement in revision 3 ("Budgets").

Both were measured on Nov 26, 2026 (revision 3, "Result of the spike"). The replay check runs through `unghost.cli.main.main` under Pyodide 0.27.8 with one shim (`os.link`), and all eight results equal the command line byte for byte. The engine payload is 7,383,163 bytes with gzip, under the 15 MB budget, so the `ssl` stub is not used and no decision record was written. The build-time fallback of 04:1.14 to 04:1.17 is not built.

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
| `lighthouse` | Measures LCP and the performance score of 04:16.2 under its default mobile throttling; runs in CI only, and nothing from it ships. (Added in revision 3, answer 5.) |

Vendored at build time, not from npm, each pinned with a recorded SHA-256:

| Vendored | Source | Why |
|---|---|---|
| Pyodide 0.27.8 runtime, standard library and the packages it loads | the full release tarball `pyodide-0.27.8.tar.bz2` (388,850,639 bytes, SHA-256 `cc72c2ec27cc018d8c20a4b8811bfdd1301f600d6b76250886fb455e62ed20a8`, equal to the digest GitHub lists for the release asset), from which the build copies into `apps/web/vendor/pyodide/` only the files of the payload table ("Result of the spike") | runs the `unghost` wheel in the browser (04:1.7). Pyodide 0.27.8 runs Python 3.12.7, which satisfies `requires-python >=3.12,<3.13`. The full tarball is needed: the core tarball (`pyodide-core-0.27.8.tar.bz2`) holds no `ssl` and no `urllib3`. (Changed in revision 3: version pinned and tarball named.) |
| The `unghost` wheel | built from `services/pipeline` by the build script | the check code itself, unchanged (04:1.1, 04:17.10). Its SHA-256 changes with the code and is recorded per build in `build-info.json`. |
| `rfc8785` 0.1.4, `defusedxml` 0.7.1 wheels | pure Python wheels from the PyPI URLs in `uv.lock`, hashes equal to the lock | imported on the replay check path (see the import graph); not Pyodide packages. |
| `openpyxl` 3.1.5, `et_xmlfile` 2.0.0 wheels | pure Python wheels from the PyPI URLs in `uv.lock`, hashes equal to the lock | imported on the replay check path. Pyodide 0.27.8 has no `openpyxl` or `et_xmlfile` package, so they are vendored like `rfc8785`. (Added in revision 3.) |
| One variable font file, Source Sans 3 upright (SIL Open Font License 1.1), `.woff2`, subset to Latin if that helps the first-screen budget, with its licence file `OFL.txt` shipped beside it | the upstream Source Sans 3 release, self-hosted | a humanist sans with tabular figures (design-system.md, "Type"); one file, `font-display: swap`. |

The font is Source Sans 3, a humanist sans, variable, self-hosted, as design-system.md ("Type") asks. Before it is vendored, the build task:

1. confirms that the variable file carries tabular figures, the `tnum` OpenType feature, by reading its GSUB feature list, and stops if it does not (if `fontTools` does the reading and subsetting, it is a pinned development dependency of the build task with its one-line reason, and nothing from it ships);
2. records the licence file, `OFL.txt` from the same release, which ships beside the font in the build output, as the licence requires;
3. subsets the file to Latin (keeping the `tnum` feature and the variable axis) if the subset is smaller and the first-screen budget of 04:16.1 needs it, and confirms `tnum` again on the subset;
4. records the SHA-256 of the shipped font file and of `OFL.txt` in this design, in the revision that follows the build task, and in `build-info.json`; the build fails if either file's SHA-256 differs from the recorded value.

The page sets `font-variant-numeric: tabular-nums` on scores, counts, dates and hashes. The one `.woff2` counts against the first-screen budget.

#### What task 6.1 found and shipped (revision 7)

Step 1 stopped as written: no font in Source Sans 3 release `3.052R` (the latest stable release) has a `tnum` feature in GSUB, static or variable. Its figures are tabular by default, and `pnum` switches them to proportional. Revision 7 replaces the `tnum` check with what the feature exists to give:

1. `apps/web/scripts/font.py` (run by hand, writes nothing) instantiates the variable upright file at every weight from 200 to 900 in steps of 100 and confirms that the ten digits 0 to 9 share one advance width at each weight. Measured, in font units: 472, 479, 497, 505, 513, 528, 534 and 540 at weights 200 to 900. `font-variant-numeric: tabular-nums` stays in the stylesheet; with no `tnum` feature the browser keeps the default figures, which are the tabular ones.
2. The font ships unchanged, never subset. The licence reserves the font name "Source", and a subset is a Modified Version under the SIL Open Font License, so a subset served as "Source Sans 3" would need a new name or Adobe's permission. Step 3 is therefore not taken.
3. The release assets hold no `OFL.txt`. The release tag's `LICENSE.md` is the OFL 1.1 text with the copyright and the Reserved Font Name, and it ships as `dist/fonts/OFL.txt` with its bytes unchanged.
4. `fontTools[woff]` 4.69.1 is a pinned development dependency for `font.py` only. The build (`scripts/build.mjs`) downloads the pinned asset and licence, checks their SHA-256 values, takes the font out of the zip and checks its SHA-256 before it copies anything into `dist/fonts/`, so the build needs neither `fontTools` nor anything committed under `apps/web/vendor/`.

| File | Source | Bytes | SHA-256 |
|---|---|---|---|
| Release asset `WOFF2-source-sans-3.052R.zip` | release `3.052R` | 3,850,565 | `d7f6724027fe5ca0bab44d6121284f1fa8f66dec5f2864aa969aed347041ac95` |
| `SourceSans3VF-Upright.ttf.woff2`, shipped as `dist/fonts/SourceSans3VF-Upright.ttf.woff2` | the asset member `WOFF2/VF/SourceSans3VF-Upright.ttf.woff2`, weight axis 200 to 900 | 170,188 | `5f16566f7a40d39b339ad26be151fa5a1ab1f0c2574c7a2e619765584a1acbd8` |
| `LICENSE.md` of tag `3.052R`, shipped as `dist/fonts/OFL.txt` | the release tag | 4,579 | `89ad2c4f66dd29127527493e729c31e731f111cf10faf5774c3db9275ed0c22c` |

The same values are in `apps/web/engine-lock.json` under `font` and, for the two shipped files, in `build-info.json` as `fontSha256` and `fontLicenceSha256`. The build gate `font` fails the build, naming the file, when either shipped file is missing or its SHA-256 differs from the lock.

First screen after task 6.1, measured from `dist/` with gzip at level 9 (the font is already compressed and counts at its size): `index.html` 2,150, `styles.css` 1,607, `main.js` 16,601, the font 170,188, total 190,546 bytes, 9,454 under the 200,000-byte budget of 04:16.1. The font is 89 percent of the budget, so tasks 6.3 and 6.4 keep the stylesheet and script small. Task 10.3 measures the first screen on the deployed site.

### The build

A build script (Node, run from `apps/web`) produces the static site in a reproducible order:

1. Build the `unghost` wheel from `services/pipeline` with `uv build --wheel`, read its bytes, record its SHA-256. The wheel ships unchanged, with `SafeTransport` present in it (04:17.10).
2. Copy the replay set from `fixtures/check-demo/` into `apps/web/public/replay/`, unchanged and under the same file names: the replay manifest `replay-synthetic.json`, the recorded replies it names, `taxonomy-classes-synthetic.csv` and `deactivation-synthetic.zip`. Record the name and SHA-256 of each file in `replay-hashes.json` (04:1.6 compares against these, and 04:2.13 classifies evidence hashes with them). The names must not change: `unghost.cli.main` writes the Deactivation File's source URL as `file:` plus the base name of the `--deactivation-file` path, so a renamed copy would change the result bytes and break parity.
3. Run the Python extractor `scripts/web/build_evidence.py` (see "Build panel"), which reads `.kiro/EVIDENCE.md` and the spec revision tables as committed at HEAD and writes one static JSON of counts and the last ten evidence rows, after the `pii_lint` gate (04:19.7, 04:19.8, 04:19.11, 04:19.12).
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
| `openpyxl` 3.1.5 (with `et_xmlfile` 2.0.0) | `unghost.check.deactivation` and `unghost.puf.parse` import `from openpyxl import load_workbook` at module level | pure Python wheels at the `uv.lock` versions, vendored, installed by micropip with `deps=False`. Pyodide 0.27.8 has no `openpyxl` or `et_xmlfile` package: `loadPackage(["openpyxl", ...])` throws "No known package with name 'openpyxl'", and `pyodide-lock.json` has no entry for either. (Changed in revision 3: revision 2 planned a Pyodide package.) |
| `defusedxml` 0.7.1 | `unghost.puf.workbook` imports `from defusedxml import ElementTree` | pure Python wheel, vendored, installed by micropip with `deps=False`. |
| `rfc8785` 0.1.4 | `unghost.common.hashing` imports `rfc8785` | pure Python wheel, vendored, installed by micropip with `deps=False`. |
| `urllib3` 2.2.3 | `unghost.common.http_safe` imports `urllib3` at module level | a Pyodide package, `loadPackage("urllib3")` (04:1.11). Pyodide 0.27.8 ships 2.2.3, where `uv.lock` pins 2.8.0. On the replay path `urllib3` is only imported, never called, and the eight spike results equal the command line (which runs 2.8.0) byte for byte. (Version recorded in revision 3.) |
| `ssl` 1.0.0 (with `openssl` 1.1.1w) | `unghost.common.http_safe` imports `ssl` at module level | an optional Pyodide package; `loadPackage("ssl")` brings `openssl` (04:1.11). It is imported and never used on the replay path, because `SafeTransport` is never constructed. |

`unghost.common.http_safe` is imported for `FetchResult`, `Hop` and `Limits` (dataclasses) by `check/nppes.py`, `check/replay.py` and `puf/fetch.py`. Its module body imports `socket`, `ssl` and `urllib3`, so they must be importable even though nothing on the replay path connects. `socket` imports under Pyodide but cannot connect; it is never called on the replay path.

Two more Pyodide packages are loaded to install the wheels, not imported by the check: `micropip` 0.9.0 and its dependency `packaging` 24.2. `micropip` must be loaded before `pyimport("micropip")`. 04:1.8 is read as covering the packages the check imports plus the installer the worker needs before the first check; `boto3`, `botocore` and `pyarrow` are never installed. (Added in revision 3.)

Every Python package is pinned to an exact version with its SHA-256 (04:1.8): the Pyodide packages through `pyodide-lock.json` of the pinned release, whose `sha256` values equal the files the spike served, and the vendored wheels through `uv.lock`, whose hashes equal the wheels the spike downloaded. The build fails if a vendored file's SHA-256 differs from the value recorded here.

| File | Version source | SHA-256 |
|---|---|---|
| `ssl-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl` | `pyodide-lock.json` | `1af0b011a3043331a8a2a358832dcee736deff73a55ad0393222ea533942094a` |
| `openssl-1.1.1w.zip` | `pyodide-lock.json` | `20b92cd9b9adb1a739af9f93772b60c084203aacf63ae1b2353951bd80c97f08` |
| `urllib3-2.2.3-py3-none-any.whl` | `pyodide-lock.json` | `902ea205c74f46402ea539ac68a7095117d20734c7ee6b7a6de1ca88224604f9` |
| `micropip-0.9.0-py3-none-any.whl` | `pyodide-lock.json` | `034f22763607744f982d2911170c50b496a38b8ba0535e5a09618475b1d7b051` |
| `packaging-24.2-py3-none-any.whl` | `pyodide-lock.json` | `fbf6a5ace596eb8e28fe0089ecfc0bca2eb3930563e9ca06acb98ea5302b99f7` |
| `rfc8785-0.1.4-py3-none-any.whl` | `uv.lock` | `520d690b448ecf0703691c76e1a34a24ddcd4fc5bc41d589cb7c58ec651bcd48` |
| `defusedxml-0.7.1-py2.py3-none-any.whl` | `uv.lock` | `a352e7e428770286cc899e2542b6cdaedb2b4953ff269a210103ec58f6198a61` |
| `openpyxl-3.1.5-py2.py3-none-any.whl` | `uv.lock` | `5282c12b107bffeef825f4617dc029afaf41d0ea60823bbb665ef3079dc79de2` |
| `et_xmlfile-2.0.0-py3-none-any.whl` | `uv.lock` | `7a91720bc756843502c3b7504c77b8fe44217c85c537d85037f0f536151b2caa` |

### Installing the wheel

The worker (changed in revision 3, as the spike ran it):

1. `loadPyodide()` from the vendored runtime.
2. `await pyodide.loadPackage(["ssl", "urllib3", "micropip"])` from the vendored Pyodide package tree. `ssl` brings `openssl`, and `micropip` brings `packaging`.
3. Install the five vendored wheels, `rfc8785`, `defusedxml`, `openpyxl`, `et_xmlfile` and `unghost`, each fetched from the own origin by URL, with `deps=False` so micropip does not try to resolve the wheels' metadata dependencies (`boto3`, `pyarrow`, and the rest), which are not on the path and are not shipped. From JavaScript the call is `micropip.install.callKwargs(urls, { deps: false })`. A plain second argument, `micropip.install(urls, { deps: false })`, is taken as the positional `keep_going`, so micropip resolves dependencies and tries PyPI; in the spike the route blocked that request.
4. Apply the `os.link` shim (below) before the first check. Ready is reached after this step.

### Import and file-system shims

Listed by module and function name (04:1.9). The spike applied each shim only after the bare import or call failed under Pyodide. (Statuses changed in revision 3, from the spike.)

| Shim | Module and function | Reason | Status |
|---|---|---|---|
| `os.link` | `os.link`, used by `unghost.common.storage.LocalBlobStore.put_if_absent` for an atomic hard link from a temporary file | `os` has no `link` in Pyodide 0.27.8 (`hasattr(os, "link")` is False). The shim sets `os.link` to a function that raises `FileExistsError` when the target exists and otherwise renames the temporary file into place with `os.replace(src, dst)`; `put_if_absent` then unlinks the temporary file with `missing_ok=True`. The rename is atomic enough in a single-threaded worker and keeps the write-once contract. Without the shim, `put_if_absent` raises `AttributeError` from `unghost.check.run_kind.write_run_kind`, before `run_check`, so the exception is not caught by `main` and escapes it with no exit code. The worker therefore applies the shim before the first check, as step 4 of "Installing the wheel", never on a first failure. | confirmed by the spike: needed, and all eight results equal the command line with it |
| `ssl` package size | replace the `ssl` Pyodide package with a stub module exposing the names `http_safe` reads at import (`SSLError`, `SSLCertVerificationError`, `create_default_context`, `CERT_REQUIRED`) | only if the measured engine payload with real `ssl` is over 15 MB (04:1.12), and always before the budget can be raised (04:16.8). The stub is never called on the replay path, so it only needs to import. | not needed: the payload with the real `ssl` package is 7,383,163 bytes gzip, under 15 MB, so the spike did not try the stub and the real `ssl` package ships. Kept as the documented fallback of 04:1.12 if a later build's payload exceeds 15 MB |

Not a shim, but found with them: `openpyxl` and `et_xmlfile` load as vendored wheels, and `micropip` is in the `loadPackage` list ("Installing the wheel"). No other shim was needed. `threading.Lock` works in Pyodide (locks exist; threads cannot start, and the check starts none). `time.sleep` is reached only by `SystemClock.sleep` (never used in replay) and by the Windows `os.replace` retry in `put_if_match` (not reached when `os.link` succeeds or is shimmed to rename). `importlib.resources.files` reads data files packaged in the wheel (`check/data/*.csv`), which ship inside the wheel.

### Calling `main`

The worker runs each check exactly as a demo command does (04:1.2, 04:1.3):

- Build `argv` as a list of strings: `["check", "--listing", "<memfs path>", "--replay", "<memfs replay dir>", "--out", "<fresh memfs dir>", "--json"]`, with `--deactivation-file <memfs path>` added exactly when the listing's demo command has it (04:1.3) or for any pasted listing (04:1.4).
- Place the replay set in MEMFS once, at a fixed directory, from the vendored files, under their committed names: the manifest `replay-synthetic.json`, the five replies it names under `replies/`, `taxonomy-classes-synthetic.csv` and `deactivation-synthetic.zip`, 8 files and nothing else from `fixtures/check-demo/`. Place the listing JSON at a MEMFS path and remove it after the check. The deactivation file is the vendored `deactivation-synthetic.zip`. The spike ran this way (MEMFS listed before each check: the 8 files plus the one listing) and got the same results as with the whole `fixtures/check-demo/` folder in place. (Changed in revision 3.)
- Each check gets a fresh, empty MEMFS directory as `--out` (04:1.5). After the result is read, the worker removes that directory, so nothing from one check reaches another.
- Capture `sys.stdout` for the one JSON line `main` prints with `--json`, and `sys.stderr` for the log lines and any CLI message. `main` returns an `int` exit code; it does not call `sys.exit`, so the return value is read directly. A non-zero code, or a raised exception crossing the worker boundary, is reported to the main thread as a check error (04:8.7). Some exceptions escape `main` with no exit code (the spike's missing `os.link` did), so the worker catches around the call and reports the error class with `exitCode: null`.
- The worker parses the captured stdout as JSON into a `CheckResult` and posts it to the main thread. The page computes no label, score or reason (04:2.3).

### SHA-256 gate on start

When the worker becomes ready, before the first check, it compares the SHA-256 of every replay set file in MEMFS against the value the replay manifest records (`requests[].sha256`, `classes.sha256`) and against the SHA-256 the build recorded for the same file in `fixtures/check-demo/` (04:1.6). Any mismatch puts the engine in `failed` with the file named.

### The in-memory evidence chain

Each check runs the spec 02 Check_Coordinator, which appends evidence lines and publishes an anchor into the `--out` MEMFS directory (seen in the probe: `evidence/chain/*.json`, `evidence/head.json`, `evidence/anchors/*.json`). The page reads those lines for the Technical view (requirement 20), then discards the directory. They are never the product evidence chain.

## The spike

The spike is the first task of spec 04 (04:1.13). It is a throwaway page plus a measurement script, not the product.

What it runs (the plan of revision 2; the spike corrected the load plan as "Installing the wheel" now says):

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

### Result of the spike

Recorded in revision 3 (04:1.13). Tasks 1.1 to 1.3 ran on Nov 26, 2026 (Nov 27, 2026 01:54 to 02:00 UTC) on a dev laptop, not in CI: headless Chromium 159.0.8154.6 driven by Playwright 1.65.1, no throttling, a local static server on 127.0.0.1, every request to another origin aborted and recorded. Repository HEAD was `37a137642883ce8ff3bd554ebf46864f345ece01` for task 1.2 and `94175fba9dc89db674f0dcb0546aee5062a7043f` for task 1.3, with no change to `services/pipeline` or `fixtures/check-demo` between them. The throwaway code and raw records are in `reports/tmp/spike-04/` (gitignored); `result.md` there holds every number below.

Outcome: the spike passed. The replay check runs through `unghost.cli.main.main`, unchanged, under Pyodide 0.27.8 (Python 3.12.7, platform `emscripten_3_1_58`, ABI `2024_0`), pinned by the full tarball's SHA-256 `cc72c2ec27cc018d8c20a4b8811bfdd1301f600d6b76250886fb455e62ed20a8`.

- The oracle: each of the six demo commands of `fixtures/check-demo/demo-synthetic.json` with `--json`, plus the `unknown-two-candidates` listing with `npi` set to 3000000067 and to 3000000075 and `--deactivation-file`, run with `uv run unghost`, written as canonical JSON (RFC 8785). The six labels and scores equal the demo manifest. Both picks give `UNKNOWN` 0 with `resolution` `null`. A second oracle run gave identical bytes.
- All eight results from the page's worker equal the oracle byte for byte (canonical JSON equal and raw file SHA-256 equal): `ghost-deactivated`, `ghost-no-such-provider`, `ghost-specialty-mismatch`, `likely-ghost`, `records-match`, `unknown-two-candidates`, and both picks. This held in three runs with one Pyodide instance running all eight in sequence, as the page will, and in a fourth browser with a new instance per check, so one instance against fresh instances changes no result.
- Shims: `os.link` needed and confirmed; the `ssl` stub not needed ("Import and file-system shims"). Load plan corrections: `openpyxl` and `et_xmlfile` as vendored wheels, `micropip` and `packaging` loaded, `callKwargs`, the full tarball ("How unghost.check loads in Pyodide").
- No request left the origin in any of the four browsers; every request was answered 200.
- No decision record was written: the payload is under 15 MB, so 04:16.8 does not apply.

Engine payload, from the static server's log of the worker's requests, the same 24 files in all three timed runs. Compressed sizes are `node:zlib` on the served bytes: gzip at Node's default level 6 (the "as served" estimate) and brotli at quality 11. `pyodide.mjs` is not fetched, because the worker uses `pyodide.js`.

| File | Kind | Raw | gzip default | brotli 11 |
|---|---|---:|---:|---:|
| worker script (spike's `worker13.js`) | worker script | 4,417 | 1,806 | 1,595 |
| `pyodide/pyodide.js` | Pyodide runtime | 14,913 | 6,005 | 5,426 |
| `pyodide/python_stdlib.zip` | standard library | 2,360,738 | 2,323,469 | 2,308,318 |
| `pyodide/pyodide.asm.js` | Pyodide runtime | 1,255,688 | 237,121 | 196,157 |
| `pyodide/pyodide-lock.json` | Pyodide runtime | 129,150 | 25,777 | 21,528 |
| `pyodide/pyodide.asm.wasm` | Pyodide runtime | 10,105,545 | 3,243,304 | 2,269,189 |
| `pyodide/ssl-1.0.0-cp312-cp312-pyodide_2024_0_wasm32.whl` | package `ssl` | 63,630 | 63,317 | 63,634 |
| `pyodide/openssl-1.1.1w.zip` | package `openssl` (for `ssl`) | 2,025,919 | 800,830 | 649,261 |
| `pyodide/urllib3-2.2.3-py3-none-any.whl` | package `urllib3` | 128,338 | 125,489 | 124,351 |
| `pyodide/micropip-0.9.0-py3-none-any.whl` | package `micropip` | 114,896 | 110,526 | 109,186 |
| `pyodide/packaging-24.2-py3-none-any.whl` | package `packaging` (for `micropip`) | 71,930 | 70,098 | 69,478 |
| `wheels/rfc8785-0.1.4-py3-none-any.whl` | wheel | 9,240 | 8,757 | 8,664 |
| `wheels/defusedxml-0.7.1-py2.py3-none-any.whl` | wheel | 25,604 | 24,383 | 24,167 |
| `wheels/et_xmlfile-2.0.0-py3-none-any.whl` | wheel | 18,059 | 17,192 | 17,065 |
| `wheels/openpyxl-3.1.5-py2.py3-none-any.whl` | wheel | 250,910 | 234,937 | 230,120 |
| `wheels/unghost-0.1.0-py3-none-any.whl` | wheel | 87,105 | 83,172 | 82,028 |
| `replay/replay-synthetic.json` | replay set | 1,666 | 571 | 499 |
| `replay/replies/reply-empty-synthetic.json` | replay set | 41 | 53 | 45 |
| `replay/replies/reply-3000000034-synthetic.json` | replay set | 931 | 418 | 353 |
| `replay/replies/reply-3000000042-synthetic.json` | replay set | 935 | 422 | 356 |
| `replay/replies/reply-3000000059-synthetic.json` | replay set | 932 | 417 | 349 |
| `replay/replies/reply-search-jordan-synthetic.json` | replay set | 1,817 | 468 | 383 |
| `replay/taxonomy-classes-synthetic.csv` | replay set | 149 | 104 | 81 |
| `replay/deactivation-synthetic.zip` | replay set | 4,511 | 4,527 | 4,481 |
| **Total, 24 files** | engine payload | **16,677,064** | **7,383,163** | **6,186,714** |

The `.zip` and `.whl` files are already compressed and gain 0 to 4 percent from gzip. The real `ssl` package plus `openssl` cost 864,147 bytes gzip of the total. The eight listings checked are not engine payload: 1,802 bytes raw, 1,403 gzip, 1,262 brotli.

Timings, on the worker's own clock (`performance.now()` in the worker, so worker start includes `importScripts` of `pyodide.js`). Ready is the point after the wheels are installed and the shim applied. A check time is the `main` call only. Three runs, each a fresh browser, no throttling, dev laptop, not CI.

| Measure | Median | Max |
|---|---:|---:|
| Worker start to ready | 5,266 ms | 12,352 ms |
| `ghost-deactivated` (the first check in the instance) | 1,275.5 ms | 2,268.1 ms |
| `ghost-no-such-provider` | 102.3 ms | 146.5 ms |
| `ghost-specialty-mismatch` | 30.4 ms | 416.3 ms |
| `likely-ghost` | 29.6 ms | 82.4 ms |
| `records-match` | 16.8 ms | 37.9 ms |
| `unknown-two-candidates` | 20.4 ms | 28.1 ms |
| `unknown-two-candidates-pick-3000000067` | 43.2 ms | 48.7 ms |
| `unknown-two-candidates-pick-3000000075` | 38.1 ms | 56.4 ms |

The first check in an instance carries the import of `unghost.cli.main` and the modules below it, so it takes 1.1 to 2.3 seconds, whichever listing it is: with a new instance per check, every check took 761 to 2,074 ms. Run 1 was the first browser launch after a pause and was slower in every stage (ready 12,352 ms against 5,266 and 4,502 ms); the files and requests were the same. The page saw ready 8 to 12 ms after the worker did.

The throwaway page's first screen was 594 bytes gzip. The product page did not exist yet, so that number says nothing about 04:16.1.

### Budgets

Set in revision 3 from the spike measurement ("Result of the spike"). Each value is a ceiling the build fails against. The engine payload budget is fixed at 15 MB by requirements revision 3 and changes only by the steps below. As with 15 MB, 200 KB is taken as 200,000 bytes.

| Budget | Criterion | Value | Measured | Why this value |
|---|---|---|---|---|
| First screen, compressed, excluding the engine payload | 04:16.1 | 200 KB (200,000 bytes) | not yet: the throwaway page's 594 bytes gzip says nothing about the product page | The spike had no product page, so the value stays at the revision 1 proposal, as a ceiling. Task 10.3 measures the real first screen (HTML, CSS, JavaScript and the font) and records the number; the budget changes only by a later design revision with that measurement beside it. |
| Engine payload, compressed | 04:16.5, 04:16.8, 04:16.9 | 15 MB (15,000,000 bytes), raised only by a decision record | 7,383,163 bytes gzip (6,186,714 brotli); 14,245,404 bytes if `pyodide.asm.wasm` is served uncompressed | Fixed by requirements revision 3. The measured payload is under it by 7,616,837 bytes gzip, and by 754,596 bytes even with the `.wasm` uncompressed, so `build.config.json` keeps 15,000,000 and `enginePayloadDecision` stays `null`. |
| Per demo check, CI headless Chromium, no throttling | 04:16.6 | 3 seconds (3,000 ms) | max 2,268.1 ms, median 1,275.5 ms (the first check in an instance); every later check at most 416.3 ms | Kept at 3 seconds. The slowest check measured, 2,268.1 ms, is the first in the instance and carries the imports; 3 seconds leaves 731.9 ms, about 32 percent above it, for CI runners, which the spike did not measure and which may be slower than the dev laptop. Each check is measured on its own, so the first check meets the same budget as the rest. If CI measures a check above 3 seconds, the test fails and the budget changes only by a design revision with the CI number beside it. |
| Engine load timeout before `failed` | 04:8.6 | 60 seconds (60,000 ms), from worker start to ready | max 12,352 ms, median 5,266 ms, from a local server with no throttling | Kept at 60 seconds. The spike measured no network transfer: at Lighthouse's default mobile throttling (simulated slow 4G, 1,638.4 Kbps down), the 7,383,163 gzip bytes take about 35 seconds, and the measured max of 12,352 ms on top gives about 48 seconds. 60 seconds leaves about 12 seconds of margin over that, and about 5 times the measured local max, so a slow but working load does not end in `failed`. If task 10.3 finds the `.wasm` served uncompressed, the same transfer takes about 68 seconds and this timeout gets a design revision with that measurement. |

Whether GitHub Pages compresses `application/wasm` with gzip was not measured: the spike ran on a local server. Task 10.3 measures, on the deployed site, the bytes transferred per file and the `Content-Encoding` of `pyodide.asm.wasm`, and records them in the CI job summary with the other numbers of 04:16.7. The spike took gzip as the governing number for 04:16.5, not brotli.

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
- the public source in plain words with the technical name second (04:2.6), from `content/haunted-directory/sources.json`, one entry for each of the six `source` values of "Data models" (changed in revision 4: `state-licence` and `directory` added).
- for a reason that cites a record, the date of the cited source version in the UI date form; for a reason that cites none, the plain reason from `detail` (04:2.7).
- for each `source_record_ref` entry, the evidence hash: the full 64 hex characters available to assistive technology and to copy, with its origin by the case `classifyRef` finds (04:2.8, 04:2.13): the replay set file's name, "the listing as shown", or "built in your browser from {file}" with the full SHA-256 of the source file beside it; or, for an entry that fits no case, the sentence "This page cannot name the file this hash came from." and no file name (04:2.14).
- every note, including the replay note (04:2.10).
- for a reason with `kind` `hard` and status `fired`, after its points, one `p[data-field="hard-rule"]` with `page.json` `panel.hardRule` filled with the result's `score` (04:2.15, revision 14). The words restate 02:8.2 (`score.py`: `HARD_FLOOR = 90`, `max(90, soft sum)` capped at 100); the page fills in the score the result gives and adds nothing it computed (04:2.3). The points stay "{points} points", so 04:2.5 and the parity test's integer check hold.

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

### Picking a candidate

Added in revision 3. A pick reruns the check with `npi` set to the candidate's NPI (04:5.3, 04:5.4), and the card shows the result spec 02 returns unchanged. Which sentence goes with it depends on whether the candidate's lookup by number is a recorded request. The spike showed that the result cannot tell the page this: both picks give `UNKNOWN` 0 with `resolution` `null`, and `NOT_RECORDED` appears only in the `detail` of the `npi_deactivated` and `no_such_provider` reasons ("The NPPES lookup failed (NOT_RECORDED), so this was not checked."). The page parses no `detail` sentence (04:2.13, 04:5.4), so it reads `NOT_RECORDED` from neither.

The page decides from the replay manifest instead, with a pure function `isRecordedLookup(npi, manifest)`:

- it builds the lookup URL the way spec 02 builds it, `unghost.check.nppes.lookup_url`: `https://npiregistry.cms.hhs.gov/api/?version=2.1&number={npi}`, with {npi} the candidate's NPI as a string;
- it returns true exactly when that string equals the `url` of an entry in `requests[]` of the vendored `replay-synthetic.json`, compared as exact strings with no normalization of case, order or encoding, as `ReplayTransport.fetch` looks it up.

True gives the sentence of 04:5.3, false the sentence of 04:5.4. Before the spec 02 change the manifest records `number=` lookups for 3000000018, 3000000026, 3000000034, 3000000042 and 3000000059 only, so both picks give false (04:5.7); after it, the two new entries give true (04:5.8). An example test checks the function against `lookup_url` output for the demo NPIs and both candidates, and the parity test covers the picks themselves (04:3.6). The URL prefix is a constant of the engine code, not visitor-facing text (04:7.11). The same function answers 04:6.5 for a pasted listing's NPI.

### Paste reader

`PasteReader` validates pasted text before the engine sees it (04:6.2), in this order:

1. at most 16,384 bytes in UTF-8; else report the byte count and the limit. The bytes are counted on the text exactly as pasted, a leading byte order mark included (3 bytes); a lone surrogate counts 3 bytes, as `TextEncoder` writes it.
   Then one U+FEFF (byte order mark) at index 0 is removed before rule 2; only one, and only there (added in revision 4). A second one is a JSON error at line 1, column 1, and U+FEFF elsewhere is not JSON whitespace.
2. valid JSON; else report the line and column of the syntax error. JSON is RFC 8259, whose whitespace is space, tab, LF and CR only. The location is the first code unit at which the text stops being the start of any valid JSON text, or the end of the text when it is a valid start that ends too early, so `{"name":"A` is line 1, column 11 (added in revision 4). Line and column are 1-based and counted on the text after the byte order mark is removed. CRLF, LF and a lone CR each end one line, CRLF once; U+2028 and U+2029 do not end a line. The column counts code points since the last line end, so a surrogate pair is one column and a lone surrogate one. `JSON.parse` error messages are not used.
3. one object; else report what was found.
4. only keys from `name`, `specialty`, `address`, `phone`, `state`, `npi`, `last_updated_on`, `accepting`; else name the unknown key.
5. only strings, numbers, booleans or `null` as values; else name the key whose value is an object or array.

Rules 4 and 5 are checked rule by rule, so an unknown key anywhere wins over a nested value anywhere. The first unknown key is the first in the order the text writes it, decoded; `Object.keys` order is not text order, so the reader keeps each top-level member's raw key and raw value token from its own scanner. Duplicate keys are not a failure; every member counts.

Then the 1/2 NPI refusal (04:6.10, checked before any check per 04:6.4): if the `npi` value, as a string or a number written in digits, starts with 1 or 2, run no check, show the "paste refused" state, and say "This demo checks synthetic listings only, and every synthetic NPI starts with 3."

What "starts with" means (added in revision 4, as task 3.1 chose it and P4.5 tests it): for a string, the first character after leading whitespace, where whitespace is the 29 code points for which Python's `str.isspace()` is true (CPython 3.12), because the engine strips exactly that before it reads an NPI (`unghost.check.listing._text`); so `" \t2000000000"` is refused. For a number, the first character of the number as written in the text: `2` and `1e9` are refused, `-1`, `0.2e1` and `3e-2` are not. Booleans and `null` are never refused. Every `npi` member counts when the key is repeated. The 29 code points are a constant in `src/paste/reader.ts`; it is the one piece of spec 02's text handling the page holds, and only for this refusal.

A listing that passes both is checked by 04:1.4 (with `--deactivation-file`) and shown in a card like a demo listing. At most one pasted card exists: a new paste replaces the earlier one (04:6.8). "Clear the pasted listing" empties the field and removes the card and result from memory (04:6.9). Pasted text is untrusted (04:6.7): every pasted value and every result value enters the page as text, never as HTML, markup, a URL or a style.

For a valid NPI whose lookup is not recorded, and for a name search that is not recorded, the page shows the `UNKNOWN` result spec 02 returns and the exact sentence of 04:6.5 or 04:6.6.

Which sentence, if any (changed in revision 4, the user's decision of Nov 26, 2026): after the engine returns the result of a pasted listing that is not ambiguous, a pure function `recordGap(result, manifest)` in `src/engine/record-gap.ts` decides from the result's structured fields and the vendored replay manifest only. It reads no `detail` sentence and holds no copy of spec 02's name rules; the engine has applied those rules, and the result records what it sent.

- 04:6.5: `npi_source` is `"listed"`, `npi` is set, and `isRecordedLookup(npi, manifest)` ("Picking a candidate") is false. Gives `{ kind: "npi", npi }`, and the sentence takes that `npi`.
- 04:6.6: otherwise, `resolution.queries[0]`, the first name search the engine sent, exists and is not, as an exact string, the `url` of any `requests[]` entry. Gives `{ kind: "name" }`.
- otherwise `null`, and no sentence.

Both comparisons are exact strings with no case, order or encoding normalization, as `ReplayTransport.fetch` looks a request up. An earlier approach of task 3.2, which rebuilt the first registry request in TypeScript from the pasted listing with a port of spec 02's `normalize_name`, `split_name`, `search_url` and the NPI check digit, is not built: it duplicated engine rules the page cannot keep in step with the engine. Example tests over the two synthetic pasted results and the real replay manifest check the rule (`test/record-gap.test.ts`).

### Report builder

`ReportBuilder` builds a plain-text report in the browser from the result alone, with no network request (04:10.2), for a `GHOST` or `LIKELY_GHOST` result (04:10.1). The report contains:

- the listing as shown (each raw field of the result's `listing`), the plain label and the score.
  Revision 14 (04:10.14): the result's `listing` is the normalized listing of `unghost.check.listing`, each of the eight fields a `{raw, reason, value}` object, plus `address_key` and `phone_digits`. The report prints one line per field in the order of `FIELDS` (the card's order): the `raw` value, a string as written and any other value as JSON text, with the card words for the NPI, the last update date and the accepting status. A field that is absent, or whose `raw` is null or whose `reason` is `MISSING`, prints with `page.json` `listing.notListed` ("not listed") in the same template, or `card.noNpi`, or `listing.missing.<field>` for name, specialty, address, phone and state. The two derived keys and any other key are not printed. A plain value in place of a field object is read as the raw value, so results written before spec 02 kept field objects still print. `unghost/cli/report.py` follows the same rule, byte for byte.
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

"How this was built" sits below the cards and the stitched strip (04:19.1). A Python extractor at build time, `scripts/web/build_evidence.py` (named in revision 3, answer 7; the one place a Python helper fits the task, so it reuses `scripts/kiro/_common.py`, `evidence.py` row parsing and `pii_lint.scan_text`), reads, as committed at HEAD, `.kiro/EVIDENCE.md` and the "Revision history" table of every `.kiro/specs/*/requirements.md`, `design.md` and `tasks.md` that has one (04:19.2), and writes one static JSON holding each count, its source paths and the commit (04:19.8). The browser computes no count.

- pbt-failure count: table rows in `.kiro/EVIDENCE.md` whose second cell is exactly `pbt-failure` (04:19.3).
- spec revision count: the number of spec revision rows (first cell a whole number) summed over every file of 04:19.2, with each file's count beside it (04:19.4).
- the last ten rows of `.kiro/EVIDENCE.md` in file order, each with timestamp (date in the UI date form, time in UTC), kind, reference and sentence, inserted as text (04:19.5).
- for each count, the path of every file it was computed from and the full 40-character commit hash (04:19.6).

The extractor reads every file of 04:19.2 from HEAD (`git show HEAD:<path>`), never from the working copy, and then compares each with its working copy (04:19.7, changed in requirements revision 4). For each file that differs, a local build prints a warning naming the file and continues with the HEAD copy; a CI build (the `CI` environment variable is `true`, as GitHub Actions sets it) fails and publishes nothing. The build also fails and publishes nothing if `pii_lint.scan_text` finds anything in the shipped text (04:19.11), or if the shipped text holds a user-home absolute path or a NUCC code (04:19.12). Only the counts and the ten rows ship, never the whole file (04:19.10). Every sentence shown is an evidence row or a fixed label from `content/`, and no label calls a logged failure a bug (04:19.9). Repository links come from `repositoryUrl` in `apps/web/build.config.json`, the one repository URL (04:19.16). When it is set, the panel links to `.kiro/specs/`, `.kiro/hooks/` and `.kiro/steering/` at the build commit, in the form `{repositoryUrl}/tree/{commit}/{path}` (04:19.13). When it is `null`, which only a local build allows, the paths show as text with the sentence of 04:19.14. The deploy job fails before building when it is `null` or differs from the repository the workflow runs in (04:19.15).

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
  // Six values (changed in revision 4): spec 02 emits "state-licence" for licence_expired and
  // "directory" for many_addresses, both not_checked in every demo result.
  source: "nppes-api" | "nppes-deactivation" | "nucc-taxonomy" | "listing" | "state-licence" | "directory";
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
  "commit": "<40 hex>", "pyodideVersion": "0.27.8", "unghostWheelSha256": "<64 hex>",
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
^(?!(.*[\\/])?apps[\\/]web[\\/](node_modules|dist)[\\/]).*(^|[\\/])(content|apps[\\/]web|services[\\/]letters[\\/]templates)[\\/].*\.(md|tsx|json)$
```

(Corrected in revision 6. The revision 5 matcher put its lookahead after the `[\\/]` that follows `apps[\\/]web`, so the slash was already consumed and the lookahead saw `dist/...` or `node_modules/...` with no leading slash: `apps/web/dist/` and `apps/web/node_modules/` paths still matched. The corrected matcher puts one lookahead at the start of the path, so any path holding `apps/web/node_modules/` or `apps/web/dist/`, relative, with backslashes or absolute, is skipped, including a `content/` folder inside either.)

And `copy_lint.py` `SCOPES` gains `apps/web/` (excluding `node_modules/` and the build output) so a run with no path checks it alongside `content/` and `services/letters/templates/` (04:7.10). These two changes are made when spec 04 is built; this design records the new matcher and scope so the change is traceable.

## Style

Tokens and rules from `design-system.md` only, referenced as tokens, never raw values (04:4.10). Both themes are first class: `prefers-color-scheme` by default, a header toggle, the choice stored per visitor, `data-theme` on `html`. `--accent` is used only as a fill for the one primary action ("Check the directory"); the Verified state never occurs here. `--accent-line` carries every accent line, text, border and the focus ring. `--radius` is 0. No gradients, glass, resting shadows, hairline boxes, pill navigation or eyebrow labels. Spec 04 sets `--surface`, `--surface-2`, `--ink-muted`, `--ok`, `--warn`, `--bad` and `--focus`, each passing the contrast rules in both themes. Motion animates `transform` and `opacity` only; the signature fade is the one slower motion. `prefers-reduced-motion` drops drift, blur and fade and shows end states at once (04:14.6). The font is Source Sans 3, one self-hosted variable `.woff2` with `OFL.txt` beside it, `font-display: swap`, with the system sans stack as the fallback; scores, counts, dates and hashes use `font-variant-numeric: tabular-nums`, which the build task confirms the file supports (`tnum`) before vendoring. Headlines fit two lines at 390, 768 and 1440 px; at most five type sizes; exactly one `h1`, on the first screen (04:9.1).

### What tasks 6.2 to 6.4 built (revision 8)

- Tokens in `src/styles/tokens.css`, which the build puts first in the one `dist/styles.css`. Spec 04 values, light then dark: `--surface` `#E6E8EC` and `#11141B`, `--surface-2` `#DCDFE4` and `#1B1F28`, `--ink-muted` `#4A505C` and `#A7AEBB`, `--ok` `#1E6B3A` and `#7CD992`, `--warn` `#7A4E00` and `#F0C05A`, `--bad` `#A3262C` and `#FF8F85`, `--focus` equal to `--accent-line`. Measured: `--ink` at least 14.55:1 on ground and both surfaces in both themes; `--ink-muted`, `--ok`, `--warn` and `--bad` at least 4.88:1 (light `--ok` on `--surface-2`); `--accent-line` at least 6.27:1.
- Type scale, five sizes per page: 34px (48px from 768px) display, 26px section heading, 20px card heading, 17px body, 14px small. Outer margins 16px, 24px from 768px, 32px from 1280px; section gaps 64px, 120px from 768px.
- The card surface is `.card::before`, so translucency, blur and drift never touch text. Surface opacity: 1 for unchecked, records match and unknown (unknown one tone step darker), 0.7 for likely ghost, 0.45 with a 2px blur for ghost and tombstone. The tombstone's surface has cut shoulders (a `clip-path` polygon, no curve). Only the ghost drifts, 4px by 3px over 6 seconds, after its fade.
- The signature move animates `opacity` and `filter` (the 2px blur design-system.md names), the one place a filter animates; every other motion is `transform` or `opacity`. `src/ui/fade.ts` queues the fades: `data-fade` "pending", "running", "done", one card at a time in landing order, ended by `animationend` or a 460ms guard. Under reduced motion a card is "done" at once, and drift, fade and blur stop while the end state's opacity stays.
- The ghost and tombstone figures are SVG drawings inside a `role="img"` element whose `aria-label` is the plain label, plus ". " and the epitaph for the tombstone (04:14.8). The InfoDot's circled "i" is an SVG too, inside a 44px button pulled into the line by negative margins.
- Controls are a tone step with no border; on a card a control takes the ground tone. A link inside a sentence is exempt from the 44px target size, as WCAG 2.2 (2.5.8) exempts inline targets. The header gains the theme toggle, "Dark theme", pressed when the dark theme is on.
- Card snapshots are kept per platform; the Windows baselines are committed, and Linux baselines for CI are an open question.

### Design review fixes (revision 9, task 6.5)

From the user's design review of task 6 on Dec 1, 2026. After a check, a GHOST card looked almost like a RECORDS_MATCH card, because the fade lowered the opacity of a surface that was close to the ground colour. The signature moment must read at a glance.

- Card states. Every living state (unchecked, records match, unknown) has a solid surface and a 2px solid `--ink` border. GHOST: the surface fades to nothing (opacity 0, with the same 400ms fade), the border becomes 2px dashed `--ink-muted`, the listing text moves to `--ink-muted` (7.42:1 on ground in the light theme, 9.19:1 in the dark one), and a decorative ghost shape about 120px tall, at low opacity and `aria-hidden`, sits behind the content at the top right and carries the drift. LIKELY_GHOST: a 2px dashed `--ink-muted` border, the surface at 0.5, no shape. Tombstone: a headstone, the surface `--surface-2` with a pointed top 40px tall cut by `clip-path`, no border, and the epitaph as its own block, the inscription, right after the verdict row. Under reduced motion every end state keeps every difference except motion. Each state still carries its label as a word.
- The border is 2px, not the 1px of the review: design-system.md forbids "a hairline, a 1px box", and its rule is that the file wins over a request and the difference is said. A 2px border keeps the solid and dashed difference the review asks for. The style lint now allows a border of 2px or more, solid or dashed, in a token colour, and still fails a 1px or hairline border.
- Card order. First the verdict row: the plain label, the Ghost Score and, for a ghost or a tombstone, the state glyph. Then the listing: the name, a line with the specialty, the address and the phone, and a line with the NPI, the last update and the accepting status, the items separated by a decorative middle dot. In the Simple view the state is not shown on its own when the address holds it (04:4.1, requirements revision 6), and the raw label code shows only in the Technical view (04:2.1). Then the fired count and reasons, the actions row and the reason panel. Both stay in the DOM, so the parity and render tests still read them; the page hides them with CSS by the `data-view` attribute `main` now carries.
- Actions. "Show the reasons" and the report control sit in one `.card-actions` row, which may wrap, in a secondary style: no fill and a 2px solid `--ink` border, so they differ from the one primary fill. The reason panel follows the row. The DOM contract changes: the report slot is the last child of the actions row, not of the card, and the pick and paste outcome sentences go before the actions row.
- The guide. A Ghost_Guide message about one listing (the ghost, tombstone, likely ghost, records match and unknown situations) sits directly after that listing's card, the card's `aria-describedby` names it, and it shows a small ghost mark (`aria-hidden`). Messages about the whole directory or the paste box stay in the slot above the cards.
- First screen. From 1200px wide, `main` is two columns: the opening text on the left, the directory on the right, and the paste box and the stitched strip across both below. So at 1440 by 900 the verdict rows of the first two cards are in view before and after the check. At 768 and 390px the page stays one column.
- The two Senate numbers use the display size, so the page keeps five type sizes.
- Dark `--surface` is `#1C212B` and `--surface-2` `#272D39` (1.27:1 and 1.48:1 against the ground, from 1.08:1 and 1.15:1). Measured: `--ink` at least 12.34:1, `--ink-muted` at least 6.19:1, `--ok`, `--warn` and `--bad` at least 6.26:1, `--accent-line` at least 11.92:1 on both.
- The visual spec is skipped on Linux while no Linux card baselines are committed, with a reason that names the `visual-baselines-linux` job of `.github/workflows/ci.yml`, a `workflow_dispatch` job that runs the spec on Ubuntu with `--update-snapshots=missing` and uploads the new baselines as an artifact. The user ordered this skip; testing.md otherwise forbids one, so it is an open question until the baselines are committed.

### Design review round 2 (revision 10, task 13)

From the user's design review round 2 on Dec 2, 2026 (requirements revision 7). No verdict, score, reason text or ghost guide line changes; the first screen keeps to 200,000 bytes; axe stays at zero violations; the page makes no new request.

- The payoff line (04:8.14). `src/ui/payoff.ts` exports the pure `payoffLine(cards, words, labels)`: given the demo card states in manifest order, it returns `null` unless every card holds a verdict, and otherwise `{ headline, parts, total, count }`, where `count` is the number of `GHOST` and `LIKELY_GHOST` results, `headline` fills `page.json` `payoff.headline` ("At least {count} of {total} listings look like ghosts") and `parts` holds one filled `payoff.part` ("{label}: {count}.") per label in the order `GHOST`, `LIKELY_GHOST`, `RECORDS_MATCH`, `UNKNOWN`, zero counts included. `visibleStatus` carries it as `payoff`. `main.ts` draws it in `[data-field="payoff"]` right after the directory heading: `[data-field="payoff-headline"]` at the display size and `[data-field="payoff-split"]` at body size. The block is not a live region. While it shows, the `role="status"` progress sentence is `hidden`, so the progress line and the payoff never both show and the status region does not read the payoff. While any demo card is unchecked, checking or in error, the payoff is `null` and the progress sentence shows as before.
- Its announcement (04:14.11). The first time on a page load that a result makes `payoffLine` non-null, `finish` writes the verdict announcement and the payoff (headline, then the parts) into the live region of 04:14.3 in one write. A later change, a pick on the two-candidates card for example, redraws the visible line and announces only its own verdict. The a11y test's count of one write per verdict therefore holds.
- The stitched panels (04:11.1, 04:11.2, 04:11.6, 04:11.7). `stitched.json` items gain `what` and `adds`; `kinds.real` becomes "Real"; the section gains `closing`. `landing.mjs` writes each item as `li[data-stitched-item]` holding an `h3` name, `[data-field="stitched-what"]`, `[data-field="stitched-adds"]`, and a line with the badge `[data-field="stitched-kind"]` and the note, the Pyodide item adding its version and commit; then `[data-field="stitched-closing"]` and the NUCC sentence. Panels 2 to 4 start with a `span.stitches` (`aria-hidden="true"`) of five `i` elements; each `i` draws a cross stitch from two 2px by 14px bars in `--ink`, rotated plus and minus 45 degrees, centred in the 24px seam between two panels. From 1200px the four panels sit in one row and the seam is vertical; below 1200px they stack and the seam is horizontal. The panels alternate `--surface` and `--surface-2`, so the strip reads as one patchwork, not a grid of identical cards. The badge is body text at weight 700 with a 2px border, solid `--ink` for "Real" and dashed `--ink-muted` for "Synthetic stand-in", the same solid and dashed difference the cards use for living and ghost. Every text in the section is at body size or larger, and `--ink-muted` text there is at least 17px.
- The Build_Panel (04:19.5, 04:19.13, 04:19.17). Each count is a `.build-figure`: the number at the display size (`[data-field="pbt-count"]`, `[data-field="revision-count"]`), its label, and one sentence from `build-panel.json` (`pbtSentence`, `revisionsSentence`). The per-file list, the source paths and the commit go inside `details[data-field="count-details"]`, closed on load, its summary `detailsSummary`. Each evidence row is `li[data-evidence-row]`: a head line with `[data-field="row-when"]` and `[data-field="row-kind"]` (the small size, ink, a 2px solid border), then `[data-field="row-sentence"]`, then, when `cutRow` cuts, `details` with summary `rowMore` and `[data-field="row-rest"]`. `[data-field="row-ref"]` stays in the DOM and shows only in the Technical view, as the raw label code does (revision 9). The repository links keep the form `{repositoryUrl}/tree/{commit}/{path}`, now stated in 04:19.13.
- `cutRow(sentence)` in `src/ui/build-panel.ts` is pure: when the sentence is longer than 160 characters, it finds the first full stop, question mark, exclamation mark or colon followed by a whitespace character; if one exists and some non-space text follows it, it returns the text up to and including that mark as `first` and everything after it, unchanged, as `rest`; otherwise `first` is the whole sentence and `rest` is empty. A colon counts because the pbt-failure lines read "... failed at <commit> with counterexample AssertionError: ...", and the reader needs the part before the counterexample.
- Rhythm (04:14.12). Every top-level section (`.directory`, `.paste`, `.stitched`, `.build-panel`) has the same top margin, 64px below 768px and 120px from 768px, and its last child gives up its bottom margin, so no child margin adds to a gap. From 1200px the first screen and the directory share a grid row, and the gap below that row is the next section's margin.
- Sticky first screen (04:9.10). From 1200px wide, `main > .first-screen` is `position: sticky; top: 0; align-self: start`, inside a media query whose `min-height` is the first screen's measured height at 1200px wide plus 16px, recorded in task 13.4. A shorter window scrolls it with the page.
- Visual specs (task 13.5). `visual.spec.ts` gains tests at 390, 768 and 1440px in both themes for the payoff block, the stitched strip and the Build_Panel: measured assertions (sizes, colours, the stitches' place, closed details, the sticky offset, the gaps) and screenshots of the payoff block and the stitched strip with the commit masked. The Build_Panel gets no screenshot, because its rows and commit change with every commit. The Linux baselines come from the `visual-baselines-linux` job and are committed, which ends the Linux skip of revision 9.

### Round 3: first-time visitors and judges (revision 11, task 15)

From the user's round 3 review on Dec 3, 2026 (requirements revision 8). The goal: a judge who has never heard of this project understands every part of the page without leaving it. The four conditions hold: no verdict, score, reason or legal wording changes; the byte budgets are kept (the first screen at most 200,000 bytes); axe stays at zero violations; the page makes no new request. Where this section and design-system.md disagree, this section follows the user's request and says so below.

#### The Info_Button (requirement 21)

One component, `src/ui/infodot.ts`, on the toggletip pattern:

```html
<span class="infodot-wrap">
  <button type="button" class="infodot" data-infodot="ghost-score" aria-label="About Ghost Score"
          aria-expanded="false" aria-controls="tip-3" aria-describedby="tip-3"><svg aria-hidden="true">...</svg></button>
  <span class="infodot-tip" id="tip-3" hidden></span>
</span>
```

- `infoDot(doc, id, term, words)` builds one wrap at run time; `infoDotHtml` in `scripts/landing.mjs` writes the same markup into `index.html` at build time (ids `tip-b<n>` there, `tip-<n>` at run time, so they never clash). A test compares the two (04:21.8).
- `bindInfoDots(doc, tips, timers)` binds once, by event delegation on the document, so every Info_Button the page draws later (cards, panels, the paste box, the Build_Panel) works with no second binding. Open: `pointerenter` after 400 ms (at once while another popover is open), `focusin`, and `click` (which covers Enter, Space and a tap). Close: Escape closes all and keeps focus; a `pointerdown` outside the wrap; a `focusin` on any element closes every popover but that element's own (task 15.5: a popover held open by a resting pointer covered the next focused control); a `focusout` to nowhere when no pointer rests on the wrap; a `pointerleave` when the button does not hold focus and a click did not open it; a second click on a popover a click opened. Every open writes `aria-expanded="true"`, sets `data-open` on the wrap and fills the popover with the `tip` by `textContent`; every close does the reverse and empties it, so a closed popover holds no text and the text of the element around it is unchanged.
- The popover has no live region role. It is named by the button's `aria-describedby`, and its text is written before focus handling ends, so a screen reader reads the button's name and the tip on focus; `aria-expanded` tells it the state. This keeps 04:14.3 and 04:14.11 (one polite live region) true.
- Placement (04:21.5): `position: absolute; top: calc(100% + 4px); left: 0` of the wrap, which sits on the line after the explained text, so the popover opens below that line and never over the text the button follows. After opening, the component measures the popover and shifts it left or right so it keeps 8 px from each viewport edge; its width is at most `min(20rem, 100vw - 16px)`. A card that holds an open popover is raised above its neighbours (`.card:has(.infodot-wrap[data-open])`), because each card is its own stacking context.
- Text (04:21.6, 04:21.7): each glossary entry gains `tip`, one or two sentences under 30 words. `content.mjs` fails the build on a longer or longer-than-two-sentence `tip`, on an id with no entry, and on a missing `button` template ("About {term}"). Only `term` and `tip` of the used entries reach `main.js`; `plain`, `why`, `technical` and `sources` stay in the repository for the glossary. The four first-screen dots of 04:9.8 now show their `tip`, not `plain` and `why`, so the first screen carries no tooltip text in `index.html`.
- Deviation from design-system.md ("InfoDot"): it asks for `role="tooltip"` and, for a tap, a `role="dialog"` popover with plain, why and Learn more. The user asked for the toggletip pattern with one short text under 30 words, so the popover is one element for hover, focus and tap, with no role, and the longer `plain` and `why` stay in the glossary file.
- Size (04:21.9): the 44 by 44 px button with the 16 px glyph and negative margins of task 5.4, unchanged.

#### Info button places

Build time, in `index.html`:

| Glossary id | Place | After |
|---|---|---|
| `ghost-network`, `npi`, `nppes`, `in-network` | first screen statement | the term's first appearance (04:9.8) |
| `synthetic-data` | the synthetic sentence | "synthetic demonstration data" |
| `secret-shopper` | the citation under the two numbers | "secret shopper study" |
| `check-directory` | the first screen | the "Check the directory" button |
| `stitched` | "What is stitched together" | inside its `h2` |
| `synthetic-stand-in` | each "Synthetic stand-in" badge | the badge |

Run time, by `placeDots(root, ...)` in `src/ui/dot-places.ts`, called after each render and on every DOM change under `main` (a `MutationObserver`), idempotent because a place that already holds its button is skipped:

| Glossary id | Selector | Placed |
|---|---|---|
| `demo-directory` | `#directory-heading` | inside, at the end |
| `technical-view` | `[data-action="toggle-view"]` | after |
| `label-ghost`, `label-likely-ghost`, `label-records-match`, `label-unknown` | `[data-field="label"] > strong`, by the text of the `.label-code` beside it | after |
| `ghost-score` | `[data-field="score"]` | inside, at the end |
| `deactivated` | `[data-field="epitaph"]` | inside, at the end |
| `reasons-found` | `[data-field="fired-count"]` | inside, at the end |
| `sha256` | the first `[data-evidence-hash] > .hash` of each reason panel | after |
| `candidates` | `[data-field="candidates-prompt"]` | inside, at the end |
| `at-least` | `[data-field="payoff-headline"]` | inside, after its text span |
| `report` | `[data-action="copy-report"]` | after |
| `paste` | `#paste-heading` | inside, at the end |
| `how-built` | `#build-panel-heading` | inside, at the end |
| `evidence-log` | the Build_Panel `h3` before `.evidence-rows` | inside, at the end |

Left without a button, because the words next to them already explain them or they are everyday words: the h1, the two figures (their meaning sentence follows each), the four stitched panel names (each panel's first sentence says what it is), "Real", "Dark theme", "Show the reasons", "Skip", "Clear the pasted listing" and the progress sentences.

The payoff headline's text moves into a child `span`, so `main.ts` rewrites only that span and the button stays.

#### The Newcomer_Strip (requirement 22)

- In `index.html`, inside the first screen after the citation (task 16.3, 04:22.1 as changed in requirements revision 10; before it, after the synthetic sentence and before "Check the directory"): `section.newcomer[data-newcomer]` with `h2` "New here?", an `ol` of the three steps and two buttons in one grid cell, `[data-action="newcomer-close"]` "Close these steps" and `[data-action="newcomer-show"]` "Show the three steps", the second `hidden`. Words in `first-screen.json` `newcomer`.
- Closing sets `data-closed` on the section: the `ol` and the close button take `visibility: hidden`, so the box keeps its size and nothing below it moves (04:22.5), and the show button, in the same grid cell, is shown and takes focus. Opening reverses it.
- `src/state/newcomer.ts` is the only code that touches `sessionStorage`: `readNewcomer(storage)` gives `closed` only for the stored value `closed`, and `writeNewcomer(storage, closed)` writes `unghost-newcomer` = `closed` or removes the key. A storage that throws reads as open and writes nothing. `prefs.ts` stays the only code that writes `localStorage`.
- On load with the stored value the section is closed before the first paint `main.js` makes; the reserved box means even a late close moves nothing.
- The two buttons are secondary (ink border, no fill), so "Check the directory" stays the one primary action.

#### Bytes

The first screen was 197,468 bytes (task 13.5). The new words are about 3,500 characters of tips and 450 of the strip, plus the component and its styles. Measured in task 15.6 and recorded there; if the total passes 200,000 bytes, the stylesheet is minified by the build (no rule or value changes) before any word is cut, and a word is cut only from a `tip`.

Measured in task 15.3 (Dec 3, 2026): the first draft came to 200,684 bytes. The build now minifies `dist/styles.css` with esbuild's CSS transform, the tips were cut to 16 words or fewer, the run-time glyph is a copy of a build-time one, and `main.js` gets no `term` for a build-time id. The first screen is 199,866 bytes at the end of task 15.5 (`index.html` 2,828, `styles.css` 3,975, `main.js` 22,875, gzip level 9, and the font 170,188), 134 under the budget.

#### Layout found in task 15.5

- The first screen and the directory now sit in one wrapper, `div.top-row`, written by the build around the first screen; `main.ts` puts the directory beside it and the paste box after the wrapper. The two-column grid moved from `main` to `.top-row`. Reason: Chromium kept the sticky first screen sticking past the end of the directory, over the paste box, because a grid item's sticky limit was `main`; the focus test of 04:23.3 found the paste box covered at 1440 by 900. Inside the wrapper the sticky first screen stops where the directory ends.
- The first screen with the strip is 906 px tall at 1200 and 1280 px wide and 878 px from 1440 px, so the sticky rule of 04:9.10 now applies from 1200 px wide and 922 px tall, or from 1440 px wide and 894 px tall.

#### Principles and the tests that check them (04:23.1)

| Principle | Where the page meets it | Test |
|---|---|---|
| Nielsen 1, visibility of system status | "Loading the checker: {loaded} of {total} MB", "Checked {n} of 6 listings", "Checking this listing" on each card, the polite live region, the payoff line | `states.spec.ts` (04:8.2, 04:8.11, 04:8.5); `a11y.spec.ts` live region writes (04:14.3, 04:14.11) |
| Nielsen 2, match between the system and the real world | plain labels with the code only in the Technical view, "at least", glossary tips in plain words | `copy_lint.py` in CI; `content.mjs` tip gate; P4.9; `principles.spec.ts` plain label before code |
| Nielsen 3, user control and freedom | Skip and Go back on candidates, Clear the pasted listing, Close and Show the steps, Escape on popovers, retry controls | `candidates.test.ts`, `paste-box.test.ts`, P4.16, P4.17, `info.spec.ts` |
| Nielsen 4, consistency and standards | one Info_Button component, one primary style, sentence case, verbs on buttons | `infodot-markup.test.ts` (04:21.8); `principles.spec.ts` one primary; `copy_lint.py` |
| Nielsen 5, error prevention | the paste is validated before any check, real NPIs are refused, unavailable controls stay visible with their reason | P4.5; `paste.spec.ts`; `states.spec.ts` (04:8.9) |
| Nielsen 6, recognition rather than recall | an Info_Button beside each unfamiliar word, the example listing in the paste box, labels as words | `info.spec.ts` (every place of the tables above holds its button); `paste-box.test.ts` |
| Nielsen 7, flexibility and efficiency of use | the Technical view for experts, the skip link, keyboard use throughout | `technical-view.test.ts`; `a11y.spec.ts` keyboard test |
| Nielsen 8, aesthetic and minimalist design | details closed on load, five type sizes at most, one idea per section | `visual.spec.ts` (five sizes, closed details) |
| Nielsen 9, help users recognize, diagnose and recover from errors | paste errors with line and column, the engine failure naming the file, retry | P4.5; `engine-failure.spec.ts` |
| Nielsen 10, help and documentation | Info_Buttons in context, the Newcomer_Strip, the ghost guide | P4.16, P4.17, P4.10; `info.spec.ts` |
| WCAG 2.2, 2.5.8 target size (minimum) | every control at least 24 by 24 px, 44 px where 04:14.5 asks | `principles.spec.ts` (24 px for every control); `visual.spec.ts` (44 px) |
| WCAG 2.2, 2.4.11 focus not obscured | the sticky first screen sits beside the cards, a popover closes when focus leaves it | `principles.spec.ts`: each focused control is in view and is the top element at a point of its box, at 390 and 1440 px |
| WCAG 2.2, 1.4.3 contrast | tokens at 7:1 body and 4.5:1 notes in both themes | `a11y.spec.ts` axe `color-contrast` in every state and theme; `style-lint.test.ts` |
| WCAG 2.2, 1.4.10 reflow | one column from 320 px | `principles.spec.ts`: no horizontal overflow and every control visible at 320 px |
| One primary action per screen | "Check the directory" is the only accent fill | `principles.spec.ts`: exactly one `.primary` and one element with the accent background |
| Plain language first, details on demand | the plain label first, reasons in a closed panel, raw values in the Technical view, off by default | `principles.spec.ts` (04:23.6); P4.9 |

Not checked by a test: whether the tip wording is clear to a newcomer. Only a reading by a person can show that; the copy rules and the 30-word limit are what a test can hold.

### Design review round 3 (revision 12, task 16)

From the user's design review round 3 of Dec 3, 2026 (`submission/design-review-unghost.md` outside the repository, requirements revision 9). The prompt numbered this work task 15, requirements revision 8, design revision 11 and requirements 21 and 22; the Info_Button run had already used them, so it is task 16, requirements revision 9, design revision 12 and requirements 24 and 25. Six conditions hold: no verdict, score, label, reason, report or legal wording changes (the report text stays byte for byte the same); the first screen at most 200,000 bytes; axe at zero violations in every state, both themes and at 390, 768 and 1440 px; no new network request; the copy rules; synthetic data only.

#### The CORS finding: the page cannot check a real listing

Tested by the user's review on Dec 3, 2026: the NPPES NPI Registry API (`https://npiregistry.cms.hhs.gov/api/?version=2.1`) answers `HTTP 200` with `Content-Type: application/json` and no `Access-Control-Allow-Origin` header, so a `fetch` from any other origin fails ("TypeError: Failed to fetch" from a Chromium page). The page's CSP (`connect-src 'self'`), 04:12.9 and the "no new request" condition forbid such a request anyway, and the NUCC code set may not ship (04:11.4). So the page checks synthetic listings only, and a real listing gets an honest path instead: the static section of requirement 24 and, on the command line, `--report` (04:24.5 to 04:24.7).

#### Decisions

- "Check a real listing" (04:24.1 to 04:24.4). `landing.mjs` writes `section.real-listing[aria-labelledby="real-listing-heading"]` into `index.html` after the top row, and `main.ts` puts the paste box before it. Words in `content/haunted-directory/real-listing.json` (`heading`, `why`, `where`, `privacy`, `steps[]` with `text` and optional `code`, `linkText` and `linkUrl`, `more`, `moreUrl`), `{repositoryUrl}` filled at build time, checked by `content.mjs`. The steps are an `ol.real-steps`, each command in `pre > code`, which wraps (`white-space: pre-wrap; overflow-wrap: anywhere`), so no code block scrolls. The section joins the shared section margin rule.
- The story opening (04:9.1, 04:9.2, 04:9.11, 04:9.12). `h1` "You finally decide to get help" (30 characters). Then `p.story-open`, `ul.story-calls` of three `li`, `p.story-close`, `p.answer-lead` ("Unghost checks the listings before you call."), the statement in two sentences, the action row, `p.privacy`, the synthetic sentence, `p.numbers-lead`, the numbers and the citation. The three calls are the three outcome kinds of the Senate release ("inaccurate, non-working numbers, or unreturned calls", `docs/sources/senate-finance-2023-secret-shopper.md`); the story is in the second person, carries no number and quotes no one. The calls take the ghost card's dashed edge (`2px dashed var(--ink-muted)`), with text in `--ink`. No new type size.
- The top row (04:9.10). The `div.top-row` of task 15.5 already is the wrapper the review asked for as `.opening`; it keeps its name, so the Info_Button run's work is not restyled. The sticky rule stays on `.top-row > .first-screen`. `visual.spec.ts` proves at 1440 by 900 and 1920 by 1080 that no lower section heading or the paste text area, scrolled to 120 px from the top, intersects the first screen. After the story lands, the first screen's height is measured again at 1200, 1280, 1440 and 1920 px and the sticky `min-height` set to the largest plus 48 px. Measured in task 16.3 (Dec 3, 2026): 1,337 px at 1200 px wide, 1,306 px at 1280 px, 1,278 px at 1440 and 1920 px, so the sticky rule applies from 1200 px wide and 1,385 px tall; at 1440 by 900 the first screen now scrolls with the page (04:9.10).
- The story's fit at 390 by 844 px (04:9.11, task 16.3). With the "New here?" strip above "Check the directory" the button lay at 1,017 to 1,061 px. The strip moves after the citation (04:22.1 changed in requirements revision 10, as the design prompt of Dec 3, 2026 asked; it stays open on a first visit, because 04:22.1 to 04:22.4 show the steps until the visitor closes them), the calls take the prompt's fallback padding of 6 px, and below 480 px the answer lead's top margin is 16 px and the calls' gap 6 px: the button then ends at 838 px.
- Light on every first visit (04:12.10). Both `prefers-color-scheme` blocks leave the stylesheets; `setup` starts from `stored.theme ?? "light"`; at module top level `main.ts` applies a stored choice to `html[data-theme]` before `start` runs, which is before the first paint because the module script is in `<head>` and runs before `DOMContentLoaded`. Deviation from design-system.md ("Tokens"), recorded there by the user's request: "light on every first visit, whatever the system setting; dark through the visible header toggle, stored per visitor".
- The legend, the score and the next step (04:4.18 to 04:4.20). `page.json` `legend` (one sentence per label, from the Ghost_Guide and report wording, and `score`: "The Ghost Score runs from 0 to 100. One record that shows a listing is wrong makes it a ghost at 90 or more; smaller mismatches that add up to 50 or more make it a likely ghost."). The thresholds are spec 02's: a hard signal gives max(90, soft sum) and `GHOST`; a soft sum of 50 or more gives `LIKELY_GHOST` (02:8). `dl.legend` after the heading and the demo note; `card.score` becomes "Ghost Score {score} of 100"; the report keeps "Ghost Score {score}" under its own key; `p.next-step` on `GHOST` and `LIKELY_GHOST` cards only.
- The demo note (04:8.15). `p.demo-note` under "The demo directory", opening with `span.stitched-kind[data-kind="synthetic"]` ("Synthetic stand-in"); the badge rule moves to that shared selector. The names keep "Synthetic" (04:12.2, 02:13.15). `states.json` `status.engineLoading` becomes "You can read the listings while the checker loads."
- The report panel (04:10.1, 04:10.2, 04:10.8, 04:10.9). "Show the report for this listing" (`aria-expanded`, `aria-controls`) opens `div.report-panel` with `panelIntro`, the report in the existing read-only `textarea[data-field="report-text"]` (12 rows) and a secondary "Copy the report"; the report text is built as today.
- The paste form (04:6.11). Eight labelled fields, filled with the example; "Check this listing" builds the object (empty optional fields left out, "Not shown" leaves `accepting` out) and passes `JSON.stringify` of it to the Paste_Reader, so P4.5 covers both paths. The JSON text field, the example and "Check the pasted JSON" move into a closed `details`.
- The axe widths (04:15.1). `a11y.spec.ts` runs its states at 390 by 844, 768 by 1024 and 1440 by 900 in both themes. It found `scrollable-region-focusable` (serious) on `.paste-example pre` at 390 and 768 px; the example now wraps (`white-space: pre-wrap; overflow-wrap: anywhere`) instead of scrolling.
- The close and motion (requirement 25). `footer.page-close` after `</main>`; the press, popover, summary and payoff transitions of the review's polish table; the smooth scroll only for a pointer press with reduced motion off; `.primary[data-done]` after the payoff. All off under reduced motion.
- Stitches, headstone, decoration and toggle state (task 16.9). Straight sutures, a rounded headstone, no ghost shape under text, the pressed toggle drawn in ink.

#### Bytes decide what ships

The first screen measured 199,933 bytes at 7a2a47c (gzip level 9: `index.html` 2,829, `styles.css` 3,975, `main.js` 22,941, the font 170,188), 67 under 04:16.1. Measured costs of the new words, before any style: "Check a real listing" adds 576 bytes to `index.html`, and the story and answer lead about 219 before the statement's old words leave. The conditions forbid subsetting the font and a lazily loaded file, so each subtask is measured before it is committed; a subtask that would cross the budget is not built, and task 16 records its measured numbers for the user.

### The page split at the first screen (revision 13, decision 0004)

The user's decision of Dec 3, 2026 keeps the 200,000-byte budget and splits the page (`docs/decisions/0004-first-screen-split.md`).

- First screen: `index.html`, `styles.css`, `main.js` and the font, the four paths `perf.spec.ts` measures. `main.js` (from `src/main.ts`) applies a stored theme before first paint, binds every Info_Button and the "New here?" strip, takes a press of "Check the directory" (it moves focus and the view to `#directory-heading` and remembers the press), and after first paint links `later.css` and imports `later.js`.
- Later part: `later.js` (from `src/later.ts`, which holds what `main.ts` held before: the directory, the cards, the paste box, the report, the build panel and the header toggles), `later.css` (from `src/styles/later.css`: the cards, the reasons, the candidates, the report, the paste box, the stitched strip, the build panel and the sections task 16 adds) and `later.html` (from `scripts/landing.mjs`: the static sections, fetched and read with `DOMParser`, so no script in it runs, then moved into place). The build bundles each entry on its own, so neither file imports the other's chunks.
- Headings: `index.html` holds `section.directory` with `h2#directory-heading` inside the top row, and after it one placeholder per later section, each holding its heading (`#paste-heading`, `#real-listing-heading`, `#stitched-heading`, `#build-panel-heading`) and `data-later="<name>"`, then `footer.page-close[data-later="close"]` after `</main>`. `later.js` replaces each placeholder with its full section, the same heading text and id, or fills it in place. Every later section sits below the first viewport at 390, 768 and 1440 px, or (the directory at 1440 px) was already drawn only after the demo files were read, after first paint (04:16.4).
- No request goes to another origin; the CSP is unchanged (`script-src 'self'`, `style-src 'self'`, `connect-src 'self'`).
- `later.js` waits for `later.css` before it draws, so no later section is ever drawn unstyled.
- "Check a real listing" (task 16.1) is drawn by `src/ui/real-listing.ts` in `later.js`, not written into `later.html`: its `{repositoryUrl}` is filled from `build-info.json` at run time, as the Build_Panel's links are, because the repository-url gate of 04:19.16 allows the URL in `dist/` only as that file's value. Its placeholder sits between the paste box and the stitched strip.

## Security and privacy

### Content Security Policy and meta headers

The policy is delivered in a `<meta http-equiv="Content-Security-Policy">` element as the first element of `<head>` (04:13.2), because GitHub Pages sends no response headers:

```
default-src 'self';
script-src 'self' 'wasm-unsafe-eval';
worker-src 'self';
connect-src 'self';
img-src 'self' data:;
style-src 'self';
font-src 'self';
object-src 'none';
base-uri 'none';
form-action 'none'
```

`'wasm-unsafe-eval'` is the one allowance Pyodide needs: it compiles WebAssembly, which `script-src` otherwise blocks (04:13.1). `data:` in `img-src` is the one allowance the page's icon needs (04:13.6, design revision 15): the icon is a `<link rel="icon">` whose `href` is a `data:image/svg+xml` URI, so the browser draws it from the page's own bytes and requests no `/favicon.ico`, and `img-src 'self'` alone blocks it with a console error (measured in Chromium, Dec 3, 2026). An SVG loaded as an image runs no script and loads nothing, and the page makes no image from visitor text (P4.1, P4.2: markup in a result creates no element), so the allowance adds no origin and no way to run code. There is no `'unsafe-inline'` and no inline script. `worker-src 'self'` allows the check-engine worker; `connect-src 'self'` allows fetching the wheels, Pyodide packages and replay set from the own origin, and nothing else. A `<meta name="referrer" content="strict-origin-when-cross-origin">` element sets the referrer policy, and `<meta name="robots" content="noindex">` keeps the page out of indexes (04:12.7).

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

A Design_Inspector_Run instructs the haunter agent (`.kiro/agents/haunter.md`) to capture the running page with the Playwright MCP server at 1440, 768 and 390 px in light and dark, plus `prefers-reduced-motion: reduce` at 390 and 1440 px in both themes (04:18.3), in the states engine loading, not checked, checks queued, each verdict, `GHOST` with a tombstone, invalid paste, paste refused and engine failed; run the axe check on the same captures and list every violation (04:18.4); save each capture as `.taste-skill/haunted-directory/<state>/<width>-<theme>.png`, with `-reduced-motion` before `.png` for those captures (04:18.5); ask the user to start the dev server when the page is unreachable and never start a long-running process itself (04:18.6); append exactly one line through `evidence.py` at the end, `--kind hook` in branch A or `--kind surface` in branch B, never editing the log directly (04:18.7); and change no file outside `apps/web/**` and `content/**` (04:18.8). `.gitignore` does not hold `.taste-skill/` yet; task 2.1 adds the entry, so no screenshot is committed (04:18.5). (Corrected in revision 3, answer 1: revision 2 said the entry was already there.)

## The spec 02 change (requirements open questions 3 and 4)

Two groups of criteria depend on a change owned by spec 02, not by this spec (requirements, "Not in scope"). It is a separate spec 02 revision, requirements revision 8 and design revision 7, written and approved before any code, built test first, with the demo files regenerated once. At the interface level it does two things:

1. Adds a structured deactivation date to the `npi_deactivated` reason, named `deactivated_on` here as a placeholder until spec 02 fixes the real name: ISO 8601 `YYYY-MM-DD`. It changes result bytes, so the parity test and P2.18 expectations move together.
2. Adds two recorded lookups by number, for 3000000067 and 3000000075, to the demo replay set, with their sidecars and demo manifest expected label and score: one candidate comes out `RECORDS_MATCH`, the other does not.

What spec 04 does before and after it lands:

- Picking a candidate: before the change, neither candidate's lookup is recorded, so a pick is answered by 04:5.4 (the "no recorded reply" sentence). The page tells the two apart from the replay manifest's request URLs, never from a `detail` sentence ("Picking a candidate"). After, a pick is answered by 04:5.3 (a resolved check), one candidate `RECORDS_MATCH` and the other otherwise, matching the demo manifest (04:5.7, 04:5.8).
- The tombstone date: before the change the epitaph has no date (04:4.12); after, it has the date in the UI form (04:4.13). The page parses no sentence and reads no row either way (04:4.14).

The parity test covers both candidate picks before and after the change (04:3.6).

## Correctness properties

A property is a characteristic or behavior that should hold across all valid executions of a system: a formal statement about what the system should do, checkable against many generated inputs. The properties below are the bridge between the requirements and the tests.

PBT applies to this page because the parts that carry risk are pure transforms of structured input: rendering a result into accessible text, validating pasted JSON, building a report string, building an epitaph, extracting Build_Panel counts. The UI shell, the CSP, the hosting and the signature animation are not property shaped and are covered by example, snapshot, axe and parity tests in the testing strategy.

TypeScript properties are fast-check tests under `properties/04-haunted-directory/`, run by Vitest with `--run` and `numRuns: 200` in CI, each test named starting `P4.<n>` with its validated criteria, generating spec 02 results from the result schema (every label, every status, 0 to 10 candidates, 0 to 3 notes, reasons with 0 to 3 record references, and text with markup characters, non-ASCII letters and up to 2,000 characters). The one Python property (P4.12) is a Hypothesis test for the build-time extractor, in `properties/04-haunted-directory/` named `test_p4_12_...`.

### P4.1: Every reason, its source and the origin of each hash appear in the accessible text

For any generated spec 02 result and replay set hashes, with references of every case of 04:2.13 (replay set file, stored listing, built file) and references that fit none, the accessible text of the rendered listing card and reason panel contains, for every reason, its plain name, its status word, its source name, its date in the UI date form when it cites a record, and every evidence hash as the full 64 hex characters followed by its origin: the replay set file's name, "the listing as shown", or "built in your browser from {file}" with the full SHA-256 of that source file, or the sentence of 04:2.14 with no file name; and it contains the label, the score and the count of fired reasons. (Changed in design revision 2: the origin of each hash, including the built file case, is asserted.) For every reason with `kind` `hard` and status `fired`, its row holds the 04:2.15 sentence filled with the result's `score`, and no other row holds it. (Changed in design revision 14.)

**Validates: 04:2.4, 04:2.5, 04:2.6, 04:2.7, 04:2.8, 04:2.14, 04:2.15, 04:14.3, 04:14.4, 04:15.2**

### P4.2: Generated text renders as text, never as markup

For any generated result whose strings contain markup characters, every such string appears in the rendered output as text and creates no element, attribute or style.

**Validates: 04:6.7, 04:15.3**

### P4.3: The page shows the engine's label, score and reasons unchanged

For any generated spec 02 result, the label (the plain label, with the exact value for the Technical view, revision 9), score and every reason the card and panel display equal those of the input result, and the card state follows the label: translucent for `GHOST`, a tombstone for `GHOST` with `npi_deactivated` fired, less translucent for `LIKELY_GHOST`, opaque and still with no accent for `RECORDS_MATCH`, the unknown state for `UNKNOWN`.

**Validates: 04:2.1, 04:2.2, 04:2.3, 04:4.2, 04:4.4, 04:4.5, 04:4.6, 04:4.16**

### P4.4: The epitaph is fixed words plus the date only

For any `npi_deactivated` reason, the epitaph equals "Deactivated, per the CMS Deactivation File. Still listed." when the reason carries no `deactivated_on`, and "Deactivated {date}, per the CMS Deactivation File. Still listed." with {date} the `deactivated_on` value in the UI date form when it carries one, and contains no other text from the result and no word about a person.

**Validates: 04:4.12, 04:4.13, 04:4.14, 04:14.8**

### P4.5: Paste validation accepts exactly the valid listings

For any generated pasted text, the paste reader runs a check if and only if the text is at most 16,384 bytes in UTF-8, is valid JSON, is one object, has only keys from the allowed set, has only scalar or null values, and has no `npi` value starting with 1 or 2; otherwise it runs no check and reports the first failing rule with its location.

**Validates: 04:6.2, 04:6.3, 04:6.4, 04:6.10**

### P4.6: The report carries every fired reason, the law and the disclaimer, and no clinician claim

For any `GHOST` or `LIKELY_GHOST` result, the built report contains the listing as shown, the plain label and the score, and for every fired reason its plain name, detail, source, date and evidence hash; it contains the one legal sentence and the short disclaimer verbatim; it begins with the sample marker; and it contains no word that names a licensed clinical role and no claim of intent or remedy. With the result's listing in the spec 02 shape (field objects with any raw value or none, and the derived keys), the report's listing block is exactly one line per field in the card's order, each the raw value in its card words or the not-listed words of 04:10.14, and the report holds no `{"raw"` text and neither derived key's value as a line. (Changed in design revision 14.)

**Validates: 04:10.3, 04:10.4, 04:10.5, 04:10.6, 04:10.7, 04:10.14**

### P4.7: The report leaves the browser nowhere

For any result for which a report is built, building and copying the report issues no network request, no form submission and no `mailto:` carrying the report. The clipboard write receives the report byte for byte. When the clipboard is unavailable the full report appears in a read-only selectable text area (from revision 12, built in task 16.7, the text area of the report panel of 04:10.13, which is there from the moment the panel opens), whose value equals the report after every CRLF and every CR in the report is turned into LF, and nothing else differs. (Changed in revision 5: the HTML standard turns CRLF and CR into LF in a text area's API value, so a report holding CR cannot be equal byte for byte.)

The test is async, each run waits for the clipboard promise, and shrinking a counterexample can take minutes, so it has an explicit timeout of 120,000 ms (120 s). (Added in revision 5.)

**Validates: 04:10.2, 04:10.9, 04:10.10**

### P4.8: No listing or result reaches storage or the URL

For any sequence of generated actions (checking demo listings, pasting, clearing), the page writes nothing to `localStorage`, `sessionStorage`, IndexedDB, the Cache API, cookies or the Pyodide persistent file system other than the theme and the Simple or Technical choice, and changes no query string, fragment or history entry to carry a listing, NPI, pasted text or result. The initial theme is the stored choice, or light when none is stored, whatever the system setting; the model no longer generates a system theme. (Changed in revision 12, 04:12.10: revision 11's model started from the system theme when nothing was stored.)

**Validates: 04:12.3, 04:12.5, 04:12.6, 04:12.10, 04:15.6**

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

### P4.14: The payoff line counts the ghost labels, and only when every check is done

For any list of 1 to 12 demo card states (unchecked, checking, error, or a verdict with any label), `payoffLine` returns `null` when any card is not a verdict; otherwise its `count` equals the number of `GHOST` and `LIKELY_GHOST` verdicts, its `total` the number of cards, its headline the `payoff.headline` template with those two numbers, and its parts one per label in the fixed order, each with that label's plain name and count, the counts summing to the total. Generated label words include markup characters. (Added in design revision 10.)

**Validates: 04:8.14, 04:14.11**

### P4.15: A cut evidence row loses and changes nothing

For any sentence of up to 2,000 characters, with full stops, colons, question and exclamation marks, whitespace of any kind and non-ASCII letters, `cutRow` returns `first` and `rest` whose concatenation is the sentence; `rest` is empty when the sentence is at most 160 characters or holds no cut point with non-space text after it; otherwise `first` ends at the first cut point of 04:19.5 and holds no earlier one. (Added in design revision 10.)

**Validates: 04:19.5**

### P4.16: An Info_Button opens and closes by the toggletip rules, and its text is only text

For any one to three Info_Buttons with generated tips (markup characters, non-ASCII letters, up to 200 characters) and any sequence of up to 30 actions (pointer enter and leave, the 400 ms timer, focus and blur, click, Escape, a pointer press outside), after each action: `aria-expanded` is `"true"` exactly when the popover is not hidden; an open popover's text equals its tip and creates no element, and a closed one holds no text; a click opens; focus opens its own popover and closes every other one, the ones a resting pointer or a click opened included (changed in task 15.5, with 04:21.4); Escape closes every popover and moves no focus; a press outside closes the popovers it is outside of; a second click closes a popover a click opened; a pointer enter opens after 400 ms, or at once while another popover is open. (Added in design revision 11.)

**Validates: 04:21.2, 04:21.3, 04:21.4, 04:21.6**

### P4.17: The strip's closed state is the only session value, and it follows the visitor

For any stored session value (absent, `closed`, another string, or a storage that throws on read or write) and any sequence of up to 20 close and show actions, the strip reads as closed only when the stored value is `closed` or the last action closed it; every write is `setItem("unghost-newcomer", "closed")` on a close or `removeItem("unghost-newcomer")` on a show; no other key and no other value is ever written; and a throwing storage changes only what is remembered, not what the strip shows. (Added in design revision 11.)

**Validates: 04:22.2, 04:22.3, 04:22.4, 04:12.6**

### Property reflection

Removed before writing the final list: an earlier "adding a pasted card grows the card list" was subsumed by P4.3 (the card renders the result) and P4.5 (acceptance), and a separate "score 0 to 100" was subsumed by P4.3, which takes the score from the result unchanged. P4.1 and P4.3 were kept separate: P4.1 is about accessible text presence, P4.3 about faithfulness and card state. P4.7 and P4.8 were kept separate: one is about the report, the other about any action sequence. In design revision 2, P4.13 and the change to P4.1 were kept apart: P4.13 tests the pure classification against the rule, and P4.1 tests that whatever origin is found reaches the accessible text. 04:2.14 is validated by both, its classification by P4.13 and its sentence by P4.1. 04:2.9 stays an example, because it is a claim about the six committed demo results.

## Error handling

- Engine load failure, SHA-256 mismatch, Pyodide start failure, or the load timeout: page state `engine_failed` shows what failed, which file or step, that the listings shown are still the demo listings, and "Try loading the checker again" (04:8.6).
- A check that returns a non-zero exit code or raises: the card says "The check could not finish for this listing." with the exit code or error class, and offers "Run this check again" (04:8.7).
- Invalid paste: the "invalid paste" state with the location of the first failing rule (04:6.3).
- Build failures stop the deploy and publish nothing: a parity failure (04:3.5), in a CI build only, a file of 04:19.2 whose working copy differs from HEAD (04:19.7; a local build warns, names the file and continues with the HEAD copy), a vendored engine file whose SHA-256 differs from the value recorded in this design, a `pii_lint` finding or a forbidden path or code in Build_Panel text (04:19.11, 04:19.12), an inline script (04:13.5), a 1/2 NPI or a NUCC file in the output (04:17.8, 04:17.9), a budget exceeded (04:16.5), an engine payload budget above 15 MB without its decision record or without the `ssl` stub (04:16.9), a deploy with `repositoryUrl` unset or naming another repository (04:19.15), a repository URL anywhere under `apps/web/` other than the build config (04:19.16), a font or `OFL.txt` whose SHA-256 differs from the recorded value, a high or critical audit finding without an exception (04:17.7).
- An evidence reference that fits none of the cases of 04:2.13: the panel shows the hash with the sentence of 04:2.14 and names no file. For a demo listing this cannot happen with the committed demo set, and the example test of 04:2.9 fails if it does.
- Every error message follows `copy.md`: what happened and what to do, never blaming the user, never a bare "something went wrong" and never a jokey apology.

## Testing strategy

Properties first, per `testing.md`: write the property test, watch it fail, then implement. The dual approach pairs the seventeen properties above (P4.14 and P4.15 added in revision 10, P4.16 and P4.17 in revision 11) with example and integration tests for the parts a property cannot express.

- Parity (requirement 3): a Playwright test runs each of the six demo listings in the built site in headless Chromium and compares the page result against `uv run unghost check ... --json` of the same demo command, byte for byte in canonical JSON (RFC 8785), and asserts label, score and every reason field equal the command line and the demo manifest's expected label and score (04:3.1, 04:3.2, 04:3.3). It runs both candidate picks before and after the spec 02 change (04:3.6). Every request to an origin other than the own origin fails the test (04:3.4). Under the build-time fallback it compares shipped results against fresh runs (04:1.17).
- Accessibility: `@axe-core/playwright` runs on every page state in light and dark, failing on any violation of any impact (04:15.1). Visual regression of the listing card states in both themes, per `testing.md`.
- No-network and no-storage: a test fails on any request to a non-own origin over page load and the checks (04:15.7), and a test fails on any storage write beyond the two choices or any URL change (04:15.6).
- Example and smoke tests: the CSP meta element is first in `<head>`; the build fails on an inline script; the font loads; headlines fit two lines at the three widths; the engine timeout fires; the clipboard fallback shows the text area; the "paste refused" sentence is exact; the four stitched items; the Build_Panel with no repository URL shows paths without links.
- Runners write JUnit XML to `reports/junit/vitest.xml` (Vitest) and a Playwright JUnit file beside it, read by the `pbt-failure-to-evidence` hook. CI fails if a published number changes without an evidence line.

### Not property tested

Every active criterion of requirements revision 4 is covered by a property above or by a row here. Retired criteria (04:8.4, 04:13.4, 04:17.3, 04:18.1, 04:18.2) are excluded.

| Criteria | How it is tested instead | Why not a property |
|---|---|---|
| 04:1.1, 04:1.2, 04:1.7, 04:1.8, 04:1.11 | The parity test over the six demo commands; a smoke test asserting the loaded Pyodide version, the installed packages, and that `boto3`, `botocore` and `pyarrow` are not installed | Fixed configuration of one engine |
| 04:1.3, 04:1.4 | Example test: the argv the engine builds for each demo listing and for a pasted listing equals the demo command's arguments with paths remapped and `--json` added | Six fixed commands and one rule |
| 04:1.5 | Example test: each check gets a fresh empty MEMFS `--out`, removed after the result is read | One lifecycle |
| 04:1.6 | Example test: a tampered replay file drives the engine to `failed` naming the file | One fixed gate |
| 04:1.9, 04:1.10 | The parity test with every shim in place; a smoke test that the engine runs in a worker | Structural |
| 04:1.12 | Branch decided by the spike measurement against 15 MB, recorded in revision 3: 7,383,163 bytes gzip with the real `ssl` package, so the package ships and the stub does not; a build check that the `ssl` stub is in place when the recorded measurement with real `ssl` is over 15 MB, and the parity test with whichever branch ships | Measurement driven |
| 04:1.13 | The spike result and measurements recorded in this design, revision 3 ("Result of the spike") | A one-time investigation |
| 04:1.14, 04:1.15, 04:1.16, 04:1.17 | Only when the fallback is chosen: example tests of the labels, the unavailable paste controls with the exact sentence, and the byte-for-byte comparison | Conditional path |
| 04:2.9 | Example test over the six real demo results and both candidate picks: every evidence hash shown is a `fixtures/check-demo/` file, the stored listing (recomputed by running the demo command), or a built file shown with its source file's SHA-256, which equals the SHA-256 of that file in `fixtures/check-demo/`; no reference is `unnamed` | Fixed committed data |
| 04:2.10 | Example test: the replay note appears in the panel for a demo result | One fixed note |
| 04:2.11 | `copy_lint.py` over `content/`, plus an example that one entry exists per spec 02 `signal`, `status` and `source` value | Completeness check |
| 04:2.12, 04:20.1, 04:20.2, 04:20.3, 04:20.4, 04:20.5 | Example tests: the Technical view shows the extra fields and this check's evidence lines with the fixed sentence; off, it shows none; the lines are removed with the result | Fixed view, scheduled last |
| 04:3.1 to 04:3.6 | The parity test itself (described above) | Parity is the test |
| 04:4.1 | Example test: the six cards show each listing field or "No NPI shown"; `card-layout.test.ts` and `visual.spec.ts` (revision 9): the two listing lines, and the state hidden in the Simple view when the address holds it | Fixed rendering |
| 04:4.3 | Covered by P4.4 for the epitaph; an example renders the tombstone for `ghost-deactivated` | Rendering shape |
| 04:4.7, 04:4.8 | Example and axe tests: every state carries a word label; text contrast at least 4.5:1 on the card surface | Visual and contrast |
| 04:4.9 | Example test: "Show the reasons" opens the panel, "Hide the reasons" closes it | One toggle |
| 04:4.10 | A style lint and an example: only tokens, `--accent` only as the primary fill, radius 0, none of the banned surfaces | Static rule |
| 04:4.11, 04:4.17 | Example tests: the signature fade runs one card at a time in verdict order; reduced motion shows the end state at once | Animation timing |
| 04:4.15 | Example test: an unchecked card is opaque and still with "Not checked yet" | One state |
| 04:5.1, 04:5.2, 04:5.3, 04:5.4, 04:5.5, 04:5.6, 04:5.7, 04:5.8 | Example tests over the `unknown-two-candidates` listing: the candidate list and controls; no candidate chosen by the page; a pick reruns and shows the sentence of 04:5.3 or 04:5.4, chosen by `isRecordedLookup` from the replay manifest ("Picking a candidate"); skip keeps the result; "Go back to the candidates" restores; before and after the spec 02 change (parity covers the picks) | Fixed listing and a small set of picks |
| 04:6.1, 04:6.5, 04:6.6, 04:6.7, 04:6.8, 04:6.9 | 04:6.7 is P4.2; example tests for the field and example, the two "no recorded reply" sentences, replacing the earlier pasted card, and clearing | Fixed interface and two sentences |
| 04:7.4 | Example test: the ghost guide lines name no clinical role (a word list check) | Fixed copy |
| 04:7.5 | Example test: each state's two lines equal the `content/` lines | Fixed copy |
| 04:7.6, 04:7.9, 04:7.10 | `copy_lint.py` over `apps/web/` and `content/`; an example that the new hook matcher matches an `apps/web/` path and the old one does not | Tooling scope |
| 04:7.7 | `copy_lint.py` with no findings in CI | Tooling |
| 04:7.11 | The copy-source test (added in revision 3, for requirements revision 4), a Playwright test over every page state of 04:8.1 in both themes: it collects every text a visitor can read, text alternatives and accessible names included, and fails on any text that is not one of the three allowed sources: an entry of a file under `content/` with its placeholders filled; a value of the result, the listing as shown included, or the exit code or error class of 04:8.7; or a value of a file the Web_Build writes from repository files where 04:2.8, 04:11.3 or 04:19.5 shows one (`replay-hashes.json`, `build-info.json`, `build-evidence.json`). A static scan of `apps/web/src/**/*.ts` fails on any visitor-facing string literal. The matcher of 04:7.9 and the scope of 04:7.10 stay unchanged and include no `.ts` file | A closed set of fixed states and sources, checked in full rather than sampled |
| 04:8.1, 04:8.2, 04:8.3, 04:8.5, 04:8.8, 04:8.9, 04:8.10, 04:8.11, 04:8.12, 04:8.13 | Example tests over the state machine: each state's heading and guide line; the loading progress sentence; "Not checked yet" until checked; other controls usable while one check runs; no blank region taller than a viewport; controls needing the engine shown unavailable while loading or failed; "Check the directory" usable while loading and queuing the six; the queued and failed-while-queued paths | A finite state machine with fixed transitions |
| 04:8.6, 04:8.7 | Example tests: the failed state names the step and offers retry; a non-zero exit or raise shows the card error and retry | Fixed error states |
| 04:9.1, 04:9.2, 04:9.3, 04:9.4, 04:9.5, 04:9.6, 04:9.7, 04:9.8, 04:9.9 | Example tests of the first screen: one `h1` at most 32 characters; the two sentences; the synthetic-data sentence; exactly the two world numbers with their meaning and the Senate Finance citation and link; the primary action starts the checks and moves focus; no other world number without a recorded source; the four InfoDots; the opening line left off | Fixed landing content |
| 04:10.1, 04:10.8, 04:10.11, 04:10.12 | 04:10.11 partly P4.9; example tests: the report control appears only for ghost labels; the copied confirmation sentence; the no-report sentences for records match and unknown | Fixed controls and sentences |
| 04:10.13 (requirements revision 10, task 16.7) | `report.test.ts` examples: the panel's sentence, the text area of 12 rows holding the report, the copy control, "Hide the report" with `aria-expanded` and `aria-controls`, the panel closing again; `a11y.spec.ts` with a panel open | One fixed panel and its words |
| 04:11.1, 04:11.2, 04:11.3, 04:11.4, 04:11.5 | Example tests: the four items and their real-or-synthetic notes; the Pyodide version and `unghost` commit; the NUCC-not-used sentence; the fallback wording when the fallback ships | Fixed strip content |
| 04:12.1, 04:12.2 | Example and build tests: wording about listings not people; the build ships only synthetic data | Wording and committed data |
| 04:12.4, 04:12.7, 04:12.8, 04:12.9 | Example and network tests: no analytics or error-reporting script; the `noindex` meta element; nothing about a listing to the console; no third-party request (04:15.7 covers requests) | Fixed policy |
| 04:13.1, 04:13.2, 04:13.3 | Example tests: the CSP meta element is first in `<head>` with the exact directives; the referrer meta element; the listed headers GitHub Pages cannot send are documented | Fixed policy text |
| 04:13.5 | Build test: an inline script, inline handler or `javascript:` URL fails the build | One gate |
| 04:13.6 (revision 12) | `smoke.test.ts`: every built HTML page has one `link[rel=icon]` whose `href` is a `data:image/svg+xml` URI holding the light `--ground` and `--ink` of `tokens.css`, and the policy's `img-src` is `'self' data:`; `console.spec.ts` (no request for `/favicon.ico`) | Fixed markup and one policy directive |
| 04:14.1, 04:14.2, 04:14.5, 04:14.6, 04:14.7, 04:14.9, 04:14.10 | axe on every state in both themes; example and visual tests for keyboard order and skip link, 44 px targets, reduced motion, contrast, zoom to 200 percent, no overflow at the four widths | Accessibility and layout |
| 04:15.8 (revision 12) | `console.spec.ts`: page load, the six demo checks and one pasted check in each theme, failing on a console error, an uncaught page error, a response of status 400 or more or a request for `/favicon.ico`. Chromium's headless shell does not request an icon on its own, so the icon is also checked as markup by `smoke.test.ts` (04:13.6) | Messages and requests measured in a browser |
| 04:15.1, 04:15.4, 04:15.5, 04:15.6, 04:15.7 | The CI workflow itself: axe, the JUnit path, the parity and axe jobs, the storage and URL test, the third-party request test | CI wiring |
| 04:16.1, 04:16.2, 04:16.3, 04:16.4, 04:16.5, 04:16.6, 04:16.7 | Example and Lighthouse tests measuring the first-screen size, LCP, first-screen render with the engine payload blocked, the deferred first request, the engine payload size against the budget in `build.config.json`, the per-check time, and the job summary record | Measurement, not a property |
| 04:16.8, 04:16.9 | Example tests of the budget gate over its cases: budget 15 MB with no record passes; above 15 MB with a record that exists and holds the measured bytes, date, commit and new budget, and the `ssl` stub in place, passes; above 15 MB with no record, a missing record file, or without the stub, fails | A small fixed truth table |
| 04:16.10 | The CI job runs the tests of 04:16.3 and 04:16.4 and the progress sentence test of 04:8.2 on every build, under the budget in force | CI wiring |
| 04:16.11 (revision 13) | `perf.spec.ts`: no later file is requested before the first contentful paint, and the first screen stays within 200,000 bytes; `page-split.test.ts`: `index.html` holds every later heading and `later.html` the sections; `perf.spec.ts` again: with `later.js` held back, no element of the first viewport at 390, 768 and 1440 px moves when it is let go and fills in | One fixed shape of the build, measured in a browser |
| 04:17.1, 04:17.2, 04:17.4, 04:17.5, 04:17.7, 04:17.8, 04:17.9, 04:17.10 | Build and CI tests: no AWS resource; the deploy permissions and no secret; everything from the own origin; no outside HTTP client in the page code; `npm audit`; no NUCC file; no 1/2 NPI; the wheel holds `SafeTransport` | Build and hosting checks |
| 04:17.6 | Example test: `SafeTransport` patched to raise is never constructed over the demo and pasted checks | One fixed patch |
| 04:18.3 to 04:18.12 | The firing attempt and whichever branch results, recorded in a Kiro evidence log line; the run is a manual agent task, not an automated test | Manual design review |
| 04:19.7 | Example tests of `scripts/web/build_evidence.py` in a temporary git repository: the extractor reads each file's HEAD copy when the working copy differs; with `CI` unset, it prints a warning naming each differing file and succeeds with the HEAD content; with `CI=true`, it fails and writes no output; with no difference, both succeed and print no warning (changed in revision 3, for requirements revision 4) | Four fixed cases of one gate |
| 04:19.1, 04:19.2, 04:19.6, 04:19.8, 04:19.9, 04:19.10, 04:19.13, 04:19.14 | 04:19.3, 04:19.4, 04:19.5, 04:19.11, 04:19.12 are P4.12; example and build tests: the panel position; the files read; the paths and commit beside each count; counts computed to one static file; no label calls a failure a bug; only counts and ten rows ship; with `repositoryUrl` set, three links at the build commit; with it `null`, paths as text and the sentence of 04:19.14 | Build extraction and fixed layout |
| 04:19.15 | Example tests of the deploy gate: `repositoryUrl` `null` fails, a URL of another repository fails, the URL of `$GITHUB_SERVER_URL/$GITHUB_REPOSITORY` passes; a failing gate deploys nothing | Three fixed cases |
| 04:9.10, 04:14.12 | `visual.spec.ts` (revision 10): at 1440 by 900 the first screen keeps its top while the page scrolls past the directory; in a window shorter than the first screen it scrolls; the gaps between neighbouring sections are equal and no larger than the largest section margin at 390, 768 and 1440px | Layout measured in a browser |
| 04:11.6, 04:11.7 | `first-screen.test.ts` and `visual.spec.ts` (revision 10): three `span.stitches` hidden from assistive technology, one in each seam; no text under body size and no muted text under 16px in the section; the closing line equals its content entry; screenshots in both themes at three widths | Fixed strip content and drawing |
| 04:19.17 | `build-panel.test.ts` and `visual.spec.ts` (revision 10): the figures at the h1 size, one sentence each, the details element closed on load and holding the per-file list, the sources and the commit | Fixed layout |
| 04:19.16 | Build scan: no repository URL under `apps/web/` outside `build.config.json` | One static scan |
| 04:21.1, 04:21.5, 04:21.9, 04:9.8 | `info.spec.ts` (revision 11): every place of the "Info button places" tables holds exactly one button named "About {term}" after all six demo checks, an opened reason panel and a candidate prompt; each popover opens below its button, overlaps neither the button nor the node it follows, and stays 8 px inside the viewport at 320, 390, 768 and 1440 px; each button is 44 by 44 px | Places and layout measured in a browser |
| 04:21.7 | `content.mjs` build gate and `infodot-markup.test.ts`: every tip is one or two sentences of fewer than 30 words, every place names an entry, `copy_lint.py` passes the glossary | A check of fixed content |
| 04:21.8 | `infodot-markup.test.ts`: the build-time wraps in `index.html` and `infoDot()` give the same elements, attributes and order, ids aside | Two fixed writers |
| 04:22.1, 04:22.5, 04:22.6 | `info.spec.ts`: the strip's heading and three steps after the citation (above the action until task 16.3) at 320, 390, 768 and 1440 px; closing and opening move no other element of the page by one pixel and record no layout shift; the strip's buttons are not `.primary` | Layout measured in a browser |
| 04:15.6 (revision 8) | `privacy.spec.ts`: the run closes and reopens the strip, and the only writes allowed are the two `localStorage` choices and `sessionStorage` `unghost-newcomer` = `closed` and its removal | CI wiring |
| 04:23.1 | The principles table above | A document |
| 04:23.2, 04:23.3, 04:23.4, 04:23.5, 04:23.6 | `principles.spec.ts` (revision 11): every control at least 24 by 24 px; each focused control in view and on top at a point of its box at 390 and 1440 px; no overflow at 320 px; exactly one primary action; the plain label before the code, reasons closed and the Technical view off on load | Layout and focus measured in a browser |
| 04:4.18, 04:4.19, 04:4.20, 04:8.15 (revision 12) | `states.test.ts` and `cards.test.ts` examples: the legend's order and words, "of 100" on cards and in the announcement, the next step on Ghost and Likely ghost cards only, the demo note; `copy-source.spec.ts`; the report parity check that the report text is unchanged | Fixed words in fixed places |
| 04:6.11 (revision 12) | `paste-box.test.ts` examples: the form path gives the same outcomes as the JSON path (the example, an NPI starting with 1, a bad date); P4.5 covers the reader both paths share | The form is one fixed mapping to the reader's input |
| 04:9.1, 04:9.2, 04:9.11, 04:9.12 (revision 12) | `first-screen.test.ts` examples for the order and parts; `first-screen.spec.ts` for the viewport at 390 by 844, 768 by 1024 and 1440 by 900 and the `h1` in two lines | Fixed words, layout measured in a browser |
| 04:9.10 (changed in revision 12) | `visual.spec.ts`: at 1440 by 900 and 1920 by 1080 no lower section, scrolled to 120 px from the top, intersects the first screen | Layout measured in a browser |
| 04:12.10 (revision 12) | P4.8 (the initial theme); `style-lint.test.ts` (no `prefers-color-scheme` block); `visual.spec.ts` (a dark system with nothing stored renders light, a stored dark applies before `DOMContentLoaded`) | The first paint is measured in a browser |
| 04:15.1 (changed in revision 12) | `a11y.spec.ts` at the three widths in both themes | CI wiring |
| 04:24.1 to 04:24.4 (revision 12) | `first-screen.test.ts` examples for the section's parts and filled URLs; `copy-source.spec.ts`; `privacy.spec.ts` (no new request) | Fixed static words |
| 04:24.5 to 04:24.7 (revision 12, 04:24.7 changed in revision 14) | pytest examples for each label and for a listing with missing fields; `parity.spec.ts` compares the `--report` text with the page's report for every demo listing and for the pasted listing `apps/web/test/fixtures/ghost-missing-fields-listing-synthetic.json` (a name, an NPI and a state only) | Six fixed results; the page's report is already P4.6 |
| 04:25.1 to 04:25.4 (revision 12) | `first-screen.test.ts` for the footer; `visual.spec.ts` for the payoff end state, `data-done`, the keyboard scroll and reduced motion | Fixed words and motion measured in a browser |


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

## Open questions after revision 3

None. Two numbers are left for task 10.3 to measure on the deployed site, by design rather than as open questions: the first-screen size of the product page (04:16.1) and whether GitHub Pages compresses `pyodide.asm.wasm` ("Budgets").

## Open questions after revision 4

None. The two numbers left for task 10.3 after revision 3 stay as they are.

## Open questions after revision 7

The three font choices of revision 7 wait for the user's review at the end of task 6. The first-screen margin is 9,454 bytes, which task 10.3 confirms on the deployed site.

## Open questions after revision 8

1. Closed: the user approved revisions 7 and 8 on Dec 1, 2026.
2. Visual regression in CI, still open after revision 9 (see "Design review fixes"): `visual.spec.ts` keeps its card snapshots per platform, and only Windows baselines exist. The CI `web` job runs on Linux, where the snapshot checks fail until Linux baselines are made, for example once from a CI run with `--update-snapshots=missing` whose output is committed.

## Open questions after revision 10

1. Closed Dec 3, 2026: task 13.5 committed the 25 Linux baselines (commit 139c965), and the visual spec runs on Linux in CI (ci run 47041741019, 66 browser tests passed, none skipped). This also closes open question 2 after revision 8.
