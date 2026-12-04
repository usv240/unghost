// Established usability principles on the built page (spec 04 task 15.1, design revision 11,
// "Principles and the tests that check them"). Validates: 04:23.2, 04:23.3, 04:23.4, 04:23.5,
// 04:23.6.
//
// WCAG 2.2 target size (2.5.8) at 24 by 24 px for every control, focus not obscured (2.4.11) along
// the whole keyboard path at 390 and 1440 px, reflow (1.4.10) at 320 px, one primary action, and
// plain-language results first with details on demand. Every request to another origin fails.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8")) as T;
const page04 = readJson<{ checkDirectory: string }>("content", "haunted-directory", "page.json");
const demo = readJson<{ listings: { id: string }[] }>("fixtures", "check-demo", "demo-synthetic.json");
const IDS = demo.listings.map((l) => l.id);
const ENGINE_TIMEOUT_MS = 120_000;
const CHECKS_TIMEOUT_MS = 180_000;
const CONTROLS = "button, input, select, textarea, summary, a[href], [role='button'], [tabindex]:not([tabindex='-1'])";

async function openPage(browser: Browser, testInfo: TestInfo, viewport: { width: number; height: number }) {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context = await browser.newContext({ baseURL, viewport });
  const offOrigin: string[] = [];
  await context.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin !== origin) {
      offOrigin.push(route.request().url());
      await route.abort();
      return;
    }
    await route.continue();
  });
  return { context, page: await context.newPage(), offOrigin };
}

