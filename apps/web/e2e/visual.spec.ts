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
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

// Card snapshots are kept per platform. Until Linux baselines are committed, this spec is skipped
// on Linux (the user's decision of Dec 1, 2026, design revision 9). The visual-baselines-linux job
// of .github/workflows/ci.yml sets VISUAL_BASELINES=update to run it there and make them.
const snapshotsDir = fileURLToPath(new URL("./visual.spec.ts-snapshots/", import.meta.url));
const linuxBaselines = existsSync(snapshotsDir) && readdirSync(snapshotsDir).some((f) => f.endsWith("-linux.png"));
test.skip(
  process.platform === "linux" && !linuxBaselines && process.env.VISUAL_BASELINES !== "update",
  "No Linux card baselines are committed yet. Run the visual-baselines-linux job (workflow_dispatch) of .github/workflows/ci.yml and commit the baselines it uploads.",
);
const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8")) as T;
const page04 = readJson<{ checkDirectory: string; card: { showReasons: string; epitaph?: { undated: string; dated: string } } }>("content", "haunted-directory", "page.json");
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
  // Task 16.4 (04:12.10): dark comes only from the stored choice, so the dark runs store it.
  if (opts.theme === "dark") await context.addInitScript(() => localStorage.setItem("unghost-theme", "dark"));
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

// What a card's end state looks like apart from motion: surface opacity, clip-path, border,
// listing text colour, and whether it has the large ghost shape.
const endState = (page: Page, id: string) =>
  card(page, id).evaluate((el) => {
    const s = getComputedStyle(el, "::before");
    const c = getComputedStyle(el);
    const line = el.querySelector(".listing-line");
    return {
      opacity: Number(s.opacity), clip: s.clipPath, border: `${c.borderTopWidth} ${c.borderTopStyle} ${c.borderTopColor}`,
      text: line ? getComputedStyle(line).color : null, shape: el.querySelector(".ghost-shape") !== null,
    };
  });

// The WCAG contrast ratio of an element's text against what is behind it, computed in the page.
function textContrast(el: Element): number {
  type Rgba = { r: number; g: number; b: number; a: number };
  const parse = (c: string): Rgba => {
    const p = /rgba?\(([^)]+)\)/.exec(c)![1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r: p[0]!, g: p[1]!, b: p[2]!, a: p.length > 3 ? p[3]! : 1 };
  };
  const over = (t: Rgba, b: Rgba): Rgba => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const lum = ({ r, g, b }: Rgba): number => {
    const f = (v: number): number => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const cardEl = el.closest(".card")!;
  const layers: Rgba[] = [];
  for (let e: Element | null = el; e && e !== cardEl; e = e.parentElement) {
    const bg = parse(getComputedStyle(e).backgroundColor);
    if (bg.a > 0) layers.push(bg);
  }
  const s = getComputedStyle(cardEl, "::before");
  const sb = parse(s.backgroundColor);
  if (sb.a > 0) layers.push({ ...sb, a: sb.a * Number(s.opacity) });
  let base: Rgba = parse(getComputedStyle(document.body).backgroundColor);
  for (const l of layers.reverse()) base = over(l, base);
  const [x, y] = [lum(parse(getComputedStyle(el).color)), lum(base)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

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
      // Design revision 9: living states solid, likely ghost halfway, the ghost surface faded to
      // nothing, the tombstone a solid headstone; only the ghost's large shape drifts.
      for (const id of ["records-match", "unknown-two-candidates"]) expect([s[id]!.opacity, s[id]!.animation, s[id]!.filter], id).toEqual([1, "none", "none"]);
      expect(s["likely-ghost"]!.opacity).toBeGreaterThan(0);
      expect(s["likely-ghost"]!.opacity).toBeLessThan(1);
      expect(s["likely-ghost"]!.animation).toBe("none");
      for (const id of ["ghost-no-such-provider", "ghost-specialty-mismatch"]) {
        expect(s[id]!.opacity, `${id}: the surface fades to nothing`).toBe(0);
        expect(s[id]!.animation, id).toBe("none");
        expect(await card(page, id).locator(".ghost-shape").evaluate((el) => getComputedStyle(el).animationName), `${id}: the shape drifts`).toContain("ghost-drift");
      }
      expect([s["ghost-deactivated"]!.opacity, s["ghost-deactivated"]!.animation], "the headstone is solid and still").toEqual([1, "none"]);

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

      // 04:4.3, 04:4.13, 04:14.8: the tombstone's epitaph with its carved date (2025-03-14 in the demo
      // set, 02:3.7, in the UI form) and figure; the ghost figure.
      const epitaph = page04.card.epitaph?.dated.replace("{date}", "Mar 14, 2025") ?? "";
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
        // The pointer leaves the card, so no snapshot holds a hover state.
        await page.mouse.move(0, 0);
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
    const endStates = Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, await endState(moving.page, id)] as const)));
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
    // Every difference of the end states but motion stays (design revision 9).
    for (const id of IDS) expect(await endState(still.page, id), id).toEqual(endStates[id]);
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

  // Task 16.4 (04:12.10): light on every first visit, whatever the system says; a stored choice
  // applies before the first paint.
  test("a dark system with nothing stored shows the light theme, and a stored dark choice applies before DOMContentLoaded", async ({ browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL!;
    const context = await browser.newContext({ baseURL, viewport: VIEWPORTS.desktop, colorScheme: "dark" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator('[data-action="toggle-theme"]')).toHaveAttribute("aria-pressed", "false");
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(244, 245, 247)");
    expect(await page.locator("html").getAttribute("data-theme")).not.toBe("dark");

    await page.addInitScript(() => {
      localStorage.setItem("unghost-theme", "dark");
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __themeAtReady: string | null }).__themeAtReady = document.documentElement.getAttribute("data-theme");
      });
    });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate(() => (window as unknown as { __themeAtReady: string | null }).__themeAtReady)).toBe("dark");
    await context.close();
  });
});

