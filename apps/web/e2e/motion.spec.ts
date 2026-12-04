// Motion feedback (spec 04 task 16.10, 04:25.2 to 04:25.4) on the built page, through the real
// check engine. Every request to another origin fails the test.
//
// Contract: a pointer press of "Check the directory" with reduced motion off scrolls to the
// directory with behavior "smooth", a keyboard press with "auto" (main.ts, recorded here by
// wrapping scrollIntoView in the test only); once the payoff line shows, the primary button carries
// data-done and takes the secondary style (no accent fill, a 2px ink border) with its words
// unchanged, and the payoff block runs its entrance (payoff-in) to opacity 1; under reduced motion
// the scroll is "auto", the payoff entrance and the button transitions do not run.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const page04 = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as { checkDirectory: string };
const ENGINE_TIMEOUT_MS = 120_000;
const CHECKS_TIMEOUT_MS = 180_000;

async function openPage(browser: Browser, testInfo: TestInfo, reducedMotion: "reduce" | "no-preference") {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, reducedMotion });
  const offOrigin: string[] = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      offOrigin.push(url.href);
      await route.abort();
      return;
    }
    await route.continue();
  });
  // Test only: record the behavior of every scrollIntoView call.
  await context.addInitScript(() => {
    const calls: string[] = [];
    Object.defineProperty(window, "__scrolls", { value: calls });
    const native = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element, arg?: boolean | ScrollIntoViewOptions) {
      calls.push(typeof arg === "object" && arg !== null ? (arg.behavior ?? "auto") : "auto");
      return native.call(this, arg);
    };
  });
  const page = await context.newPage();
  await page.goto("/");
  await wantEngine(page);
  await expect(page.locator("[data-page-state]")).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
  return { context, page, offOrigin };
}

const scrolls = (page: import("@playwright/test").Page) => page.evaluate(() => (window as unknown as { __scrolls: string[] }).__scrolls.slice());

test.describe("motion feedback (04:25.2 to 04:25.4)", () => {
  test.describe.configure({ timeout: ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS });

  test("a pointer press scrolls smoothly; the payoff enters and the primary button turns secondary with the same words", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo, "no-preference");
    const button = page.getByRole("button", { name: page04.checkDirectory, exact: true });
    await button.click();
    expect(await scrolls(page)).toEqual(["smooth"]);
    const payoff = page.locator('[data-field="payoff"]');
    await expect(payoff).toBeVisible({ timeout: CHECKS_TIMEOUT_MS });
    expect(await payoff.evaluate((el) => getComputedStyle(el).animationName)).toBe("payoff-in");
    await expect.poll(() => payoff.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    await expect(button).toHaveAttribute("data-done", "");
    await expect(button).toHaveText(page04.checkDirectory);
    const look = await button.evaluate((el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, border: `${s.borderTopWidth} ${s.borderTopStyle}` }; });
    expect(look.bg).toBe("rgba(0, 0, 0, 0)");
    expect(look.border).toBe("2px solid");
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("a keyboard press moves at once", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo, "no-preference");
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).focus();
    await page.keyboard.press("Enter");
    expect(await scrolls(page)).toEqual(["auto"]);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("under reduced motion the scroll is instant, and the payoff entrance and the button transitions do not run", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo, "reduce");
    const button = page.getByRole("button", { name: page04.checkDirectory, exact: true });
    expect(await button.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
    await button.click();
    expect(await scrolls(page)).toEqual(["auto"]);
    const payoff = page.locator('[data-field="payoff"]');
    await expect(payoff).toBeVisible({ timeout: CHECKS_TIMEOUT_MS });
    expect(await payoff.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    expect(await page.locator(".infodot-tip").first().evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});