async function checkTheDirectory(page: Page, openPanels: boolean): Promise<void> {
  await page.goto("/");
  await wantEngine(page);
  await expect(page.locator("[data-page-state]")).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
  await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
  for (const id of IDS) await expect(page.locator(`.card[data-listing-id="${id}"]`)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
  await expect(page.locator('[data-section="build-panel"]')).toBeVisible();
  if (!openPanels) return;
  const closed = page.locator('[data-action="toggle-reasons"][aria-expanded="false"]');
  for (let n = await closed.count(); n > 0; n = await closed.count()) await closed.first().click();
}

test.describe.configure({ timeout: ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS + 180_000 });

test("every control is at least 24 by 24 px at 320, 390, 768 and 1440 px (04:23.2, WCAG 2.5.8)", async ({ browser }, testInfo) => {
  const { context, page, offOrigin } = await openPage(browser, testInfo, { width: 1440, height: 900 });
  await checkTheDirectory(page, true);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const small = await page.evaluate((selector) => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll(selector))) {
        if (el.getClientRects().length === 0) continue;
        // WCAG 2.5.8 exempts a target inside a sentence.
        if (el.tagName === "A" && Array.from(el.parentElement?.childNodes ?? []).some((n) => n !== el && (n.textContent ?? "").trim() !== "")) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 23.5 || r.height < 23.5) out.push(`${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return out;
    }, CONTROLS);
    expect(small, `targets under 24 by 24 px at ${width} px`).toEqual([]);
  }
  expect(offOrigin).toEqual([]);
  await context.close();
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`every control the keyboard reaches is in view and not covered when it has focus (04:23.3, WCAG 2.4.11) at ${viewport.width} px`, async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo, viewport);
    await checkTheDirectory(page, false);
    // The signature fade has ended on every ghost card, so nothing is still moving.
    for (const el of await page.locator(".card[data-fade]").all()) await expect(el).toHaveAttribute("data-fade", "done", { timeout: 10_000 });
    await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
    const problems: string[] = [];
    const seen = new Set<string>();
    for (let step = 0; step < 400; step++) {
      await page.keyboard.press("Tab");
      const look = () => page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const key = `${el.tagName}|${el.getAttribute("data-action") ?? el.getAttribute("data-infodot") ?? ""}|${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}|${Array.from(document.querySelectorAll("*")).indexOf(el)}`;
        const box = el.getBoundingClientRect();
        const inView = box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth;
        // Points of the part of the box inside the viewport: 2.4.11 asks that it is not entirely hidden.
        const v = { left: Math.max(box.left, 0), top: Math.max(box.top, 0), right: Math.min(box.right, window.innerWidth - 1), bottom: Math.min(box.bottom, window.innerHeight - 1) };
        const points = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25]].map(([x, y]) => [v.left + (v.right - v.left) * x!, v.top + (v.bottom - v.top) * y!] as const);
        const hits = points.map(([x, y]) => document.elementFromPoint(x, y));
        const onTop = hits.some((hit) => hit !== null && (hit === el || el.contains(hit)));
        const by = hits.find((hit) => hit !== null && hit !== el && !el.contains(hit));
        return { key, inView, onTop, label: key.split("|").slice(0, 3).join(" "), by: by ? `${by.tagName}.${by.className}` : "" };
      });
      const r = await look();
      if (r === null) break;
      if (seen.has(r.key)) break;
      seen.add(r.key);
      if (!r.inView) problems.push(`${r.label}: not in view`);
      else if (!r.onTop) problems.push(`${r.label}: covered by ${r.by}`);
    }
    expect(seen.size, "the keyboard path reaches the controls").toBeGreaterThan(20);
    expect(problems).toEqual([]);
    expect(offOrigin).toEqual([]);
    await context.close();
  });
}

test("at 320 px the page reflows into one column with no horizontal scroll and every control inside the viewport (04:23.4, WCAG 1.4.10)", async ({ browser }, testInfo) => {
  const { context, page, offOrigin } = await openPage(browser, testInfo, { width: 320, height: 640 });
  for (const open of [false, true]) {
    if (open) await checkTheDirectory(page, true);
    else await page.goto("/");
    const m = await page.evaluate((selector) => {
      const doc = document.scrollingElement!;
      const outside = Array.from(document.querySelectorAll(selector)).filter((e) => {
        if (e.getClientRects().length === 0) return false;
        const r = e.getBoundingClientRect();
        return r.left < -0.5 || r.right > window.innerWidth + 0.5;
      }).map((e) => `${e.tagName}.${e.className}`);
      return { scroll: doc.scrollWidth, client: doc.clientWidth, outside };
    }, CONTROLS);
    expect(m.scroll, `no horizontal scroll ${open ? "with every panel open" : "on load"}`).toBeLessThanOrEqual(m.client);
    expect(m.outside).toEqual([]);
  }
  expect(offOrigin).toEqual([]);
  await context.close();
});

test("one primary action: Check the directory is the only .primary and the only accent fill, until the payoff makes it secondary (04:23.5, 04:25.2)", async ({ browser }, testInfo) => {
  const { context, page, offOrigin } = await openPage(browser, testInfo, { width: 1440, height: 900 });
  const fills = () => page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    document.body.append(probe);
    const accent = getComputedStyle(probe).color;
    probe.remove();
    return Array.from(document.querySelectorAll("body *")).filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).backgroundColor === accent)
      .map((e) => e.getAttribute("data-action") ?? `${e.tagName}.${e.className}`);
  });
  await page.goto("/");
  await expect(page.locator(".primary")).toHaveCount(1);
  expect(await fills(), "before the check").toEqual(["check-directory"]);
  await checkTheDirectory(page, true);
  await expect(page.locator(".primary")).toHaveCount(1);
  await expect(page.locator(".primary")).toHaveAttribute("data-action", "check-directory");
  // Task 16.10 (04:25.2): once the payoff shows, the one primary action has done its work and
  // takes the secondary style, so no element keeps the accent fill.
  await expect(page.locator('[data-field="payoff"]')).toBeVisible();
  await expect(page.locator(".primary")).toHaveAttribute("data-done", "");
  expect(await fills(), "after the payoff").toEqual([]);
  expect(offOrigin).toEqual([]);
  await context.close();
});
test("plain-language results first: the plain label before the code, the reasons closed and the Technical view off on load (04:23.6)", async ({ browser }, testInfo) => {
  const { context, page, offOrigin } = await openPage(browser, testInfo, { width: 1440, height: 900 });
  await checkTheDirectory(page, false);
  await expect(page.locator('[data-action="toggle-view"]')).toHaveAttribute("aria-pressed", "false");
  for (const id of IDS) {
    const card = page.locator(`.card[data-listing-id="${id}"]`);
    const label = card.locator('[data-field="label"]');
    if (await label.count() === 0) continue;
    const order = await label.evaluate((el) => {
      const strong = el.querySelector("strong");
      const code = el.querySelector(".label-code");
      return strong !== null && code !== null && (strong.compareDocumentPosition(code) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(order, `${id}: the plain label comes first`).toBe(true);
    await expect(label.locator(".label-code"), `${id}: the code is for the Technical view`).toBeHidden();
    for (const toggle of await card.locator('[data-action="toggle-reasons"]').all()) {
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator(`[id="${await toggle.getAttribute("aria-controls")}"]`)).toBeHidden();
    }
  }
  expect(offOrigin).toEqual([]);
  await context.close();
});