// ---------------------------------------------------------------------------------------------
// Task 6.5, the design review fixes (design revision 9).

const rectOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height };
});

for (const theme of ["light", "dark"] as const) {
  test.describe(`design review fixes in the ${theme} theme (design revision 9)`, () => {
    test(`a GHOST card and a RECORDS_MATCH card differ at a glance; the tombstone is a headstone with its inscription; the actions share a row, ${theme}`, async ({ browser }, testInfo) => {
      test.setTimeout(300_000);
      const { context, page, offOrigin } = await openPage(browser, testInfo, { theme });
      await checkTheDirectory(page);
      await fadesDone(page);

      // A different border style.
      const border = (id: string) => card(page, id).evaluate((el) => getComputedStyle(el).borderTopStyle);
      expect(await border("records-match")).toBe("solid");
      for (const id of ["ghost-no-such-provider", "ghost-specialty-mismatch", "likely-ghost"]) expect(await border(id), id).toBe("dashed");

      // Listing text whose contrast differs by at least 2.0 from the records match listing text.
      const contrast = (id: string) => card(page, id).locator('[data-listing-field="specialty"]').evaluate(textContrast);
      const living = await contrast("records-match");
      for (const id of ["ghost-no-such-provider", "ghost-specialty-mismatch"]) {
        const ghost = await contrast(id);
        expect(Math.abs(living - ghost), `${id}: ${ghost.toFixed(2)} against ${living.toFixed(2)}`).toBeGreaterThanOrEqual(2);
        expect(ghost, `${id}: still at least 4.5:1`).toBeGreaterThanOrEqual(4.5);
      }

      // The large ghost shape: decorative, behind the content, about 120px, at low opacity.
      for (const id of ["ghost-no-such-provider", "ghost-specialty-mismatch"]) {
        const shape = await card(page, id).locator(".ghost-shape").evaluate((el) => ({
          hidden: el.getAttribute("aria-hidden"), height: el.getBoundingClientRect().height, opacity: Number(getComputedStyle(el).opacity), z: getComputedStyle(el).zIndex,
        }));
        expect(shape.hidden, id).toBe("true");
        expect(shape.height, id).toBeGreaterThanOrEqual(100);
        expect(shape.opacity, id).toBeLessThan(0.5);
        expect(shape.z, id).toBe("-1");
      }
      for (const id of ["records-match", "likely-ghost", "ghost-deactivated", "unknown-two-candidates"]) await expect(card(page, id).locator(".ghost-shape"), id).toHaveCount(0);

      // The headstone: a pointed or rounded top at least 32px tall, cut by clip-path.
      const clip = await card(page, "ghost-deactivated").evaluate((el) => getComputedStyle(el, "::before").clipPath);
      const first = /polygon\(\s*([-\d.]+)(px|%)\s+([-\d.]+)px/.exec(clip);
      expect(first, `clip-path ${clip}`).not.toBeNull();
      expect(Number(first![3]), "the headstone's top is at least 32px tall").toBeGreaterThanOrEqual(32);
      // The epitaph as its own block, the inscription, right after the verdict row.
      const inscription = await card(page, "ghost-deactivated").locator('[data-field="epitaph"]').evaluate((el) => ({
        display: getComputedStyle(el).display, parentIsCard: el.parentElement?.classList.contains("card") ?? false,
        afterVerdict: el.previousElementSibling?.classList.contains("verdict") ?? false, background: getComputedStyle(el).backgroundColor,
      }));
      expect(inscription).toMatchObject({ display: "block", parentIsCard: true, afterVerdict: true });
      expect(inscription.background, "set apart by a tone step").not.toBe("rgba(0, 0, 0, 0)");

      // Actions on one row, in a secondary style that differs from the one primary button.
      const ghost = card(page, "ghost-no-such-provider");
      const toggleBox = await ghost.locator('[data-action="toggle-reasons"]').boundingBox();
      const reportBox = await ghost.locator('[data-action="show-report"]').boundingBox();
      expect(Math.abs(toggleBox!.y - reportBox!.y), "one row at 1440 px").toBeLessThan(2);
      for (const b of [toggleBox!, reportBox!]) expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(43.5);
      const look = (sel: string) => page.locator(sel).first().evaluate((el) => {
        const c = getComputedStyle(el);
        return { background: c.backgroundColor, border: `${c.borderTopWidth} ${c.borderTopStyle}` };
      });
      // Task 16.10 (04:25.2): after the payoff the primary button is itself secondary, so the
      // primary look is read with data-done taken off for the measurement.
      const primary = await page.locator('[data-action="check-directory"]').evaluate((el) => {
        const done = el.hasAttribute("data-done");
        el.removeAttribute("data-done");
        const c = getComputedStyle(el);
        const out = { background: c.backgroundColor, border: `${c.borderTopWidth} ${c.borderTopStyle}` };
        if (done) el.setAttribute("data-done", "");
        return out;
      });
      const secondary = await look('[data-listing-id="ghost-no-such-provider"] [data-action="toggle-reasons"]');
      expect(secondary.background).not.toBe(primary.background);
      expect(secondary.border).toBe("2px solid");
      expect(secondary).toEqual(await look('[data-listing-id="ghost-no-such-provider"] [data-action="show-report"]'));
      expect(offOrigin).toEqual([]);
      await context.close();
    });
  });
}

test.describe("design review fixes (design revision 9)", () => {
  test("the raw label code and a state the address holds show only in the Technical view (04:2.1, 04:4.1)", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await checkTheDirectory(page);
    const code = card(page, "records-match").locator(".label-code");
    const state = card(page, "records-match").locator('[data-listing-field="state"]');
    await expect(code).toHaveText("RECORDS_MATCH");
    await expect(code).toBeHidden();
    await expect(state).toBeHidden();
    await page.locator('[data-action="toggle-view"]').click();
    await expect(code).toBeVisible();
    await expect(state).toBeVisible();
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("a guide message about one listing sits right after its card, which names it, with a ghost mark (04:7.5)", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    const guide = page.locator("[data-guide]");
    await expect(guide).toHaveCount(1, { timeout: 30_000 });
    // Before the check, a message about the whole directory stays above the cards.
    expect(await guide.evaluate((el) => el.closest(".guide-slot") !== null)).toBe(true);
    await checkTheDirectory(page);
    await fadesDone(page);
    await expect(guide).toHaveCount(1);
    const placed = await guide.evaluate((el) => {
      const before = el.previousElementSibling;
      const c = before?.matches(".card[data-listing-id]") ? before : before?.querySelector(".card[data-listing-id]") ?? null;
      return {
        id: el.id, card: c?.getAttribute("data-listing-id") ?? null, describedBy: c?.getAttribute("aria-describedby") ?? null,
        inSlot: el.closest(".guide-slot") !== null, mark: el.querySelectorAll('svg[aria-hidden="true"]').length,
      };
    });
    expect(placed.inSlot, "no longer at the top of the directory").toBe(false);
    expect(placed.card, "right after a card").not.toBeNull();
    expect(placed.id).not.toBe("");
    expect(placed.describedBy?.split(/\s+/)).toContain(placed.id);
    expect(placed.mark, "a small ghost mark").toBe(1);
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  test("at 1440 by 900 the directory sits beside the opening text and the first two verdict rows are in view, before and after the check; one column at 768 and 390 px", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    await page.goto("/");
    for (const id of IDS) await expect(card(page, id)).toHaveAttribute("data-card-state", "unchecked", { timeout: 30_000 });
    const opening = await rectOf(page, '[data-section="first-screen"]');
    const directory = await rectOf(page, ".directory");
    expect(directory.left, "the directory beside the opening text").toBeGreaterThanOrEqual(opening.right - 1);
    const inView = async (field: string) => {
      for (const id of IDS.slice(0, 2)) {
        const r = await card(page, id).locator(`[data-field="${field}"]`).first().evaluate((el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; });
        expect(r.top, `${id} ${field} top`).toBeGreaterThanOrEqual(0);
        expect(r.bottom, `${id} ${field} bottom`).toBeLessThanOrEqual(900);
      }
    };
    await inView("status");
    await page.getByRole("button", { name: page04.checkDirectory, exact: true }).click();
    for (const id of IDS) await expect(card(page, id)).toHaveAttribute("data-card-state", EXPECTED_STATE[id]!, { timeout: VERDICTS_TIMEOUT_MS });
    await fadesDone(page);
    await inView("label");
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const o = await rectOf(page, '[data-section="first-screen"]');
      const d = await rectOf(page, ".directory");
      expect(d.top, `one column at ${width} px`).toBeGreaterThanOrEqual(o.bottom - 1);
    }
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  // Design sprint, Dec 4, 2026 (craft-floor: one clear top of the type scale; the hero-metric template
  // refused, judge-r3-1 Design row "stacked number blocks"): the h1 is the largest type on the first
  // screen, and the two numbers and the lead figure sit below it at one shared smaller size.
  test("the h1 is the top of the first screen's type scale", async ({ browser }, testInfo) => {
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await page.goto("/");
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const sizes = await page.evaluate(() => ({
        h1: parseFloat(getComputedStyle(document.querySelector("h1")!).fontSize),
        numbers: [...document.querySelectorAll(".number-value, .lead-value")].map((n) => parseFloat(getComputedStyle(n).fontSize)),
      }));
      expect(sizes.numbers.length, `${width} px`).toBe(3);
      for (const n of sizes.numbers) expect(n, `${width} px`).toBeLessThan(sizes.h1);
      expect(new Set(sizes.numbers).size, `${width} px`).toBe(1);
    }
    expect(offOrigin).toEqual([]);
    await context.close();
  });
});

// ---------------------------------------------------------------------------------------------
// Design review round 2 (task 13, requirements revision 7, design revision 10).

// The top-level sections in page order, grouped into rows where two sit side by side, with the gap
// from each row's lowest bottom to the next row's highest top.
async function sectionGaps(page: Page): Promise<{ gaps: number[]; rows: string[] }> {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll("main .first-screen, main .measured, main .directory, main > .paste, main > .real-listing, main > .stitched, main > .build-panel")]
      .filter((e) => e.getClientRects().length > 0)
      .map((e) => ({ name: e.className.split(" ")[0]!, r: e.getBoundingClientRect() }))
      .sort((a, b) => a.r.top - b.r.top);
    const rows: { names: string[]; top: number; bottom: number }[] = [];
    for (const e of els) {
      const last = rows[rows.length - 1];
      if (last && e.r.top < last.bottom - 1) {
        last.names.push(e.name);
        last.bottom = Math.max(last.bottom, e.r.bottom);
      } else rows.push({ names: [e.name], top: e.r.top, bottom: e.r.bottom });
    }
    const gaps = rows.slice(1).map((r, i) => Math.round(r.top - rows[i]!.bottom));
    return { gaps, rows: rows.map((r) => r.names.join("+")) };
  });
}

