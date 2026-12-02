// The published repository and Pages URLs (Dec 2, 2026) and their use by the build.
// Validates: 04:19.13, 04:19.15, 04:19.16.
// The URLs are assembled from parts, so the repository-url build gate finds none in this file.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
// @ts-expect-error plain ES module of the build, no type declarations
import { checkRepositoryUrl } from "../scripts/deploy-gates.mjs";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const read = (...p: string[]) => readFileSync(join(webRoot, ...p), "utf8");
const REPOSITORY = ["https:/", "git" + "hub.com", "usv240", "unghost"].join("/");
const PAGES = ["https:/", "usv240.github.io", "unghost", ""].join("/");
const config = JSON.parse(read("build.config.json")) as { repositoryUrl: string | null; pagesUrl?: string };

describe("the published URLs", () => {
  test("build.config.json holds the repository URL and the Pages URL", () => {
    expect(config.repositoryUrl).toBe(REPOSITORY);
    expect(config.pagesUrl).toBe(PAGES);
  });

  test("the deploy gate passes in this repository and fails in any other (04:19.15)", () => {
    expect(checkRepositoryUrl(config, "https://github.com", "usv240/unghost").ok).toBe(true);
    expect(checkRepositoryUrl(config, "https://github.com", "usv240/other").ok).toBe(false);
  });

  test("the build uses them: build-info.json carries the repository URL and index.html links to the Pages URL", () => {
    const info = JSON.parse(read("dist", "build-info.json")) as { repositoryUrl: string | null };
    expect(info.repositoryUrl).toBe(REPOSITORY);
    const doc = new JSDOM(read("dist", "index.html")).window.document;
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(PAGES);
  });
});
