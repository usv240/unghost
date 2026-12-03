# Design: 08 full Kiro toolbox

## Revision history

| Revision | Date | Change |
|---|---|---|
| 1 | Dec 3, 2026 | First version, for requirements revision 1. Approved in advance by the user on Dec 3, 2026, on the conditions in requirements revision 1. |

## Overview

Each Kiro feature gets one job in Unghost and one run record:

| Feature | Job | Where | Run record |
|---|---|---|---|
| MCP | `unghost-mcp`, a stdio server over the Python checker | `services/mcp/` | `docs/agent-runs/mcp-2026-12-03.md` and its call log |
| Powers | `ghost-check`, the checking know-how and the server, installable elsewhere | `powers/ghost-check/` | `docs/agent-runs/power-2026-12-03.md` |
| Custom agents and agent hooks | the courtroom: prosecutor, defender, verifier, juror in the CLI JSON format, with `SessionStart` and `Stop` hooks | `.kiro/agents/*.json`, `scripts/kiro/courtroom.py` | `docs/agent-runs/courtroom-2026-12-03-*.md` |
| Second surface | a cloud session that follows the README from a fresh clone | `docs/agent-runs/cloud-2026-12-03.md` | that file, or the exact refusal |
| Hooks, steering, specs, properties | an audit that removes unused hooks, adds a manual steering file and a property coverage check | `scripts/kiro/property_coverage.py` | CI step and evidence lines |
| AWS | the NPI forwarder, so the page can check a real NPI | `infra/npi-forwarder/`, `services/npi-forwarder/` | the README's function URL and `docs/agent-runs/npi-forwarder-2026-12-03.md` |

Nothing in this spec changes a verdict, a score, a reason sentence or legal wording. The checker of spec 02 is called, never edited.

## What this Kiro CLI supports (08:1.1, 08:1.2)

Checked on Dec 3, 2026 on Windows.

