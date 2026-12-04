// A Pyodide runtime file that fails to load is named within 10 seconds (spec 04 task 8.4, the
// user's request of Dec 2, 2026). Validates: 04:8.6.
//
// Pyodide 0.27.8 only logs a warning when its WebAssembly runtime cannot be fetched and never
// settles, so the page used to wait for its 60-second engine timeout and then name the timeout. The
// worker now watches its own fetches of Pyodide files while it loads, and fails the step with the
// file's name as soon as one fails. Every request to another origin fails the test.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const states = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "states.json"), "utf8")) as { failedFile: string; stillDemo: string; retryLoad: string };
const NAMED_WITHIN_MS = 10_000;

for (const file of ["pyodide.asm.wasm", "python_stdlib.zip"]) {
  test(`with ${file} blocked, the page names it within 10 seconds, with the demo sentence and the retry control (04:8.6)`, async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const offOrigin: string[] = [];
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) {
        offOrigin.push(url.href);
        await route.abort();
        return;
      }
      if (url.pathname === `/pyodide/${file}`) {
        await route.abort();
        return;
      }
      await route.continue();
    });
    const start = Date.now();
    await page.goto("/");
    await wantEngine(page);
    await expect(page.locator("[data-page-state]")).toHaveAttribute("data-page-state", "engine_failed", { timeout: NAMED_WITHIN_MS });
    expect(Date.now() - start, "named within 10 seconds").toBeLessThanOrEqual(NAMED_WITHIN_MS);
    const failure = page.locator('[data-field="engine-failure"]');
    await expect(failure).toContainText(states.failedFile.replace("{file}", file));
    await expect(failure).toContainText(states.stillDemo);
    await expect(page.getByRole("button", { name: states.retryLoad, exact: true })).toBeVisible();
    expect(offOrigin).toEqual([]);
  });
}
