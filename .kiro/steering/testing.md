---
inclusion: always
---

# Testing: Unghost

## Order of work

1. Properties first. Each spec's `design.md` lists numbered correctness properties before any code.
2. Write the property test, watch it fail, then implement.
3. Example tests only where a property cannot express the rule (a fixed legal sentence, a known real record).

## Tools

| Language | Property testing | Runner | Notes |
|---|---|---|---|
| Python 3.12 | Hypothesis | pytest | `services/pipeline`, `services/api` handlers, `eval/` |
| TypeScript | fast-check | Vitest (`vitest --run`, never watch mode in agents) | `services/mcp`, `apps/web`, `infra` |

## Identifiers and traceability

- Requirement criteria are cited as `<spec>:<requirement>.<criterion>`, for example `01:3.2` is spec 01, requirement 3, criterion 2.
- Properties are numbered `P<spec>.<n>`, for example `P1.4` or `P5.1`, matching the technical design.
- Every property in `design.md` ends with `Validates: 01:3.2, 01:3.4`.
- Every property test lives in `properties/<spec>-<slug>/` and its docstring or description starts with the property id and the requirement ids:

```python
def test_p1_14_issuer_id_never_numeric():
    """P1.14 | Validates: 01:3.3, 01:3.4 | Issuer ids keep leading zeros through ingest."""
```

```ts
test("P10.2 | Validates: 10:1.1 | MCP tool schemas match OpenAPI", () => { ... });
```

- A requirement with no property and no example test is listed in the spec's `design.md` under "Not property tested" with the reason.
- Python property test functions are named `test_p<spec>_<n>_<slug>` (for example `test_p1_14_issuer_id_never_numeric`); TypeScript test names start with `P<spec>.<n>`. The `pbt-failure-to-evidence` hook finds the property id this way.
- Runners write JUnit XML to `reports/junit/` (pytest `--junitxml=reports/junit/pytest.xml`, Vitest's junit reporter to `reports/junit/vitest.xml`). The hook reads only that folder.
- Unimplemented code raises `NotImplementedError`. The hook skips those failures, so the expected red phase of test-first work is not logged as a bug.

## Generators

- Build generators from the real schema, not from convenience types: identifiers as digit strings with leading zeros, URLs with odd but legal forms, CSV with BOM, CRLF, quoted commas, trailing whitespace, empty trailing lines.
- Include the documented real-world failures: HTML returned where JSON was expected, invalid UTF-8 bytes, truncated JSON, redirects, TLS failures, 429 with `Retry-After`.
- Time: generate across time zones and DST transitions. Inject a clock; never call the system clock in pure code.
- Network: property tests never touch the network. Inject a transport; generate its responses.

## Settings

- Hypothesis: a `ci` profile with `max_examples=200` and `deadline=None` for I/O shaped code, and a `dev` profile with `max_examples=50`. fast-check: `numRuns: 200` in CI.
- Record the seed on failure. Every shrunk counterexample becomes a permanent `@example(...)` (Hypothesis) or `examples` entry (fast-check) in the same test.

## Failures

- A property failure that reveals a real bug is appended to `.kiro/EVIDENCE.md` by the `pbt-failure-to-evidence` hook with the property id, the counterexample and the commit. Never write EVIDENCE.md by hand.
- Fix the code, not the property, unless the property was wrong; if the property was wrong, change it in `design.md` first and say why in the commit.
- Never weaken a property, raise a tolerance, skip a test or add `xfail` to make CI green.

## Fixtures

- `fixtures/` holds small real samples with their source URL and SHA-256 in a sidecar `.source.json`. No invented personal data. Synthetic records are marked synthetic in their file name.
- Synthetic fixtures under fixtures/check-demo/ are allowed, with source_url null and only invented identities (NPIs starting with 3, names containing "Synthetic", phones 555-0100 to 555-0199).
- The `schema-validate-fixtures` hook validates fixtures against the source schema on save.

## Other test layers

Contract tests (OpenAPI against handlers, MCP schemas against OpenAPI), integration on a recorded issuer sample, Playwright flows with axe on every route, visual regression of listing card states in both themes, k6 load, and the `eval/` harness. CI fails if a published number changes without an evidence line.
