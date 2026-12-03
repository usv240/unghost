// No storage, no URL change, no third-party request and nothing on the console, on the built
// page through the real check engine (spec 04 task 3.3).
// Validates: 04:12.4, 04:12.8, 04:12.9, 04:15.6, 04:15.7.
// One run: page load, "Check the directory" (the six demo checks) and one pasted check. In the
// test only, page.addInitScript wraps the Storage, cookie, Cache API, IndexedDB, History and
// sendBeacon functions of the page to record each write, and wraps the Worker constructor to copy
// each result message; the product holds no test hook. After the run the test also reads the
// browser's own storage (cookies, localStorage, sessionStorage, IndexedDB databases, Cache API
// keys), which covers the worker and the Pyodide file system, where no init script runs.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { PREF_KEYS, THEMES, VIEWS } from "../src/state/prefs.ts";
import { NEWCOMER_KEY } from "../src/state/newcomer.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const distDir = fileURLToPath(new URL("../dist/", import.meta.url));
const fixtures = fileURLToPath(new URL("../test/fixtures/", import.meta.url));
const pageContent = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as {
  h1: string;
  checkDirectory: string;
  paste: { label: string; check: string; checkJson: string; jsonSummary: string };
};
const demo = JSON.parse(readFileSync(join(repoRoot, "fixtures", "check-demo", "demo-synthetic.json"), "utf8")) as {
  listings: { id: string; listing: string }[];
};
const IDS = demo.listings.map((l) => l.id);
const listingText = readFileSync(join(fixtures, "pasted-unrecorded-npi-listing-synthetic.json"), "utf8");
const ALLOWED: Readonly<Record<string, readonly string[]>> = { [PREF_KEYS.theme]: THEMES, [PREF_KEYS.view]: VIEWS };
const CHECKS_TIMEOUT_MS = 180_000;

// Every file of the build, as a URL path ("/" is index.html).
function builtPaths(): Set<string> {
  const out = new Set<string>(["/"]);
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out.add("/" + relative(distDir, p).split(sep).join("/"));
    }
  };
  walk(distDir);
  return out;
}

// Listing and result values that must never reach the console: every string value of the six
// demo listings and of the pasted listing, and of each result its check_id, NPI, every reason
// detail and every evidence hash. Values shorter than 5 characters (a state code) are left out,
// since they could match ordinary words.
function listingValues(): string[] {
  const listings = demo.listings.map((l) => JSON.parse(readFileSync(join(repoRoot, l.listing), "utf8")) as Record<string, unknown>);
  listings.push(JSON.parse(listingText) as Record<string, unknown>);
  return listings.flatMap((l) => Object.values(l)).filter((v): v is string => typeof v === "string" && v.trim().length >= 5);
}
interface TappedResult {
  id: string;
  result: { check_id: string; npi: string | null; reasons: { detail: string; source_record_ref: { sha256: string }[] }[] };
}
function resultValues(tapped: TappedResult[]): string[] {
  return tapped.flatMap(({ result }) => [
    result.check_id,
    ...(result.npi ? [result.npi] : []),
    ...result.reasons.flatMap((r) => [r.detail, ...r.source_record_ref.map((ref) => ref.sha256)]),
  ]);
}

// Test only: record every write to storage, cookies, the Cache API, IndexedDB and history, every
// beacon, and copy every result message of any Worker.
function instrument(): void {
  const log: { api: string; args: string }[] = [];
  const tapped: string[] = [];
  Object.defineProperty(window, "__privacy", { value: { log, tapped, startUrl: location.href, startLength: history.length } });
  const rec = (api: string, args: unknown[]): void => {
    let text: string;
    try {
      text = JSON.stringify(args);
    } catch {
      text = String(args);
    }
    log.push({ api, args: text });
  };
  const wrap = (proto: object | undefined, name: string, api: string): void => {
    if (!proto) return;
    const original = (proto as Record<string, unknown>)[name];
    if (typeof original !== "function") return;
    (proto as Record<string, unknown>)[name] = function (this: unknown, ...args: unknown[]) {
      const area = this === window.localStorage ? "localStorage" : this === window.sessionStorage ? "sessionStorage" : api;
      rec(api.startsWith("Storage") ? `${area}.${name}` : `${api}.${name}`, args);
      return (original as (...a: unknown[]) => unknown).apply(this, args);
    };
  };
  for (const name of ["setItem", "removeItem", "clear"]) wrap(Storage.prototype, name, "Storage");
  if (typeof CacheStorage !== "undefined") for (const name of ["open", "delete"]) wrap(CacheStorage.prototype, name, "caches");
  if (typeof Cache !== "undefined") for (const name of ["put", "add", "addAll", "delete"]) wrap(Cache.prototype, name, "Cache");
  for (const name of ["open", "deleteDatabase"]) wrap(IDBFactory.prototype, name, "indexedDB");
  for (const name of ["pushState", "replaceState"]) wrap(History.prototype, name, "history");
  wrap(Navigator.prototype, "sendBeacon", "navigator");
  const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
  if (cookie?.set && cookie.get) {
    const { get, set } = cookie;
    Object.defineProperty(Document.prototype, "cookie", {
      configurable: true,
      get() {
        return get.call(this);
      },
      set(value: string) {
        rec("document.cookie", [value]);
        set.call(this, value);
      },
    });
  }
  window.addEventListener("hashchange", () => rec("hashchange", [location.href]));
  window.addEventListener("popstate", () => rec("popstate", [location.href]));
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      this.addEventListener("message", (event: MessageEvent) => {
        const data = event.data as { type?: unknown } | null;
        if (data && data.type === "result") tapped.push(JSON.stringify(data));
      });
    }
  } as typeof Worker;
}

