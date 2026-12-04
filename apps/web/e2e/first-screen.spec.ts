// The first screen and the stitched strip on the built page at 390, 768 and 1440 px (spec 04
// task 5.4). Validates: 04:9.1 to 04:9.6, 04:9.8, 04:9.9, 04:11.1 to 04:11.4.
// Words come from content/ through e2e/support/first-screen-words.ts, which fails naming the
// file; the Pyodide version and the unghost commit from apps/web/dist/build-info.json. The DOM
// contract is the one in test/first-screen.test.ts. Every request to another origin fails the
// test.
import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type TestInfo } from "@playwright/test";
import { wantEngine } from "./support/want-engine.ts";
import {
  INFODOT_IDS,
  STITCHED_ITEMS,
  buildInfo,
  collapse,
  fill,
  firstScreenWords,
  glossaryEntry,
  openingLineQuote,
  readJson,
  senateSourceUrl,
  stitchedWords,
} from "./support/first-screen-words.ts";

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];
const ENGINE_TIMEOUT_MS = 120_000;
const CHECKS_TIMEOUT_MS = 180_000;
const UNCHECKED = /^(unchecked|checking)$/;
const demo = readJson("fixtures/check-demo/demo-synthetic.json") as { listings: { id: string }[] };
const IDS = demo.listings.map((l) => l.id);

async function openPage(browser: Browser, testInfo: TestInfo, viewport: { width: number; height: number }, abort?: string) {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context: BrowserContext = await browser.newContext({ baseURL, viewport });
  const offOrigin: string[] = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      offOrigin.push(url.href);
      await route.abort();
      return;
    }
    if (abort && url.pathname.endsWith(abort)) {
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  return { context, page, offOrigin };
}

const firstScreen = (page: Page) => page.locator('[data-section="first-screen"]');
const strip = (page: Page) => page.locator('[data-section="stitched"]');
const pageState = (page: Page) => page.locator("[data-page-state]");

// Every text a visitor can read now: visible text, text alternatives, accessible names, title.
async function readable(page: Page): Promise<string> {
  return page.evaluate(() => {
    const parts = [document.title, document.body.innerText];
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      for (const a of ["alt", "aria-label", "title", "placeholder", "aria-description"]) if (el.hasAttribute(a)) parts.push(el.getAttribute(a) ?? "");
    }
    return parts.join(" ");
  });
}

async function expectNoOpeningLine(page: Page, state: string): Promise<void> {
  const line = openingLineQuote().toLowerCase();
  expect(collapse(await readable(page)).toLowerCase(), `${state}: the opening line is shown`).not.toContain(line);
}

// The text of one element with InfoDots and their tooltips left out, whitespace collapsed.
async function wordsOf(locator: Locator): Promise<string> {
  await expect(locator).toHaveCount(1);
  return collapse(
    await locator.evaluate((el) => {
      const clone = el.cloneNode(true) as Element;
      for (const x of Array.from(clone.querySelectorAll('[data-infodot], [role="tooltip"]'))) x.remove();
      return clone.textContent ?? "";
    }),
  );
}

// The top of an element is inside the viewport as it is now.
async function inView(page: Page, selector: string): Promise<boolean> {
  return page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.top >= 0 && r.top < window.innerHeight;
  }, selector);
}

