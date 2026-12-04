// The performance budgets on the built page (spec 04 task 10.3). Validates: 04:8.2, 04:16.1,
// 04:16.3, 04:16.4, 04:16.5, 04:16.6, 04:16.10. 04:16.2 (LCP and the Lighthouse score under mobile
// throttling) is scripts/lighthouse.mjs, which runs in CI.
//
// scripts/serve.mjs sends files uncompressed, so "transferred with compression" is measured as each
// file's gzip size at level 9, the encoding the spike measured and GitHub Pages serves. Each test
// writes what it measured to reports/perf/perf.json, which scripts/budget-summary.mjs puts in the
// CI job summary and build-info.json (04:16.7). Every request to another origin fails the test.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const dist = join(webRoot, "dist");
const config = JSON.parse(readFileSync(join(webRoot, "build.config.json"), "utf8")) as { enginePayloadBudgetBytes: number };
const page04 = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as { h1: string; checkDirectory: string };
const demo = JSON.parse(readFileSync(join(repoRoot, "fixtures", "check-demo", "demo-synthetic.json"), "utf8")) as { listings: { id: string }[] };
const IDS = demo.listings.map((l) => l.id);

// Design revision 3, "Budgets".
const FIRST_SCREEN_BUDGET = 200_000;
const PER_CHECK_BUDGET_MS = 3_000;
const ENGINE_TIMEOUT_MS = 120_000;
const CHECKS_TIMEOUT_MS = 180_000;

// The engine payload: what the worker loads, never what the first screen needs.
const ENGINE_PATH = /^\/(pyodide|wheels|replay)\/|^\/worker\.js$/;
// The first screen: the document, the stylesheet, the page script and the font.
const FIRST_SCREEN_PATH = /^\/(index\.html)?$|^\/styles\.css$|^\/main\.js$|^\/fonts\/[^/]+\.woff2$/;
// Task 16.12 (04:16.11): the later part of the page, loaded after first paint.
const LATER_PATH = /^\/later\.(js|css|html)$/;

const perfFile = join(repoRoot, "reports", "perf", "perf.json");
function record(values: Record<string, number>): void {
  mkdirSync(join(repoRoot, "reports", "perf"), { recursive: true });
  const before = existsSync(perfFile) ? (JSON.parse(readFileSync(perfFile, "utf8")) as Record<string, number>) : {};
  writeFileSync(perfFile, `${JSON.stringify({ ...before, ...values }, null, 2)}\n`, "utf8");
}

// The gzip size of a file as served from dist/; .woff2 is already compressed and counts as is.
const gzipCache = new Map<string, number>();
function transferred(path: string): number {
  const rel = path === "/" ? "index.html" : decodeURIComponent(path.slice(1));
  const cached = gzipCache.get(rel);
  if (cached !== undefined) return cached;
  const bytes = readFileSync(join(dist, rel));
  const size = rel.endsWith(".woff2") ? bytes.length : gzipSync(bytes, { level: 9 }).length;
  gzipCache.set(rel, size);
  return size;
}

async function openPage(browser: Browser, testInfo: TestInfo, opts: { blockEngine?: boolean; delayEngineMs?: number } = {}) {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context: BrowserContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  const offOrigin: string[] = [];
  const requests: { path: string; at: number }[] = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      offOrigin.push(url.href);
      await route.abort();
      return;
    }
    requests.push({ path: url.pathname, at: Date.now() });
    if (ENGINE_PATH.test(url.pathname)) {
      if (opts.blockEngine) {
        await route.abort();
        return;
      }
      if (opts.delayEngineMs && url.pathname.startsWith("/pyodide/")) await new Promise((r) => setTimeout(r, opts.delayEngineMs));
    }
    await route.continue();
  });
  const page = await context.newPage();
  return { context, page, offOrigin, requests };
}

// When the first screen has rendered: its heading, statement, the action and the two numbers are
// visible; the time is the page's first contentful paint, as a wall clock time.
async function firstScreenRendered(page: Page): Promise<number> {
  const screen = page.locator('[data-section="first-screen"]');
  await expect(screen.locator("h1")).toHaveText(page04.h1);
  await expect(screen.locator('[data-field="statement"]')).toBeVisible();
  await expect(screen.getByRole("button", { name: page04.checkDirectory, exact: true })).toBeVisible();
  await expect(screen.locator(".number-value")).toHaveCount(2);
  return page.evaluate(() => {
    const fcp = performance.getEntriesByType("paint").find((p) => p.name === "first-contentful-paint");
    return performance.timeOrigin + (fcp ? fcp.startTime : performance.now());
  });
}

