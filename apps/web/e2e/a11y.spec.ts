// Accessibility on the built page (spec 04 task 9.2). Validates: 04:4.7, 04:4.8, 04:14.1, 04:14.2,
// 04:14.3, 04:14.7, 04:14.8, 04:14.9, 04:15.1 (at 390, 768 and 1440 px since task 16.0).
//
// axe (WCAG 2.0, 2.1 and 2.2, levels A and AA) on every page state of 04:8.1 in light and dark,
// failing on any violation of any impact: engine loading and checks queued (the Pyodide files held
// back), not checked, checking (a check held back), verdicts with every panel open, the Technical
// view, and engine failed (the runtime file refused). Then the keyboard path with the skip link,
// the text alternatives of the figures, the live region, and 200 percent zoom at 1280 px.
//
// Contract fixed here for task 9.3: the first focusable element of the page is a skip link
// `a.skip-link[href="#directory-heading"]`, visible when focused, whose words come from
// content/haunted-directory/page.json "skipToCards"; following it moves focus to the cards'
// heading. Every request to another origin fails the test.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8")) as T;
const page04 = readJson<{ checkDirectory: string; skipToCards?: string; card: { epitaph?: { undated: string; dated: string } }; payoff?: { headline: string; part: string } }>("content", "haunted-directory", "page.json");
// The ghost-deactivated listing's Deactivation File date, 2025-03-14 in the demo set (02:3.7), in the UI form (04:4.13).
const DEACTIVATED_ON_UI = "Mar 14, 2025";
const labels = readJson<Record<string, string>>("content", "haunted-directory", "labels.json");
const demo = readJson<{ listings: { id: string; expected_label: string }[] }>("fixtures", "check-demo", "demo-synthetic.json");
const IDS = demo.listings.map((l) => l.id);
const ENGINE_TIMEOUT_MS = 120_000;
const CHECKS_TIMEOUT_MS = 180_000;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

type Theme = "light" | "dark";

// Test only: hold worker messages of the given types until released (as e2e/states.spec.ts does).
function holdWorkerMessages(): void {
  const control = { hold: new Set<string>(), held: [] as (() => void)[], releaseAll(): void { control.hold.clear(); while (control.held.length) control.held.shift()!(); } };
  Object.defineProperty(window, "__hold", { value: control });
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker {
    override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions): void {
      if (type !== "message" || typeof listener !== "function") {
        super.addEventListener(type, listener, options);
        return;
      }
      super.addEventListener(type, (event: Event) => {
        const kind = ((event as MessageEvent).data as { type?: string } | null)?.type ?? "";
        if (control.hold.has(kind)) control.held.push(() => listener.call(this, event));
        else listener.call(this, event);
      }, options);
    }
  } as typeof Worker;
}
type HoldWindow = { __hold: { hold: Set<string>; releaseAll(): void } };

async function openPage(browser: Browser, testInfo: TestInfo, opts: { theme?: Theme; viewport?: { width: number; height: number }; abort?: string; holdPyodide?: boolean } = {}) {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context: BrowserContext = await browser.newContext({ baseURL, colorScheme: opts.theme ?? "light", viewport: opts.viewport ?? { width: 1440, height: 900 } });
  // Task 16.4 (04:12.10): dark comes only from the stored choice, so the dark runs store it.
  if (opts.theme === "dark") await context.addInitScript(() => localStorage.setItem("unghost-theme", "dark"));
  const offOrigin: string[] = [];
  let releasePyodide: () => void = () => {};
  const pyodideGate = new Promise<void>((done) => { releasePyodide = done; });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      offOrigin.push(url.href);
      await route.abort();
      return;
    }
    if (opts.abort && url.pathname.endsWith(opts.abort)) {
      await route.abort();
      return;
    }
    if (opts.holdPyodide && url.pathname.startsWith("/pyodide/")) await pyodideGate;
    await route.continue();
  });
  const page = await context.newPage();
  await page.addInitScript(holdWorkerMessages);
  return { context, page, offOrigin, releasePyodide };
}

const pageState = (page: Page) => page.locator("[data-page-state]");
const card = (page: Page, id: string) => page.locator(`.card[data-listing-id="${id}"]`);

async function expectNoViolations(page: Page, where: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  expect(summary, `axe violations, ${where}`).toEqual([]);
}

async function openEverything(page: Page): Promise<void> {
  const closed = page.locator('[data-action="toggle-reasons"][aria-expanded="false"]');
  for (let n = await closed.count(); n > 0; n = await closed.count()) await closed.first().click();
  // Task 16.8 (04:6.11): the JSON box open (the states before it have it closed).
  await page.locator("details.paste-json:not([open]) > summary").click();
  // Task 16.7 (04:10.13): every report panel open too, and its copy pressed.
  const reports = page.locator('[data-action="show-report"][aria-expanded="false"]');
  for (let n = await reports.count(); n > 0; n = await reports.count()) await reports.first().click();
  const copies = page.locator('[data-action="copy-report"]');
  for (let i = 0; i < (await copies.count()); i++) await copies.nth(i).click();
}

