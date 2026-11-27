# Test fixtures of apps/web

Synthetic data only. These files are not under `fixtures/`, so the `fixtures/` sidecar and schema rules do not apply; this note records where each came from.

| File | Source | SHA-256 |
|---|---|---|
| `unknown-two-candidates-result-synthetic.json` | `reports/tmp/spike-04/oracle/unknown-two-candidates.json` of spec 04 task 1.1 (Nov 26, 2026): the `unknown-two-candidates` demo command of `fixtures/check-demo/demo-synthetic.json` run with `--json` through `uv run unghost check`, written as canonical JSON (RFC 8785) | `6d4a56950e9999edb9eb1919105eca6e11151c2036cd39825ea7ce47075942f4` |
| `unknown-two-candidates-pick-3000000067-result-synthetic.json` | `reports/tmp/spike-04/oracle/unknown-two-candidates-pick-3000000067.json` of task 1.1: the same listing with `npi` set to `"3000000067"`, checked with `--deactivation-file fixtures/check-demo/deactivation-synthetic.zip` | `7d603198dc45bf6d7d9d9b727addeb3849e7047e695254a324820bcc925ed3ed` |
| `unknown-two-candidates-pick-3000000075-result-synthetic.json` | `reports/tmp/spike-04/oracle/unknown-two-candidates-pick-3000000075.json` of task 1.1: as above with `npi` `"3000000075"` | `ece7f8ecea07e8dc95c6f0358aa7dc192541eb9c4c25e653cedfa2670e0ee2ef` |

They are the results before the spec 02 change (both picks `UNKNOWN` 0, `resolution` `null`). The parity test (`e2e/parity.spec.ts`) checks the page against fresh command line runs, not against these files.
