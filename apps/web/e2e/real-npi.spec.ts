// "Check a real NPI" on the built page, through the real check engine (spec 08 task 5.4).
// Validates: 08:6.5, 08:6.6, 08:6.7.
// The NPI forwarder is mocked by a route that answers with the synthetic recorded reply for
// 3000000059 (fixtures/check-demo/replies/reply-3000000059-synthetic.json), so no real NPI is used
// and nothing leaves the machine. Every other request to another origin fails the test.
// The flow: no request before a press; an invalid NPI sends nothing; a valid NPI sends exactly
// {"npi": ...} to the forwarder, the worker runs a live check on the reply, and the card shows the
// result with the specialty not checked (no taxonomy code set on the page). axe finds nothing in the box.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const config = JSON.parse(readFileSync(join(repoRoot, "apps", "web", "build.config.json"), "utf8")) as { npiForwarderUrl?: string };
const words = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "real-npi.json"), "utf8")) as Record<string, string>;
const page04 = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as { checkDirectory: string };
const reply = readFileSync(join(repoRoot, "fixtures", "check-demo", "replies", "reply-3000000059-synthetic.json"), "utf8");
const CHECK_TIMEOUT_MS = 180_000;

test("a valid NPI goes to the forwarder only on press, and its reply is checked live (08:6.5 to 08:6.7)", async ({ browser }, testInfo) => {
  test.skip(!config.npiForwarderUrl, "no npiForwarderUrl in build.config.json");
  test.setTimeout(300_000);
  const forwarder = config.npiForwarderUrl!;
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context = await browser.newContext({ baseURL });
  const offOrigin: string[] = [];
  const posted: string[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = request.url();
    if (url === forwarder) {
      if (request.method() === "OPTIONS") {
        await route.fulfill({ status: 204, headers: { "access-control-allow-origin": origin, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" } });
        return;
      }
      posted.push(request.postData() ?? "");
      await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": origin }, body: reply });
      return;
    }
    if (new URL(url).origin !== origin) {
      offOrigin.push(url);
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  await page.goto("/");

  const box = page.locator('[data-field="real-npi"]');
  await expect(box).toBeVisible({ timeout: 60_000 });
  await expect(box.getByRole("heading", { level: 3, name: words.heading })).toBeVisible();
  const npi = box.getByLabel(words.npiLabel, { exact: true });
  const button = box.getByRole("button", { name: words.button, exact: true });
  const status = box.locator('[data-field="npi-status"]');

  // An invalid NPI (the check digit is off by one) sends nothing.
  await npi.fill("3000000058");
  await button.click();
  await expect(status).toHaveText(words.invalid);
  // A valid NPI before the checker has loaded sends nothing either.
  await npi.fill("3000000059");
  await button.click();
  await expect(status).toHaveText(words.needEngine);
  expect(posted).toEqual([]);

  await page.getByRole("button", { name: page04.checkDirectory, exact: true }).first().click();
  await expect(page.locator('[data-listing-id="records-match"]')).toHaveAttribute("data-card-state", "records-match", { timeout: CHECK_TIMEOUT_MS });

  await box.getByLabel(words.nameLabel, { exact: true }).fill("Jamie Synthetic");
  await box.getByLabel(words.addressLabel, { exact: true }).fill("505 Synthetic St, Portland, OR 97205");
  await box.getByLabel(words.phoneLabel, { exact: true }).fill("(503) 555-0105");
  await button.click();
  await expect(status).toHaveText(words.done, { timeout: CHECK_TIMEOUT_MS });
  expect(posted).toEqual([JSON.stringify({ npi: "3000000059" })]);

  const card = box.locator('[data-listing-id="live"]');
  await expect(card).toHaveCount(1);
  // The record matches the name, address and phone, but the specialty cannot be checked here, so
  // the records-only best label is not reached: UNKNOWN with no reason fired.
  await expect(card).toHaveAttribute("data-card-state", "unknown");
  await expect(card.locator('[data-field="label"]')).toContainText("UNKNOWN");
  await expect(card.locator('[data-field="score"]')).toContainText("0");

  const axe = await new AxeBuilder({ page }).include('[data-field="real-npi"]').analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  expect(offOrigin).toEqual([]);
  await context.close();
});
