// A clean console on the built page (spec 04 task 18.1). Validates: 04:15.8, 04:13.6.
// Page load, "Check the directory" (the six demo checks) and one pasted check, in the light and the
// dark theme. The run fails on any console message of type error (a blocked resource, a policy
// violation and a failed load all log one), any uncaught page error, any response of status 400 or
// more, and any request for /favicon.ico. Chromium's headless shell asks for no icon on its own, so
// the icon itself is also checked as markup in test/smoke.test.ts (04:13.6).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { PREF_KEYS } from "../src/state/prefs.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("../test/fixtures/", import.meta.url));
const pageContent = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as {
  h1: string;
  checkDirectory: string;
  paste: { label: string; checkJson: string };
};
const demo = JSON.parse(readFileSync(join(repoRoot, "fixtures", "check-demo", "demo-synthetic.json"), "utf8")) as {
  listings: { id: string }[];
};
const IDS = demo.listings.map((l) => l.id);
const listingText = readFileSync(join(fixtures, "pasted-unrecorded-npi-listing-synthetic.json"), "utf8");
const CHECKS_TIMEOUT_MS = 180_000;
const DONE = { timeout: CHECKS_TIMEOUT_MS };

async function openJson(page: Page): Promise<void> {
  const details = page.locator("details.paste-json");
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await details.locator("summary").click();
}

for (const theme of ["light", "dark"] as const) {
  test(`${theme} theme: page load, the six demo checks and one pasted check log no console error, throw nothing, get no response of 400 or more and never ask for /favicon.ico (04:15.8, 04:13.6)`, async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    if (theme === "dark") await context.addInitScript((key) => localStorage.setItem(key, "dark"), PREF_KEYS.theme);
    const page = await context.newPage();
    const errors: string[] = [];
    const favicon: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console error: ${m.text()}`);
    });
    page.on("pageerror", (e) => errors.push(`page error: ${String(e)}`));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(`response ${r.status()}: ${new URL(r.url()).pathname}`);
    });
    page.on("requestfailed", (r) => errors.push(`request failed: ${new URL(r.url()).pathname} ${r.failure()?.errorText ?? ""}`));
    context.on("request", (r) => {
      if (new URL(r.url()).pathname.endsWith("/favicon.ico")) favicon.push(r.url());
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: pageContent.h1 })).toBeVisible();
    await page.getByRole("button", { name: pageContent.checkDirectory, exact: true }).click();
    for (const id of IDS) await expect(page.locator(`[data-listing-id="${id}"]`)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, DONE);
    await openJson(page);
    await page.getByLabel(pageContent.paste.label, { exact: true }).fill(listingText);
    await page.getByRole("button", { name: pageContent.paste.checkJson, exact: true }).click();
    await expect(page.locator('[data-listing-id="pasted"]')).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, DONE);
    // The icon is the page's own data: image, so the browser has drawn it without a request.
    await expect(page.locator('head link[rel="icon"]')).toHaveAttribute("href", /^data:image\/svg\+xml,/);

    expect(errors).toEqual([]);
    expect(favicon).toEqual([]);
    await context.close();
  });
}
