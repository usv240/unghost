# Cloud session: first-time judge review, Dec 3, 2026

Command: `kiro-cli chat --cloud --repo usv240/unghost`, session e6f042a3-8ae1-4c7f-8b73-43c2cc15c4a5, on a fresh clone of the public repository at the HEAD of that time. The transcript's tool lines are left out; below is the session's final report as it wrote it, with its number ranges written with "to" (the copy rules allow no en dash). The session reported "Current network mode: allow all", yet every outbound request (the live site, npm, PyPI, the Python download) failed with HTTP 403 from the sandbox's proxy (`squid/6.13`). Those failures are the sandbox's, not the project's; the project was not changed for them. Its findings on README clarity and on claims without a cited source were fixed in spec 09 task 6 (see that task's notes).

## The session's report: Unghost review: Kiroween 2026 judge pass

**Scope.** Read-only. I did not push, commit or open issues. I could not complete steps 1 and 3 because the sandbox blocks outbound network access. Everything below that depends on the network is marked "not verified".

## 1. "Judges: try it", step by step

| Step | Result |
|---|---|
| 1. Open https://usv240.github.io/unghost/ | **Not verified.** `web_fetch` returned `Error: Failed to fetch URL: HTTP 403: Forbidden`. `curl -sS -L https://usv240.github.io/unghost/` returned `curl: (7) CONNECT tunnel failed, response 403`. The proxy answers with `Server: squid/6.13`. No browser tool was available, so I could not click anything. |
| 2 to 5. Buttons, cards, reports, the real-NPI box | **Not verified.** They need the page. |
| Offline `uv sync` | **Failed in this sandbox** (see below). |
| The six `uv run unghost check ...` commands | **Not run**, because `uv sync` failed first. |
| Live Lambda URL | **Not tried.** It is also blocked, and I did not want to send an NPI anyway. |

I only followed what the README's "Judges: try it" section lists. Its commands are under "Run the same check on the command line, offline", which that section only points to indirectly (see problems 1 to 3).

**`uv sync` failures, exact text.**

- As written, from the repo root:
  `error: failed to create directory `/root/.local/share/uv/python`: Read-only file system (os error 30)`
- With `UV_PYTHON_INSTALL_DIR` and `UV_CACHE_DIR` moved to `/tmp`:
  `error: Request failed after 3 retries in 7.9s`
  `cause: Failed to download `https://github.com/astral-sh/python-build-standalone/releases/download/20261021/cpython-3.12.15%2B20261021-x86_64-unknown-linux-gnu-install_only_stripped.tar.gz``
  `cause: tunnel error: unsuccessful`
