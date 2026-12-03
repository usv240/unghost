// The close (spec 04 task 16.10, requirement 25, 04:25.1). Reads content/haunted-directory/page.json,
// build-panel.json, apps/web/build.config.json and the built dist/index.html.
//
// Contract: dist/index.html holds footer.page-close[data-later="close"] right after </main>, empty.
// renderClose(words, repositoryUrl, noRepository, doc) of src/ui/close.ts gives
// footer.page-close holding p.page-close-name (`close.name`), one p with `close.line`, and two
// links: `close.realLink` to #real-listing-heading and `close.codeLink` to the repository URL; with
// no repository URL, the second link is the noRepository sentence of 04:19.14.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import { renderClose } from "../src/ui/close.ts";
import { readDist } from "../e2e/support/built-page.ts";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const json = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8")) as T;
const { close } = json<{ close: { name: string; line: string; realLink: string; codeLink: string } }>("content", "haunted-directory", "page.json");
const { noRepository } = json<{ noRepository: string }>("content", "haunted-directory", "build-panel.json");
const { repositoryUrl } = JSON.parse(readFileSync(join(webRoot, "build.config.json"), "utf8")) as { repositoryUrl: string };
const doc = () => new JSDOM("<!doctype html><html><body></body></html>").window.document;
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("the close (04:25.1)", () => {
  test("index.html holds the footer right after main", () => {
    const d = new JSDOM(readDist("index.html")).window.document;
    const footer = d.querySelector("footer.page-close");
    expect(footer?.getAttribute("data-later")).toBe("close");
    expect(footer?.previousElementSibling?.tagName).toBe("MAIN");
  });

  test("the name, the line and the two links", () => {
    expect(close.name).toBe("Unghost");
    const footer = renderClose(close, repositoryUrl, noRepository, doc());
    expect(footer.matches("footer.page-close")).toBe(true);
    expect(text(footer.querySelector(".page-close-name"))).toBe(close.name);
    expect(Array.from(footer.querySelectorAll("p")).map(text)).toContain(close.line);
    const links = Array.from(footer.querySelectorAll("a"));
    expect(links.map((a) => [a.getAttribute("href"), text(a)])).toEqual([["#real-listing-heading", close.realLink], [repositoryUrl, close.codeLink]]);
  });

  test("with no repository URL, the noRepository sentence in place of the second link", () => {
    const footer = renderClose(close, null, noRepository, doc());
    const links = Array.from(footer.querySelectorAll("a"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#real-listing-heading"]);
    expect(text(footer)).toContain(noRepository);
  });
});
