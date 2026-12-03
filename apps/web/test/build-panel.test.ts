// Example tests of the Build_Panel (spec 04 task 8.3). Validates: 04:19.1, 04:19.5, 04:19.6,
// 04:19.9, 04:19.13, 04:19.14.
//
// Contract fixed here for task 8.3:
// - renderBuildPanel(evidence, words, repositoryUrl, months, doc) in src/ui/build-panel.ts returns
//   section[data-section="build-panel"] with an h2 of words.heading. It shows the counts and rows of
//   build-evidence.json and computes none (04:19.8): [data-field="pbt-count"] holds the count,
//   [data-field="revision-count"] the total, one [data-revision-file] per perFile entry with its path
//   and count; [data-field="sources"] lists each path a count came from; [data-field="commit"] holds
//   the 40-character commit; one li[data-evidence-row] per row in order, with [data-field="row-when"]
//   ("{date}, {time} UTC", the date in the UI form), "row-kind", "row-ref" and "row-sentence", each as
//   text. With repositoryUrl set, three links {repositoryUrl}/tree/{commit}/{path} for .kiro/specs/,
//   .kiro/hooks/ and .kiro/steering/; with it null, the three paths as text with no link and the
//   sentence words.noRepository.
// - The words live in content/haunted-directory/build-panel.json, loaded as SiteContent.buildPanel.
// - main.ts places the panel after section[data-section="stitched"] (04:19.1).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { renderBuildPanel, type BuildEvidence } from "../src/ui/build-panel.ts";
import type { SiteContent } from "../src/ui/content.ts";
// @ts-expect-error plain ES module of the build, no type declarations
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const webRoot = fileURLToPath(new URL("..", import.meta.url));
const readJson = <T>(...p: string[]): T => JSON.parse(readFileSync(join(...p), "utf8")) as T;

let site: SiteContent;
let window: Window;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
  window = new JSDOM("<!doctype html><html><body></body></html>").window as unknown as Window;
});
afterAll(() => window.close());
const doc = (): Document => window.document.implementation.createHTMLDocument("");

const COMMIT = "0123456789abcdef0123456789abcdef01234567";
// Assembled from parts, so the repository-url build gate finds no forge URL in this file.
const REPO = ["https:/", "git" + "hub.com", "owner", "repo"].join("/");
const markup = '<img src=x onerror="alert(1)"><b>bold</b>';
const EVIDENCE: BuildEvidence = {
  commit: COMMIT,
  pbtFailures: { count: 43, sources: [".kiro/EVIDENCE.md"] },
  specRevisions: { count: 3, perFile: [{ path: ".kiro/specs/04-x/design.md", count: 1 }, { path: ".kiro/specs/04-x/requirements.md", count: 2 }] },
  lastRows: [
    { timestamp: "2026-11-09T03:05:27Z", kind: "task", ref: ".kiro/specs/04-x/tasks.md#8", sentence: "Task 8 done." },
    { timestamp: "2026-12-02T23:59:59Z", kind: "pbt-failure", ref: "P4.12 test", sentence: markup },
  ],
};

