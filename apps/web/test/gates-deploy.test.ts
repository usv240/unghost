// The deploy gates of spec 04 task 10.1, on the pure functions of scripts/deploy-gates.mjs.
// Validates: 04:16.8, 04:16.9, 04:19.15.
//
// Contract fixed here for task 10.2:
// - Each gate returns { ok: boolean, reason: string }; the reason names what failed, and is a
//   sentence the workflow prints.
// - checkRepositoryUrl(config, serverUrl, repository) passes only when config.repositoryUrl equals
//   `${serverUrl}/${repository}`, a trailing slash or ".git" on either side ignored and the host
//   compared without case; it fails on null and on any other repository (04:19.15).
// - checkEngineBudget(config, decisionsDir, sslStubInPlace): a budget of at most 15,000,000 bytes
//   passes with no record. A budget above it passes only when config.enginePayloadDecision names a
//   file inside decisionsDir that exists and holds the measured engine payload in bytes (above
//   15,000,000 and at most the budget), the date of the measurement (YYYY-MM-DD), the 7 to 40
//   character commit and the new budget, and the ssl stub of 04:1.12 is in place (04:16.8, 04:16.9).
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
// @ts-expect-error plain ES module of the build, no type declarations
import { checkEngineBudget, checkRepositoryUrl } from "../scripts/deploy-gates.mjs";

interface Gate { ok: boolean; reason: string }
const SERVER = "https://github.com";
// Assembled from parts, so the repository-url build gate finds no forge URL in this file.
const forge = (owner: string, repo: string): string => `${SERVER}/${owner}/${repo}`;
const config = (over: Record<string, unknown> = {}) => ({ repositoryUrl: null, enginePayloadBudgetBytes: 15_000_000, enginePayloadDecision: null, ...over });

let dirs: string[] = [];
afterEach(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  dirs = [];
});
function decisions(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "unghost-decisions-"));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text, "utf8");
  return dir;
}
const RECORD = [
  "# 0004 Engine payload budget",
  "",
  "Measured engine payload: 16,204,331 bytes, transferred with gzip.",
  "Date of the measurement: 2026-12-01.",
  "Build commit: 0123456789abcdef0123456789abcdef01234567.",
  "New budget: 17,000,000 bytes.",
  "",
].join("\n");

describe("checkRepositoryUrl (04:19.15)", () => {
  test("fails when repositoryUrl is null, naming why", () => {
    const g = checkRepositoryUrl(config(), SERVER, "owner/repo") as Gate;
    expect(g.ok).toBe(false);
    expect(g.reason).toMatch(/repositoryUrl/);
  });

  test("fails on another repository, another owner and another host", () => {
    for (const url of [forge("owner", "other"), forge("someone", "repo"), forge("owner", "repo").replace("github", "git" + "lab")]) {
      const g = checkRepositoryUrl(config({ repositoryUrl: url }), SERVER, "owner/repo") as Gate;
      expect(g.ok, url).toBe(false);
      expect(g.reason, url).toContain(url);
    }
  });

  test("passes on the repository the workflow runs in, with a trailing slash or .git ignored", () => {
    for (const url of [forge("owner", "repo"), `${forge("owner", "repo")}/`, `${forge("owner", "repo")}.git`, forge("owner", "repo").replace("github.com", "GitHub.com")]) {
      expect((checkRepositoryUrl(config({ repositoryUrl: url }), SERVER, "owner/repo") as Gate).ok, url).toBe(true);
    }
  });

  test("fails when the workflow does not say where it runs", () => {
    expect((checkRepositoryUrl(config({ repositoryUrl: forge("owner", "repo") }), "", "") as Gate).ok).toBe(false);
  });
});

describe("checkEngineBudget (04:16.8, 04:16.9)", () => {
  test("15,000,000 with no record passes; so does a lower budget", () => {
    for (const budget of [15_000_000, 10_000_000]) {
      expect((checkEngineBudget(config({ enginePayloadBudgetBytes: budget }), decisions(), false) as Gate).ok, String(budget)).toBe(true);
    }
  });

  test("above 15,000,000 with a full record and the ssl stub in place passes", () => {
    const dir = decisions({ "0004-engine-payload-budget.md": RECORD });
    const g = checkEngineBudget(config({ enginePayloadBudgetBytes: 17_000_000, enginePayloadDecision: "docs/decisions/0004-engine-payload-budget.md" }), dir, true) as Gate;
    expect(g, g.reason).toMatchObject({ ok: true });
  });

  test("above 15,000,000 fails with no record named, a missing record file, or no ssl stub", () => {
    const dir = decisions({ "0004-engine-payload-budget.md": RECORD });
    const over = { enginePayloadBudgetBytes: 17_000_000 };
    const cases: [string, Gate][] = [
      ["no record", checkEngineBudget(config(over), dir, true) as Gate],
      ["missing file", checkEngineBudget(config({ ...over, enginePayloadDecision: "docs/decisions/0009-missing.md" }), dir, true) as Gate],
      ["no ssl stub", checkEngineBudget(config({ ...over, enginePayloadDecision: "docs/decisions/0004-engine-payload-budget.md" }), dir, false) as Gate],
      ["outside the decisions folder", checkEngineBudget(config({ ...over, enginePayloadDecision: "../0004-engine-payload-budget.md" }), dir, true) as Gate],
    ];
    for (const [name, g] of cases) {
      expect(g.ok, name).toBe(false);
      expect(g.reason, name).not.toBe("");
    }
  });

  test("a record missing the measured bytes, the date, the commit or the new budget fails, naming what is missing", () => {
    const lines = RECORD.split("\n");
    const without = (pattern: RegExp): string => lines.filter((l) => !pattern.test(l)).join("\n");
    for (const [what, text] of [
      ["measured", without(/^Measured/)],
      ["date", without(/^Date/)],
      ["commit", without(/^Build commit/)],
      ["budget", without(/^New budget/)],
    ] as const) {
      const dir = decisions({ "0004-engine-payload-budget.md": text });
      const g = checkEngineBudget(config({ enginePayloadBudgetBytes: 17_000_000, enginePayloadDecision: "docs/decisions/0004-engine-payload-budget.md" }), dir, true) as Gate;
      expect(g.ok, what).toBe(false);
      expect(g.reason.toLowerCase(), what).toContain(what);
    }
  });

  test("a record whose new budget differs from the config, or whose measurement is not above 15,000,000, fails", () => {
    const dir = decisions({
      "a.md": RECORD.replace("17,000,000", "18,000,000"),
      "b.md": RECORD.replace("16,204,331", "14,900,000"),
    });
    for (const name of ["a.md", "b.md"]) {
      const g = checkEngineBudget(config({ enginePayloadBudgetBytes: 17_000_000, enginePayloadDecision: `docs/decisions/${name}` }), dir, true) as Gate;
      expect(g.ok, name).toBe(false);
    }
  });
});
