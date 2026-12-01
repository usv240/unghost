// The visual style and the signature moment on the built page, through the real check engine
// (spec 04 task 6.2). Validates: 04:4.2 to 04:4.8, 04:4.11, 04:4.12, 04:4.15 to 04:4.17,
// 04:14.2, 04:14.5, 04:14.6, 04:14.7, 04:14.8, 04:14.10.
//
// DOM and style contract fixed here for tasks 6.3 and 6.4:
// - Each card `.card[data-listing-id]` draws its surface as `.card::before`; translucency, blur
//   and drift apply to that surface only, and the card itself and its text stay at opacity 1.
// - A GHOST card whose verdict lands after "Check the directory" carries `data-fade`: "pending"
//   while an earlier card fades, "running" while its own fade runs (the `ghost-fade` animation on
//   `.card::before`), and "done" after it. Fades run one at a time in the order verdicts land.
//   Under reduced motion a GHOST card goes to "done" at once and no fade runs.
// - The ghost card's surface drifts (`ghost-drift`) after its fade; the tombstone and every other
//   state are still. Surface opacity: ghost and tombstone below likely ghost, likely ghost below 1,
//   and 1 for unchecked, records match and unknown.
// - The header holds `[data-action="toggle-theme"]`, a button with aria-pressed "true" when the
//   dark theme is on; it sets `data-theme` on `html` and the choice is stored by prefs.ts.
// Every request to another origin fails the test. Card snapshots are kept per platform.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8")) as T;
const page04 = readJson<{ checkDirectory: string; card: { showReasons: string; epitaph?: { undated: string } } }>("content", "haunted-directory", "page.json");
const labels = readJson<Record<string, string>>("content", "haunted-directory", "labels.json");
const demo = readJson<{ listings: { id: string; expected_label: string }[] }>("fixtures", "check-demo", "demo-synthetic.json");
const IDS = demo.listings.map((l) => l.id);
const EXPECTED_STATE: Record<string, string> = {
  "ghost-deactivated": "tombstone",
  "ghost-no-such-provider": "ghost",
  "ghost-specialty-mismatch": "ghost",
  "likely-ghost": "likely-ghost",
  "records-match": "records-match",
  "unknown-two-candidates": "unknown",
};
const GHOST_IDS = demo.listings.filter((l) => l.expected_label === "GHOST").map((l) => l.id);
const VIEWPORTS = { phone: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } };
const VERDICTS_TIMEOUT_MS = 180_000;
const FADE_MS = 400;
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";

type Theme = "light" | "dark";

// ---------------------------------------------------------------------------------------------
// Page setup.

// Test only: log every card's state and fade with a timestamp, as cards are inserted or changed.
function recordCards(): void {
  const log: { id: string; state: string | null; fade: string | null; t: number; animation?: { name: string; duration: string; timing: string } }[] = [];
  Object.defineProperty(window, "__cards", { value: log });
  const seen = new WeakMap<Element, string>();
  const note = (el: Element): void => {
    const id = el.getAttribute("data-listing-id");
    if (id === null || !el.classList.contains("card")) return;
    const state = el.getAttribute("data-card-state");
    const fade = el.getAttribute("data-fade");
    const key = `${state}|${fade}`;
    if (seen.get(el) === key) return;
    seen.set(el, key);
    const entry: (typeof log)[number] = { id, state, fade, t: performance.now() };
    if (fade === "running") {
      const s = getComputedStyle(el, "::before");
      entry.animation = { name: s.animationName, duration: s.animationDuration, timing: s.animationTimingFunction };
    }
    log.push(entry);
  };
  const scan = (node: Node): void => {
    if (!(node instanceof Element)) return;
    note(node);
    node.querySelectorAll(".card[data-listing-id]").forEach(note);
  };
  const start = (): void => {
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "attributes") scan(r.target);
        else r.addedNodes.forEach(scan);
      }
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-card-state", "data-fade"] });
    scan(document.documentElement);
  };
  if (document.documentElement) start();
  else document.addEventListener("readystatechange", start, { once: true });
}

type CardLog = { id: string; state: string | null; fade: string | null; t: number; animation?: { name: string; duration: string; timing: string } }[];

async function openPage(browser: Browser, testInfo: TestInfo, opts: { theme?: Theme; viewport?: { width: number; height: number }; reducedMotion?: "reduce" | "no-preference" } = {}) {
  const baseURL = testInfo.project.use.baseURL!;
  const origin = new URL(baseURL).origin;
  const context: BrowserContext = await browser.newContext({
    baseURL,
    viewport: opts.viewport ?? VIEWPORTS.desktop,
    colorScheme: opts.theme ?? "light",
    reducedMotion: opts.reducedMotion ?? "no-preference",
  });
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
  const page = await context.newPage();
  await page.addInitScript(recordCards);
  return { context, page, offOrigin };
}

