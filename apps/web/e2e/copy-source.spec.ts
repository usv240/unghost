// The copy-source test of 04:7.11 (spec 04 task 5.1, design "Not property tested", answer 3).
// Validates: 04:7.6 (every line of page copy the visitor reads comes from content/), 04:7.11.
// Every page state of 04:8.1 is reached on the built page through the real check engine, in the
// Simple and the Technical view, and every text a visitor can read is collected: each visible
// text node, the text alternatives and accessible names (alt, aria-label, title, placeholder,
// aria-description, aria-valuetext), the document title, each live region as a whole, and each
// line of a read-only text area (the report fallback). Each text must come from one of the three
// sources of 04:7.11, as e2e/support/content-index.ts decides: an entry of a file under content/
// with its placeholders filled, a value of a result the test tapped through its Worker wrap (the
// listing as shown included) or the exit code or error class of 04:8.7, or a value of
// build-info.json, build-evidence.json or replay-hashes.json. A text that matches none fails the
// test with the state, the view and the text named.
// States are reached as e2e/states.spec.ts reaches them: worker messages held for engine loading,
// checks queued and checking; the WebAssembly runtime's request aborted for engine failed. In the
// test only, page.addInitScript wraps the Worker constructor; the product holds no test hook.
// Every request to another origin fails the test.
// Validates: 04:7.11.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";
import { loadContentIndex, textSource, type ContentIndex, type TextSources } from "./support/content-index.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const pageContent = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as {
  checkDirectory: string;
  candidates: { pick: string };
  paste: { label: string; check: string; checkJson: string; jsonSummary: string };
};
const demo = JSON.parse(readFileSync(join(repoRoot, "fixtures", "check-demo", "demo-synthetic.json"), "utf8")) as {
  listings: { id: string }[];
};
const IDS = demo.listings.map((l) => l.id);
const BUILD_FILES = ["build-info.json", "build-evidence.json", "replay-hashes.json"];

const ENGINE_TIMEOUT_MS = 120_000;
const CHECKS_TIMEOUT_MS = 180_000;
const UNCHECKED = /^(unchecked|checking)$/;

// Test only: hold worker messages of the types in `hold` until released, and keep a copy of
// every result and checkError message the page receives.
function wrapWorker(): void {
  const control = {
    hold: new Set<string>(),
    held: [] as (() => void)[],
    tapped: [] as unknown[],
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
  Object.defineProperty(window, "__copy", { value: control });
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
        if (kind === "result" || kind === "checkError" || kind === "failed") control.tapped.push(JSON.parse(JSON.stringify(data)));
        if (control.hold.has(kind)) control.held.push(() => listener.call(this, event));
        else listener.call(this, event);
      };
      super.addEventListener(type, wrapped, options);
    }
  } as typeof Worker;
}

type CopyWindow = { __copy: { hold: Set<string>; held: unknown[]; tapped: unknown[]; releaseOne(): boolean; releaseAll(): void } };

// Task 16.8 (04:6.11): the JSON text field sits in a closed details element under the form.
async function openJson(page: Page): Promise<void> {
  const details = page.locator("details.paste-json");
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await details.locator("summary").click();
}
async function openPage(browser: Browser, testInfo: TestInfo, opts: { abort?: string } = {}) {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context: BrowserContext = await browser.newContext({ baseURL });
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
    await route.continue();
  });
  const page = await context.newPage();
  await page.addInitScript(wrapWorker);
  return { context, page, offOrigin };
}

const hold = (page: Page, kinds: string[]) =>
  page.evaluate((k) => {
    for (const kind of k) (window as unknown as CopyWindow).__copy.hold.add(kind);
  }, kinds);
const releaseOne = (page: Page) => page.evaluate(() => (window as unknown as CopyWindow).__copy.releaseOne());
const releaseAll = (page: Page) => page.evaluate(() => (window as unknown as CopyWindow).__copy.releaseAll());
const heldCount = (page: Page) => page.evaluate(() => (window as unknown as CopyWindow).__copy.held.length);
const tapped = (page: Page) => page.evaluate(() => (window as unknown as CopyWindow).__copy.tapped.slice());

const pageState = (page: Page) => page.locator("[data-page-state]");
const demoCard = (page: Page, id: string) => page.locator(`[data-listing-id="${id}"]`);

// Every text a visitor can read now, whitespace collapsed, empty ones left out.
async function visitorTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const add = (s: string | null | undefined): void => {
      const t = (s ?? "").replace(/\s+/g, " ").trim();
      if (t !== "") out.push(t);
    };
    const shown = (el: Element): boolean => el.checkVisibility({ visibilityProperty: true });
    add(document.title);
    const skip = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const parent = n.parentElement;
      if (!parent || skip.has(parent.tagName) || !shown(parent)) continue;
      add(n.textContent);
    }
    const attrs = ["alt", "aria-label", "title", "placeholder", "aria-description", "aria-valuetext"];
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      if (!shown(el)) continue;
      for (const a of attrs) if (el.hasAttribute(a)) add(el.getAttribute(a));
    }
    for (const el of Array.from(document.querySelectorAll("[aria-live], [role=status], [role=alert]"))) add(el.textContent);
    for (const el of Array.from(document.querySelectorAll("textarea[readonly]"))) {
      for (const line of (el as HTMLTextAreaElement).value.split(/\r\n|\r|\n/)) add(line);
    }
    return out;
  });
}

const toggleView = (page: Page) => page.locator('[data-action="toggle-view"]');

