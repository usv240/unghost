// The page states on the built page, through the real check engine (spec 04 task 3.3).
// Validates: 04:8.2, 04:8.5, 04:8.8.
// In the test only, page.addInitScript wraps the Worker constructor so that the test can hold
// chosen worker messages ("ready", "result") before the page sees them, and release them later.
// That makes "while a check runs" and "while loading" last as long as the test needs. The
// product holds no test hook. Every request to another origin fails the test.
//
// DOM contract for task 3.4, fixed here: one element carries `data-page-state` with the page
// state name of src/state/machine.ts (engine_loading, not_checked, checks_queued, checking,
// verdicts, engine_failed); the progress sentence of 04:8.2 is the text of the one element
// `[data-field="engine-progress"]`. The engine client listens to the worker with
// addEventListener("message"), as src/engine/client.ts does now.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("../test/fixtures/", import.meta.url));
const pageContent = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as {
  h1: string;
  checkDirectory: string;
  card: { showReasons: string };
  candidates: { pick: string };
  paste: { label: string; check: string; checkJson: string; jsonSummary: string; clear: string };
};
const demo = JSON.parse(readFileSync(join(repoRoot, "fixtures", "check-demo", "demo-synthetic.json"), "utf8")) as {
  listings: { id: string }[];
};
const IDS = demo.listings.map((l) => l.id);
const listingText = readFileSync(join(fixtures, "pasted-unrecorded-npi-listing-synthetic.json"), "utf8");
// Read in the test that needs it: task 3.4 writes the file (04:8.2 template "loadingProgress").
function loadingTemplate(): string {
  const states = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "states.json"), "utf8")) as { loadingProgress?: unknown };
  if (typeof states.loadingProgress !== "string") throw new Error('content/haunted-directory/states.json has no "loadingProgress"');
  return states.loadingProgress;
}

const ENGINE_TIMEOUT_MS = 120_000; // engine load timeout 60 s plus margin
const CHECKS_TIMEOUT_MS = 180_000;
const UNCHECKED = ["unchecked", "checking"];

// Test only: hold worker messages of the types in `hold` until released.
function holdWorkerMessages(): void {
  const control = {
    hold: new Set<string>(),
    held: [] as (() => void)[],
    seen: [] as string[],
    releaseOne(): boolean {
      const next = control.held.shift();
      if (!next) return false;
      next();
      return true;
    },
    releaseAll(): void {
      control.hold.clear();
      while (control.releaseOne()) {
        // drain
      }
    },
  };
  Object.defineProperty(window, "__hold", { value: control });
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker {
    override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions): void {
      if (type !== "message" || typeof listener !== "function") {
        super.addEventListener(type, listener, options);
        return;
      }
      const wrapped = (event: Event): void => {
        const data = (event as MessageEvent).data as { type?: unknown } | null;
        const kind = data && typeof data.type === "string" ? data.type : "";
        control.seen.push(kind);
        if (control.hold.has(kind)) control.held.push(() => listener.call(this, event));
        else listener.call(this, event);
      };
      super.addEventListener(type, wrapped, options);
    }
  } as typeof Worker;
}

type HoldWindow = { __hold: { hold: Set<string>; held: unknown[]; seen: string[]; releaseOne(): boolean; releaseAll(): void } };

// Task 16.8 (04:6.11): the JSON text field sits in a closed details element under the form.
async function openJson(page: Page): Promise<void> {
  const details = page.locator("details.paste-json");
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await details.locator("summary").click();
}
async function openPage(browser: Browser, testInfo: TestInfo, opts: { viewport?: { width: number; height: number }; abort?: string; delayMs?: number } = {}) {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context: BrowserContext = await browser.newContext({ baseURL, ...(opts.viewport ? { viewport: opts.viewport } : {}) });
  const offOrigin: string[] = [];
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
    if (opts.delayMs && url.pathname.startsWith("/pyodide/")) await new Promise((r) => setTimeout(r, opts.delayMs));
    await route.continue();
  });
  const page = await context.newPage();
  await page.addInitScript(holdWorkerMessages);
  return { context, page, offOrigin };
}

const hold = (page: Page, kinds: string[]) =>
  page.evaluate((k) => {
    for (const kind of k) (window as unknown as HoldWindow).__hold.hold.add(kind);
  }, kinds);