- With the sandbox's own Python 3.12.13 (`--python "$(pyenv which python)"`), uv got to the wheels and failed:
  `error: Failed to download `tzdata==2026.6``
  `cause: Failed to fetch: https://files.pythonhosted.org/packages/0a/66/9a06c2227fedfd4919f0eaaa8b94377d9730882a7e4f95823c9a331ab5e1/tzdata-2026.6-py2.py3-none-any.whl``
  `tunnel error: unsuccessful`

These failures come from the sandbox, not the project. They do show that the README gives no offline or pre-built route. The default shell here has Python 3.11, and the project needs `>=3.12,<3.13`. A judge on a locked-down machine has no fallback.

## 2. Problems found in the README and repo

1. **The "Judges: try it" section has no CLI path.** It is only the five web steps. The commands live in "Run the same check on the command line, offline", further down. Step 4 mentions `uv run unghost check ... --report` with the arguments elided as `...`. A judge cannot copy it.
2. **`uv` and Python 3.12 are not listed as prerequisites in the judge section.** They appear only in later sections.
3. **No expected output is shown.** The README never gives the six commands' labels or scores. Without them a judge cannot tell success from failure.
4. **The README contradicts `.kiro/settings/mcp.json` on the MCP server.**
   - README: "enables the AWS MCP server, Playwright and Context7, and lists the project's own server and two GitHub servers, disabled."
   - The file has `"unghost": { ... "disabled": false ... }`. Only the two GitHub servers are disabled.
   - `docs/agent-runs/judge-audit-2026-12-03.md` still says the project's own server is disabled, which is also stale.
5. **The README never mentions the Kiro Power or the MCP server's usage.**
   - `grep -n -i "powers/\|unghost-mcp\|ghost-check" README.md` found nothing.
   - The Power exists at `powers/ghost-check/` (`plugin.json`, `mcp.json`, `skills/check-a-listing`, `dev.kiro/INSTRUCTIONS.md`). The server is `services/mcp` (`unghost-mcp`).
   - The Power's `mcp.json` needs `${UNGHOST_REPO}` set, and no document tells a judge to set it.
   - The README also says nothing about the tools `list_demo_listings`, `check_listing` and `explain_score`, which `mcp.json` auto-approves.
6. **"Three specs" is stale.** `.kiro/specs/` has four: 01, 02, 04 and 08-full-kiro-toolbox.
7. **"Ten steering files" is wrong.** `.kiro/steering/` has 11. The README's load lists leave out `courtroom.md`.
8. **A contradiction between "no network" and live-mode wording.** "Run the same check ... offline" says the six commands need no network, which is right. But `uv sync` does need the network, and the README does not say so.
9. **"Check a real listing" depends on a manual CMS download.** The file name `NPPES_Deactivated_NPI_Report_110926_V2.zip` is a dated example. The README gives no stable name or command, so it will not match what a judge downloads.
10. **The README is long and dense on its first screen.** Before the "Judges" section it has two paragraphs. The five steps then run to long paragraphs, and the label table follows. No demo video or screenshot is linked (the repo's own judge audit notes the missing video).

## 3. Claims on the first screen and live page: backing

I could not fetch the live page, so this covers the README only.

| Claim | Backed by a cited source? |
|---|---|
| "federal public records", NPPES, Deactivation File | Yes: `docs/sources/nppes-verified.md`, with the CMS URLs. |
| NPIs starting with 3 are never issued by NPPES; 555-0100 to 0199 phones | Partly. The README states these as fact but cites no file for the NPI rule. Check `nppes-verified.md`. |
| "A CI test checks ... byte for byte" | The README names no test file. |
| "one real listing ... under 1 second with one NPPES request each" | Yes: `docs/status.md` line 18. But the raw output is gitignored (`reports/tmp/task8/`), so a judge cannot check it. The result is also `UNKNOWN`, score 45. |
| "178,168 bytes compressed" and the 200,000-byte budget | Yes: `docs/status.md` line 20 and `docs/decisions/0004-first-screen-split.md`. |
| "all code written from Nov 7, 2026, first commit 691d882" | Yes: `git log --reverse` shows `691d882 2026-11-07`. |
| "eight hooks", "seven agents" | Yes: 8 and 7 files on disk. |
| Library versions (Pyodide 0.27.8 and others) | Cited to `engine-lock.json`, `uv.lock` and `package-lock.json`. I did not diff them. |
| The live page's "18 percent" Senate Finance figure | Source exists in the repo (`docs/sources/senate-finance-2023-secret-shopper.md`) per the audit file. I could not see the page. |
| The page's "How this was built" count of spec revision rows and the EVIDENCE count | Not verified, because the page was unreachable. |

## 4. Power / MCP server

**Not installed or run.** The server needs `uv sync` and Python 3.12, which this sandbox cannot fetch. I can only say how it is set up:

- `.kiro/settings/mcp.json` runs `uv run --quiet unghost-mcp`, which maps to `unghost_mcp.server:main` in `services/mcp/pyproject.toml`. That matches the entry point.
- `powers/ghost-check/mcp.json` passes `--project ${UNGHOST_REPO}`, so `UNGHOST_REPO` must be set. It is undocumented in the README.
- The Power is `plugin.json` plus `mcp.json` in a `$schema: agent-plugins.org` format, not a classic `POWER.md`. The README does not say how to install it in Kiro. The repo's own audit says "No Kiro Power" in an earlier pass, so the README does not reflect the later work.

Whether it works as documented: **unknown**. Nothing was documented to compare against.

## 5. Ten fixes for a first-time judge

1. **Put the CLI commands in "Judges: try it".** Add a step 6: `uv sync`, then one `uv run unghost check ...` command written out in full, not `...`.
2. **List prerequisites at the top of that section.** Name `uv`, Python 3.12 and internet for `uv sync`. Say the web steps need only a browser.
3. **Show the expected output.** Give each of the six commands' label and score in a table, so a judge can tell it worked.
4. **Add a one-line smoke test.** For example `uv run unghost check --listing ... --replay ... --out /tmp/x` and its first output line, so a judge learns in 10 seconds whether setup works.
5. **Fix the MCP sentence.** Say `unghost` and `aws-mcp` are enabled, and only the two GitHub servers are disabled. Update `docs/agent-runs/judge-audit-2026-12-03.md` to match.
6. **Add a "Kiro Power / MCP" section to the README.** Cover three things: how to install `powers/ghost-check`, the `UNGHOST_REPO` variable with an export command, and an example call of `list_demo_listings` with its expected output.
7. **Correct the counts.** Four specs (not three) and 11 steering files (not ten). Better still, generate counts from the files so they cannot drift.
8. **Offer a no-install route for the CLI.** Add a pre-recorded transcript of the six commands in `docs/` or the README, so a judge who cannot run `uv` can still see the output.
9. **Link the evidence for each live-page figure.** For each number (the 18 percent, the "at least" ghost count, the budget bytes), put a "Source:" file path or URL next to it in the README's first screen.
10. **Add a demo video or screenshot link above "Judges: try it".** Say that the page needs Pyodide to download, give the expected load time, and note that a blank page means JavaScript or WebAssembly is disabled.
