---
inclusion: fileMatch
fileMatchPattern: ["api/**", "services/api/**", "services/mcp/**"]
---

# API: Unghost

## OpenAPI first

- `services/api/openapi.yaml` (OpenAPI 3.1) is the source of truth. Change it first, then the handler.
- API Gateway request validation, the docs page, the SDK snippets in the live console and the MCP tool schemas are generated from it. Never hand-write any of them.
- Contract tests fail the build if a handler or an MCP tool drifts from the document.

## Versioning

- Every path starts with `/v1`. Additive changes (new optional fields, new endpoints) stay in `v1`. Removing or renaming a field, changing a type or changing a meaning needs `/v2`.
- Responses carry `X-Unghost-Score-Version` and the `source_versions` used, so a result can be reproduced.

## Error shape

Every error, from every endpoint, has this body and a matching HTTP status:

```json
{ "error": { "code": "NPI_INVALID_FORMAT", "message": "NPI must be 10 digits.", "hint": "Check for a missing leading digit.", "request_id": "..." } }
```

- `code` is `UPPER_SNAKE_CASE`, stable, documented in the OpenAPI components. Never reuse a code for a different meaning.
- `message` follows `copy.md`: what happened, in plain words. `hint` says what to do.
- Never put stack traces, internal hostnames, ARNs or record contents beyond the caller's own input in an error.

## Limits and headers

- Plans: Free (500 requests per day, 5 per second), Research (apply by form, 10,000 per day). Enforced by API Gateway usage plans and WAF rate rules.
- Every response carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset`. A 429 also carries `Retry-After`.
- `POST` endpoints that start jobs require an `Idempotency-Key` header. Same key and same body returns the original job; same key and a different body returns `409 IDEMPOTENCY_KEY_REUSED`.
- `GET` responses carry an `ETag` and honour `If-None-Match`.
- Lists paginate with an opaque `next_cursor`. No offset pagination.

## Key scopes

| Scope | Free | Research | Notes |
|---|---|---|---|
| `read` (npi, ghost-rate, sources) | yes | yes | |
| `score`, `extract`, `letters` | yes | yes | extract is rate limited separately |
| `audits` | 1 concurrent | 5 concurrent | |
| `verify` | no | with a signed agreement, or whitelisted numbers | No endpoint dials a phone or sends a letter on the Free plan |

- Keys are API Gateway API keys attached to usage plans. They are shown once and stored hashed. Logs carry `key_id` hashed, never the key.

## Webhooks

Async job completion webhooks are signed with HMAC-SHA256 over the raw body and a timestamp (`Unghost-Signature: t=<unix>,v1=<hex>`). Receivers reject signatures older than 5 minutes. Retries use exponential backoff for 24 hours.

## MCP parity

The MCP server (`services/mcp`, stdio and HTTP) exposes the same operations: `check_npi`, `score_listing`, `extract_listings`, `audit_plan`, `plan_ghost_rate`, `draft_nsa_letter`, `draft_complaint`, `verify_listing`, `sources`. Tool input and output schemas are derived from the OpenAPI document. The HTTP transport requires an API key with the same scopes.
