// The Info_Buttons and the "New here?" strip on the built page (spec 04 task 15.1, design revision
// 11). Validates: 04:21.1, 04:21.2, 04:21.3, 04:21.5, 04:21.6, 04:21.9, 04:9.8, 04:22.1, 04:22.2,
// 04:22.3, 04:22.4, 04:22.5, 04:22.6.
//
// Every place of the design's "Info button places" tables holds exactly one Info_Button once the
// six demo checks are done, every reason panel is open and the Build_Panel has loaded; each popover
// opens below its button, overlaps neither the button nor the node the button follows, and keeps
// 8 px inside the viewport at 320, 390, 768 and 1440 px. The strip moves nothing when it closes or
// opens and stays closed after a reload in the same browser session. Every request to another
// origin fails the test.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";
import { BUILD_INFO_IDS } from "../scripts/content.mjs";
import { DOT_PLACES, LABEL_DOT_IDS, LABEL_PLACE } from "../src/ui/dot-places.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8")) as T;
const page04 = readJson<{ checkDirectory: string }>("content", "haunted-directory", "page.json");
const glossary = readJson<{ button: string; entries: { id: string; term: string; tip: string }[] }>("content", "glossary.json");
const stitched = readJson<{ items: { kind: string }[] }>("content", "haunted-directory", "stitched.json");
const firstScreen = readJson<{ newcomer: { heading: string; steps: string[]; close: string; show: string } }>("content", "haunted-directory", "first-screen.json");
const demo = readJson<{ listings: { id: string }[] }>("fixtures", "check-demo", "demo-synthetic.json");
const IDS = demo.listings.map((l) => l.id);
const ENGINE_TIMEOUT_MS = 120_000;
const CHECKS_TIMEOUT_MS = 180_000;
const term = (id: string) => glossary.entries.find((e) => e.id === id)?.term ?? `<no entry ${id}>`;
const WIDTHS = [320, 390, 768, 1440];

async function openPage(browser: Browser, testInfo: TestInfo, viewport = { width: 1440, height: 900 }) {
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
  const page = await context.newPage();
  return { context, page, offOrigin };
}

async function checkEverything(page: Page): Promise<void> {
  await page.goto("/");
  await wantEngine(page);
  await expect(page.locator("[data-page-state]")).toHaveAttribute("data-page-state", "not_checked", { timeout: ENGINE_TIMEOUT_MS });
  await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
  for (const id of IDS) await expect(page.locator(`.card[data-listing-id="${id}"]`)).not.toHaveAttribute("data-card-state", /^(unchecked|checking)$/, { timeout: CHECKS_TIMEOUT_MS });
  await expect(page.locator('[data-field="payoff"]')).toBeVisible();
  await expect(page.locator('[data-section="build-panel"]')).toBeVisible();
  const closed = page.locator('[data-action="toggle-reasons"][aria-expanded="false"]');
  for (let n = await closed.count(); n > 0; n = await closed.count()) await closed.first().click();
  // Spec 09 (09:5.1): the record hashes sit behind their own disclosure; open every one.
  await page.evaluate(() => { for (const d of document.querySelectorAll("details.hashes")) (d as HTMLDetailsElement).open = true; });
}

test.describe.configure({ timeout: ENGINE_TIMEOUT_MS + CHECKS_TIMEOUT_MS + 120_000 });