for (const viewport of VIEWPORTS) {
  test.describe(`at ${viewport.width} px`, () => {
    test.describe.configure({ timeout: 300_000 });

    test(`the first screen: one h1 in two lines, the statement, the synthetic sentence, two numbers and the citation (04:9.1 to 04:9.5) at ${viewport.width} px`, async ({ browser }, testInfo) => {
      const words = firstScreenWords();
      const { context, page, offOrigin } = await openPage(browser, testInfo, viewport);
      await page.goto("/");
      const screen = firstScreen(page);
      await expect(screen).toHaveCount(1);
      await expect(page.locator("h1")).toHaveCount(1);
      const h1 = screen.locator("h1");
      expect(await wordsOf(h1)).toBe(words.h1);
      expect([...words.h1].length).toBeLessThanOrEqual(32);
      // The headline fits in two lines (design-system.md, "Type").
      const lines = await h1.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top))).size;
      });
      expect(lines, "h1 lines").toBeLessThanOrEqual(2);

      expect(await wordsOf(screen.locator('[data-field="statement"]'))).toBe(words.statement.join(" "));
      expect(await wordsOf(screen.locator('[data-field="synthetic"]'))).toBe(words.synthetic);
      const numbers = screen.locator("[data-number]");
      await expect(numbers).toHaveCount(2);
      // Spec 09 (09:2.3): the people it reaches, then the field study's count, filled at build time.
      expect(await wordsOf(numbers.nth(0).locator('[data-field="number-value"]'))).toBe(words.numbers[0]!.value);
      expect(await wordsOf(numbers.nth(0).locator('[data-field="number-meaning"]'))).toBe(words.numbers[0]!.meaning);
      expect(await wordsOf(numbers.nth(1).locator('[data-field="number-value"]'))).toMatch(/^[0-9]+ of [0-9]+$/);
      expect(await wordsOf(screen.locator('[data-field="citation"]'))).toContain(words.citation);
      const link = screen.locator('a[data-field="citation-link"]');
      await expect(link).toHaveAttribute("href", senateSourceUrl());
      expect(await wordsOf(link)).toBe(words.citationLink);
      for (const el of [h1, screen.locator('[data-field="statement"]'), screen.locator('[data-field="synthetic"]'), numbers.first(), link]) await expect(el).toBeVisible();

      // What the page does and its one action are on screen before any scroll.
      expect(await inView(page, '[data-section="first-screen"] h1'), "h1 in the first viewport").toBe(true);
      // Spec 09 (09:2.1): the lead figure opens the first viewport; the statement follows the action.
      expect(await inView(page, '[data-section="first-screen"] [data-field="lead-value"]'), "lead figure in the first viewport").toBe(true);
      expect(await inView(page, '[data-section="first-screen"] [data-action="check-directory"]'), "Check the directory in the first viewport").toBe(true);
      expect(offOrigin).toEqual([]);
      await context.close();
    });

    // Task 16.3 (04:9.1, 04:9.2, 04:9.11, 04:9.12, requirements revision 9).
    test(`the personal line, the lead figure and Check the directory are in the first viewport, with New here? under the button (04:9.11, 09:2.2, 09:5.3, 09:8.1, 09:8.2) at ${viewport.width} px`, async ({ browser }, testInfo) => {
      const words = firstScreenWords();
      const { context, page, offOrigin } = await openPage(browser, testInfo, viewport);
      await page.goto("/");
      const screen = firstScreen(page);
      await expect(screen.locator('[data-field="story-open"]')).toBeVisible();
      expect(await wordsOf(screen.locator('[data-field="story-open"]'))).toBe(words.story.open);
      const calls = screen.locator('[data-field="story-calls"] > li');
      await expect(calls).toHaveCount(3);
      for (let i = 0; i < 3; i++) expect(await wordsOf(calls.nth(i))).toBe(words.story.calls[i]!);
      expect(await wordsOf(screen.locator('[data-field="story-close"]'))).toBe(words.story.close);
      expect(await wordsOf(screen.locator('[data-field="answer-lead"]'))).toBe(words.answerLead);
      // Spec 09 revision 3 (09:8.1, 09:8.2): the personal line, the figure, the h1 and the button in view.
      expect(await wordsOf(screen.locator('[data-field="personal"]'))).toBe(words.personal);
      for (const sel of ['[data-field="personal"]', '[data-field="lead-value"]', "h1", '[data-action="check-directory"]']) {
        expect(await inView(page, `[data-section="first-screen"] ${sel}`), `${sel} in the first viewport`).toBe(true);
      }
      const button = await screen.locator('[data-action="check-directory"]').boundingBox();
      expect(button!.y + button!.height, "the whole button inside the first viewport").toBeLessThanOrEqual(viewport.height);
      // Spec 09 (09:5.3): directly under the button, the New here? steps.
      const under = await screen.locator(".action-row").evaluate((row) => row.nextElementSibling?.hasAttribute("data-newcomer") ?? false);
      expect(under).toBe(true);
      expect(await wordsOf(screen.locator('[data-field="privacy"]'))).toBe(words.privacy);
      expect(offOrigin).toEqual([]);
      await context.close();
    });

    test(`each landing term's Info_Button opens its glossary tip on focus and closes on Escape (04:9.8, 04:21.6) at ${viewport.width} px`, async ({ browser }, testInfo) => {
      const { context, page, offOrigin } = await openPage(browser, testInfo, viewport);
      await page.goto("/");
      await expect(firstScreen(page)).toHaveCount(1);
      for (const id of INFODOT_IDS) {
        const entry = glossaryEntry(id);
        const dot = page.locator(`[data-infodot="${id}"]`).first();
        await expect(firstScreen(page).locator(`[data-infodot="${id}"]`).first()).toBeVisible();
        const tipId = await dot.getAttribute("aria-describedby");
        expect(tipId, `Info_Button ${id} has aria-describedby`).toBeTruthy();
        expect(await dot.getAttribute("aria-controls")).toBe(tipId);
        const tip = page.locator(`[id="${tipId}"]`);
        await expect(dot).toHaveAttribute("aria-expanded", "false");
        await dot.focus();
        await expect(tip).toBeVisible({ timeout: 2_000 });
        await expect(dot).toHaveAttribute("aria-expanded", "true");
        await expect(tip).toHaveText(entry.tip);
        await page.keyboard.press("Escape");
        await expect(tip).toBeHidden({ timeout: 2_000 });
        await expect(tip).toHaveText("");
      }
      expect(offOrigin).toEqual([]);
      await context.close();
    });

    test(`Check the directory starts the six checks and moves focus and the view to the cards, with no opening line in any state (04:9.6, 04:9.9) at ${viewport.width} px`, async ({ browser }, testInfo) => {
      const words = firstScreenWords();
      const { context, page, offOrigin } = await openPage(browser, testInfo, viewport);
      await page.goto("/");
      await expect(firstScreen(page)).toHaveCount(1);
      await expectNoOpeningLine(page, "first load");
      const buttons = firstScreen(page).locator("button:not([data-infodot]):not([data-newcomer] button)");
      await expect(buttons).toHaveCount(1);
      await expect(buttons).toHaveText(words.checkDirectory);
      await expect(page.locator('[data-action="check-directory"]')).toHaveCount(1);

      await page.getByRole("button", { name: words.checkDirectory, exact: true }).click();
      await expect(pageState(page)).toHaveAttribute("data-page-state", /^(checks_queued|checking|verdicts)$/);
      await expectNoOpeningLine(page, "after Check the directory");
      // Focus is inside the section that holds the cards, and that section's heading is in view.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const cards = document.querySelector("[data-listing-id]")?.closest("section");
              const active = document.activeElement;
              return !!cards && !!active && (cards === active || cards.contains(active));
            }),
          { message: "focus is in the cards section" },
        )
        .toBe(true);
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const heading = document.querySelector("[data-listing-id]")?.closest("section")?.querySelector("h2");
              if (!heading) return false;
              const r = heading.getBoundingClientRect();
              return r.height > 0 && r.top >= 0 && r.top < window.innerHeight;
            }),
          { message: "the cards heading is in view" },
        )
        .toBe(true);

      for (const id of IDS) {
        await expect(page.locator(`[data-listing-id="${id}"]`)).not.toHaveAttribute("data-card-state", UNCHECKED, { timeout: CHECKS_TIMEOUT_MS });
      }
      await expect(pageState(page)).toHaveAttribute("data-page-state", "verdicts");
      await expectNoOpeningLine(page, "verdicts");
      expect(offOrigin).toEqual([]);
      await context.close();
    });

    test(`the stitched strip: four items, real or synthetic, the Pyodide version and unghost commit, the NUCC sentence (04:11.1 to 04:11.4) at ${viewport.width} px`, async ({ browser }, testInfo) => {
      const words = stitchedWords();
      const info = buildInfo();
      const { context, page, offOrigin } = await openPage(browser, testInfo, viewport);
      await page.goto("/");
      const section = strip(page);
      await expect(section).toHaveCount(1);
      await section.scrollIntoViewIfNeeded();
      await expect(section.locator("h2")).toHaveText(words.heading);
      const items = section.locator("[data-stitched-item]");
      await expect(items).toHaveCount(4);
      for (let i = 0; i < STITCHED_ITEMS.length; i++) {
        const want = STITCHED_ITEMS[i]!;
        const item = items.nth(i);
        await expect(item).toHaveAttribute("data-stitched-item", want.id);
        await expect(item).toHaveAttribute("data-stitched-kind", want.kind);
        await expect(item).toBeVisible();
        const text = await wordsOf(item);
        expect(text).toContain(words.items[i]!.name);
        expect(text).toContain(words.items[i]!.note);
        expect(text).toContain(want.kind === "real" ? words.kinds.real : words.kinds.synthetic);
        expect(text, `${want.id} is not shown as the other kind`).not.toContain(want.kind === "real" ? words.kinds.synthetic : words.kinds.real);
      }
      const pyodide = section.locator('[data-stitched-item="pyodide"]');
      expect(await wordsOf(pyodide.locator('[data-field="pyodide-version"]'))).toBe(fill(words.pyodideVersion, { version: info.pyodideVersion }));
      expect(await wordsOf(pyodide.locator('[data-field="unghost-commit"]'))).toBe(fill(words.unghostCommit, { commit: info.commit }));
      expect(await wordsOf(section.locator('[data-field="nucc"]'))).toBe(words.nucc);
      await expect(section.locator('[data-field="nucc"]')).toBeVisible();
      // 04:11.6 (requirements revision 7): body size or larger, and each stitch in the seam between
      // two neighbouring panels, visible.
      const small = await section.evaluate((root) => {
        const body = parseFloat(getComputedStyle(document.body).fontSize);
        const out: string[] = [];
        for (const el of root.querySelectorAll("*")) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.nodeValue ?? "").trim() !== "");
          if (!own || el.getClientRects().length === 0) continue;
          const size = parseFloat(getComputedStyle(el).fontSize);
          if (size < body) out.push(`${el.tagName}.${el.className} ${size}px under ${body}px`);
        }
        return out;
      });
      expect(small, "text under body size in the stitched section").toEqual([]);
      const seams = await section.evaluate((root) => {
        const items = [...root.querySelectorAll("[data-stitched-item]")];
        return [...root.querySelectorAll(".stitches")].map((s) => {
          const own = s.closest("[data-stitched-item]")!;
          const prev = items[items.indexOf(own) - 1]!.getBoundingClientRect();
          const next = own.getBoundingClientRect();
          const r = s.getBoundingClientRect();
          const row = Math.abs(prev.top - next.top) < 1;
          const mid = row ? (r.left + r.right) / 2 : (r.top + r.bottom) / 2;
          const inSeam = row ? mid >= prev.right - 1 && mid <= next.left + 1 : mid >= prev.bottom - 1 && mid <= next.top + 1;
          return { inSeam, visible: r.width > 0 && r.height > 0 };
        });
      });
      expect(seams).toHaveLength(3);
      for (const [k, s] of seams.entries()) expect(s, `stitch ${k + 1}`).toEqual({ inSeam: true, visible: true });
      expect(await wordsOf(section.locator('[data-field="stitched-closing"]'))).toBe(words.closing);
      expect(offOrigin).toEqual([]);
      await context.close();
    });
  });
}

test("the opening line is not shown when the checker fails to load (04:9.9)", async ({ browser }, testInfo) => {
  test.setTimeout(300_000);
  const { context, page, offOrigin } = await openPage(browser, testInfo, VIEWPORTS[2]!, "/pyodide/pyodide.asm.wasm");
  await page.goto("/");
  await expect(firstScreen(page)).toHaveCount(1);
  // Spec 09 (09:5.8): the engine loads when a check is wanted.
  await firstScreen(page).locator('[data-action="check-directory"]').click();
  await wantEngine(page);
  await expect(pageState(page)).toHaveAttribute("data-page-state", "engine_failed", { timeout: ENGINE_TIMEOUT_MS });
  await expectNoOpeningLine(page, "engine failed");
  expect(offOrigin).toEqual([]);
  await context.close();
});
