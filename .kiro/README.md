# What is in .kiro/

A map for reviewers. Counts here are typed by hand until the `readme-evidence-table` job exists; the Auditor agent checks them.

| Path | What it is |
|---|---|
| `steering/` | 10 steering files. Always loaded: product, design-system, data-rules, testing, aws, copy, security. Loaded on file match: api, legal, calling-rules |
| `specs/` | One folder per vertical slice. `01-ingest-cms-puf` has approved requirements and design, and its tasks |
| `hooks/` | 7 hooks, listed below. Command hooks run the scripts in `scripts/kiro/` (Python standard library only) |
| `agents/` | 7 custom agents: verifier, scribe, haunter, auditor, juror, prosecutor, defender |
| `settings/mcp.json` | MCP servers: the project's own server, AWS, GitHub (full and read-only), Playwright, Context7 |
| `EVIDENCE.md` | The Kiro evidence log. Append-only, written by hooks through `scripts/kiro/evidence.py` |

## Hooks

| Hook | Trigger | Action |
|---|---|---|
| `spec-change-regenerate-properties` | a spec's `requirements.md` saved | agent: re-derive properties, list added, removed and changed against `design.md`, log the counts |
| `pbt-failure-to-evidence` | after a shell command | `pbt_evidence.py`: new property counterexamples in `reports/junit/` become `pbt-failure` lines and, once a GitHub remote exists, issues |
| `schema-validate-fixtures` | a file under `fixtures/` saved | `fixture_check.py --hook`: sidecars, hashes, redacted workbook rules, index file shape |
| `task-complete-commit` | a spec task completed | `task_commit.py`: log the task, run the checks, one conventional commit with spec and task ids |
| `phi-pii-linter` | before a shell command | `pii_lint.py --hook`: blocks a `git commit` whose staged files contain secrets or personal data |
| `copy-rules` | product copy or letter template saved | `copy_lint.py`: dashes, emojis, exclamation marks, words to avoid, glossary references |
| `call-script-change-reverify` | the call script saved | agent: rerun the spec 12 script properties and log a sample transcript reference |

Not created yet, on purpose:

- `design-inspector` waits for spec 09. It needs `apps/web/` and the tasteskill inspector, and a hook that runs a missing tool would only pretend.
- `readme-evidence-table` runs on push to `main`, which is not a Kiro hook trigger. It will be a GitHub Actions job once the repository has a GitHub remote and a README.

Commits made outside Kiro skip the `phi-pii-linter` hook. Run `python scripts/kiro/pii_lint.py --staged` before committing by hand; CI runs `--all`.

## MCP servers

| Server | State | Why |
|---|---|---|
| `unghost` | disabled | The server is built in spec 10. The verifier uses the NPPES API through `web_fetch` until then |
| `aws-mcp` | enabled | AWS MCP Server through `mcp-proxy-for-aws`, pinned |
| `github`, `github-readonly` | disabled | Enable after the GitHub repository exists and `GITHUB_PERSONAL_ACCESS_TOKEN` is approved under "Mcp Approved Env Vars". The debate agents and the auditor get the read-only one |
| `playwright` | enabled | Screenshots for the haunter agent; output under `.taste-skill/playwright/` |
| `context7` | enabled | Library documentation lookups |
