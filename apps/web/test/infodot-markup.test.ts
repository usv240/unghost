// The Info_Button words and markup, and the Newcomer_Strip as built (spec 04 task 15.1, design
// revision 11). Validates: 04:21.2, 04:21.6, 04:21.7, 04:21.8, 04:22.1, 04:22.6, 04:9.8.
//
// Reads content/glossary.json, content/haunted-directory/first-screen.json and the built
// dist/index.html (run `npm run build` first, as the other build tests do).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import { BUILD_INFO_IDS } from "../scripts/content.mjs";
import { RUNTIME_DOT_IDS } from "../src/ui/dot-places.ts";
import { infoDot, type DotWords } from "../src/ui/infodot.ts";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = join(webRoot, "..", "..");
const glossary = JSON.parse(readFileSync(join(repoRoot, "content", "glossary.json"), "utf8")) as {
  button?: string;
  entries: { id: string; term: string; tip?: string }[];
};
const firstScreen = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "first-screen.json"), "utf8")) as {
  newcomer?: { heading: string; steps: string[]; close: string; show: string };
};
const indexPath = join(webRoot, "dist", "index.html");

const ALL_IDS = [...new Set([...BUILD_INFO_IDS, ...RUNTIME_DOT_IDS])];
const byId = new Map(glossary.entries.map((e) => [e.id, e]));

const sentences = (text: string) => text.split(/(?<=[.?!])\s+/).filter((s) => s.trim() !== "");
const wordCount = (text: string) => text.split(/\s+/).filter((w) => w !== "").length;

function words(): DotWords {
  const entries: Record<string, { term: string; tip: string }> = {};
  for (const e of glossary.entries) if (e.tip) entries[e.id] = { term: e.term, tip: e.tip };
  return { button: glossary.button ?? "", entries };
}

// The markup with the tip ids replaced, so build-time and run-time wraps compare.
const normalize = (html: string) => html.replace(/(id|aria-controls|aria-describedby)="[^"]*"/g, '$1="X"');

import { builtPage } from "../e2e/support/built-page.ts";

describe("the Info_Button words (04:21.6, 04:21.7)", () => {
  test("the name template holds {term}", () => {
    expect(glossary.button).toBe("About {term}");
  });

  test.each(ALL_IDS)("%s has an entry with a term and a tip of one or two sentences under 30 words", (id) => {
    const entry = byId.get(id);
    expect(entry, `content/glossary.json has no entry "${id}"`).toBeDefined();
    expect(entry!.term.trim()).not.toBe("");
    const tip = entry!.tip ?? "";
    expect(tip.trim(), `"${id}" has no tip`).not.toBe("");
    expect(sentences(tip).length, `"${id}" tip sentences`).toBeLessThanOrEqual(2);
    expect(wordCount(tip), `"${id}" tip words`).toBeLessThan(30);
    expect(tip).toMatch(/[.?]$/);
  });
});

describe("the built Info_Buttons (04:21.2, 04:21.8, 04:9.8)", () => {
  test("every build-time wrap in index.html has the markup infoDot() gives, and starts closed and empty", () => {
    expect(existsSync(indexPath), "run npm run build first").toBe(true);
    // Task 16.12: with the later sections in place, as later.js fills them (04:16.11).
    const doc = builtPage().window.document;
    expect(doc.querySelectorAll("[title]").length, "no title attribute").toBe(0);
    const wraps = Array.from(doc.querySelectorAll(".infodot-wrap"));
    const seen = new Set<string>();
    for (const wrap of wraps) {
      const id = wrap.querySelector("button")?.getAttribute("data-infodot") ?? "";
      seen.add(id);
      expect(normalize(wrap.outerHTML), `wrap ${id}`).toBe(normalize(infoDot(doc, id, words()).outerHTML));
      const tip = wrap.querySelector(".infodot-tip")!;
      expect(tip.hasAttribute("hidden")).toBe(true);
      expect(tip.textContent).toBe("");
    }
    expect([...seen].sort()).toEqual([...BUILD_INFO_IDS].sort());
    const ids = Array.from(doc.querySelectorAll(".infodot-tip")).map((t) => t.id);
    expect(new Set(ids).size, "tip ids are unique").toBe(ids.length);
  });
});

describe("the Newcomer_Strip as built (04:22.1, 04:22.6)", () => {
  // Task 16.3 (04:22.1 as changed in requirements revision 10): after the citation.
  test("a heading, three steps from first-screen.json and two secondary buttons, after the citation", () => {
    const words = firstScreen.newcomer;
    expect(words, "first-screen.json has no newcomer").toBeDefined();
    expect(words!.steps).toHaveLength(3);
    const doc = new JSDOM(readFileSync(indexPath, "utf8")).window.document;
    const screen = doc.querySelector('[data-section="first-screen"]')!;
    const strip = screen.querySelector<HTMLElement>("[data-newcomer]");
    expect(strip).not.toBeNull();
    expect(strip!.querySelector("h2")?.textContent).toBe(words!.heading);
    expect(Array.from(strip!.querySelectorAll("ol > li")).map((li) => li.textContent)).toEqual(words!.steps);
    const close = strip!.querySelector('[data-action="newcomer-close"]')!;
    const show = strip!.querySelector<HTMLElement>('[data-action="newcomer-show"]')!;
    expect(close.textContent).toBe(words!.close);
    expect(show.textContent).toBe(words!.show);
    expect(show.hidden).toBe(true);
    for (const b of [close, show]) expect(b.classList.contains("primary")).toBe(false);
    const citation = screen.querySelector(".citation")!;
    expect(citation.compareDocumentPosition(strip!) & 4, "the strip comes after the citation").toBe(4);
    for (const s of words!.steps) expect(wordCount(s)).toBeLessThan(30);
  });
});
