// The InfoDot (design-system.md "InfoDot", 04:9.8; spec 04 task 5.4). The build writes each dot
// into index.html (scripts/landing.mjs) from content/glossary.json: a
// button[data-infodot="<glossary id>"] named by the term, whose aria-describedby names a
// [role="tooltip"] element holding the entry's plain and why sentences, hidden at first. This
// file gives the dots their behaviour, and holds no visitor text:
//   - hover or focus opens the tooltip after OPEN_DELAY_MS, at once while another one is open;
//   - a click or tap opens it at once, and a second one closes it;
//   - Escape closes every open tooltip and leaves focus where it is;
//   - leaving the dot (blur, or the pointer moving off it) closes it.
export const OPEN_DELAY_MS = 400;

// Timers, injected so the behaviour can be driven without a real clock.
export interface DotTimers {
  set(run: () => void, ms: number): number;
  clear(handle: number): void;
}

const INFODOT = "[data-infodot]";

function tipOf(dot: Element, doc: Document): HTMLElement | null {
  const id = dot.getAttribute("aria-describedby");
  const tip = id ? doc.getElementById(id) : null;
  return tip !== null && tip.getAttribute("role") === "tooltip" ? tip : null;
}

export function bindInfoDots(root: ParentNode, doc: Document, timers: DotTimers): void {
  const pending = new Map<HTMLElement, number>();
  const open = new Set<HTMLElement>();

  const cancel = (tip: HTMLElement): void => {
    const handle = pending.get(tip);
    if (handle !== undefined) timers.clear(handle);
    pending.delete(tip);
  };
  const show = (tip: HTMLElement): void => {
    cancel(tip);
    tip.hidden = false;
    open.add(tip);
  };
  const hide = (tip: HTMLElement): void => {
    cancel(tip);
    tip.hidden = true;
    open.delete(tip);
  };
  const showSoon = (tip: HTMLElement): void => {
    if (!tip.hidden || pending.has(tip)) return;
    if (open.size > 0) {
      show(tip);
      return;
    }
    pending.set(tip, timers.set(() => show(tip), OPEN_DELAY_MS));
  };

  for (const dot of Array.from(root.querySelectorAll<HTMLElement>(INFODOT))) {
    const tip = tipOf(dot, doc);
    if (tip === null) continue;
    dot.addEventListener("focus", () => showSoon(tip));
    dot.addEventListener("blur", () => hide(tip));
    dot.addEventListener("mouseenter", () => showSoon(tip));
    dot.addEventListener("mouseleave", () => {
      if (doc.activeElement !== dot) hide(tip);
    });
    dot.addEventListener("click", () => {
      if (tip.hidden) show(tip);
      else hide(tip);
    });
  }

  doc.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const tip of Array.from(open)) hide(tip);
    for (const tip of Array.from(pending.keys())) cancel(tip);
  });
}