test.describe("performance budgets (04:16)", () => {
  test("the first screen is at most 200,000 bytes compressed, and renders before the first engine payload request (04:16.1, 04:16.4)", async ({ browser }, testInfo) => {
    const { context, page, offOrigin, requests } = await openPage(browser, testInfo);
    await page.goto("/");
    const rendered = await firstScreenRendered(page);
    await page.waitForLoadState("load");
    const firstScreen = [...new Set(requests.map((r) => r.path).filter((p) => FIRST_SCREEN_PATH.test(p)))];
    expect(firstScreen.some((p) => p.endsWith(".woff2")), "the font is part of the first screen").toBe(true);
    const bytes = firstScreen.reduce((n, p) => n + transferred(p), 0);
    record({ firstScreenBytes: bytes });
    expect(bytes, `first screen: ${firstScreen.join(", ")}`).toBeLessThanOrEqual(FIRST_SCREEN_BUDGET);
    // Spec 09 (09:5.8): at 390 px the engine waits for a check, so the press starts its first request.
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
    await expect.poll(() => requests.some((r) => ENGINE_PATH.test(r.path)), { timeout: ENGINE_TIMEOUT_MS }).toBe(true);
    // Both times from the page's own clock: the first engine request's start in resource timing,
    // against the first contentful paint. (Node's Date.now() has whole milliseconds and the page's
    // clock has fractions, so comparing across them can differ by a millisecond.)
    const first = await page.evaluate((pattern) => {
      const re = new RegExp(pattern);
      const entry = performance.getEntriesByType("resource").map((e) => e as PerformanceResourceTiming)
        .filter((e) => re.test(new URL(e.name).pathname)).sort((a, b) => a.startTime - b.startTime)[0];
      return entry ? { path: new URL(entry.name).pathname, at: performance.timeOrigin + entry.startTime } : null;
    }, ENGINE_PATH.source);
    expect(first, "the first engine payload request is in resource timing").not.toBeNull();
    expect(first!.at, `${first!.path} starts after the first screen rendered`).toBeGreaterThanOrEqual(rendered);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  // Spec 09 (09:5.8, the judge's fix 7): on a phone the engine payload waits for a check.
  test("at 390 px, no Pyodide request is made until Check the directory is pressed, and the press starts the load (09:5.8)", async ({ browser }, testInfo) => {
    test.setTimeout(ENGINE_TIMEOUT_MS + 60_000);
    const { context, page, offOrigin, requests } = await openPage(browser, testInfo);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await firstScreenRendered(page);
    await page.waitForLoadState("load");
    await page.waitForTimeout(3000);
    expect(requests.filter((r) => r.path.startsWith("/pyodide/")), "no Pyodide request before a check").toEqual([]);
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
    await expect.poll(() => requests.some((r) => r.path.startsWith("/pyodide/")), { timeout: ENGINE_TIMEOUT_MS }).toBe(true);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  // Task 16.12 (04:16.11, decision 0004): the later part loads after the first screen has painted.
  test("the later part (later.js, later.css, later.html) is requested only after the first contentful paint (04:16.11)", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    const rendered = await firstScreenRendered(page);
    await expect(page.locator('[data-section="stitched"] [data-stitched-item]')).toHaveCount(4);
    const later = await page.evaluate((pattern) => {
      const re = new RegExp(pattern);
      return performance.getEntriesByType("resource").map((e) => e as PerformanceResourceTiming)
        .filter((e) => re.test(new URL(e.name).pathname))
        .map((e) => ({ path: new URL(e.name).pathname, at: performance.timeOrigin + e.startTime }));
    }, LATER_PATH.source);
    expect(later.map((l) => l.path).sort()).toEqual(["/later.css", "/later.html", "/later.js"]);
    for (const l of later) expect(l.at, `${l.path} starts after the first screen rendered`).toBeGreaterThanOrEqual(rendered);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  // Task 16.12 (04:16.11): later.js is held back until the first screen is measured, then let go.
  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    test(`filling in the later part moves no element of the first viewport at ${viewport.width} by ${viewport.height} (04:16.11)`, async ({ browser }, testInfo) => {
      const baseURL = testInfo.project.use.baseURL!;
      const origin = new URL(baseURL).origin;
      const context = await browser.newContext({ baseURL, viewport });
      const offOrigin: string[] = [];
      let release = (): void => {};
      const held = new Promise<void>((done) => { release = done; });
      await context.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) {
          offOrigin.push(url.href);
          await route.abort();
          return;
        }
        if (url.pathname === "/later.js") await held;
        await route.continue();
      });
      const page = await context.newPage();
      await page.goto("/");
      await firstScreenRendered(page);
      await page.evaluate(async () => { await document.fonts.ready; });
      const boxes = () => page.evaluate(() => {
        const inView = (r: DOMRect) => r.top < window.innerHeight && r.bottom > 0;
        const els = [...document.querySelectorAll('[data-section="first-screen"] *'), document.getElementById("directory-heading")!];
        return els.map((el, i) => ({ i, tag: el.tagName, r: el.getBoundingClientRect() }))
          .filter((b) => inView(b.r))
          .map((b) => `${b.i} ${b.tag} ${Math.round(b.r.left)},${Math.round(b.r.top)}${b.tag === "H2" ? "" : ` ${Math.round(b.r.width)}x${Math.round(b.r.height)}`}`);
      });
      const before = await boxes();
      expect(before.length, "elements of the first screen in view").toBeGreaterThan(5);
      release();
      await expect(page.locator('[data-section="stitched"] [data-stitched-item]')).toHaveCount(4);
      await expect(page.locator('[data-section="paste"] textarea')).toBeAttached();
      await expect(page.locator(".card[data-listing-id]")).toHaveCount(IDS.length);
      expect(await boxes()).toEqual(before);
      expect(offOrigin).toEqual([]);
      await context.close();
    });
  }

  test("with every engine payload request blocked, the first screen still renders completely (04:16.3)", async ({ browser }, testInfo) => {
    const { context, page, offOrigin, requests } = await openPage(browser, testInfo, { blockEngine: true });
    await page.goto("/");
    await firstScreenRendered(page);
    const lcp = await page.evaluate(() => new Promise<number>((done) => {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        done(entries[entries.length - 1]!.startTime);
      }).observe({ type: "largest-contentful-paint", buffered: true });
    }));
    expect(lcp, "LCP with the engine blocked, no throttling").toBeLessThanOrEqual(2_500);
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
    });
    expect(fonts.some((f) => f.includes("Source Sans 3")), "the font loaded").toBe(true);
    // Task 16.12: the engine request comes from the later part, after first paint; wait for it.
    await expect.poll(() => requests.some((r) => ENGINE_PATH.test(r.path)), { message: "the page asked for the engine and was refused", timeout: 30_000 }).toBe(true);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("the progress sentence appears and updates while the engine payload loads (04:8.2, 04:16.10)", async ({ browser }, testInfo) => {
    test.setTimeout(ENGINE_TIMEOUT_MS + 60_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo, { delayEngineMs: 400 });
    await page.addInitScript(() => {
      const seen: string[] = [];
      Object.defineProperty(window, "__progress", { value: seen });
      new MutationObserver(() => {
        const text = document.querySelector('[data-field="engine-progress"]')?.textContent ?? null;
        if (text && seen[seen.length - 1] !== text) seen.push(text);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await page.goto("/");
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click(); // 09:5.8: at 390 px a press starts the load
    await expect(page.locator('[data-field="engine-progress"]')).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => (window as unknown as { __progress: string[] }).__progress.length), { timeout: ENGINE_TIMEOUT_MS }).toBeGreaterThanOrEqual(2);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("the engine payload is within its budget, and each demo check returns within 3,000 ms once ready (04:16.5, 04:16.6)", async ({ browser }, testInfo) => {
    test.setTimeout(ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS);
    const { context, page, offOrigin, requests } = await openPage(browser, testInfo);
    await page.addInitScript(() => {
      const log: { id: string; state: string; t: number }[] = [];
      const ready: number[] = [];
      Object.defineProperty(window, "__perf", { value: { log, ready } });
      new MutationObserver(() => {
        const s = document.querySelector("[data-page-state]")?.getAttribute("data-page-state");
        if (ready.length === 0 && s && s !== "engine_loading" && s !== "checks_queued" && s !== "engine_failed") ready.push(performance.now());
        for (const c of document.querySelectorAll(".card[data-listing-id]")) {
          const id = c.getAttribute("data-listing-id")!;
          const state = c.getAttribute("data-card-state")!;
          if (!log.some((e) => e.id === id && e.state === state)) log.push({ id, state, t: performance.now() });
        }
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-page-state", "data-card-state"] });
    });
    await page.goto("/");
    await wantEngine(page);
    await expect(page.locator("[data-page-state]")).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
    for (const id of IDS) {
      await expect(page.locator(`.card[data-listing-id="${id}"]`)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
    }
    const { log, ready } = await page.evaluate(() => (window as unknown as { __perf: { log: { id: string; state: string; t: number }[]; ready: number[] } }).__perf);
    const times = IDS.map((id) => {
      const start = log.find((e) => e.id === id && e.state === "checking")!;
      const end = log.find((e) => e.id === id && e.state !== "checking" && e.state !== "unchecked" && e.t >= start.t)!;
      return { id, ms: Math.round(end.t - start.t) };
    });
    for (const t of times) expect(t.ms, `${t.id} took ${t.ms} ms`).toBeLessThanOrEqual(PER_CHECK_BUDGET_MS);

    const engine = [...new Set(requests.map((r) => r.path).filter((p) => ENGINE_PATH.test(p)))];
    const engineBytes = engine.reduce((n, p) => n + transferred(p), 0);
    record({ enginePayloadBytes: engineBytes, timeToReadyMs: Math.round(ready[0] ?? -1), slowestCheckMs: Math.max(...times.map((t) => t.ms)) });
    expect(engine.some((p) => p.endsWith(".wasm")), "the engine payload includes the Pyodide runtime").toBe(true);
    expect(engineBytes, `engine payload, ${engine.length} files`).toBeLessThanOrEqual(config.enginePayloadBudgetBytes);
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});
