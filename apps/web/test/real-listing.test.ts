// "Check a real listing" (spec 04 task 16.1, requirement 24, design revision 12 and 13).
// Validates: 04:24.1, 04:24.2, 04:24.3, 04:24.4. Reads content/haunted-directory/real-listing.json,
// build-panel.json, apps/web/build.config.json, the README and the built dist/index.html.
//
// Contract:
// - dist/index.html holds section.real-listing[data-later="real-listing"]
//   [aria-labelledby="real-listing-heading"] with h2#real-listing-heading, after the paste
//   placeholder and before the stitched one.
// - renderRealListing(words, repositoryUrl, noRepository, doc) of src/ui/real-listing.ts gives
//   section.real-listing[data-section="real-listing"] with the same heading, then p.real-why,
//   p.real-where and p.real-privacy, then ol.real-steps with one li per step: the step's text in a
//   p, its command in pre > code with {repositoryUrl} filled, and its link when it has one; then
//   the README link (`more`, `moreUrl` filled). With no repository URL, the clone line and the
//   README link are left out and the noRepository sentence of 04:19.14 is shown in their place.
// - The section holds text and links only (no img, script, iframe, form or input) and names no
//   real provider, NPI, office or person: no 10-digit number in its text.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import { renderRealListing } from "../src/ui/real-listing.ts";
import { readDist } from "../e2e/support/built-page.ts";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const json = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8")) as T;
interface Step { text: string; code?: string; linkText?: string; linkUrl?: string }
interface Words { heading: string; why: string; where: string; privacy: string; steps: Step[]; more: string; moreUrl: string }
const words = json<Words>("content", "haunted-directory", "real-listing.json");
const { noRepository } = json<{ noRepository: string }>("content", "haunted-directory", "build-panel.json");
const { repositoryUrl } = JSON.parse(readFileSync(join(webRoot, "build.config.json"), "utf8")) as { repositoryUrl: string };
const doc = () => new JSDOM("<!doctype html><html><body></body></html>").window.document;
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("Check a real listing (requirement 24)", () => {
  test("index.html holds its heading after the paste box and before the stitched strip (04:24.1)", () => {
    const d = new JSDOM(readDist("index.html")).window.document;
    const slots = Array.from(d.querySelectorAll("main > [data-later]")).map((s) => s.getAttribute("data-later"));
    expect(slots.indexOf("real-listing"), "a real-listing placeholder").toBeGreaterThan(slots.indexOf("paste"));
    expect(slots.indexOf("real-listing")).toBeLessThan(slots.indexOf("stitched"));
    const slot = d.querySelector('section.real-listing[data-later="real-listing"]');
    expect(slot?.getAttribute("aria-labelledby")).toBe("real-listing-heading");
    expect(text(slot?.querySelector("h2#real-listing-heading"))).toBe(words.heading);
  });

  test("the words say why the page cannot check it, and what the tool sends and to whom (04:24.2)", () => {
    expect(words.why).toContain("made-up listings only");
    expect(words.why).toContain("federal provider registry (NPPES)");
    expect(words.why).toMatch(/does not accept requests from other websites/);
    expect(words.why).toMatch(/license of the taxonomy code set/);
    expect(words.privacy).toMatch(/sends the NPI/);
    expect(words.privacy).toMatch(/nothing to Unghost/);
  });

  test("the section shows the README steps as an ordered list, each command in a code block, with the repository URL filled (04:24.3)", () => {
    const d = doc();
    const section = renderRealListing(words, repositoryUrl, noRepository, d);
    expect(section.matches('section.real-listing[data-section="real-listing"][aria-labelledby="real-listing-heading"]')).toBe(true);
    expect(text(section.querySelector("h2#real-listing-heading"))).toBe(words.heading);
    expect(text(section.querySelector(".real-why"))).toBe(words.why);
    expect(text(section.querySelector(".real-where"))).toBe(words.where);
    expect(text(section.querySelector(".real-privacy"))).toBe(words.privacy);
    const items = Array.from(section.querySelectorAll("ol.real-steps > li"));
    expect(items).toHaveLength(words.steps.length);
    const readme = readFileSync(join(repoRoot, "README.md"), "utf8");
    words.steps.forEach((step, i) => {
      const li = items[i]!;
      expect(text(li.querySelector("p"))).toBe(step.text);
      const code = li.querySelector("pre > code");
      if (step.code) {
        expect(code?.textContent).toBe(step.code.replace("{repositoryUrl}", repositoryUrl));
        // Every command but the clone line is the README's own.
        for (const line of step.code.split("\n").filter((l) => !l.includes("{repositoryUrl}") && l !== "cd unghost")) expect(readme, line).toContain(line);
      } else {
        expect(code).toBeNull();
      }
      const link = li.querySelector("a");
      if (step.linkUrl) {
        expect(link?.getAttribute("href")).toBe(step.linkUrl);
        expect(text(link)).toBe(step.linkText);
      } else {
        expect(link).toBeNull();
      }
    });
    const more = section.querySelector("a.real-more");
    expect(more?.getAttribute("href")).toBe(`${repositoryUrl}#check-a-real-listing`);
    expect(text(more)).toBe(words.more);
    expect(readme).toMatch(/^## Check a real listing$/m);
    expect(section.textContent).not.toContain(noRepository);
  });

  test("with no repository URL, the noRepository sentence stands in place of the clone line and the link (04:24.3)", () => {
    const section = renderRealListing(words, null, noRepository, doc());
    expect(section.textContent).not.toContain("{repositoryUrl}");
    expect(section.textContent).not.toContain("git clone");
    expect(section.querySelector("a.real-more")).toBeNull();
    expect(section.querySelectorAll('[data-field="no-repository"]').length).toBe(2);
    for (const p of Array.from(section.querySelectorAll('[data-field="no-repository"]'))) expect(text(p)).toBe(noRepository);
  });

  test("the section holds text and links only, and names no real provider or NPI (04:24.4)", () => {
    const section = renderRealListing(words, repositoryUrl, noRepository, doc());
    expect(section.querySelectorAll("img, script, iframe, form, input, textarea, button, link").length).toBe(0);
    expect(section.textContent).not.toMatch(/(?<!\d)\d{10}(?!\d)/);
    for (const a of Array.from(section.querySelectorAll("a"))) expect(a.getAttribute("href")).toMatch(/^https:\/\//);
  });
});
