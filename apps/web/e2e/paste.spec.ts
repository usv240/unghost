// The paste box on the built page, through the real check engine (spec 04 task 3.2).
// Validates: 04:6.1, 04:6.4, 04:6.5, 04:6.10.
// One case: the synthetic listing of test/fixtures/pasted-unrecorded-npi-listing-synthetic.json is
// pasted into "Paste a listing as JSON" and checked; the pasted card shows the result spec 02
// returns (UNKNOWN) and the 04:6.5 sentence. Then an NPI starting with 2 is refused with the exact
// 04:6.10 sentence and no new check. Every request to another origin fails the test.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("../test/fixtures/", import.meta.url));
const pageContent = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as {
  h1: string;
  paste: { label: string; check: string; npiNotRecorded: string; npiRefused: string };
};
const listingText = readFileSync(join(fixtures, "pasted-unrecorded-npi-listing-synthetic.json"), "utf8");
const CHECK_TIMEOUT_MS = 120_000; // engine load timeout 60 s plus one check

test("a pasted listing is checked by the engine, and an NPI starting with 2 is refused (04:6.1, 04:6.4, 04:6.5, 04:6.10)", async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context = await browser.newContext({ baseURL });
  const offOrigin: string[] = [];
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (new URL(url).origin !== origin) {
      offOrigin.push(url);
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  // Test only: count the check messages the page posts to the worker.
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const checks: string[] = [];
    Object.defineProperty(window, "__pasteChecks", { value: checks });
    window.Worker = class extends NativeWorker {
      postMessage(message: unknown, options?: unknown): void {
        const m = message as { type?: unknown; id?: unknown } | null;
        if (m && m.type === "check") checks.push(String(m.id));
        super.postMessage(message, options as StructuredSerializeOptions);
      }
    } as typeof Worker;
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: pageContent.h1 })).toBeVisible();

  const field = page.getByLabel(pageContent.paste.label, { exact: true });
  await expect(field).toBeVisible();
  await expect(page.locator('[data-field="paste-example"]')).toHaveCount(1);
  await field.fill(listingText);
  await page.getByRole("button", { name: pageContent.paste.check, exact: true }).click();

  const card = page.locator('[data-listing-id="pasted"]');
  await expect(card).toHaveAttribute("data-card-state", "unknown", { timeout: CHECK_TIMEOUT_MS });
  await expect(card.locator('[data-field="label"]')).toContainText("UNKNOWN");
  await expect(card.locator('[data-field="paste-outcome"]')).toHaveText(pageContent.paste.npiNotRecorded.replace("{npi}", "3000000091"));
  const checksAfterFirst = await page.evaluate(() => (window as unknown as { __pasteChecks: string[] }).__pasteChecks.slice());
  expect(checksAfterFirst).toEqual(["pasted"]);

  await field.fill('{"name": "Riley Synthetic", "npi": "2000000000"}');
  await page.getByRole("button", { name: pageContent.paste.check, exact: true }).click();
  const refused = page.locator('[data-paste-state="refused"]');
  await expect(refused).toHaveText(pageContent.paste.npiRefused);
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __pasteChecks: string[] }).__pasteChecks.length)).toBe(1);

  expect(offOrigin).toEqual([]);
  await context.close();
});