type PrivacyWindow = { __privacy: { log: { api: string; args: string }[]; tapped: string[]; startUrl: string; startLength: number } };

// Task 16.8 (04:6.11): the JSON text field sits in a closed details element under the form.
async function openJson(page: Page): Promise<void> {
  const details = page.locator("details.paste-json");
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await details.locator("summary").click();
}
test("page load, the six demo checks and one pasted check store nothing but the two choices, keep the URL, ask only own-origin GETs and log no listing or result (04:12.4, 04:12.8, 04:12.9, 04:15.6, 04:15.7)", async ({ browser }, testInfo) => {
  test.setTimeout(300_000);
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context = await browser.newContext({ baseURL });
  const requests: { method: string; url: string }[] = [];
  const offOrigin: string[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    requests.push({ method: request.method(), url: request.url() });
    if (new URL(request.url()).origin !== origin) {
      offOrigin.push(request.url());
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  const consoleText: string[] = [];
  page.on("console", (m) => consoleText.push(m.text()));
  page.on("pageerror", (e) => consoleText.push(String(e)));
  const navigations: string[] = [];
  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) navigations.push(f.url());
  });
  await page.addInitScript(instrument);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: pageContent.h1 })).toBeVisible();
  const startUrl = page.url();
  await page.getByRole("button", { name: pageContent.checkDirectory, exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as PrivacyWindow).__privacy.tapped.length), { timeout: CHECKS_TIMEOUT_MS, message: "six result messages" })
    .toBeGreaterThanOrEqual(IDS.length);
  await openJson(page);
  await page.getByLabel(pageContent.paste.label, { exact: true }).fill(listingText);
  await page.getByRole("button", { name: pageContent.paste.checkJson, exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as PrivacyWindow).__privacy.tapped.length), { timeout: CHECKS_TIMEOUT_MS, message: "the pasted result message" })
    .toBeGreaterThanOrEqual(IDS.length + 1);
  await expect(page.locator('[data-listing-id="pasted"]')).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
  // 04:15.6 (revision 8): close the "New here?" strip and open it again, then close it and leave it
  // closed, so its one session value is written, removed and written again.
  for (const action of ["newcomer-close", "newcomer-show", "newcomer-close"]) await page.locator(`[data-action="${action}"]`).click();

  const recorded = await page.evaluate(() => (window as unknown as PrivacyWindow).__privacy);
  const tapped = recorded.tapped.map((t) => JSON.parse(t) as TappedResult);
  expect(tapped.map((t) => t.id).slice(0, IDS.length)).toEqual(IDS);

  // 04:15.6, 04:12.3, 04:12.6: no write but a choice, with an allowed value, and the strip's one
  // session value (revision 8): written as "closed" and removed, nothing else.
  const sessionWrites = recorded.log.filter((e) => e.api.startsWith("sessionStorage."));
  expect(sessionWrites.map((e) => [e.api, JSON.parse(e.args)])).toEqual([
    ["sessionStorage.setItem", [NEWCOMER_KEY, "closed"]],
    ["sessionStorage.removeItem", [NEWCOMER_KEY]],
    ["sessionStorage.setItem", [NEWCOMER_KEY, "closed"]],
  ]);
  for (const entry of recorded.log.filter((e) => !e.api.startsWith("sessionStorage."))) {
    expect(entry.api, `write ${entry.api} ${entry.args}`).toBe("localStorage.setItem");
    const [key, value] = JSON.parse(entry.args) as [string, string];
    expect(Object.keys(ALLOWED)).toContain(key);
    expect(ALLOWED[key]).toContain(value);
  }
  const stored = await page.evaluate(async () => ({
    local: Object.keys(localStorage),
    session: sessionStorage.length,
    cookie: document.cookie,
    databases: "databases" in indexedDB ? (await indexedDB.databases()).map((d) => d.name ?? "") : [],
    caches: typeof caches === "undefined" ? [] : await caches.keys(),
  }));
  for (const key of stored.local) expect(Object.keys(ALLOWED)).toContain(key);
  expect(stored.session, "only the strip's value").toBe(1);
  expect(stored.cookie).toBe("");
  expect(stored.databases, "IndexedDB databases, including any Pyodide file system").toEqual([]);
  expect(stored.caches, "Cache API caches").toEqual([]);
  expect(await context.cookies()).toEqual([]);
  const state = await context.storageState();
  for (const o of state.origins) for (const item of o.localStorage) expect(Object.keys(ALLOWED)).toContain(item.name);

  // 04:12.5, 04:15.6: the URL and history never changed.
  expect(page.url()).toBe(startUrl);
  expect(page.url()).toBe(recorded.startUrl);
  expect(await page.evaluate(() => history.length)).toBe(recorded.startLength);
  expect(navigations.filter((u) => u !== "about:blank")).toEqual([startUrl]);

  // 04:12.4, 04:12.9, 04:15.7: only GET requests for the page's own built files.
  expect(offOrigin).toEqual([]);
  const files = builtPaths();
  for (const r of requests) {
    const url = new URL(r.url);
    expect(url.origin, r.url).toBe(origin);
    expect(r.method, r.url).toBe("GET");
    expect(url.search, r.url).toBe("");
    expect(files.has(decodeURIComponent(url.pathname)), `${url.pathname} is a built file`).toBe(true);
  }

  // 04:12.8: nothing about a listing or a result on the console.
  const forbidden = [...listingValues(), ...resultValues(tapped)];
  for (const line of consoleText) {
    for (const value of forbidden) expect(line.includes(value), `console line holds a listing or result value: ${value}`).toBe(false);
  }
  await context.close();
});