const card = (page: Page, id: string) => page.locator(`.card[data-listing-id="${id}"]`);

async function checkTheDirectory(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("[data-page-state]")).toHaveAttribute("data-page-state", /not_checked|engine_loading/);
  await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
  for (const id of IDS) {
    await expect(card(page, id)).toHaveAttribute("data-card-state", EXPECTED_STATE[id]!, { timeout: VERDICTS_TIMEOUT_MS });
  }
}

async function fadesDone(page: Page): Promise<void> {
  for (const id of GHOST_IDS) await expect(card(page, id)).toHaveAttribute("data-fade", "done", { timeout: 10_000 });
}

async function openAllPanels(page: Page): Promise<void> {
  const toggles = page.locator('[data-action="toggle-reasons"][aria-expanded="false"]');
  while ((await toggles.count()) > 0) await toggles.first().click();
}

const surface = (page: Page, id: string) =>
  card(page, id).evaluate((el) => {
    const s = getComputedStyle(el, "::before");
    const c = getComputedStyle(el);
    return { opacity: Number(s.opacity), filter: s.filter, animation: s.animationName, content: s.content, cardOpacity: Number(c.opacity), cardFilter: c.filter, cardAnimation: c.animationName };
  });

// ---------------------------------------------------------------------------------------------
// Colour and contrast, computed in the page from computed styles.

interface ContrastFinding { text: string; ratio: number; needed: number }