test("every place holds exactly one Info_Button named About {term} (04:21.1, 04:21.2, 04:9.8)", async ({ browser }, testInfo) => {
  const { context, page, offOrigin } = await openPage(browser, testInfo);
  await checkEverything(page);
  const found = await page.evaluate(({ places, labelPlace, labelIds }) => {
    const problems: string[] = [];
    const dotAfter = (el: Element, at: "after" | "inside") => {
      const wrap = at === "after" ? el.nextElementSibling : el.lastElementChild;
      return wrap?.classList.contains("infodot-wrap") ? wrap.querySelector("button")?.getAttribute("data-infodot") ?? null : null;
    };
    let total = 0;
    for (const p of places) {
      const scopes = p.first ? Array.from(document.querySelectorAll(p.first)) : [document];
      const els = scopes.flatMap((s) => (p.first ? [s.querySelector(p.selector)].filter((e): e is Element => e !== null) : Array.from(s.querySelectorAll(p.selector))));
      if (els.length === 0) problems.push(`no element for ${p.id} (${p.selector})`);
      // Spec 09 (09:5.5): a place marked once holds its button on its first element only.
      els.forEach((el, i) => {
        total += 1;
        const want = p.once && i > 0 ? null : p.id;
        if (dotAfter(el, p.at) !== want) problems.push(`${p.id}: ${p.selector} has ${dotAfter(el, p.at)}`);
      });
    }
    const seenLabels = new Set<string>();
    for (const strong of Array.from(document.querySelectorAll(labelPlace))) {
      const code = strong.parentElement?.querySelector(".label-code")?.textContent ?? "";
      total += 1;
      // 09:5.5: each label is explained on its first card only.
      const want = seenLabels.has(code) ? null : labelIds[code] ?? null;
      seenLabels.add(code);
      if (dotAfter(strong, "after") !== want) problems.push(`label ${code}: ${dotAfter(strong, "after")}`);
    }
    const names = Array.from(document.querySelectorAll("button[data-infodot]")).map((b) => [b.getAttribute("data-infodot"), b.getAttribute("aria-label"), b.hasAttribute("title")] as const);
    return { problems, total, names };
  }, { places: DOT_PLACES, labelPlace: LABEL_PLACE, labelIds: LABEL_DOT_IDS });
  expect(found.problems).toEqual([]);
  for (const [id, name, title] of found.names) {
    expect(name, `button ${id}`).toBe(glossary.button.replace("{term}", term(id!)));
    expect(title, `button ${id} has no title`).toBe(false);
  }
  // The build-time places: the first screen terms, the citation, the action, the stitched heading
  // and one per synthetic badge.
  for (const id of BUILD_INFO_IDS) {
    const want = id === "synthetic-stand-in" ? stitched.items.filter((i) => i.kind === "synthetic").length : 1;
    await expect(page.locator(`button[data-infodot="${id}"]`), `build-time ${id}`).toHaveCount(want);
  }
  await expect(page.locator('[data-section="first-screen"] button[data-infodot="check-directory"]')).toHaveCount(1);
  expect(offOrigin).toEqual([]);
  await context.close();
});

test("each popover opens on focus with its tip, below its button, over neither the button nor the node it follows, inside the viewport, and closes on Escape (04:21.3, 04:21.5, 04:21.6, 04:21.9)", async ({ browser }, testInfo) => {
  const { context, page, offOrigin } = await openPage(browser, testInfo);
  await checkEverything(page);
  const tips = Object.fromEntries(glossary.entries.map((e) => [e.id, e.tip]));
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const problems = await page.evaluate(({ tips, width }) => {
      const out: string[] = [];
      const overlap = (a: DOMRect, b: DOMRect) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>("button[data-infodot]"))) {
        if (button.getClientRects().length === 0) continue;
        const id = button.getAttribute("data-infodot")!;
        button.scrollIntoView({ block: "center" });
        button.focus();
        const tip = document.getElementById(button.getAttribute("aria-controls") ?? "");
        const where = `${id} at ${width} px`;
        if (!tip || tip.hidden) { out.push(`${where}: closed after focus`); continue; }
        if (button.getAttribute("aria-expanded") !== "true") out.push(`${where}: aria-expanded`);
        if (tip.textContent !== tips[id]) out.push(`${where}: text "${tip.textContent}"`);
        const t = tip.getBoundingClientRect();
        const b = button.getBoundingClientRect();
        if (b.width < 43.5 || b.height < 43.5) out.push(`${where}: button ${b.width}x${b.height}`);
        if (overlap(t, b)) out.push(`${where}: over its button`);
        if (t.top < b.top + b.height / 2) out.push(`${where}: not below the button`);
        const before = button.parentElement!.previousSibling;
        if (before) {
          const range = document.createRange();
          range.selectNode(before);
          for (const r of Array.from(range.getClientRects())) if (r.width > 0 && overlap(t, r)) { out.push(`${where}: over the node it follows`); break; }
        }
        if (t.left < 7.5 || t.right > window.innerWidth - 7.5) out.push(`${where}: outside the viewport (${Math.round(t.left)} to ${Math.round(t.right)})`);
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        if (!tip.hidden || tip.textContent !== "") out.push(`${where}: open after Escape`);
        if (document.activeElement !== button) out.push(`${where}: Escape moved focus`);
      }
      return out;
    }, { tips, width });
    expect(problems).toEqual([]);
  }
  expect(offOrigin).toEqual([]);
  await context.close();
});