// Task 16.0 (04:15.1, requirements revision 9): every state at 390, 768 and 1440 px wide.
const WIDTHS = [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }] as const;

for (const theme of ["light", "dark"] as const) for (const viewport of WIDTHS) {
  const at = `${theme}, ${viewport.width} px`;
  test.describe(`axe on every page state, ${at} (04:14.1, 04:15.1)`, () => {
    test(`engine loading and checks queued, ${at}`, async ({ browser }, testInfo) => {
      test.setTimeout(ENGINE_TIMEOUT_MS + 60_000);
      const { context, page, offOrigin, releasePyodide } = await openPage(browser, testInfo, { theme, viewport, holdPyodide: true });
      await page.goto("/");
      await expect(pageState(page)).toHaveAttribute("data-page-state", "engine_loading", { timeout: 30_000 });
      await expectNoViolations(page, `engine loading, ${at}`);
      await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
      await expect(pageState(page)).toHaveAttribute("data-page-state", "checks_queued");
      await expectNoViolations(page, `checks queued, ${at}`);
      releasePyodide();
      expect(offOrigin).toEqual([]);
      await context.close();
    });

    test(`not checked, checking, verdicts with every panel open, and the Technical view, ${at}`, async ({ browser }, testInfo) => {
      test.setTimeout(ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS + 60_000);
      const { context, page, offOrigin } = await openPage(browser, testInfo, { theme, viewport });
      await page.goto("/");
      await wantEngine(page);
      await expect(pageState(page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
      await expectNoViolations(page, `not checked, ${at}`);
      await page.evaluate(() => (window as unknown as HoldWindow).__hold.hold.add("result"));
      await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
      await expect(pageState(page)).toHaveAttribute("data-page-state", "checking");
      await expectNoViolations(page, `checking, ${at}`);
      await page.evaluate(() => (window as unknown as HoldWindow).__hold.releaseAll());
      for (const id of IDS) await expect(card(page, id)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
      await expect(pageState(page)).toHaveAttribute("data-page-state", "verdicts");
      await openEverything(page);
      await expectNoViolations(page, `verdicts, every panel open, ${at}`);
      await page.locator('[data-action="toggle-view"]').click();
      await expectNoViolations(page, `verdicts, Technical view, ${at}`);
      expect(offOrigin).toEqual([]);
      await context.close();
    });

    test(`engine failed, ${at}`, async ({ browser }, testInfo) => {
      test.setTimeout(ENGINE_TIMEOUT_MS + 60_000);
      const { context, page, offOrigin } = await openPage(browser, testInfo, { theme, viewport, abort: "/pyodide/pyodide.asm.wasm" });
      await page.goto("/");
      await wantEngine(page);
      await expect(pageState(page)).toHaveAttribute("data-page-state", "engine_failed", { timeout: ENGINE_TIMEOUT_MS });
      await expectNoViolations(page, `engine failed, ${at}`);
      expect(offOrigin).toEqual([]);
      await context.close();
    });
  });
}

test.describe("keyboard, text alternatives, the live region and zoom", () => {
  test("the first Tab reaches the skip link, which moves focus to the cards; every control is reached in document order (04:14.2)", async ({ browser }, testInfo) => {
    test.setTimeout(ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS);
    expect(page04.skipToCards, 'page.json "skipToCards"').toBeTruthy();
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    await wantEngine(page);
    await expect(pageState(page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
    await page.keyboard.press("Tab");
    const skip = page.locator("a.skip-link");
    await expect(skip).toBeFocused();
    await expect(skip).toHaveText(page04.skipToCards!);
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#directory-heading")).toBeFocused();

    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).press("Enter");
    for (const id of IDS) await expect(card(page, id)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
    // Every focusable control, in document order, is reached by Tab in that order.
    const expected = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("a[href], button, summary, textarea, input, select, [tabindex]:not([tabindex='-1'])")]
      .filter((e) => e.getClientRects().length > 0 && !e.closest("[hidden], [inert], details:not([open]) > :not(summary)")).length);
    // Start from the top of the document: a blur alone leaves the sequential focus point at the
    // last control, so Tab would start after it and wrap.
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
      const start = document.createElement("span");
      start.tabIndex = -1;
      document.body.prepend(start);
      start.focus();
      start.remove();
      window.scrollTo(0, 0);
    });
    const reached: number[] = [];
    for (let i = 0; i < expected + 5; i++) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const all = [...document.querySelectorAll<HTMLElement>("a[href], button, summary, textarea, input, select, [tabindex]:not([tabindex='-1'])")]
          .filter((e) => e.getClientRects().length > 0 && !e.closest("[hidden], [inert], details:not([open]) > :not(summary)"));
        return all.indexOf(document.activeElement as HTMLElement);
      });
      if (at < 0 || reached.includes(at)) break;
      reached.push(at);
    }
    expect(reached.length, "controls reached").toBe(expected);
    expect(reached, "logical order: document order").toEqual([...reached].sort((a, b) => a - b));
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("the tombstone and ghost figures carry the verdict, the tombstone its epitaph, and the drawings are decorative (04:4.7, 04:14.8)", async ({ browser }, testInfo) => {
    test.setTimeout(ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS);
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    await wantEngine(page);
    await expect(pageState(page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
    for (const id of IDS) await expect(card(page, id)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
    await expect(card(page, "ghost-deactivated").getByRole("img")).toHaveAccessibleName(`${labels.GHOST}. ${page04.card.epitaph!.dated.replace("{date}", DEACTIVATED_ON_UI)}`);
    for (const id of ["ghost-no-such-provider", "ghost-specialty-mismatch"]) await expect(card(page, id).getByRole("img"), id).toHaveAccessibleName(labels.GHOST!);
    const exposed = await page.evaluate(() => [...document.querySelectorAll("svg")].filter((s) => !s.closest('[aria-hidden="true"]')).length);
    expect(exposed, "every drawing is aria-hidden").toBe(0);
    for (const l of demo.listings) await expect(card(page, l.id).locator('[data-field="label"] strong'), l.id).toHaveText(labels[l.expected_label]!);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("the polite live region announces each verdict (04:14.3)", async ({ browser }, testInfo) => {
    test.setTimeout(ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS);
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.addInitScript(() => {
      const said: string[] = [];
      Object.defineProperty(window, "__said", { value: said });
      new MutationObserver(() => {
        const t = document.querySelector('[data-field="announce"]')?.textContent ?? "";
        if (t && said[said.length - 1] !== t) said.push(t);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await page.goto("/");
    const region = page.locator('[role="status"][aria-live="polite"][data-field="announce"]');
    await expect(region).toHaveCount(1, { timeout: 30_000 });
    await wantEngine(page);
    await expect(pageState(page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
    for (const id of IDS) await expect(card(page, id)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
    const said = await page.evaluate(() => (window as unknown as { __said: string[] }).__said);
    expect(said.length, "one announcement per verdict").toBe(IDS.length);
    for (const l of demo.listings) expect(said.some((s) => s.includes(labels[l.expected_label]!)), l.id).toBe(true);
    // 04:14.11 (task 13.1): the payoff line, with its label counts, rides on the last write only.
    const payoffWords = page04.payoff!;
    const count = demo.listings.filter((l) => l.expected_label === "GHOST" || l.expected_label === "LIKELY_GHOST").length;
    const headline = payoffWords.headline.replace("{count}", String(count)).replace("{total}", String(IDS.length));
    expect(said[said.length - 1], "the last write holds the payoff").toContain(headline);
    for (const label of ["GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"]) {
      const n = demo.listings.filter((l) => l.expected_label === label).length;
      expect(said[said.length - 1]).toContain(payoffWords.part.replace("{label}", labels[label]!).replace("{count}", String(n)));
    }
    expect(said.slice(0, -1).some((s) => s.includes(headline)), "no earlier write holds the payoff").toBe(false);
    const block = page.locator('[data-field="payoff"]');
    await expect(block.locator('[data-field="payoff-headline"]')).toHaveText(headline);
    const live = await block.evaluate((el) => {
      for (let n: Element | null = el; n !== null; n = n.parentElement) {
        if (n.hasAttribute("aria-live") || ["status", "alert", "log"].includes(n.getAttribute("role") ?? "")) return true;
      }
      return el.querySelector("[aria-live], [role=status], [role=alert], [role=log]") !== null;
    });
    expect(live, "the visible payoff block is in no live region").toBe(false);
    await expect(page.locator('[data-field="page-status"]'), "the status sentence is hidden while the payoff shows").toBeHidden();
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("at 200 percent zoom on a 1280 px window, no horizontal scroll and no content lost (04:14.9)", async ({ browser }, testInfo) => {
    test.setTimeout(ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS);
    // 200 percent zoom of a 1280 px window lays the page out at 640 CSS px, at twice the scale.
    const { context, page, offOrigin } = await openPage(browser, testInfo, { viewport: { width: 640, height: 450 } });
    await page.goto("/");
    await page.evaluate(() => { document.documentElement.style.zoom = "1"; });
    await wantEngine(page);
    await expect(pageState(page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
    for (const id of IDS) await expect(card(page, id)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
    await openEverything(page);
    const m = await page.evaluate(() => {
      const doc = document.scrollingElement!;
      const clipped = [...document.querySelectorAll("main *")].filter((e) => {
        const cs = getComputedStyle(e);
        return e.getClientRects().length > 0 && (cs.overflowX === "hidden" || cs.overflowX === "clip") && e.scrollWidth > e.clientWidth + 1 && !e.classList.contains("visually-hidden");
      }).map((e) => `${e.tagName}.${e.className}`);
      return { scroll: doc.scrollWidth, client: doc.clientWidth, clipped };
    });
    expect(m.scroll, "no horizontal scroll").toBeLessThanOrEqual(m.client);
    expect(m.clipped, "no content cut off").toEqual([]);
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});