function contrastFindings(root: Element): ContrastFinding[] {
  type Rgba = { r: number; g: number; b: number; a: number };
  const parse = (c: string): Rgba | null => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return null;
    const p = m[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r: p[0]!, g: p[1]!, b: p[2]!, a: p.length > 3 ? p[3]! : 1 };
  };
  const over = (top: Rgba, bottom: Rgba): Rgba => ({
    r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1,
  });
  const lum = ({ r, g, b }: Rgba): number => {
    const f = (v: number): number => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a: Rgba, b: Rgba): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
  const hex = (h: string): Rgba | null => {
    const m = /^#([0-9a-f]{6})$/i.exec(h.trim());
    return m ? { r: parseInt(m[1]!.slice(0, 2), 16), g: parseInt(m[1]!.slice(2, 4), 16), b: parseInt(m[1]!.slice(4, 6), 16), a: 1 } : null;
  };
  const rootStyle = getComputedStyle(document.documentElement);
  const notes = ["--ink-muted", "--ok", "--warn", "--bad"].map((t) => hex(rootStyle.getPropertyValue(t))).filter((x): x is Rgba => x !== null);
  const same = (a: Rgba, b: Rgba): boolean => Math.abs(a.r - b.r) < 1 && Math.abs(a.g - b.g) < 1 && Math.abs(a.b - b.b) < 1;

  // The colour behind an element: its own and its ancestors' backgrounds up to the card, the card
  // surface (::before, with its opacity), then the page behind the card.
  const behind = (el: Element, cardEl: Element): Rgba => {
    const layers: Rgba[] = [];
    for (let e: Element | null = el; e && e !== cardEl; e = e.parentElement) {
      const bg = parse(getComputedStyle(e).backgroundColor);
      if (bg && bg.a > 0) layers.push(bg);
    }
    const s = getComputedStyle(cardEl, "::before");
    const sb = parse(s.backgroundColor);
    if (sb && sb.a > 0) layers.push({ ...sb, a: sb.a * Number(s.opacity) });
    const own = parse(getComputedStyle(cardEl).backgroundColor);
    if (own && own.a > 0) layers.push(own);
    let base: Rgba = { r: 255, g: 255, b: 255, a: 1 };
    const below: Rgba[] = [];
    for (let e: Element | null = cardEl.parentElement; e; e = e.parentElement) {
      const bg = parse(getComputedStyle(e).backgroundColor);
      if (bg && bg.a > 0) { below.push(bg); if (bg.a >= 1) break; }
    }
    for (const l of below.reverse()) base = over(l, base);
    for (const l of layers.reverse()) base = over(l, base);
    return base;
  };

  const out: ContrastFinding[] = [];
  const cards = root.matches(".card") ? [root] : [...root.querySelectorAll(".card[data-listing-id]")];
  for (const cardEl of cards) {
    for (const el of [cardEl, ...cardEl.querySelectorAll("*")]) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.nodeValue ?? "").trim() !== "");
      if (!own || el.getClientRects().length === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden") continue;
      const color = parse(cs.color);
      if (!color) continue;
      const needed = notes.some((n) => same(n, color)) ? 4.5 : 7;
      const r = ratio(color, behind(el, cardEl));
      if (r < needed) out.push({ text: (el.textContent ?? "").trim().slice(0, 40), ratio: Math.round(r * 100) / 100, needed });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------

test.describe("unchecked cards (04:4.15)", () => {
  test("before Check the directory, every card is an ordinary directory card: opaque and still", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    for (const id of IDS) await expect(card(page, id)).toHaveAttribute("data-card-state", "unchecked", { timeout: 30_000 });
    for (const id of IDS) {
      const s = await surface(page, id);
      expect(s.content, `${id}: the card draws its surface as ::before`).not.toBe("none");
      expect(s, id).toMatchObject({ opacity: 1, filter: "none", animation: "none", cardOpacity: 1, cardFilter: "none", cardAnimation: "none" });
      await expect(card(page, id).locator("[data-fade]")).toHaveCount(0);
      expect(await card(page, id).getAttribute("data-fade"), id).toBeNull();
    }
    await expect(card(page, IDS[0]!)).toHaveScreenshot("card-unchecked-light.png");
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});

for (const theme of ["light", "dark"] as const) {
  test.describe(`card states in the ${theme} theme (04:4.2 to 04:4.8, 04:4.11, 04:4.12, 04:4.16, 04:14.7, 04:14.8)`, () => {
    test(`each verdict state, the signature fade one card at a time, contrast and snapshots, ${theme}`, async ({ browser }, testInfo) => {
      test.setTimeout(300_000);
      const { context, page, offOrigin } = await openPage(browser, testInfo, { theme });
      await checkTheDirectory(page);
      await fadesDone(page);

      // 04:4.7: the label as a word on every card.
      for (const id of IDS) {
        const label = demo.listings.find((l) => l.id === id)!.expected_label;
        await expect(card(page, id).locator('[data-field="label"]').first(), id).toContainText(labels[label]!);
      }

      // 04:4.2 to 04:4.6, 04:4.16: the surface of each state.
      const s = Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, await surface(page, id)] as const)));
      for (const id of IDS) expect([s[id]!.cardOpacity, s[id]!.cardFilter, s[id]!.cardAnimation], `${id}: the card itself stays opaque and still`).toEqual([1, "none", "none"]);
      for (const id of ["records-match", "unknown-two-candidates"]) expect([s[id]!.opacity, s[id]!.animation, s[id]!.filter], id).toEqual([1, "none", "none"]);
      expect(s["likely-ghost"]!.opacity).toBeLessThan(1);
      expect(s["likely-ghost"]!.animation).toBe("none");
      for (const id of GHOST_IDS) {
        expect(s[id]!.opacity, id).toBeLessThan(s["likely-ghost"]!.opacity);
        expect(s[id]!.filter, id).toBe("blur(2px)");
      }
      expect(s["ghost-no-such-provider"]!.animation).toContain("ghost-drift");
      expect(s["ghost-specialty-mismatch"]!.animation).toContain("ghost-drift");
      expect(s["ghost-deactivated"]!.animation, "the tombstone is still").toBe("none");

      // 04:4.5: records match carries no accent, as a fill or a line.
      const accent = await page.evaluate(() => {
        const r = getComputedStyle(document.documentElement);
        return [r.getPropertyValue("--accent").trim(), r.getPropertyValue("--accent-line").trim()];
      });
      const used = await card(page, "records-match").evaluate((el, tokens) => {
        const probe = document.createElement("span");
        document.body.append(probe);
        const rgb = tokens.map((t) => { probe.style.color = t; return getComputedStyle(probe).color; });
        probe.remove();
        const hits: string[] = [];
        for (const e of [el, ...el.querySelectorAll("*")]) {
          const cs = getComputedStyle(e);
          for (const v of [cs.color, cs.backgroundColor, cs.borderTopColor, cs.outlineColor]) if (rgb.includes(v) && cs.visibility !== "hidden") hits.push(`${e.tagName} ${v}`);
        }
        return hits;
      }, accent);
      expect(used, "records match uses no accent").toEqual([]);

      // 04:4.3, 04:4.12, 04:14.8: the tombstone's epitaph and figure; the ghost figure.
      const epitaph = page04.card.epitaph?.undated ?? "";
      expect(epitaph).not.toBe("");
      await expect(card(page, "ghost-deactivated").locator('[data-field="epitaph"]')).toHaveText(epitaph);
      await expect(card(page, "ghost-deactivated").locator('[data-figure="tombstone"][role="img"]')).toHaveAttribute("aria-label", `${labels.GHOST}. ${epitaph}`);
      for (const id of ["ghost-no-such-provider", "ghost-specialty-mismatch"]) {
        await expect(card(page, id).locator('[data-figure="ghost"][role="img"]')).toHaveAttribute("aria-label", labels.GHOST!);
      }

      // 04:4.11: the signature fade, 400 ms with --ease-in-out, one card at a time in landing order.
      const log = (await page.evaluate(() => (window as unknown as { __cards: CardLog }).__cards)) as CardLog;
      const landed = IDS.map((id) => ({ id, t: log.find((e) => e.id === id && e.state === EXPECTED_STATE[id])?.t ?? Infinity }))
        .sort((a, b) => a.t - b.t).map((e) => e.id).filter((id) => GHOST_IDS.includes(id));
      const running = log.filter((e) => e.fade === "running");
      expect(running.map((e) => e.id), "fades run in the order the verdicts landed").toEqual(landed);
      for (const r of running) expect(r.animation, r.id).toEqual({ name: "ghost-fade", duration: `${FADE_MS / 1000}s`, timing: EASE_IN_OUT });
      for (let i = 1; i < running.length; i++) {
        const doneBefore = log.find((e) => e.id === running[i - 1]!.id && e.fade === "done")!;
        expect(doneBefore, `${running[i - 1]!.id} finished`).toBeDefined();
        expect(running[i]!.t - running[i - 1]!.t, `${running[i]!.id} starts after ${running[i - 1]!.id} faded`).toBeGreaterThanOrEqual(FADE_MS - 25);
        expect(doneBefore.t, `${running[i - 1]!.id} is done before ${running[i]!.id} starts`).toBeLessThanOrEqual(running[i]!.t + 5);
      }
      const keyframes = await page.evaluate(() => {
        for (const sheet of document.styleSheets) {
          for (const rule of sheet.cssRules) {
            if (rule instanceof CSSKeyframesRule && rule.name === "ghost-fade") return [...rule.cssRules].map((r) => r.cssText);
          }
        }
        return null;
      });
      expect(keyframes, "@keyframes ghost-fade").not.toBeNull();
      expect(keyframes!.join(" ")).toMatch(/opacity:\s*1/);
      expect(keyframes!.join(" ")).toMatch(/blur\(0(px)?\)/);

      // 04:4.8, 04:14.7: text at full contrast on every card, with every panel open.
      await openAllPanels(page);
      const findings = await page.locator("main").evaluate(contrastFindings);
      expect(findings, "text below 7:1, or notes below 4.5:1").toEqual([]);

      // Visual regression of each card state (testing.md), panels closed again by a reload of state.
      for (const id of IDS) {
        const toggle = card(page, id).locator('[data-action="toggle-reasons"][aria-expanded="true"]');
        while ((await toggle.count()) > 0) await toggle.first().click();
        await expect(card(page, id)).toHaveScreenshot(`card-${id}-${theme}.png`);
      }
      expect(offOrigin).toEqual([]);
      await context.close();
    });
  });
}

