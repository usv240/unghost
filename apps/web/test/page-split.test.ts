// The page split at the first screen (spec 04 task 16.12, decision 0004, design revision 13).
// Validates: 04:16.1, 04:16.11. Reads apps/web/dist/ after `npm run build`.
//
// Contract:
// - dist/ holds the first screen (index.html, styles.css, main.js and the font) and the later part
//   (later.js, later.css and later.html).
// - index.html holds the heading of every later section: h2#directory-heading inside
//   section.directory in the top row, then one [data-later] placeholder per later section, each
//   holding its h2 with the id and words the full section has. It holds no stitched panel.
// - later.html is a whole document with the robots noindex meta element and no script; its body
//   holds one element per placeholder, with the same data-later value, the full section.
// - fillLater (src/ui/later-sections.ts) puts each later.html section in its placeholder's place.
// - main.js holds none of the words only the later sections show; later.js holds them.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import { fillLater } from "../src/ui/later-sections.js";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const dist = join(webRoot, "dist");
const content = (file: string) => JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", file), "utf8"));
const page = content("page.json") as { cardsHeading: string; paste: { heading: string; label: string } };
const stitched = content("stitched.json") as { heading: string; closing: string };
const buildPanel = content("build-panel.json") as { heading: string; intro: string };
const report = content("report.json") as { disclaimer: string };

function read(name: string): string {
  const path = join(dist, name);
  if (!existsSync(path)) throw new Error(`dist/${name} is missing: run npm run build first`);
  return readFileSync(path, "utf8");
}
const doc = (html: string) => new JSDOM(html).window.document;
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

// The later sections and their headings, in page order.
const LATER = [
  { name: "paste", heading: "paste-heading", words: () => page.paste.heading },
  // Task 16.1 (04:24.1).
  { name: "real-listing", heading: "real-listing-heading", words: () => (content("real-listing.json") as { heading: string }).heading },
  { name: "stitched", heading: "stitched-heading", words: () => stitched.heading },
  { name: "build-panel", heading: "build-panel-heading", words: () => buildPanel.heading },
];

describe("the page split at the first screen (04:16.11)", () => {
  test("the build writes the first screen and the three later files", () => {
    for (const name of ["index.html", "styles.css", "main.js", "later.js", "later.css", "later.html"]) {
      expect(existsSync(join(dist, name)), `dist/${name}`).toBe(true);
    }
  });

  test("index.html holds the directory heading and the heading of every later section, in page order", () => {
    const d = doc(read("index.html"));
    const dir = d.querySelector(".top-row > section.directory > h2#directory-heading");
    expect(dir, "h2#directory-heading inside section.directory in the top row").not.toBeNull();
    expect(text(dir)).toBe(page.cardsHeading);
    const slots = Array.from(d.querySelectorAll("main > [data-later]"));
    expect(slots.map((s) => s.getAttribute("data-later"))).toEqual(LATER.map((l) => l.name));
    LATER.forEach((l, i) => {
      const h2 = slots[i]!.querySelector(`h2#${l.heading}`);
      expect(h2, `${l.name} holds h2#${l.heading}`).not.toBeNull();
      expect(text(h2)).toBe(l.words());
      expect(slots[i]!.getAttribute("aria-labelledby")).toBe(l.heading);
    });
    expect(d.querySelectorAll("[data-stitched-item]").length, "no stitched panel in index.html").toBe(0);
  });

  test("later.html is a document with noindex and no script, holding the full static sections", () => {
    const d = doc(read("later.html"));
    expect(d.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex");
    expect(d.querySelectorAll("script").length).toBe(0);
    const strip = d.querySelector('[data-later="stitched"]');
    expect(strip?.querySelectorAll("[data-stitched-item]").length).toBe(4);
    expect(text(strip)).toContain(stitched.closing);
  });

  test("fillLater puts each later section in its placeholder's place, keeping the heading", () => {
    const d = doc(read("index.html"));
    const before = Array.from(d.querySelectorAll("main > [data-later]")).map((s) => s.getAttribute("data-later"));
    fillLater(d, doc(read("later.html")));
    const after = Array.from(d.querySelectorAll("main > [data-later]")).map((s) => s.getAttribute("data-later"));
    expect(after).toEqual(before);
    expect(d.querySelectorAll("#stitched-heading").length).toBe(1);
    expect(d.querySelectorAll("[data-section=\"stitched\"] [data-stitched-item]").length).toBe(4);
  });

  test("main.js holds none of the words only the later sections show, and later.js holds them", () => {
    const first = read("main.js");
    const later = read("later.js");
    for (const words of [report.disclaimer, page.paste.label, buildPanel.intro]) {
      expect(first.includes(JSON.stringify(words).slice(1, -1)), `main.js holds "${words}"`).toBe(false);
      expect(later.includes(JSON.stringify(words).slice(1, -1)), `later.js holds "${words}"`).toBe(true);
    }
    expect(read("later.css")).toContain(".card");
    expect(read("styles.css")).not.toContain(".card[data-card-state");
  });
});
