// The first screen's script of the Haunted Directory page (spec 04 task 16.12, decision 0004,
// design revision 13, 04:16.1, 04:16.11). The first screen is index.html, styles.css, this file
// and the font. This file only:
//   - applies a stored theme choice before first paint (task 16.4, 04:12.10);
//   - binds every Info_Button of the page, by delegation on the document (task 15.3, 04:21);
//   - binds the "New here?" strip (task 15.4, requirement 22);
//   - takes a press of "Check the directory": it moves focus and the view to the directory
//     heading, which index.html holds, and remembers the press until the later part takes it;
//   - after first paint, links later.css and imports later.js, the later part of the page, from
//     the page's own origin (04:16.11). Everything else, the directory included, is in later.ts.
// Visitor-facing text never lives here: the build defines the glossary words from content/.
import type { Handoff } from "./handoff.js";
import { bindNewcomer, type SessionStore } from "./state/newcomer.js";
import { readPrefs } from "./state/prefs.js";
import { bindInfoDots, type DotWords } from "./ui/infodot.js";

declare const __FIRST_CONTENT__: { readonly dots: DotWords };
const { dots } = __FIRST_CONTENT__;

function storage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

// Task 16.4: light on first visit whatever the system says; a stored choice applies before first paint.
const earlyTheme = readPrefs(storage("localStorage") ?? { getItem: () => null }).theme;
if (earlyTheme !== null) document.documentElement.setAttribute("data-theme", earlyTheme);

function first(): void {
  bindInfoDots(document, dots, {
    set: (run, ms) => window.setTimeout(run, ms),
    clear: (handle) => window.clearTimeout(handle),
  });
  const newcomer = document.querySelector<HTMLElement>("[data-newcomer]");
  if (newcomer) bindNewcomer(newcomer, storage("sessionStorage") as SessionStore | null);

  const handoff: Handoff = { asked: false, check: null };
  const heading = document.getElementById("directory-heading");
  document.querySelector('[data-action="check-directory"]')?.addEventListener("click", (event) => {
    if (handoff.check) handoff.check();
    else handoff.asked = true;
    heading?.focus({ preventScroll: true });
    // Task 16.10 (04:25.3): a pointer press with reduced motion off scrolls smoothly; a keyboard
    // press (detail 0) moves at once.
    const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading?.scrollIntoView({ block: "start", behavior: (event as MouseEvent).detail > 0 && !still ? "smooth" : "auto" });
  });

  // After first paint: the later part (04:16.11, 04:16.4).
  afterFirstPaint(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "later.css";
    const styled = new Promise<void>((done) => {
      link.addEventListener("load", () => done());
      link.addEventListener("error", () => done());
    });
    document.head.append(link);
    const url = new URL("later.js", import.meta.url).href;
    void (import(url) as Promise<typeof import("./later.js")>).then((later) => later.start(handoff, styled));
  });
}

// Runs `run` once the browser has reported the first contentful paint. The font may hold text back
// for a moment, so one animation frame is not enough. A browser without paint timing waits one
// frame; a page that reports no paint within LATER_WAIT_MS loads the rest anyway.
const LATER_WAIT_MS = 3_000;
function afterFirstPaint(run: () => void): void {
  let done = false;
  const go = (): void => {
    if (done) return;
    done = true;
    run();
  };
  if (typeof PerformanceObserver === "undefined" || !PerformanceObserver.supportedEntryTypes?.includes("paint")) {
    requestAnimationFrame(() => window.setTimeout(go, 0));
    return;
  }
  const observer = new PerformanceObserver((list) => {
    if (list.getEntriesByName("first-contentful-paint").length === 0) return;
    observer.disconnect();
    window.setTimeout(go, 0);
  });
  observer.observe({ type: "paint", buffered: true });
  window.setTimeout(go, LATER_WAIT_MS);
}

first();