test("a tap opens a popover, a second tap closes it, and a tap outside closes it (04:21.3, 04:21.4)", async ({ browser }, testInfo) => {
  const { context, page, offOrigin } = await openPage(browser, testInfo, { width: 390, height: 844 });
  await page.goto("/");
  const button = page.locator('button[data-infodot="npi"]');
  const tip = page.locator(`[id="${await button.getAttribute("aria-controls")}"]`);
  await button.click();
  await expect(tip).toBeVisible();
  await expect(tip).toHaveText(glossary.entries.find((e) => e.id === "npi")!.tip);
  await button.click();
  await expect(tip).toBeHidden();
  await button.click();
  await expect(tip).toBeVisible();
  await page.locator("h1").click();
  await expect(tip).toBeHidden();
  await button.hover();
  await expect(tip).toBeVisible({ timeout: 2_000 });
  expect(offOrigin).toEqual([]);
  await context.close();
});

for (const width of WIDTHS) {
  test(`the New here strip: three steps under the button, closing and opening move nothing, and it stays closed for the session (04:22.1 to 04:22.6) at ${width} px`, async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo, { width, height: 900 });
    await page.goto("/");
    // The later part (task 16.12) fills its sections after first paint; measure once it has.
    await expect(page.locator('[data-section="build-panel"]')).toBeAttached();
    await expect(page.locator('[data-section="stitched"] [data-stitched-item]')).toHaveCount(4);
    await wantEngine(page);
    await expect(page.locator("[data-page-state]")).not.toHaveAttribute("data-page-state", "engine_loading", { timeout: 120_000 });
    const strip = page.locator('[data-section="first-screen"] [data-newcomer]');
    await expect(strip.locator("h2")).toHaveText(firstScreen.newcomer.heading);
    await expect(strip.locator("ol > li")).toHaveText(firstScreen.newcomer.steps);
    for (const step of await strip.locator("ol > li").all()) await expect(step).toBeVisible();
    // Spec 09 (09:5.3): directly under the button.
    const action = page.locator('[data-section="first-screen"] .action-row');
    expect(await action.evaluate((row) => row.nextElementSibling?.hasAttribute("data-newcomer") ?? false)).toBe(true);
    const close = strip.getByRole("button", { name: firstScreen.newcomer.close, exact: true });
    const show = strip.getByRole("button", { name: firstScreen.newcomer.show, exact: true });
    await expect(close).toBeVisible();
    await expect(show).toBeHidden();
    for (const b of [close]) await expect(b).not.toHaveClass(/primary/);
    await expect(page.locator(".primary")).toHaveCount(1);

    const boxes = () => page.evaluate(() => Array.from(document.querySelectorAll("main *:not([data-newcomer] *)"))
      .filter((e) => e.getClientRects().length > 0 && !e.closest("[data-newcomer]"))
      .map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName}.${e.className} ${Math.round(r.left + scrollX)},${Math.round(r.top + scrollY)} ${Math.round(r.width)}x${Math.round(r.height)}`; }));
    await page.evaluate(() => {
      (window as unknown as { __shifts: number[] }).__shifts = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) (window as unknown as { __shifts: number[] }).__shifts.push((e as unknown as { value: number }).value);
      }).observe({ type: "layout-shift", buffered: false });
    });
    // Task 16.3: the strip sits after the citation, below the first viewport on a phone; it is
    // scrolled into view first, so the click on it scrolls nothing and its box compares as is.
    await strip.scrollIntoViewIfNeeded();
    const stripBox = await strip.boundingBox();
    const before = await boxes();
    await close.click();
    await expect(show).toBeVisible();
    await expect(show).toBeFocused();
    for (const step of await strip.locator("ol > li").all()) await expect(step).toBeHidden();
    expect(await boxes(), "nothing moves when the strip closes").toEqual(before);
    expect(await strip.boundingBox()).toEqual(stripBox);
    await show.click();
    await expect(close).toBeFocused();
    expect(await boxes(), "nothing moves when the strip opens").toEqual(before);
    await close.click();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => (window as unknown as { __shifts: number[] }).__shifts), "no layout shift").toEqual([]);

    await page.reload();
    await expect(page.locator('[data-newcomer]')).toHaveAttribute("data-closed", "");
    await expect(page.locator('[data-action="newcomer-show"]')).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("unghost-newcomer"))).toBe("closed");
    expect(offOrigin).toEqual([]);
    await context.close();
  });
}