const releaseOne = (page: Page) => page.evaluate(() => (window as unknown as HoldWindow).__hold.releaseOne());
const releaseAll = (page: Page) => page.evaluate(() => (window as unknown as HoldWindow).__hold.releaseAll());
const heldCount = (page: Page) => page.evaluate(() => (window as unknown as HoldWindow).__hold.held.length);

const pageState = (page: Page) => page.locator("[data-page-state]");
const demoCard = (page: Page, id: string) => page.locator(`[data-listing-id="${id}"]`);

async function sixVerdicts(page: Page): Promise<void> {
  for (const id of IDS) {
    await expect(demoCard(page, id)).not.toHaveAttribute("data-card-state", new RegExp(`^(${UNCHECKED.join("|")})$`), { timeout: CHECKS_TIMEOUT_MS });
  }
}

// The tallest vertical stretch of the document with no visible text, control or image, from the
// top of the document to its end, in CSS px, and the viewport height.
async function largestBlank(page: Page): Promise<{ gap: number; viewport: number; from: number }> {
  return page.evaluate(() => {
    const spans: [number, number][] = [];
    const y = window.scrollY;
    const visible = (el: Element | null): boolean => {
      if (!el) return false;
      const style = getComputedStyle(el);
      return style.visibility !== "hidden" && style.display !== "none";
    };
    const add = (r: DOMRect): void => {
      if (r.width > 0 && r.height > 0) spans.push([r.top + y, r.bottom + y]);
    };
    const solid = new Set(["IMG", "svg", "INPUT", "TEXTAREA", "BUTTON", "SELECT", "CANVAS", "VIDEO", "PICTURE"]);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) {
        if (!(n.textContent ?? "").trim() || !visible(n.parentElement)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of Array.from(range.getClientRects())) add(r);
      } else if (solid.has((n as Element).tagName) && visible(n as Element)) {
        add((n as Element).getBoundingClientRect());
      }
    }
    spans.sort((a, b) => a[0] - b[0]);
    const end = Math.max(document.documentElement.scrollHeight, window.innerHeight);
    let covered = 0;
    let gap = 0;
    let from = 0;
    for (const [top, bottom] of spans) {
      if (top - covered > gap) {
        gap = top - covered;
        from = covered;
      }
      covered = Math.max(covered, bottom);
    }
    if (end - covered > gap) {
      gap = end - covered;
      from = covered;
    }
    return { gap, viewport: window.innerHeight, from };
  });
}

async function expectNoTallBlank(page: Page, state: string): Promise<void> {
  const { gap, viewport, from } = await largestBlank(page);
  expect(gap, `${state}: blank stretch of ${Math.round(gap)} px from y=${Math.round(from)}, viewport ${viewport} px`).toBeLessThanOrEqual(viewport);
}