test.describe("reduced motion (04:4.17, 04:14.6)", () => {
  test("each card shows its end state at once, with the same text as with motion", async ({ browser }, testInfo) => {
    test.setTimeout(400_000);
    const texts = async (page: Page) => Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, await card(page, id).innerText()] as const)));

    const moving = await openPage(browser, testInfo);
    await checkTheDirectory(moving.page);
    await fadesDone(moving.page);
    const withMotion = await texts(moving.page);
    await moving.context.close();

    const still = await openPage(browser, testInfo, { reducedMotion: "reduce" });
    await checkTheDirectory(still.page);
    for (const id of GHOST_IDS) await expect(card(still.page, id)).toHaveAttribute("data-fade", "done");
    const log = (await still.page.evaluate(() => (window as unknown as { __cards: CardLog }).__cards)) as CardLog;
    expect(log.filter((e) => e.fade === "running"), "no fade runs").toEqual([]);
    for (const id of IDS) {
      const s = await surface(still.page, id);
      expect([s.animation, s.filter, s.cardAnimation], `${id}: no drift, fade or blur`).toEqual(["none", "none", "none"]);
    }
    for (const id of GHOST_IDS) expect((await surface(still.page, id)).opacity, `${id} keeps the end state's opacity`).toBeLessThan(1);
    const running = await still.page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    expect(running, "no running animation on the page").toBe(0);
    expect(await texts(still.page)).toEqual(withMotion);
    expect(still.offOrigin).toEqual([]);
    await still.context.close();
  });
});

