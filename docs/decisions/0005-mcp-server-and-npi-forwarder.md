# 0005: Build the MCP server now, and forward one NPI to NPPES from a Lambda function URL

Status: accepted, Dec 3, 2026, by the user, with spec 08 (`.kiro/specs/08-full-kiro-toolbox/`). Changes two points of decision 0002 and one default of `.kiro/steering/aws.md`.

## Question

Decision 0002 deferred the public API and the MCP server until after submission. Kiroween 2026 judges score how deeply each Kiro feature is used, and the MCP server is the one feature with no real job in this repository. Separately, the live page cannot check a real listing, because the NPPES API sends no CORS header, so a browser cannot read its answer.

## Decision

1. The MCP server is built now, smaller than the first plan: a stdio server in Python over the existing checker (`services/mcp/`, console script `unghost-mcp`), with three read-only tools. The public API, developer keys and the console stay deferred. The first plan's Node server under `services/mcp/dist/stdio.js`, named in `.kiro/settings/mcp.json`, was never written; its entry is replaced.
2. A Lambda function URL forwards one NPI to the NPPES API v2.1 and returns its public JSON, so the page's "Check a real NPI" box can run the same Python check on live data.
3. The function is defined in a SAM template (`infra/npi-forwarder/template.json`) in the style of the What Haunts This House function, not in CDK, and is deployed in us-east-1.

## Why

- MCP server in Python, not Node: the checker is Python. A Node server would have to shell out to it or reimplement it, and P8.2 (an MCP check is the CLI's check, byte for byte) is simplest when the server calls the same `main`.
- Outside `services/pipeline`: the web page ships the `unghost` wheel, so a module inside it would add bytes to the engine payload.
- SAM in us-east-1: the user asked for the same pattern, template style and guards as the House function, which is deployed from a SAM template through the account's existing SAM-managed source bucket in us-east-1. A one-function forwarder with no data does not justify a CDK app and its bootstrap stack. us-east-1 is the steering's standby region for read-only data, and the function stores nothing. `aws.md`'s CDK rule stays for the pipeline's resources.
- The function holds the guards of the House function: a role that can write only its own logs, reserved concurrency 2, CORS from `https://usv240.github.io` only, a rate limit per client and per instance, logs kept 1 day, and the account's existing budget alerts.

## Consequences

- `.kiro/settings/mcp.json` enables `unghost` with `uv run unghost-mcp`.
- `.kiro/steering/api.md` asks for MCP tools derived from `services/api/openapi.yaml` and named after the API's operations. That document does not exist while the public API is deferred, so this server's three tools (`list_demo_listings`, `check_listing`, `explain_score`) are written by hand and are not an API surface. When the API is scheduled, its OpenAPI document comes first and these tools are renamed or derived from it. The tools already use the API's error body (`{"error": {"code", "message", "hint", "request_id"}}`) for their failures.
- The live page makes one new request, to the function URL, only when a visitor presses "Check this NPI". The Content Security Policy's `connect-src` gains that origin.
- The function logs counts only, stores nothing, and the repository still holds no real NPI.
- If the function is removed, the box is not drawn (no `npiForwarderUrl` in `apps/web/build.config.json`), and the rest of the page is unchanged.