test.describe("page states on the built page", () => {
  test.describe.configure({ timeout: 300_000 });

  // Task 16.6 and 16.5 (04:8.15, 04:4.18): right under "The demo directory", the note, then the legend.
  test("the demo note and then the legend sit right under the directory heading (04:8.15, 04:4.18)", async ({ browser }, testInfo) => {
    const { context, page } = await openPage(browser, testInfo, {});
    await page.goto("/");
    const order = await page.locator(".directory").evaluate(async (dir) => {
      for (let i = 0; i < 100 && !dir.querySelector(".legend"); i++) await new Promise((r) => setTimeout(r, 100));
      return Array.from(dir.children).slice(0, 3).map((c) => `${c.tagName.toLowerCase()}.${c.className}`);
    });
    expect(order).toEqual(["h2.", "p.demo-note", "div.legend"]);
    await expect(page.locator('.directory > .demo-note > .stitched-kind[data-kind="synthetic"]')).toHaveCount(1);
    await context.close();
  });

  test("every other control stays usable while a check runs (04:8.5)", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: pageContent.h1 })).toBeVisible();
    await hold(page, ["result"]);
    await page.getByRole("button", { name: pageContent.checkDirectory, exact: true }).click();

    // The first check has finished in the worker; the page still has it running.
    await expect.poll(() => heldCount(page), { timeout: ENGINE_TIMEOUT_MS, message: "the first result message" }).toBe(1);
    await expect(demoCard(page, IDS[0]!)).toHaveAttribute("data-card-state", "checking");

    // The paste field, "Clear the pasted listing" and "Check this listing" respond.
    await openJson(page);
    const field = page.getByLabel(pageContent.paste.label, { exact: true });
    await field.fill("{}");
    await expect(field).toHaveValue("{}");
    await page.getByRole("button", { name: pageContent.paste.clear, exact: true }).click();
    await expect(field).toHaveValue("");
    const checkThis = page.getByRole("button", { name: pageContent.paste.checkJson, exact: true });
    await expect(checkThis).toBeEnabled();
    await expect(checkThis).not.toHaveAttribute("aria-disabled", "true");
    await field.fill(listingText);
    await checkThis.click();
    await expect(demoCard(page, "pasted")).toBeVisible({ timeout: 2_000 });

    // The first verdict lands; while the next check runs, its reason toggle opens and closes.
    expect(await releaseOne(page)).toBe(true);
    await expect(demoCard(page, IDS[0]!)).not.toHaveAttribute("data-card-state", new RegExp(`^(${UNCHECKED.join("|")})$`));
    const toggle = demoCard(page, IDS[0]!).locator('[data-action="toggle-reasons"]');
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(await page.locator('[data-card-state="checking"]').count()).toBeGreaterThanOrEqual(1);

    await releaseAll(page);
    await sixVerdicts(page);
    await expect(demoCard(page, "pasted")).not.toHaveAttribute("data-card-state", new RegExp(`^(${UNCHECKED.join("|")})$`), { timeout: CHECKS_TIMEOUT_MS });
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`no blank stretch taller than one viewport in any page state at ${viewport.width} px (04:8.8)`, async ({ browser }, testInfo) => {
      const { context, page, offOrigin } = await openPage(browser, testInfo, { viewport });
      await page.goto("/");
      await hold(page, ["ready"]);
      await expect(pageState(page)).toHaveAttribute("data-page-state", "engine_loading");
      await expectNoTallBlank(page, "engine loading");

      await page.getByRole("button", { name: pageContent.checkDirectory, exact: true }).click();
      await expect(pageState(page)).toHaveAttribute("data-page-state", "checks_queued");
      await expectNoTallBlank(page, "checks queued");

      await hold(page, ["result"]);
      await expect.poll(() => heldCount(page), { timeout: ENGINE_TIMEOUT_MS, message: "the ready message" }).toBe(1);
      expect(await releaseOne(page)).toBe(true);
      await expect(pageState(page)).toHaveAttribute("data-page-state", "checking");
      await expect(page.locator('[data-card-state="checking"]')).toHaveCount(1);
      await expectNoTallBlank(page, "checking");

      await releaseAll(page);
      await sixVerdicts(page);
      await expect(pageState(page)).toHaveAttribute("data-page-state", "verdicts");
      await expectNoTallBlank(page, "verdicts (ghost, tombstone, likely ghost, records match, unknown with candidates)");

      // UNKNOWN for an unrecorded request: a pick with no recorded lookup.
      const ambiguous = demoCard(page, "unknown-two-candidates");
      await ambiguous.getByRole("button", { name: pageContent.candidates.pick }).first().click();
      await expect(ambiguous).toHaveAttribute("data-picked-npi", /^3[0-9]{9}$/, { timeout: CHECKS_TIMEOUT_MS });
      await expectNoTallBlank(page, "unknown for an unrecorded request");

      await openJson(page);

      const field = page.getByLabel(pageContent.paste.label, { exact: true });
      const checkThis = page.getByRole("button", { name: pageContent.paste.checkJson, exact: true });
      await field.fill("{");
      await checkThis.click();
      await expect(page.locator('[data-paste-state="invalid"]')).toHaveCount(1);
      await expectNoTallBlank(page, "invalid paste");
      await field.fill('{"name": "Riley Synthetic", "npi": "2000000000"}');
      await checkThis.click();
      await expect(page.locator('[data-paste-state="refused"]')).toHaveCount(1);
      await expectNoTallBlank(page, "paste refused");
      expect(offOrigin).toEqual([]);
      await context.close();

      // Not checked, with the engine ready.
      const second = await openPage(browser, testInfo, { viewport });
      await second.page.goto("/");
      await wantEngine(second.page);
      await expect(pageState(second.page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
      await expectNoTallBlank(second.page, "not checked");
      expect(second.offOrigin).toEqual([]);
      await second.context.close();

      // Engine failed: the WebAssembly runtime cannot be fetched.
      const third = await openPage(browser, testInfo, { viewport, abort: "/pyodide/pyodide.asm.wasm" });
      await third.page.goto("/");
      await wantEngine(third.page);
      await expect(pageState(third.page)).toHaveAttribute("data-page-state", "engine_failed", { timeout: ENGINE_TIMEOUT_MS });
      await expectNoTallBlank(third.page, "engine failed");
      expect(third.offOrigin).toEqual([]);
      await third.context.close();
    });
  }

  test("the progress sentence is written at least every 2 seconds while loading, under a throttled route (04:8.2)", async ({ browser }, testInfo) => {
    // Every Pyodide file answers 2.5 seconds late, so a page that wrote the sentence only when a
    // file completes would leave it unchanged for longer than 2 seconds.
    const { context, page, offOrigin } = await openPage(browser, testInfo, { delayMs: 2_500 });
    await page.addInitScript(() => {
      const log: { t: number; kind: "progress" | "state"; text: string }[] = [];
      Object.defineProperty(window, "__progressLog", { value: log });
      let lastState: string | null = null;
      const observer = new MutationObserver((records) => {
        const t = performance.now();
        const progress = document.querySelector('[data-field="engine-progress"]');
        // A write: any change inside the progress element, or the element being added.
        const written =
          progress !== null &&
          records.some((r) => progress.contains(r.target) || Array.from(r.addedNodes).some((n) => n === progress || n.contains(progress)));
        if (written) log.push({ t, kind: "progress", text: progress.textContent ?? "" });
        const state = document.querySelector("[data-page-state]")?.getAttribute("data-page-state") ?? null;
        if (state !== null && state !== lastState) {
          lastState = state;
          log.push({ t, kind: "state", text: state });
        }
      });
      observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-page-state"] });
    });
    await page.goto("/");
    await wantEngine(page);
    await expect(pageState(page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
    const log = await page.evaluate(() => (window as unknown as { __progressLog: { t: number; kind: string; text: string }[] }).__progressLog.slice());

    const template = loadingTemplate();
    const escaped = template.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`^${escaped.replace("\\{loaded\\}", "([0-9]+\\.[0-9])").replace("\\{total\\}", "([0-9]+\\.[0-9])")}$`);
    const states = log.filter((e) => e.kind === "state");
    const firstLoading = states.find((e) => e.text === "engine_loading");
    const ready = states.find((e) => e.text === "not_checked");
    expect(firstLoading, "the page showed engine_loading").toBeDefined();
    expect(ready, "the page reached not_checked").toBeDefined();
    expect(states.some((e) => e.text === "engine_failed"), "the throttled load did not time out").toBe(false);

    const writes = log.filter((e) => e.kind === "progress" && e.t >= firstLoading!.t && e.t <= ready!.t);
    expect(writes.length, "progress sentence writes while loading").toBeGreaterThanOrEqual(2);
    for (const w of writes) expect(w.text.trim(), "each write is the progress sentence").toMatch(pattern);
    const texts = new Set(writes.map((w) => w.text.trim()));
    expect(texts.size, "the loaded number changed while loading").toBeGreaterThanOrEqual(2);
    // Loaded never goes down, total never changes.
    const numbers = writes.map((w) => pattern.exec(w.text.trim())!).map((m) => [Number(m[1]), Number(m[2])] as const);
    for (let k = 1; k < numbers.length; k++) {
      expect(numbers[k]![0]).toBeGreaterThanOrEqual(numbers[k - 1]![0]);
      expect(numbers[k]![1]).toBe(numbers[0]![1]);
    }
    // At most 2 seconds from loading to the first write, between writes, and from the last write to ready.
    const times = [firstLoading!.t, ...writes.map((w) => w.t), ready!.t];
    let worst = 0;
    for (let k = 1; k < times.length; k++) worst = Math.max(worst, times[k]! - times[k - 1]!);
    expect(worst, "longest time without a progress write, ms").toBeLessThanOrEqual(2_000);
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});
