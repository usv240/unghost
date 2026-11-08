# Shared Kiro playbook

Technological Implementation is 20 percent of the score and the pass/fail gate in Stage One. The judges' own question list is in Rules.md: IDE/CLI/Web/Crew differences, custom agents, hooks, spec-driven versus vibe, steering, MCP, property based testing, Powers. This playbook makes every project answer every question with an artefact in the repo, and adds uses no one expects. Everything here must be real and logged; faked artefacts are disqualifying and easy to spot.

## 1. The four surfaces and what each is for

| Surface | We use it for | Why it is the right surface | What we will write about |
|---|---|---|---|
| **Kiro IDE** | Writing and refining specs (requirements, design, tasks), reviewing property test results in place, steering authoring, UI work with the Playwright MCP screenshots side by side | Spec workflow with approval gates is the IDE's strength | How the three-document spec changed the first week; where we overrode Kiro's design |
| **Kiro CLI** | Running hooks headless in CI, `kiro-cli` audits of the data pipeline, scripted re-runs of the eval harness, custom agents invoked as sub-agents in scripts | Automation and reproducibility | The exact commands a judge can run |
| **Kiro Web** | Fixes on the go against the live repo, reading EVIDENCE.md, small steering edits, reviewing Crew output on a phone | Zero setup, good for review | What it could not do (no custom sub-agents) and when that mattered |
| **Kiro Crew** | Three parallel crews per project (data, product, evaluation), a nightly recurring crew that re-audits and opens a PR with the delta, a PR review crew with two opposing reviewers | Parallel long-running work that survives sessions | The Crew app repo (separate, for the bonus prize), the workflow scripts, what broke |

Honesty clause for the write-up: name at least one thing each surface did badly. Both past winner sets rewarded candour.

## 2. Specs

- One spec folder per vertical slice of value (not per layer). Numbered. Each has `requirements.md` (EARS), `design.md`, `tasks.md`.
- EARS forms used: ubiquitous ("The system shall..."), event-driven ("WHEN ... the system shall..."), state-driven ("WHILE ... the system shall..."), unwanted behaviour ("IF ... THEN the system shall..."), optional ("WHERE ... the system shall...").
- Every requirement that can be a property gets a correctness property in the design document, numbered and traceable (Property 5.3 validates Requirement 5.1). Target per project: 20 or more requirements, 30 or more properties before code.
- Quick Spec is allowed for small, well-understood slices (a settings page); say which ones used it.
- Vibe coding is allowed and declared: UI motion, video assets, copy drafts, exploratory data analysis. The write-up names which parts were vibed and why.

## 3. Steering files (per project, in `.kiro/steering/`)

| File | Inclusion | Content |
|---|---|---|
| `product.md` | always | who it is for, scope as measured limits, the two visitors (user and judge), the one-line promise |
| `design-system.md` | always | the shared design system distilled plus this project's palette, idea and signature move; the house rules the inspector checks |
| `data-rules.md` | always | sources, versions, what is never stored, retention, the "every claim cites a record" rule |
| `testing.md` | always | PBT first; Hypothesis for Python, fast-check for TypeScript; every property names its requirement; failures go to EVIDENCE.md |
| `aws.md` | always | allowed services, region, cost ceilings, tagging, IaC only (no console changes) |
| `copy.md` | always | sentence case, plain words first, InfoDot everywhere, no emojis, no em dashes, no exclamation marks |
| `api.md` | on file match `api/**` | OpenAPI first, versioning, error shape, rate limit headers, key scopes |
| `legal.md` | on file match `letters/**` or `calling/**` (Unghost) | statute citations by section, disclaimer text, the calling rules |
| `security.md` | always | no secrets in code, least privilege, PII scrubbing in logs, dependency policy |

Strategy to write about: steering that encodes **house style and prohibitions** moved Kiro's output most (past winners said the same). Steering that restates the framework docs did nothing.

## 4. Hooks (per project, in `.kiro/hooks/*.json`)

Use the current hook JSON format from kiro.dev/docs/hooks (trigger, matcher, action of type command or agent). Intents:

| Hook | Trigger | Action | Why it is interesting |
|---|---|---|---|
| `spec-change-regenerate-properties` | a `requirements.md` saved | agent: re-derive the correctness properties and diff them against `design.md`; list added, removed, changed | Specs stay executable; the diff is evidence |
| `pbt-failure-to-evidence` | test run finished with a property failure | command: append the failing property, the counterexample and the commit to `.kiro/EVIDENCE.md`, open a GitHub issue via MCP | Turns every caught bug into a line judges can read |
| `schema-validate-fixtures` | any file in `fixtures/**` saved | command: validate against the source schema (CMS provider schema, GeoJSON, GTFS, IRS layouts) | Bad fixtures never reach tests |
| `task-complete-commit` | a task marked done in `tasks.md` | command: conventional commit with the spec and task id; append to EVIDENCE.md | The git log reads as the spec |
| `phi-pii-linter` | pre-commit | command: regex and entropy scan for member IDs, SSNs, DOBs, API keys, phone numbers outside fixtures | Required by the data rules; also catches leaked keys |
| `copy-rules` | any `.md`, `.tsx`, `.json` under `content/**` saved | command: fail on emojis, em dashes, exclamation marks in product copy; check every new term has a glossary id | Enforces the user's copy rules mechanically |
| `design-inspector` | any UI file saved (debounced) | command: run the tasteskill lint on changed files; on a route change, run the inspector at three widths and attach screenshots | The design gate runs itself |
| `readme-evidence-table` | push to main | command: regenerate the Kiro usage table in README from `.kiro/` contents (counts of specs, properties, hooks, steering, agents) | The write-up numbers are generated, never typed |