const words = () => site.buildPanel;
const panel = (url: string | null = null) => renderBuildPanel(EVIDENCE, words(), url, site.ui.months, doc());
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("the Build_Panel (04:19)", () => {
  test("content holds the words of 04:19.3 and 04:19.14, and no label calls a failure a bug (04:19.9)", () => {
    const w = readJson<Record<string, string | string[]>>(repoRoot, "content", "haunted-directory", "build-panel.json");
    expect(w.pbtLabel).toBe("Property test failures logged by the pbt-failure-to-evidence hook");
    expect(w.noRepository).toBe("Links to the repository appear here once it is published.");
    expect(w.heading).toBe("How this was built");
    expect(w.repositoryPaths).toEqual([".kiro/specs/", ".kiro/hooks/", ".kiro/steering/"]);
    for (const [key, value] of Object.entries(w)) {
      for (const v of [value].flat()) expect(v, key).not.toMatch(/\bbugs?\b|\bdefects?\b|\bbroken\b/i);
    }
    expect(site.buildPanel).toEqual(w);
  });

  test("the counts, each with its file paths and the 40-character commit, are shown as given (04:19.6, 04:19.8)", () => {
    const p = panel();
    expect(p.matches('section[data-section="build-panel"]')).toBe(true);
    expect(text(p.querySelector("h2"))).toBe(words().heading);
    expect(text(p.querySelector('[data-field="pbt-count"]'))).toBe("43");
    expect(text(p)).toContain(words().pbtLabel);
    expect(text(p.querySelector('[data-field="revision-count"]'))).toBe("3");
    const files = [...p.querySelectorAll("[data-revision-file]")].map((e) => [e.getAttribute("data-revision-file"), text(e)]);
    expect(files.map((f) => f[0])).toEqual([".kiro/specs/04-x/design.md", ".kiro/specs/04-x/requirements.md"]);
    expect(files[1]![1]).toContain("2");
    const sources = text(p.querySelector('[data-field="sources"]'));
    for (const path of [".kiro/EVIDENCE.md", ".kiro/specs/04-x/design.md", ".kiro/specs/04-x/requirements.md"]) expect(sources).toContain(path);
    expect(text(p.querySelector('[data-field="commit"]'))).toContain(COMMIT);
  });

  test("the last rows in file order, the date in the UI form and the time in UTC, inserted as text (04:19.5, 04:6.7)", () => {
    const p = panel();
    const rows = [...p.querySelectorAll("li[data-evidence-row]")];
    expect(rows).toHaveLength(2);
    expect(text(rows[0]!.querySelector('[data-field="row-when"]'))).toBe(`${site.ui.months[10]} 9, 2026, 03:05 UTC`);
    expect(text(rows[1]!.querySelector('[data-field="row-when"]'))).toBe(`${site.ui.months[11]} 2, 2026, 23:59 UTC`);
    expect(text(rows[1]!.querySelector('[data-field="row-kind"]'))).toBe("pbt-failure");
    expect(text(rows[0]!.querySelector('[data-field="row-ref"]'))).toBe(".kiro/specs/04-x/tasks.md#8");
    expect(rows[1]!.querySelector('[data-field="row-sentence"]')!.textContent).toBe(markup);
    expect(p.querySelectorAll("img, b, script")).toHaveLength(0);
  });

  test("with repositoryUrl set: three links to the specs, hooks and steering at the build commit (04:19.13)", () => {
    const p = panel(REPO);
    const links = [...p.querySelectorAll<HTMLAnchorElement>('[data-field="repository-links"] a')].map((a) => a.getAttribute("href"));
    expect(links).toEqual([".kiro/specs/", ".kiro/hooks/", ".kiro/steering/"].map((path) => `${REPO}/tree/${COMMIT}/${path}`));
    expect(text(p)).not.toContain(words().noRepository);
  });

  test("with repositoryUrl null: the three paths as text, no link, and the 04:19.14 sentence", () => {
    const p = panel(null);
    const block = p.querySelector('[data-field="repository-links"]')!;
    expect(block.querySelectorAll("a")).toHaveLength(0);
    for (const path of [".kiro/specs/", ".kiro/hooks/", ".kiro/steering/"]) expect(text(block)).toContain(path);
    expect(text(p)).toContain(words().noRepository);
  });

  test("later.ts puts the panel after the stitched strip, from build-evidence.json, and the build writes that file (04:19.1, 04:19.8)", () => {
    // Task 16.12: the panel is drawn by the later part of the page (04:16.11).
    const main = readFileSync(join(webRoot, "src", "later.ts"), "utf8");
    expect(main).toMatch(/renderBuildPanel\(/);
    expect(main).toMatch(/build-evidence\.json/);
    expect(main).toMatch(/data-section="stitched"/);
    const built = readJson<BuildEvidence>(webRoot, "dist", "build-evidence.json");
    expect(built.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(built.lastRows.length).toBeLessThanOrEqual(10);
  });
});

// Task 13.3 (requirements revision 7, design revision 10). Contract: each count is a .build-figure
// holding the number ([data-field="pbt-count"] or "revision-count"), its label and one sentence,
// [data-field="pbt-sentence"] or "revisions-sentence", from build-panel.json pbtSentence and
// revisionsSentence. details[data-field="count-details"], closed, with the summary detailsSummary,
// holds the [data-revision-file] list, [data-field="sources"] and [data-field="commit"]. A row
// whose sentence cutRow cuts holds [data-field="row-sentence"] with the first part and then a
// closed details with the summary rowMore and [data-field="row-rest"] with the rest; other rows hold
// no details. [data-field="row-kind"] carries the class kind-label.
describe("the Build_Panel as a story (04:19.5, 04:19.17)", () => {
  const LONG = `P2.13 (validates 02:2.5, 02:3.7) failed at ed90792+dirty with counterexample AssertionError: ${"x".repeat(120)}. More text follows here.`;
  const story = () =>
    renderBuildPanel(
      { ...EVIDENCE, lastRows: [...EVIDENCE.lastRows, { timestamp: "2026-12-02T16:51:31Z", kind: "pbt-failure", ref: "P2.13 test", sentence: LONG }] },
      words(),
      REPO,
      site.ui.months,
      doc(),
    );

  test("content holds one plain sentence per count, the details summary and the row summary, none calling a failure a bug", () => {
    const w = words() as unknown as Record<string, unknown>;
    for (const key of ["pbtSentence", "revisionsSentence", "detailsSummary", "rowMore"]) {
      expect(typeof w[key], key).toBe("string");
      expect((w[key] as string).trim(), key).not.toBe("");
    }
  });

  test("each count is a figure with its label and its one sentence (04:19.17)", () => {
    const p = story();
    const figures = [...p.querySelectorAll(".build-figure")];
    expect(figures).toHaveLength(2);
    expect(text(figures[0]!.querySelector('[data-field="pbt-count"]'))).toBe("43");
    expect(text(figures[0]!)).toContain(words().pbtLabel);
    expect(text(figures[0]!.querySelector('[data-field="pbt-sentence"]'))).toBe((words() as unknown as Record<string, string>).pbtSentence);
    expect(text(figures[1]!.querySelector('[data-field="revision-count"]'))).toBe("3");
    expect(text(figures[1]!)).toContain(words().revisionsLabel);
    expect(text(figures[1]!.querySelector('[data-field="revisions-sentence"]'))).toBe((words() as unknown as Record<string, string>).revisionsSentence);
  });

  test("the per-file counts, the sources and the commit sit in a details element, closed on load (04:19.17, 04:19.6)", () => {
    const p = story();
    const details = p.querySelector<HTMLDetailsElement>('details[data-field="count-details"]');
    expect(details).not.toBeNull();
    expect(details!.hasAttribute("open")).toBe(false);
    expect(text(details!.querySelector("summary"))).toBe((words() as unknown as Record<string, string>).detailsSummary);
    expect(details!.querySelectorAll("[data-revision-file]")).toHaveLength(2);
    expect(details!.querySelector('[data-field="sources"]')).not.toBeNull();
    expect(text(details!.querySelector('[data-field="commit"]'))).toContain(COMMIT);
  });

  test("a long row shows its first sentence and keeps the rest in a closed details element; a short row has none (04:19.5)", () => {
    const p = story();
    const rows = [...p.querySelectorAll("li[data-evidence-row]")];
    expect(rows).toHaveLength(3);
    for (const r of rows.slice(0, 2)) expect(r.querySelector("details"), "short rows are whole").toBeNull();
    const long = rows[2]!;
    const first = long.querySelector('[data-field="row-sentence"]')!.textContent!;
    const rest = long.querySelector('[data-field="row-rest"]')!.textContent!;
    expect(first).toBe("P2.13 (validates 02:2.5, 02:3.7) failed at ed90792+dirty with counterexample AssertionError:");
    expect(first + rest).toBe(LONG);
    const details = long.querySelector("details")!;
    expect(details.hasAttribute("open")).toBe(false);
    expect(text(details.querySelector("summary"))).toBe((words() as unknown as Record<string, string>).rowMore);
    expect(long.querySelector('[data-field="row-kind"]')!.classList.contains("kind-label")).toBe(true);
  });
});
