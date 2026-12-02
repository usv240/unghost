// Example tests of the CI wiring (spec 04 task 10.5): the two workflow files, read as YAML-shaped
// text, and the copy lint. Validates: 04:3.5, 04:7.7, 04:15.4, 04:15.5, 04:16.10, 04:17.1, 04:17.2,
// 04:19.15.
//
// A small reader of the workflows' own layout (two-space YAML, one step per "- " item), so the test
// needs no YAML dependency: it finds each job's steps in order by their name and run lines.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const read = (name: string): string => readFileSync(join(repoRoot, ".github", "workflows", name), "utf8");

interface Step { readonly name: string; readonly text: string }

// The steps of one job, in order: each "      - " item of the job's steps list.
function steps(workflow: string, job: string): Step[] {
  const lines = workflow.split(/\r?\n/);
  const start = lines.findIndex((l) => l === `  ${job}:`);
  if (start < 0) throw new Error(`no job ${job}`);
  const end = lines.findIndex((l, i) => i > start && /^ {2}\S/.test(l));
  const body = lines.slice(start + 1, end < 0 ? undefined : end);
  const out: Step[] = [];
  let cur: string[] | null = null;
  for (const l of body) {
    if (/^ {6}- /.test(l)) {
      if (cur) out.push(toStep(cur));
      cur = [l];
    } else if (cur && (/^ {8}/.test(l) || l.trim() === "")) cur.push(l);
    else if (cur) { out.push(toStep(cur)); cur = null; }
  }
  if (cur) out.push(toStep(cur));
  return out;
}
function toStep(block: string[]): Step {
  const text = block.join("\n");
  const name = /name: (.+)/.exec(text)?.[1]?.trim() ?? /uses: (.+)/.exec(text)?.[1]?.trim() ?? "";
  return { name, text };
}
const indexOf = (s: Step[], pattern: RegExp): number => s.findIndex((x) => pattern.test(x.text));

describe("the Pages workflow (04:3.5, 04:17.1, 04:17.2, 04:19.15)", () => {
  const pages = read("pages.yml");
  const build = steps(pages, "build");

  test("permissions are contents: read, pages: write and id-token: write only, and no secret is read", () => {
    const block = /^permissions:\n((?: {2}.+\n)+)/m.exec(pages)?.[1] ?? "";
    expect(block.trim().split("\n").map((l) => l.trim()).sort()).toEqual(["contents: read", "id-token: write", "pages: write"]);
    expect(pages).not.toMatch(/secrets\./);
  });

  test("no AWS step, credential or region (04:17.1)", () => {
    for (const w of [pages, read("ci.yml")]) {
      expect(w).not.toMatch(/aws-actions|configure-aws-credentials|AWS_ACCESS_KEY|AWS_SECRET|AWS_REGION|role-to-assume/i);
    }
  });

  test("the repository URL gate runs before any install, build or test (04:19.15)", () => {
    const gate = indexOf(build, /deploy-gates\.mjs repository/);
    expect(gate).toBeGreaterThan(-1);
    for (const later of [/uv sync/, /npm ci/, /npm run build/, /vitest/, /playwright test/]) {
      expect(indexOf(build, later), String(later)).toBeGreaterThan(gate);
    }
  });

  test("the upload and the deploy come only after parity, a11y, privacy, perf, the budget gate and Lighthouse (04:3.5)", () => {
    const upload = indexOf(build, /upload-pages-artifact/);
    expect(upload).toBeGreaterThan(-1);
    expect(build[upload]!.text, "the upload runs only when every step before it passed").not.toMatch(/if: always\(\)/);
    for (const before of [/npm audit/, /npm run build/, /deploy-gates\.mjs budget/, /vitest --run/, /parity\.spec\.ts/, /a11y\.spec\.ts/, /privacy\.spec\.ts/, /perf\.spec\.ts/, /lighthouse\.mjs/]) {
      const i = indexOf(build, before);
      expect(i, String(before)).toBeGreaterThan(-1);
      expect(i, String(before)).toBeLessThan(upload);
    }
    expect(steps(pages, "deploy").some((s) => /actions\/deploy-pages/.test(s.text))).toBe(true);
    expect(pages).toMatch(/deploy:\n {4}needs: build/);
  });
});

describe("the ci workflow (04:15.4, 04:15.5, 04:16.10)", () => {
  const ci = read("ci.yml");
  const web = steps(ci, "web");

  test("it runs on every push to main and every pull request", () => {
    expect(ci).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n {2}pull_request:/m);
  });

  test("the web job builds, runs Vitest and every Playwright spec, the budget gate, Lighthouse and the summary", () => {
    for (const s of [/npm run build/, /npx vitest --run/, /npx playwright test --project=chromium$/m, /deploy-gates\.mjs budget/, /lighthouse\.mjs/, /budget-summary\.mjs/]) {
      expect(indexOf(web, s), String(s)).toBeGreaterThan(-1);
    }
  });

  test("the JUnit reports are kept from reports/junit/ (04:15.4)", () => {
    expect(ci).toMatch(/path: reports\/junit\//);
    const vitest = readFileSync(join(repoRoot, "apps", "web", "vitest.config.ts"), "utf8");
    const playwright = readFileSync(join(repoRoot, "apps", "web", "playwright.config.ts"), "utf8");
    expect(vitest).toContain("reports/junit/vitest.xml");
    expect(playwright).toContain("reports/junit/playwright.xml");
  });

  test("no test step masks a failure: no continue-on-error, || true or piped exit", () => {
    for (const w of [ci, read("pages.yml")]) {
      expect(w).not.toMatch(/continue-on-error:\s*true/);
      expect(w).not.toMatch(/(vitest|playwright|pytest)[^\n]*(\|\| *true|\| *tee)/);
    }
  });
});

describe("copy rules (04:7.7)", () => {
  test("copy_lint.py over content/ and apps/web/ exits 0 with no findings", () => {
    const out = execFileSync("uv", ["run", "python", "scripts/kiro/copy_lint.py"], { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    expect(out.trim()).toBe("");
  }, 120_000);
});