## 5. Custom agents (per project, in `.kiro/agents/*.json`)

| Agent | Tools | Job | Where used |
|---|---|---|---|
| `verifier` | the project's own MCP server, fetch, fs read | cross-check one record and return `reasons[]` with the source record for each | IDE and CLI as sub-agent; inside Crew |
| `scribe` | own MCP, fs | draft outputs (letters, challenge forms, state reports) from a verified result; reads `legal.md` | IDE |
| `haunter` | fs, Playwright MCP | UI work under `design-system.md`; takes screenshots at three widths after each change | IDE |
| `auditor` | read only | reads any sentence in README or the submission draft and demands the evidence line; blocks unverifiable claims | CLI, pre-submission |
| `juror` | read only, fetch | scores the current submission draft against the five criteria and against `past_winners_*.md`; outputs the three cheapest fixes | CLI, weekly |
| `prosecutor` and `defender` | own MCP, read only | the AI debate pair (see PLATFORM.md section 6): argue one record is a ghost / is real; used in product and, as a creative twist, on every pull request in Crew | Crew PR review, product |

## 6. MCP

Three layers, all declared in `.kiro/settings/mcp.json`:

1. **Our own server** per project (TypeScript, stdio and HTTP). It exposes the product's core operations as tools. The Verifier agent uses it inside Kiro during development, so Kiro is the first user of the product. The same server is what developers install; the API keys gate the HTTP transport.
2. **Sponsor servers**: AWS MCP (deploy, CloudWatch queries, Bedrock invocation during development), GitHub MCP (issues from PBT failures, PRs from the nightly crew).
3. **Tooling servers**: Playwright MCP (screenshots for the Haunter agent and the design hook), Context7 or docs MCP for library references.

What to write about: features MCP made possible that otherwise would not have been (the Verifier agent calling the real NPPES cross-check during spec review; the nightly crew opening PRs with evidence attached).

## 7. Powers

Package each project's MCP server plus its `data-rules.md` and `legal.md` (or equivalent) as a Kiro Power following kiro.dev/docs/powers/create. Publish it in the repo under `power/` with install instructions. Use a sponsor Power during the build where it fits (AWS CDK, Playwright, Postman or Stripe per the registry) and say which.

## 8. Workflows (recipes)

Use the three recipes Kiro ships, adapted:
- `investigate` for data quirks (the NPPES deactivation quirk, H3 to quadkey joins, map symbol look-alikes).
- `feature-pipeline` for each spec: plan, implement, test, review.
- `publish-pr` for the nightly crew's PR with review feedback handled.
Add one custom recipe per project named for its domain (for example `ghost-hunt`: triage anomalies in a new issuer file into issues with fixtures).

## 9. Kiro Crew

- Three crews per project with explicit stages: `data` (ingest, cross-check, eval), `product` (UI, letters, API), `quality` (PBT, design inspector, accessibility, docs).
- A **nightly crew** (separate repo for the Best Kiro Crew App bonus): fetch fresh source data, re-run the audit on the cached set, regenerate the public report card, run the eval harness, open a PR titled with the delta, attach the evidence hashes. The Prosecutor and Defender agents review the PR from opposite sides; the Auditor blocks merge if a number on the site would change without an evidence line.
- Remote crew on Fargate for the long data jobs; local crew for UI.

## 10. Property based testing

- Python: Hypothesis. TypeScript: fast-check. Kiro derives properties from EARS requirements; we add the invariants in the technical design (idempotence, monotonicity, symmetry, round trip, conservation).
- Every project has a `properties/` folder with the generated and hand-written property tests, each docstring naming its requirement id.
- Log every failure that reveals a real bug in EVIDENCE.md with the counterexample and the fix commit. Count them. Put the count on the submission page.

## 11. The evidence log

`.kiro/EVIDENCE.md` is append-only and written by hooks, never by hand. Each line: timestamp, kind (spec, property, hook, crew, pbt-failure, surface), reference, one sentence. A generated summary table sits at the top of the README. Judges read this before anything else in the repo.

## 12. The write-up template (submission page section)

Table first, prose second. Columns: Kiro feature, what we did, artefact path, one honest note.

Rows: Specs (count, EARS, which were Quick Spec), Steering (count, the one that mattered most), Hooks (count, the one that caught something), Custom agents (names and roles), MCP (own server tools, sponsor servers), Powers (ours, which sponsor Powers used), Property based tests (count, failures caught), Workflows (recipes used), Crew (crews, the nightly crew, the PR review pair), Surfaces (IDE/CLI/Web/Crew, one line each on what differed), Vibe coding (where, why).

Then five short paragraphs: how spec-driven compared with vibe coding on this project; the steering strategy that made the biggest difference; what MCP enabled; what PBT caught; what Kiro did badly and how we worked around it.

## 13. Creative uses to make real (the ones judges will not have seen)

1. Kiro is the first user of the product: the Verifier agent calls the project's own MCP server during spec review, so requirements are checked against live data before code exists.
2. Two opposing agents review every pull request in Crew (Prosecutor, Defender), and a third (Auditor) blocks merges that would change a published number without evidence.
3. Hooks turn every property test failure into an evidence line and a GitHub issue, so "PBT caught N bugs" is generated, not claimed.
4. A nightly crew republishes the public report card and opens the PR itself, with the evidence hash chain in the PR body.
5. Steering files enforce the legal and copy rules, and property tests verify the same rules at runtime (business numbers only, disclosure first, no emojis in copy).
6. The design gate (tasteskill inspector at three widths) runs as a hook, so design quality is continuous, not a final pass.
7. The Juror agent scores the submission draft against past winners weekly and names the three cheapest fixes; its reports are committed.