test.describe("layout (04:14.5, 04:14.10, design-system.md)", () => {
  test("no horizontal overflow at 360, 390, 768 and 1440 px, headlines in two lines, five type sizes at most, 44 px targets", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await checkTheDirectory(page);
    await fadesDone(page);
    await openAllPanels(page);
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(() => {
        const doc = document.scrollingElement!;
        const wide = [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5 && e.getClientRects().length > 0)
          .slice(0, 5).map((e) => `${e.tagName}.${e.className}`);
        return { scroll: doc.scrollWidth, client: doc.clientWidth, wide };
      });
      expect(overflow.scroll, `scroll width at ${width} px (${overflow.wide.join(", ")})`).toBeLessThanOrEqual(overflow.client);
      if (width === 360) continue;

      const headlines = await page.evaluate(() => [...document.querySelectorAll("h1, h2")].filter((h) => h.getClientRects().length > 0).map((h) => {
        const cs = getComputedStyle(h);
        const line = cs.lineHeight === "normal" ? parseFloat(cs.fontSize) * 1.2 : parseFloat(cs.lineHeight);
        return { text: (h.textContent ?? "").trim(), lines: Math.round(h.getBoundingClientRect().height / line) };
      }));
      for (const h of headlines) expect(h.lines, `"${h.text}" at ${width} px`).toBeLessThanOrEqual(2);

      const sizes = await page.evaluate(() => {
        const found = new Set<string>();
        for (const el of document.querySelectorAll("body *")) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.nodeValue ?? "").trim() !== "");
          if (own && el.getClientRects().length > 0) found.add(getComputedStyle(el).fontSize);
        }
        return [...found];
      });
      expect(sizes.length, `type sizes at ${width} px: ${sizes.join(", ")}`).toBeLessThanOrEqual(5);

      // 04:14.5. A link inside a sentence is exempt, as WCAG 2.2 (2.5.8) exempts inline targets.
      const small = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll("button, input, select, textarea, summary, a[href], [role='button'], [tabindex]:not([tabindex='-1'])")) {
          if (el.getClientRects().length === 0) continue;
          if (el.tagName === "A" && [...(el.parentElement?.childNodes ?? [])].some((n) => n !== el && (n.textContent ?? "").trim() !== "")) continue;
          const r = el.getBoundingClientRect();
          if (r.width < 43.5 || r.height < 43.5) out.push(`${el.tagName} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        return out;
      });
      expect(small, `targets under 44 by 44 px at ${width} px`).toEqual([]);
    }
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("every focused control shows a 2 px ring at a 2 px offset in the focus colour (04:14.2)", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await checkTheDirectory(page);
    await fadesDone(page);
    const focusColour = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = getComputedStyle(document.documentElement).getPropertyValue("--focus").trim();
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    const seen = new Set<string>();
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        // Two InfoDots on one line differ only by their name and their left edge.
        const r = el.getBoundingClientRect();
        const name = el.getAttribute("aria-label") ?? (el.textContent ?? "").trim().slice(0, 20);
        return { key: `${el.tagName}|${el.getAttribute("data-action") ?? ""}|${el.id}|${name}|${Math.round(r.top + window.scrollY)}|${Math.round(r.left)}`, style: cs.outlineStyle, width: cs.outlineWidth, offset: cs.outlineOffset, color: cs.outlineColor };
      });
      if (ring === null) continue;
      if (seen.has(ring.key)) break;
      seen.add(ring.key);
      expect({ style: ring.style, width: ring.width, offset: ring.offset, color: ring.color }, ring.key).toEqual({ style: "solid", width: "2px", offset: "2px", color: focusColour });
    }
    expect(seen.size, "controls reached with Tab").toBeGreaterThan(10);
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});

test.describe("themes (design-system.md, 04:12.6)", () => {
  test("the header theme toggle switches data-theme, and the choice is kept on reload", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo, { theme: "light" });
    await page.goto("/");
    const toggle = page.locator('[data-action="toggle-theme"]');
    await expect(toggle).toHaveCount(1);
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const light = await ground();
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(await ground()).not.toBe(light);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator('[data-action="toggle-theme"]')).toHaveAttribute("aria-pressed", "true");
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});