async function sources(page: Page, context: BrowserContext): Promise<TextSources> {
  const messages = (await tapped(page)) as { type: string; result?: unknown; exitCode?: number | null; errorClass?: string | null; file?: string | null }[];
  const buildFiles: unknown[] = [];
  for (const name of BUILD_FILES) {
    const response = await context.request.get(`/${name}`);
    if (response.ok()) buildFiles.push(await response.json());
  }
  return {
    results: messages.filter((m) => m.type === "result").map((m) => m.result),
    checkErrors: messages.filter((m) => m.type === "checkError").map((m) => ({ exitCode: m.exitCode ?? null, errorClass: m.errorClass ?? null })),
    failedFiles: messages.filter((m) => m.type === "failed" && typeof m.file === "string").map((m) => m.file as string),
    buildFiles,
  };
}

// Collects the texts of the current state in both views and returns each text with no source.
async function unsourced(page: Page, context: BrowserContext, index: ContentIndex, state: string): Promise<string[]> {
  const bad: string[] = [];
  const toggle = toggleView(page);
  await expect(toggle).toHaveCount(1);
  for (let k = 0; k < 2; k++) {
    const view = (await toggle.getAttribute("aria-pressed")) === "true" ? "technical" : "simple";
    const texts = await visitorTexts(page);
    const from = await sources(page, context);
    for (const t of new Set(texts)) if (textSource(t, index, from) === null) bad.push(`${state} (${view}): ${JSON.stringify(t)}`);
    await toggle.click();
  }
  return bad;
}

// Opens every reason panel and presses every report control on the page.
async function openEverything(page: Page): Promise<void> {
  const closed = page.locator('[data-action="toggle-reasons"][aria-expanded="false"]');
  for (let n = await closed.count(); n > 0; n = await closed.count()) await closed.first().click();
  // Task 16.7: each report control opens its panel, then the panel's copy control is pressed.
  const reports = page.locator('[data-action="show-report"][aria-expanded="false"]');
  for (let n = await reports.count(); n > 0; n = await reports.count()) await reports.first().click();
  const copies = page.locator('[data-action="copy-report"]');
  for (let i = 0; i < (await copies.count()); i++) await copies.nth(i).click();
}

test.describe("every visitor text comes from content, a result or a build file (04:7.11)", () => {
  test.describe.configure({ timeout: 600_000 });

  test("every page state of 04:8.1, in the Simple and the Technical view", async ({ browser }, testInfo) => {
    const index = loadContentIndex(repoRoot);
    const bad: string[] = [];

    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    await hold(page, ["ready"]);
    await expect(pageState(page)).toHaveAttribute("data-page-state", "engine_loading");
    bad.push(...(await unsourced(page, context, index, "engine loading")));

    await page.getByRole("button", { name: pageContent.checkDirectory, exact: true }).click();
    await expect(pageState(page)).toHaveAttribute("data-page-state", "checks_queued");
    bad.push(...(await unsourced(page, context, index, "checks queued")));

    await hold(page, ["result"]);
    await expect.poll(() => heldCount(page), { timeout: ENGINE_TIMEOUT_MS, message: "the ready message" }).toBe(1);
    expect(await releaseOne(page)).toBe(true);
    await expect(pageState(page)).toHaveAttribute("data-page-state", "checking");
    bad.push(...(await unsourced(page, context, index, "checking")));

    await releaseAll(page);
    for (const id of IDS) await expect(demoCard(page, id)).not.toHaveAttribute("data-card-state", UNCHECKED, { timeout: CHECKS_TIMEOUT_MS });
    await expect(pageState(page)).toHaveAttribute("data-page-state", "verdicts");
    await openEverything(page);
    bad.push(...(await unsourced(page, context, index, "verdicts (ghost, tombstone, likely ghost, records match, unknown with candidates)")));

    const ambiguous = demoCard(page, "unknown-two-candidates");
    await ambiguous.getByRole("button", { name: pageContent.candidates.pick }).first().click();
    await expect(ambiguous).toHaveAttribute("data-picked-npi", /^3[0-9]{9}$/, { timeout: CHECKS_TIMEOUT_MS });
    await openEverything(page);
    bad.push(...(await unsourced(page, context, index, "unknown for an unrecorded request")));

    await openJson(page);

    const field = page.getByLabel(pageContent.paste.label, { exact: true });
    const checkThis = page.getByRole("button", { name: pageContent.paste.checkJson, exact: true });
    await field.fill("{");
    await checkThis.click();
    await expect(page.locator('[data-paste-state="invalid"]')).toHaveCount(1);
    bad.push(...(await unsourced(page, context, index, "invalid paste")));
    await field.fill('{"name": "Riley Synthetic", "npi": "2000000000"}');
    await checkThis.click();
    await expect(page.locator('[data-paste-state="refused"]')).toHaveCount(1);
    bad.push(...(await unsourced(page, context, index, "paste refused")));
    expect(offOrigin).toEqual([]);
    await context.close();

    const second = await openPage(browser, testInfo);
    await second.page.goto("/");
    await wantEngine(second.page);
    await expect(pageState(second.page)).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
    bad.push(...(await unsourced(second.page, second.context, index, "not checked")));
    expect(second.offOrigin).toEqual([]);
    await second.context.close();

    const third = await openPage(browser, testInfo, { abort: "/pyodide/pyodide.asm.wasm" });
    await third.page.goto("/");
    await wantEngine(third.page);
    await expect(pageState(third.page)).toHaveAttribute("data-page-state", "engine_failed", { timeout: ENGINE_TIMEOUT_MS });
    bad.push(...(await unsourced(third.page, third.context, index, "engine failed")));
    expect(third.offOrigin).toEqual([]);
    await third.context.close();

    expect(bad, "visitor texts with no source of 04:7.11").toEqual([]);
  });
});