- `kiro-cli --version`: `kiro-cli 3.8.1`.
- `kiro-cli --help` lists `agent`, `chat`, `crew`, `mcp`, `powers`, `settings`, `whoami`, and the top-level options `--agent`, `--cloud` and `--repo`.
- `kiro-cli chat --help`: `--agent <AGENT>`, `--no-interactive`, `--trust-all-tools`, `--trust-tools <TOOL_NAMES>` (entries such as `@server` or `@server/tool`), `--trust-workspace`, `--output-format stream-json` (the run's ACP events as JSON Lines), `--require-mcp-startup` (exit 3 when an enabled MCP server fails), `--cloud` ("the sandbox starts empty (or with `--repo`): this directory, its `.kiro/` config, AGENTS.md and local MCP servers are not uploaded") and `--repo <REPO>`.
- `kiro-cli agent --help`: `list`, `create`, `edit`, `validate`, `migrate`, `upgrade`, `set-default`. `kiro-cli agent list` in this workspace lists only the built-in `kiro_default`, `kiro_help` and `kiro_planner`: none of the seven markdown agents in `.kiro/agents/`. `kiro-cli agent validate --path .kiro/agents/prosecutor.md` answers `Json supplied at .kiro/agents/prosecutor.md is invalid: invalid number at line 1 column 2`. So the CLI reads agents from JSON files, which is why requirement 4 converts them.
- `kiro-cli mcp --help`: `add`, `remove`, `list`, `import`, `status`, `idp`. `kiro-cli mcp list` showed `aws-mcp`, `context7` and `playwright` enabled and `unghost`, `github`, `github-readonly` disabled, plus a user-level `fetch` (disabled).
- `kiro-cli powers --help`: `install` ("Install a power by name or local path") and `uninstall`. There is no `list`.
- `kiro-cli crew --help`: "Launch Kiro Crew, installing it if it is not already installed". The docs say that on Windows Crew is installed separately first.

Doc pages read, with what this design takes from each:

| URL | Used for |
|---|---|
| https://kiro.dev/docs/powers/ | Powers follow the Agent Plugins format: `plugin.json`, `skills/`, `mcp.json`; powers activate on keywords; CLI V3 can install and create them |
| https://kiro.dev/docs/powers/create/ | The `plugin.json` fields (`$schema`, `name`, `version`, `description`, `author`, `keywords`), `dev.kiro/INSTRUCTIONS.md` as "the Agent Plugins equivalent of the body of a legacy POWER.md file", `dev.kiro/steering/`, and the `mcp.json` schema with `"type": "stdio"` |
| https://kiro.dev/docs/powers/installation/ | `POWER.md` is the legacy format; a folder with `plugin.json` installs from a local path; MCP servers of a `plugin.json` power are namespaced and managed by Kiro |
| https://kiro.dev/docs/custom-agents/configuration-reference/ | JSON agent fields (`name`, `description`, `prompt` with `file://`, `tools`, `permissions.rules`, `mcpServers`, `includeMcpJson`, `resources`, `hooks`), the current hook array with PascalCase triggers, and that `agentSpawn` is the CLI 2.x name V3 accepts as an alias of `SessionStart` |
| https://kiro.dev/docs/hooks/types/ | Trigger support per surface: `SessionStart`, `PreToolUse`, `PostToolUse`, `Stop` (Agent Stop), `File Save` and `Post Task Execution` run in CLI V3; a Manual hook is listed by V3 but `/hooks` cannot run it; `SessionStart` standard output is added to the agent's context; MCP tool ids in hook events are `mcp_<server>_<tool>` |
| https://kiro.dev/docs/mcp/ | Local stdio servers work on every surface; the config file is `.kiro/settings/mcp.json` |
| https://kiro.dev/docs/cloud-sessions/ and https://kiro.dev/changelog/cli/2-17/ | A cloud session runs in a managed sandbox that belongs to the account; start with `kiro-cli chat --cloud`, attach repositories with `--repo` |
| https://kiro.dev/docs/crew/ | Crew is a separate local Gateway app (desktop installer or `kirocrew setup`), not a mode of the CLI |

The user instruction asked for a POWER.md with frontmatter and keywords. The current docs name POWER.md the legacy format and give `plugin.json` with `keywords` plus `dev.kiro/INSTRUCTIONS.md`. The power uses the current format, so the installer of this CLI version reads it; the task notes say so.

## Architecture

```
Kiro CLI session ──stdio JSON-RPC──> unghost-mcp (services/mcp) ──> unghost.cli.main.main(argv) ──> spec 02 checker
     │                                     └── call log (UNGHOST_MCP_CALL_LOG)
     ├── power ghost-check (powers/ghost-check): plugin.json, mcp.json -> unghost-mcp, steering, skill
     └── agents prosecutor/defender/verifier/juror (.kiro/agents/*.json), hooks SessionStart and Stop

Browser (GitHub Pages) ── POST {"npi"} ──> Lambda function URL (us-east-1) ── GET ──> NPPES API v2.1
     └── worker: Pyodide runs unghost.cli.main.main with a one-reply transport over the returned body
```

## Component 1: `unghost-mcp` (requirement 2)

`services/mcp/` is a new uv workspace member, package `unghost_mcp`, with the console script `unghost-mcp`. It depends on `unghost` and on nothing else: the MCP protocol is a few JSON-RPC methods, written with the standard library. It sits outside `services/pipeline`, so the wheel the web page ships is unchanged and the engine payload budget of 04:16.9 is untouched.

Protocol: newline-delimited JSON-RPC 2.0 on standard input and output (the MCP stdio transport). Methods: `initialize` (answers the client's `protocolVersion` when it is one of `2025-06-18`, `2025-03-26`, `2024-11-05`, else `2025-06-18`; capabilities `{"tools": {}}`), `notifications/initialized` and other notifications (no answer), `ping`, `tools/list`, `tools/call`. Anything else gets error `-32601`; a line that is not JSON gets `-32700` with `id: null`; a request with a wrong shape gets `-32600`. Tool failures are results with `isError: true` and a plain sentence, as the MCP spec says, not protocol errors.

The checker prints with `print`, so each call runs `unghost.cli.main.main` with `sys.stdout` and `sys.stderr` swapped for buffers (the pattern of the web worker, `apps/web/src/engine/worker.ts`). Standard output carries only JSON-RPC (08:2.5).

Tools, every one with `annotations: {"readOnlyHint": true, "openWorldHint": <true for check_listing only>}`:

| Tool | Input | Output |
|---|---|---|
| `list_demo_listings` | none | the six demo ids, listing files and the label each shows, from `fixtures/check-demo/demo-synthetic.json` |
| `check_listing` | `listing_id` (a demo id) or `listing` (an object of the eight listing fields), and `live` (boolean, default false) | the checker's result JSON as text, byte for byte what `unghost check --json` prints, plus one summary line |
| `explain_score` | `listing_id`, or `result` (a result object) | plain lines: each fired reason with its points, the soft sum, the hard floor of 90 when a hard signal fired, the label rule that decided, and the final score and label |

`check_listing` builds the same argv as the README commands: demo ids use the id's command in `demo-synthetic.json` (replay of `fixtures/check-demo`, with `--deactivation-file` when the command has it); a `listing` object is written to a file under the run folder and checked in replay mode with the synthetic Deactivation File, as the page's paste form does (04:5). Live mode (`live: true`) is the README's live mode: `main(argv)` with no `--replay`, so it builds `SafeTransport` itself; `--deactivation-file` is added when `UNGHOST_DEACTIVATION_FILE` names a file. Each call writes under `out/mcp/<n>-<random>/` (gitignored), a new folder per call, so replay and live runs never share an `--out` (02:13.23).

The repository root is found by walking up from the working directory to the folder with `fixtures/check-demo/demo-synthetic.json`, or from `UNGHOST_REPO`. Without it, demo and replay tools answer `isError` with "The demo listings need a clone of the Unghost repository; set UNGHOST_REPO to it."

`explain_score` is pure over the reasons: it reads `kind`, `status` and `points` and the constants `HARD_FLOOR`, `LIKELY_GHOST_MIN` and `RECORDS_MATCH_SIGNALS` from `unghost.check.score`, and returns the score and label it derives next to the lines. P8.3 holds it to `score()`.

Call log (08:2.6): when `UNGHOST_MCP_CALL_LOG` is set, one JSON line per `tools/call`: `{"at", "tool", "arguments", "label", "score", "is_error"}`. In live mode every 10-digit run in the arguments is replaced by `<live NPI, not logged>`, and the result is not logged, so no real NPI reaches a file (08:6.8).

Data rules: the server never imports `unghost.evidence.writer`; it calls `unghost.cli.main`, whose coordinator owns the run (the import-linter contract allows indirect imports). Logs to standard error carry no listing values.

## Component 2: the `ghost-check` power (requirement 3)

```
powers/ghost-check/
  plugin.json                 name ghost-check, keywords: ghost network, provider directory, NPI, NPPES, ghost listing, Ghost Score, ...
  mcp.json                    "unghost": stdio, uv run --directory <clone> unghost-mcp (see below)
  dev.kiro/INSTRUCTIONS.md    what the power is for, where to start
  dev.kiro/steering/cited-verdicts.md   every verdict cites a record; never "fake"; never guess an NPI; "at least"
  skills/check-a-listing/SKILL.md       the procedure, step by step
  skills/check-a-listing/references/signals.md   the signal table with points, the score rule, the registry table
  skills/check-a-listing/references/nppes.md     the NPPES API, the deactivated-NPI quirk, the Deactivation File
```

`mcp.json` runs `uv run --project ${UNGHOST_REPO} unghost-mcp` when Kiro expands `${VAR}` in arguments; the installation test in task 3 settles whether it does, and the file and the instructions follow what was seen. `references/signals.md` carries the signal table as a Markdown table; P8.4 parses it and compares it with `check/score.py` and the table in spec 02's design (08:3.4).

## Component 3: agents in the CLI format, the courtroom and agent hooks (requirement 4)

Four JSON agents replace their markdown files: `.kiro/agents/prosecutor.json`, `defender.json`, `verifier.json`, `juror.json`. Each prompt is a `file://` reference to `.kiro/agents/prompts/<name>.md`, so the prompt stays readable prose. Each declares its own `mcpServers.unghost` (the server of component 1) and sets `includeMcpJson: false`, so a courtroom session does not start Playwright, Context7 or the AWS proxy. Tools: `read` and `@unghost`. Permissions: allow `fs_read` on the workspace and `mcp` on `unghost/*`; deny `fs_write` and `shell`. The juror keeps its submission scoring as a second mode in its prompt, so the judge audit of Dec 3 can be rerun.

Hooks, inline in each agent (the current array form):

- `SessionStart`, `python scripts/kiro/courtroom_context.py`: prints the case file named by `UNGHOST_COURTROOM_CASE` (the listing, the checker's result, and the earlier turns), which Kiro adds to the agent's context. With no case set it prints nothing, so the agents still run outside the courtroom.
- `Stop`, `python scripts/kiro/agent_stop.py`: runs `evidence.py --verify` (the Kiro evidence log is still append-only and well formed), writes one trace line to `.cache/kiro-hooks/trace.log` with the agent name and the verify result, and, inside a courtroom, writes the result into the case folder so the transcript records that the hook ran.

`scripts/kiro/courtroom.py <demo id>` runs one case:

1. The checker: `uv run unghost check ... --json` with the demo command; the result goes in the case folder `out/courtroom/<id>/` (gitignored).
2. Prosecutor, defender, verifier, juror, in that order, each `kiro-cli chat --agent <name> --no-interactive --trust-tools=read,@unghost "<turn prompt>"`, with the case folder in `UNGHOST_COURTROOM_CASE`. Each agent's standard output, ANSI codes removed, is its turn.
3. The juror's last `RULING: <LABEL>` line is compared with the checker's label. A difference, or no ruling, is a finding: the transcript says so in its first section, `evidence.py --kind surface` logs it, and the task adds a test that pins the case.
4. The transcript `docs/agent-runs/courtroom-<date>-<id>.md` holds the checker result summary, every turn, the verifier's list, the ruling, the comparison, and the Stop hook lines.

Cases: `ghost-deactivated` (label GHOST) and `records-match` (label RECORDS_MATCH), both synthetic.

The other three markdown agents (auditor, haunter, scribe) stay as IDE agents; `.kiro/README.md` says the CLI does not list them and why (08:4.7).

## Component 4: the NPI forwarder and "Check a real NPI" (requirement 6)

### The function

`services/npi-forwarder/handler.py`, Python 3.12, standard library only (`json`, `urllib.request`, `hashlib`, `time`, `os`, `re`), one file, deployed by `infra/npi-forwarder/template.json` in the SAM template style of `../what-haunts-this-house/infra/template.json` (decision 0005 records why SAM and not CDK, and why us-east-1).

```
handler(event):
  method != POST                     -> 405 "This address takes POST only."
  body over 64 bytes, not JSON,
  not exactly {"npi": str}           -> 400 "Send one NPI as {"npi": "<10 digits>"}."
  npi not 10 ASCII digits or
  check digit fails                  -> 400 "That is not a valid NPI: it needs 10 digits that pass the NPI check digit."
  rate limit (client or instance)    -> 429 "Too many checks from here. Try again in <n> seconds." with Retry-After
  GET https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>
      timeout 8 s, TLS verified, no cookies, User-Agent Unghost/<version> (+https://usv240.github.io/unghost/)
  NPPES not 200, body over 1 MB,
  or not JSON with int result_count and a results list -> 502 "The federal registry did not answer as expected. Nothing was stored."
  else                               -> 200, the NPPES body bytes unchanged, content-type application/json
```

The check digit is the Luhn check over `80840` and the first nine digits (02:1.2), so the function sends no request for an NPI the checker would never send.

Rate limit: fixed windows of 60 seconds, 10 per client and 60 per instance. The client key is the SHA-256 of a per-instance random salt and the source IP from `requestContext.http.sourceIp`; neither the IP nor the key is logged or stored. With reserved concurrency 2 the whole function sends at most 120 NPPES requests a minute.

Logging (08:6.3): one JSON line per request, `{"event": "npi_forward", "outcome": "<ok|refused|limited|upstream_error>", "counts": {...}}`, where `counts` are this instance's running totals per outcome. No NPI, no IP, no body, no header.

The template: one `AWS::Logs::LogGroup` (1 day), one `AWS::IAM::Role` (trust `lambda.amazonaws.com` with `aws:SourceAccount`, one policy: `logs:CreateLogStream` and `logs:PutLogEvents` on that log group only), one `AWS::Serverless::Function` (`python3.12`, `arm64`, 128 MB, timeout 10 s, `ReservedConcurrentExecutions: 2`, `FunctionUrlConfig` with `AuthType: NONE` and CORS `AllowOrigins: ["https://usv240.github.io"]`, `AllowMethods: ["POST"]`, `AllowHeaders: ["content-type"]`, `AllowCredentials: false`, `MaxAge: 600`), and the output `FunctionUrl`. No budget resource: the account's budgets already cover all spend, and the template holds no email address. Tags `project=unghost`, `env=prod`, `component=api`, `spec=08`, `data-class=public`.

Deploy, as the House function was: `aws cloudformation package` to the account's existing SAM-managed source bucket in us-east-1, then `aws cloudformation deploy`. The function URL goes into the README and into `apps/web/build.config.json` as `npiForwarderUrl`.

### The page

- `build.config.json` gains `npiForwarderUrl`. The build adds its origin to `connect-src` (04:13.1 keeps `'self'` first), and copies the URL into `build-info.json`, which `later.js` already reads. With no URL, the box is not drawn.
- `content/haunted-directory/real-npi.json` holds the box's words. `apps/web/src/live/npi-box.ts` renders it inside the "Check a real listing" section, after the existing steps: a label, one text input (`inputmode="numeric"`, `autocomplete="off"`), a button "Check this NPI", a status line (`role="status"`), and the place for the card.
- On press: the input is trimmed; anything that is not 10 digits passing the check digit gets the refusal sentence and no request (08:6.6). Otherwise one `fetch(url, {method: "POST", body: JSON.stringify({npi}), headers: {"content-type": "application/json"}, credentials: "omit", referrerPolicy: "no-referrer"})`.
- A 200 reply's text goes to the worker in a new message `{type: "checkLive", id: "live", npi, reply}`. The worker writes `{"npi": npi}` as the listing and runs `main(["check", "--listing", ..., "--out", ..., "--json"], transport=ReplayTransport({lookup_url(npi): reply}))` through a new Python helper next to `_unghost_engine_check`: a live run (no `--replay`), whose only reply is the forwarded body. Any other URL the check asks for answers `NOT_RECORDED`, which the checker reports as not checked. The result is drawn with `renderCard`, as a pasted check is.
- The NPI stays in the browser's memory: it is not written to storage, the URL or the log.

The page's first screen is unchanged: the box is code in `later.js` and words in the later content, both loaded after first paint (decision 0004). The byte gates of 04:16.1 and 04:16.9 run as before.

## Component 5: the second surface (requirement 5)

One `kiro-cli chat --cloud --repo usv240/unghost --no-interactive` run with the prompt: clone fresh, follow only the README's "Judges: try it" section, report each step as worked, failed or unclear with the exact output. Its output goes in `docs/agent-runs/cloud-2026-12-03.md`. If the account cannot start a cloud session, the exact message goes there instead and the write-up claims nothing. Crew is tried with `kiro-cli crew --help` and, if not installed, recorded as not installed; it is not installed by this spec.

## Component 6: hooks, steering, specs and properties (requirement 7)

Hooks, each kept only with a logged run:

| Hook | Plan |
|---|---|
| `task-complete-commit` | kept: Kiro IDE trace lines exist. In this CLI, Post Task Execution is listed as supported by the docs, but no `PostTaskExec` line has come from a CLI run; `task_commit.py` is run by hand after each task, and the task notes say so |
| `pbt-failure-to-evidence`, `phi-pii-linter` | kept: hundreds of CLI trace lines |
| `spec-change-regenerate-properties` | kept: fired in this spec on the save of requirements.md (evidence line of 2026-12-03T16:24:09Z) |
| `copy-rules`, `schema-validate-fixtures` | kept, and their scripts gain a trace line in `--hook` mode, so a firing is logged; the task saves a file under `content/` and `fixtures/` and checks the trace |
| `call-script-change-reverify` | removed: spec 07 is not written, it never ran, and its prompt names the retired spec 12. It returns with spec 07 |
| `design-inspector.kiro.hook` | removed, as spec 04 task 11.2 already prescribes when it is not seen to fire: a `userTriggered` hook does not run in the CLI (the docs: V3 lists Manual hooks but `/hooks` cannot run them). Its prompt moves to the manual steering file below |

Steering inclusion modes:

| File | Mode | Why |
|---|---|---|
| `product.md`, `data-rules.md`, `testing.md`, `aws.md`, `copy.md`, `security.md` | always | they govern every change: what the product claims, how data is cited, how tests are written, what AWS may hold, every sentence, every secret |
| `design-system.md` | fileMatch (`apps/web/**`, `content/**`, CSS, TSX, HTML) | 10,676 bytes that only page work needs |
| `api.md` | fileMatch (`services/api/**`, `services/mcp/**`, ...) | the API and MCP rules, now used by `services/mcp/` |
| `legal.md`, `calling-rules.md` | fileMatch (letters and calls) | only letter and call work needs the statutes and the calling rules |
| `design-inspection.md` (new) | manual | the design inspector's procedure, started on request as `#design-inspection` or `/design-inspection`; it replaces the IDE-only `userTriggered` hook and costs no context otherwise |
| `courtroom.md` (new) | manual | the courtroom's rules of evidence, pulled in by the four agents' `resources` and by a person who wants to run a case by hand |

Property coverage: `scripts/kiro/property_coverage.py` reads every `design.md` under `.kiro/specs/`, collects the property ids (`**P<n>.<m>` and `### P<n>.<m>` headings), drops those marked retired, and those listed in a "Properties waiting for deferred tasks" table, and fails when an id has no test in `properties/<spec>/` whose name or docstring carries it. CI runs it. At the start of this spec it finds, in spec 01, P1.23, P1.28 to P1.42, P1.46, P1.48, P1.50 and P1.60 with no test: all belong to tasks 10 to 18, deferred by decision 0002. Spec 01's design gets that table, naming the task each waits for; nothing is invented to fill it.

## Correctness properties

Python properties are Hypothesis tests in `properties/08-full-kiro-toolbox/`; TypeScript properties are fast-check tests in the same folder, run by Vitest (the include list gains the folder).

**P8.1 MCP answers are JSON-RPC and only JSON-RPC.** For any sequence of input lines (valid requests, notifications, malformed JSON, wrong shapes, unknown methods), the server writes exactly one JSON-RPC response per request with the same `id`, none per notification, `-32700` for a line that is not JSON, and nothing else on standard output; it never stops on a bad line. Validates: 08:2.1, 08:2.5

**P8.2 A demo check over MCP is the CLI's check.** For each of the six demo ids, and for any generated synthetic listing object, `check_listing` returns the bytes `unghost check --json` prints for the same listing in replay mode, and `tools/list` names exactly the three read-only tools. Validates: 08:2.1, 08:2.2

**P8.3 No network without `live: true`.** For any `check_listing` arguments whose `live` is not exactly `true` (absent, false, a string, a number, null), no network transport is built, which a guard that fails on any `SafeTransport` construction checks; with `live: true` and an injected transport, exactly that transport is used. Validates: 08:2.3

**P8.4 `explain_score` agrees with the scorer.** For any list of reasons over the ten signals with any statuses and points, the score and label `explain_score` derives equal `unghost.check.score.score`, and every fired reason appears in its lines with its points. Validates: 08:2.4

**P8.5 The call log holds no live NPI.** For any live call whose arguments carry any 10-digit strings, the call log line contains none of them and no result; for any replay call, the line holds the arguments, label and score. Validates: 08:2.6, 08:6.8

**P8.6 The power's signal table is the checker's.** The signal table in `powers/ghost-check/skills/check-a-listing/references/signals.md` has the same signals, kinds and points as the table in `.kiro/specs/02-ghost-check/design.md`, and its score constants equal `HARD_FLOOR` and `LIKELY_GHOST_MIN`. Example test (fixed data). Validates: 08:3.2, 08:3.4

**P8.7 The juror is held to the checker.** For any juror output text, the ruling parser returns the last `RULING: <label>` with one of the four labels, or none; the comparison reports agreement only when the ruling equals the checker's label, and reports a finding for a different label or no ruling. Validates: 08:4.2, 08:4.5

**P8.8 The forwarder forwards one valid NPI and nothing else.** For any request (method, body bytes, JSON shapes, extra keys, numbers instead of strings, NPIs with any digits), the handler sends exactly one request, to exactly `lookup_url(npi)`, when and only when the method is POST and the body is exactly `{"npi": <10 digits passing the check digit>}` within 64 bytes; otherwise it answers 4xx with no request. Validates: 08:6.1, 08:6.2

**P8.9 The forwarder returns NPPES bytes unchanged or nothing.** For any upstream answer (status, body bytes, JSON or not, over or under 1 MB), the handler returns the exact body with 200 only when the status is 200 and the body has an integer `result_count` and a `results` list; otherwise 502 with the fixed sentence and no upstream bytes. Validates: 08:6.1

**P8.10 The forwarder logs counts only.** For any sequence of requests, every log line is the `npi_forward` shape with an outcome and counts, and no line contains the NPI, the source IP or any body text. Validates: 08:6.3

**P8.11 The rate limit holds.** For any sequence of request times and client keys on a fake clock, a client gets at most 10 allowed requests in a window and the instance at most 60, and a refused request carries a `Retry-After` of at least 1 second that reaches the window's end. Validates: 08:6.4

**P8.12 The box sends only a valid NPI, only on press, only to the function.** For any text typed and any sequence of input and press events, `fetch` is called only on a press, only when the trimmed text is 10 digits passing the check digit, only with the configured URL, `POST`, `credentials: "omit"` and the body `{"npi": <the digits>}`; any other press shows the refusal and calls nothing. Validates: 08:6.6

**P8.13 A forwarded reply is checked as the one reply for its URL.** For any NPI and reply text, the worker's live message gives the Python helper a transport whose only recorded URL is `lookupUrl(npi)` with exactly the reply's bytes, and a run kind of live, never replay. Validates: 08:6.7

## Not property tested

| Criterion | How it is checked instead | Why |
|---|---|---|
| 08:1.1, 08:1.2 | The section above | Facts about the tool and the docs |
| 08:2.7 | Example test: `.kiro/settings/mcp.json` has `unghost` enabled with the `unghost-mcp` command; decision 0005 exists | Fixed configuration |
| 08:2.8, 08:3.5, 08:4.4, 08:5.1, 08:5.2 | The run records under `docs/agent-runs/` | A run is an event, not a rule |
| 08:3.1, 08:3.3 | Example test: `plugin.json` has the schema, name, version, description, author and keywords; `mcp.json` starts `unghost-mcp` | Fixed files |
| 08:3.6 | The recorded attempt | An external registry |
| 08:4.1 | Example test runs `kiro-cli agent validate` on each JSON agent when `kiro-cli` is on the path, and otherwise checks the required fields | Tool acceptance |
| 08:4.3 | The verifier's list in each transcript | Model output |
| 08:4.6 | Example test: each agent has a `SessionStart` and a `Stop` hook naming the scripts; the trace lines in the transcripts | Fixed configuration |
| 08:4.7 | `.kiro/README.md` | Documentation |
| 08:6.4 (role, concurrency, CORS, logs) | Example tests on `infra/npi-forwarder/template.json`, as the House template tests do | Infrastructure shape |
| 08:6.5 | The existing first-screen and engine budget gates | Already gated |
| 08:6.8 (no real NPI in the repository) | `pii_lint.py --all` and the fixture policy in CI; the deployed test is run by hand and written nowhere | Repository state |
| 08:6.9, 08:8.1 to 08:8.3 | The README and the auditor agent | Documentation |
| 08:7.1, 08:7.2 | The tables above and the trace | Repository state |
| 08:7.3 | `property_coverage.py` in CI is the check | It is the check |

## Cost

No Bedrock call: the agents run on the Kiro account, not on AWS. The function is the only AWS resource: at most 120 invocations a minute by concurrency and rate limit, 128 MB, under a second each, in the free tier at judge traffic. CloudWatch logs are kept 1 day. The account's existing budgets alert on all spend.

## Security and privacy

- The function is a fixed-destination forwarder: the URL is built from 10 validated digits, so there is no SSRF surface, no redirect following beyond urllib's default to the same host (redirects are refused: a custom handler raises on any redirect), and TLS verification stays on.
- No real NPI in the repository: tests generate NPIs starting with 3 and mock the upstream.
- The MCP server and the agents read only. The agents' permissions deny `fs_write` and `shell`.

## Open questions

None for the user before building. The power's `${VAR}` expansion in `mcp.json` arguments is settled by the install test.