test.describe("design review round 2: rhythm and the sticky first screen (04:9.10, 04:14.12)", () => {
  test("the gaps between neighbouring sections are equal and no larger than the largest section margin, at 390, 768 and 1440 px", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo);
    await checkTheDirectory(page);
    await fadesDone(page);
    await expect(page.locator('[data-section="build-panel"]')).toHaveCount(1);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const { gaps, rows } = await sectionGaps(page);
      const largest = width >= 768 ? 120 : 64;
      expect(gaps.length, `rows at ${width} px: ${rows.join(", ")}`).toBeGreaterThanOrEqual(3);
      for (const [i, g] of gaps.entries()) {
        expect(g, `gap after ${rows[i]} at ${width} px (${gaps.join(", ")})`).toBeLessThanOrEqual(largest);
        expect(Math.abs(g - gaps[0]!), `gap after ${rows[i]} at ${width} px equals the first (${gaps.join(", ")})`).toBeLessThanOrEqual(1);
      }
    }
    expect(offOrigin).toEqual([]);
    await context.close();
  });

  // Spec 09 (09:5.4, the judge's fix 5): the lead figure made the first screen taller than any common
  // window, so it scrolls with the page; "Measured on real records" sits under it in the left column and
  // stays in view while the directory scrolls, so the column beside the cards is never empty.
  test("at 1440 by 900, after the check, Measured on real records stays in view in the left column while the directory scrolls (09:5.4)", async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const H = 900;
    const { context, page, offOrigin } = await openPage(browser, testInfo, { viewport: { width: 1440, height: H } });
    await checkTheDirectory(page);
    await fadesDone(page);
    const placed = () =>
      page.evaluate(() => {
        const m = document.querySelector(".measured")!.getBoundingClientRect();
        const fs = document.querySelector(".first-screen")!.getBoundingClientRect();
        const dir = document.querySelector(".directory")!.getBoundingClientRect();
        return { top: m.top, bottom: m.bottom, left: m.left, fsLeft: fs.left, dirTop: dir.top, dirBottom: dir.bottom, dirLeft: dir.left };
      });
    const before = await placed();
    expect(Math.abs(before.left - before.fsLeft), "the measured block is in the first screen's column").toBeLessThanOrEqual(1);
    expect(before.dirLeft, "the directory is the other column").toBeGreaterThan(before.left);
    const toMiddle = () => page.evaluate(() => { const d = document.querySelector(".directory")!.getBoundingClientRect(); window.scrollTo(0, Math.round(window.scrollY + d.top + d.height / 2 - window.innerHeight / 2)); });
    await toMiddle();
    const during = await placed();
    expect(during.dirTop, "the directory has scrolled up").toBeLessThan(0);
    expect(during.dirBottom, "the directory is still in view").toBeGreaterThan(H);
    expect(during.top, `the measured block is in view (${during.top})`).toBeGreaterThanOrEqual(0);
    expect(during.top).toBeLessThan(H);
    expect(offOrigin).toEqual([]);
    await context.close();
  });
  // Task 16.2 (04:9.10, requirements revision 9): the sticky first screen ends with the directory.
  // Task 16.1 built "Check a real listing", so every target is measured.
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    test(`at ${viewport.width} by ${viewport.height} no later section scrolls under the first screen`, async ({ browser }, testInfo) => {
      test.setTimeout(300_000);
      const { context, page, offOrigin } = await openPage(browser, testInfo, { viewport });
      await checkTheDirectory(page);
      await fadesDone(page);
      // Task 16.8: the paste text area is in a closed details element; the form's first field stands in.
      const targets = [".paste h2", ".paste input", ".real-listing h2", ".stitched h2", ".build-panel h2"];
      let measured = 0;
      for (const selector of targets) {
        await expect(page.locator(selector).first()).toBeAttached();
        const overlap = await page.locator(selector).first().evaluate((el) => {
          const r0 = el.getBoundingClientRect();
          window.scrollTo(0, Math.round(window.scrollY + r0.top - 120));
          const r = el.getBoundingClientRect();
          const fs = document.querySelector(".first-screen")!.getBoundingClientRect();
          const hit = r.left < fs.right && r.right > fs.left && r.top < fs.bottom && r.bottom > fs.top;
          return { hit, top: Math.round(r.top), fsTop: Math.round(fs.top), fsBottom: Math.round(fs.bottom) };
        });
        expect(overlap.hit, `${selector} at ${overlap.top} px, the first screen at ${overlap.fsTop} to ${overlap.fsBottom} px`).toBe(false);
        measured += 1;
      }
      expect(measured).toBe(targets.length);
      expect(offOrigin).toEqual([]);
      await context.close();
    });
  }
});
// Task 13.5: every changed state at 390, 768 and 1440 px in both themes. The payoff block and the
// stitched strip are kept as screenshots (the unghost commit masked, since it changes with every
// commit); the Build_Panel is measured, because its rows and commit change with every commit.
const ROUND2_WIDTHS = [390, 768, 1440];
for (const theme of ["light", "dark"] as Theme[]) {
  test.describe(`design review round 2 in the ${theme} theme (04:8.14, 04:11.6, 04:19.17)`, () => {
    test(`the payoff block, the stitched strip and the Build_Panel at 390, 768 and 1440 px, ${theme}`, async ({ browser }, testInfo) => {
      test.setTimeout(300_000);
      const { context, page, offOrigin } = await openPage(browser, testInfo, { theme });
      await checkTheDirectory(page);
      await fadesDone(page);
      await expect(page.locator('[data-field="payoff"]')).toBeVisible();
      await expect(page.locator('[data-section="build-panel"]')).toHaveCount(1);
      await page.mouse.move(0, 0);
      for (const width of ROUND2_WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const sizes = await page.evaluate(() => {
          const px = (sel: string) => [...document.querySelectorAll(sel)].map((e) => parseFloat(getComputedStyle(e).fontSize));
          const headline = document.querySelector('[data-field="payoff-headline"]')!;
          const cs = getComputedStyle(headline);
          return {
            h1: px("h1")[0]!,
            body: parseFloat(getComputedStyle(document.body).fontSize),
            headline: parseFloat(cs.fontSize),
            headlineLines: Math.round(headline.getBoundingClientRect().height / parseFloat(cs.lineHeight)),
            split: px('[data-field="payoff-split"]')[0]!,
            figures: px(".build-count"),
            kinds: px('[data-field="row-kind"]'),
            detailsOpen: [...document.querySelectorAll('[data-section="build-panel"] details')].filter((d) => (d as HTMLDetailsElement).open).length,
            refsShown: [...document.querySelectorAll('[data-field="row-ref"]')].filter((e) => e.getClientRects().length > 0).length,
          };
        });
        expect(sizes.headline, `payoff at display size, ${width} px`).toBe(sizes.h1);
        expect(sizes.headlineLines, `payoff in two lines at most, ${width} px`).toBeLessThanOrEqual(2);
        expect(sizes.split, `label counts at body size, ${width} px`).toBe(sizes.body);
        expect(sizes.figures, `the two figures at display size, ${width} px`).toEqual([sizes.h1, sizes.h1]);
        for (const k of sizes.kinds) expect(k, "the kind is a small label").toBeLessThan(sizes.body);
        expect(sizes.detailsOpen, "every details element is closed on load").toBe(0);
        expect(sizes.refsShown, "references show only in the Technical view").toBe(0);
        await expect(page.locator('[data-field="payoff"]')).toHaveScreenshot(`payoff-${width}-${theme}.png`);
        const strip = page.locator('[data-section="stitched"]');
        await strip.scrollIntoViewIfNeeded();
        // Spec 08 task 7.3: the masked commit is 40 hex characters in a proportional face, so its
        // width, and at 390 px the line breaks around it, changed with every commit (ci runs
        // 47156407715 and 47161341441). The test sets it to 40 zeros, which take tabular figures, so
        // the strip's layout no longer depends on the commit under test; the six Linux baselines were
        // made again with this text. The mask still hides the value.
        await strip.locator('[data-field="unghost-commit"]').evaluate((el) => {
          el.textContent = (el.textContent ?? "").replace(/[0-9a-f]{40}/, "0".repeat(40));
        });
        await expect(strip).toHaveScreenshot(`stitched-${width}-${theme}.png`, { mask: [strip.locator('[data-field="unghost-commit"]')] });
      }
      await page.locator('[data-action="toggle-view"]').click();
      const shown = await page.evaluate(() => [...document.querySelectorAll('[data-field="row-ref"]')].filter((e) => e.getClientRects().length > 0).length);
      expect(shown, "every reference shows in the Technical view").toBeGreaterThan(0);
      expect(offOrigin).toEqual([]);
      await context.close();
    });
  });
}
// Task 16.9 (design revision 12): stitches as sutures, a rounded headstone, no decoration under
// text, and a pressed toggle drawn in ink.
for (const theme of ["light", "dark"] as Theme[]) {
  test(`design review round 3: decoration off the text, sutures, the headstone and pressed toggles, ${theme}`, async ({ browser }, testInfo) => {
    test.setTimeout(300_000);
    const { context, page, offOrigin } = await openPage(browser, testInfo, { theme });
    await checkTheDirectory(page);
    await fadesDone(page);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const hits = await page.evaluate(() => {
        const found: string[] = [];
        for (const shape of document.querySelectorAll(".card .ghost-shape")) {
          const s = shape.getBoundingClientRect();
          if (shape.getClientRects().length === 0 || s.width === 0) continue;
          const cardEl = shape.closest(".card")!;
          const walker = document.createTreeWalker(cardEl, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!(n.textContent ?? "").trim() || n.parentElement?.closest("[aria-hidden='true'], [hidden], .visually-hidden")) continue;
            const range = document.createRange();
            range.selectNodeContents(n);
            for (const r of range.getClientRects()) {
              if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top) found.push(`${cardEl.getAttribute("data-listing-id")}: ${(n.textContent ?? "").trim().slice(0, 40)}`);
            }
          }
        }
        return found;
      });
      expect(hits, `ghost shape over text at ${width} px`).toEqual([]);
      const stitch = await page.locator(".stitches i").first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), before: getComputedStyle(el, "::before").content };
      });
      // Design sprint, Dec 4, 2026: the stitched parts are rows at every width, so every seam is
      // horizontal and each suture stands upright across it.
      expect(stitch, `one straight suture across the seam at ${width} px`).toEqual({ w: 2, h: 20, before: "none" });
    }
    const clip = await card(page, "ghost-deactivated").evaluate((el) => getComputedStyle(el, "::before").clipPath);
    expect(clip.split(",").length, `the headstone is a rounded arch (${clip})`).toBe(11);
    for (const action of ["toggle-theme", "toggle-view"]) {
      const toggle = page.locator(`[data-action="${action}"]`);
      if ((await toggle.getAttribute("aria-pressed")) !== "true") await toggle.click();
      await page.mouse.move(0, 0);
      const colours = await toggle.evaluate((el) => {
        const probe = document.createElement("span");
        probe.style.background = "var(--ink)";
        probe.style.color = "var(--ground)";
        document.body.append(probe);
        const want = { bg: getComputedStyle(probe).backgroundColor, fg: getComputedStyle(probe).color };
        probe.remove();
        return { bg: getComputedStyle(el).backgroundColor, fg: getComputedStyle(el).color, want };
      });
      expect(colours.bg, `${action} pressed: ink fill`).toBe(colours.want.bg);
      expect(colours.fg, `${action} pressed: ground text`).toBe(colours.want.fg);
    }
    expect(offOrigin).toEqual([]);
    await context.close();
  });
}