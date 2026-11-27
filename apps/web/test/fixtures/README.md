# Test fixtures of apps/web

Synthetic data only. These files are not under `fixtures/`, so the `fixtures/` sidecar and schema rules do not apply; this note records where each came from.

| File | Source | SHA-256 |
|---|---|---|
| `unknown-two-candidates-result-synthetic.json` | `reports/tmp/spike-04/oracle/unknown-two-candidates.json` of spec 04 task 1.1 (Nov 26, 2026): the `unknown-two-candidates` demo command of `fixtures/check-demo/demo-synthetic.json` run with `--json` through `uv run unghost check`, written as canonical JSON (RFC 8785) | `6d4a56950e9999edb9eb1919105eca6e11151c2036cd39825ea7ce47075942f4` |
| `unknown-two-candidates-pick-3000000067-result-synthetic.json` | `reports/tmp/spike-04/oracle/unknown-two-candidates-pick-3000000067.json` of task 1.1: the same listing with `npi` set to `"3000000067"`, checked with `--deactivation-file fixtures/check-demo/deactivation-synthetic.zip` | `7d603198dc45bf6d7d9d9b727addeb3849e7047e695254a324820bcc925ed3ed` |
| `unknown-two-candidates-pick-3000000075-result-synthetic.json` | `reports/tmp/spike-04/oracle/unknown-two-candidates-pick-3000000075.json` of task 1.1: as above with `npi` `"3000000075"` | `ece7f8ecea07e8dc95c6f0358aa7dc192541eb9c4c25e653cedfa2670e0ee2ef` |
| `pasted-unrecorded-npi-listing-synthetic.json` | Written by hand for spec 04 task 3.2 (Nov 26, 2026): a synthetic pasted listing with the valid NPI `3000000091`, whose lookup by number the replay set does not record | `51356e70225446763208df9464a9dd4048f27fb85c526d01a3b59b7a92ba940e` |
| `pasted-unrecorded-npi-result-synthetic.json` | Task 3.2: `uv run unghost check --listing apps/web/test/fixtures/pasted-unrecorded-npi-listing-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out <temporary> --json`, the standard output as written (`UNKNOWN` 0, the registry signals `not_checked` with `NOT_RECORDED`) | `37053a37f3619a4e5fb2dea60552f197c3d5cf01f06659ac65316cf12d7600d2` |
| `pasted-unrecorded-name-listing-synthetic.json` | Written by hand for task 3.2: a synthetic pasted listing with no NPI, whose name search (`first_name=casey&last_name=synthetic&state=OR`) the replay set does not record | `923613fa2966ca5be5dc5af7f5a6932ee1ff0bd744e872446259f47c456143bf` |
| `pasted-unrecorded-name-result-synthetic.json` | Task 3.2: the same command for that listing (`UNKNOWN` 0, resolution `failed`, `NOT_RECORDED`) | `406dabafeca961b5e854367d2ca421d966b1de656ad29c02fd9058f67ba23380` |

The three candidate files are the results before the spec 02 change (both picks `UNKNOWN` 0, `resolution` `null`). The parity test (`e2e/parity.spec.ts`) checks the page against fresh command line runs, not against these files.
