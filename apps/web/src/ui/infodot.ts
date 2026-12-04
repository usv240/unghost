// The Info_Button (spec 04 requirement 21, design revision 11, "The Info_Button"), on the
// toggletip pattern. One component for the whole page: `infoDot` builds one at run time, and
// scripts/landing.mjs writes the same markup into index.html at build time (04:21.8):
//   span.infodot-wrap
//     button.infodot[type=button][data-infodot=<glossary id>][aria-label="About <term>"]
//       [aria-expanded=false][aria-controls=<tip id>][aria-describedby=<tip id>] > svg
//     span.infodot-tip#<tip id>[hidden], empty while closed
// `bindInfoDots` binds once, by delegation on the document, so buttons drawn later work too:
//   - a pointer resting on a button opens it after OPEN_DELAY_MS, at once while another is open;
//   - focus opens it; a click or tap (Enter and Space too) opens it, and a second one closes a
//     popover a click opened;
//   - Escape closes every popover and leaves focus where it is; a pointer press outside a wrap
//     closes its popover; focus moving to any element closes every other popover; focus leaving
//     the page closes it unless a pointer rests on it; the pointer leaving closes it unless it
//     has focus or a click opened it.
// An open popover holds its tip as text and sits below its button, shifted to keep 8 px inside
// the viewport. This file holds no visitor text: the words come from content/glossary.json.
import { fill } from "./content.js";

export const OPEN_DELAY_MS = 400;
const EDGE = 8;

// Timers, injected so the behaviour can be driven without a real clock.
export interface DotTimers {
  set(run: () => void, ms: number): number;
  clear(handle: number): void;
}

// The glossary words the component needs: the name template ("About {term}") and, per id, the
// term and its tip.
export interface DotWords {
  readonly button: string;
  // A build-time id carries no term: landing.mjs names its button.
  readonly entries: Readonly<Record<string, { readonly term?: string; readonly tip: string }>>;
}

let made = 0;

export function infoDot(doc: Document, id: string, words: DotWords): HTMLSpanElement {
  const tipId = `tip-${made++}`;
  const wrap = doc.createElement("span");
  wrap.className = "infodot-wrap";
  const button = doc.createElement("button");
  const attrs: Record<string, string> = {
    type: "button",
    class: "infodot",
    "data-infodot": id,
    "aria-label": fill(words.button, { term: words.entries[id]?.term ?? id }),
    "aria-expanded": "false",
    "aria-controls": tipId,
    "aria-describedby": tipId,
  };
  for (const [k, v] of Object.entries(attrs)) button.setAttribute(k, v);
  // The 16 px circled "i" of design-system.md: a copy of the glyph landing.mjs writes into every
  // build-time button, so the shapes are drawn in one place.
  const glyph = doc.querySelector("button.infodot > svg");
  if (glyph) button.append(glyph.cloneNode(true));
  const tip = doc.createElement("span");
  tip.className = "infodot-tip";
  tip.id = tipId;
  tip.hidden = true;
  wrap.append(button, tip);
  return wrap;
}

interface Dot {
  readonly wrap: HTMLElement;
  readonly button: HTMLElement;
  readonly tip: HTMLElement;
}

export function bindInfoDots(doc: Document, words: DotWords, timers: DotTimers): () => void {
  const open = new Map<HTMLElement, { byClick: boolean }>();
  const pending = new Map<HTMLElement, number>();
  const hovered = new Set<HTMLElement>();

  const dotOf = (target: EventTarget | null): Dot | null => {
    const el = target instanceof doc.defaultView!.Element ? (target as Element) : null;
    const wrap = el?.closest<HTMLElement>(".infodot-wrap") ?? null;
    const button = wrap?.querySelector<HTMLElement>("button[data-infodot]") ?? null;
    const tip = button ? doc.getElementById(button.getAttribute("aria-controls") ?? "") : null;
    return wrap && button && tip ? { wrap, button, tip } : null;
  };
  const cancel = (d: Dot): void => {
    const h = pending.get(d.button);
    if (h !== undefined) timers.clear(h);
    pending.delete(d.button);
  };
  const place = (d: Dot): void => {
    const view = doc.defaultView!;
    d.tip.style.left = "0px";
    d.tip.style.top = "";
    const b = d.button.getBoundingClientRect();
    const w = d.wrap.getBoundingClientRect();
    // Below the button, and below the element it follows when that sits on the same line.
    const prev = d.wrap.previousElementSibling?.getBoundingClientRect();
    const bottom = prev && prev.top < b.bottom ? Math.max(b.bottom, prev.bottom) : b.bottom;
    if (b.height > 0) d.tip.style.top = `${bottom - w.top + 4}px`;
    // Spec 09 (09:5.7): measured without the entrance transform (scale 0.97 shrinks the box, which hid a
    // 2 px overflow at 390 px), then clamped by placeTip; the tip grows from its own button.
    const natural = w.left + d.tip.offsetLeft;
    const shift = placeTip(natural, d.tip.offsetWidth, view.innerWidth);
    d.tip.style.left = `${shift}px`;
    d.tip.style.transformOrigin = `${Math.round(b.left + b.width / 2 - (natural + shift))}px 0`;
  };
  const show = (d: Dot, byClick: boolean): void => {
    cancel(d);
    const was = open.get(d.button);
    open.set(d.button, { byClick: byClick || (was?.byClick ?? false) });
    if (was) return;
    d.tip.textContent = words.entries[d.button.getAttribute("data-infodot") ?? ""]?.tip ?? "";
    // Task 16.10: while another popover is open, this one opens with no entrance.
    d.tip.style.transitionDuration = open.size > 1 ? "0ms" : "";
    d.tip.hidden = false;
    d.button.setAttribute("aria-expanded", "true");
    d.wrap.setAttribute("data-open", "");
    place(d);
  };
  const hide = (d: Dot): void => {
    cancel(d);
    if (!open.has(d.button)) return;
    open.delete(d.button);
    d.tip.hidden = true;
    d.tip.textContent = "";
    d.button.setAttribute("aria-expanded", "false");
    d.wrap.removeAttribute("data-open");
  };
  // The open popovers. A button the page has since removed (a card drawn again) is forgotten, so
  // it never counts as open.
  const all = (): Dot[] => {
    for (const b of [...open.keys()]) if (!b.isConnected) open.delete(b);
    for (const b of [...hovered]) if (!b.isConnected) hovered.delete(b);
    return [...open.keys()].map((b) => dotOf(b)).filter((d): d is Dot => d !== null);
  };

  const listeners: [string, (e: Event) => void][] = [
    ["pointerover", (e) => {
      const d = dotOf(e.target);
      if (!d || hovered.has(d.button)) return;
      hovered.add(d.button);
      if (open.has(d.button) || pending.has(d.button)) return;
      if (all().length > 0) show(d, false);
      else pending.set(d.button, timers.set(() => { pending.delete(d.button); show(d, false); }, OPEN_DELAY_MS));
    }],
    ["pointerout", (e) => {
      const d = dotOf(e.target);
      const into = dotOf((e as MouseEvent).relatedTarget);
      if (!d || into?.button === d.button) return;
      hovered.delete(d.button);
      cancel(d);
      if (doc.activeElement !== d.button && !open.get(d.button)?.byClick) hide(d);
    }],
    ["focusin", (e) => {
      // Focus moving anywhere closes every other popover, so none covers the focused control
      // (04:21.4, WCAG 2.4.11).
      for (const o of all()) if (o.button !== e.target) hide(o);
      for (const b of [...pending.keys()]) { const o = dotOf(b); if (o && b !== e.target) cancel(o); }
      const d = dotOf(e.target);
      if (d && e.target === d.button) show(d, false);
    }],
    ["focusout", (e) => {
      const d = dotOf(e.target);
      if (d && e.target === d.button && (e as FocusEvent).relatedTarget === null && !hovered.has(d.button)) hide(d);
    }],
    ["click", (e) => {
      const d = dotOf(e.target);
      if (!d || !d.button.contains(e.target as Node)) return;
      if (open.get(d.button)?.byClick) hide(d);
      else show(d, true);
    }],
    ["pointerdown", (e) => {
      for (const d of all()) if (!d.wrap.contains(e.target as Node)) hide(d);
      for (const b of [...pending.keys()]) { const d = dotOf(b); if (d && !d.wrap.contains(e.target as Node)) cancel(d); }
    }],
    ["keydown", (e) => {
      if ((e as KeyboardEvent).key !== "Escape") return;
      for (const d of all()) hide(d);
      for (const b of [...pending.keys()]) { const d = dotOf(b); if (d) cancel(d); }
    }],
  ];
  for (const [type, fn] of listeners) doc.addEventListener(type, fn);
  return () => {
    for (const [type, fn] of listeners) doc.removeEventListener(type, fn);
    for (const h of pending.values()) timers.clear(h);
    pending.clear();
    open.clear();
    hovered.clear();
  };
}

// Spec 09 (P9.9): the shift that keeps a tip of the given width, whose unshifted left edge is at
// `left`, inside the viewport with an EDGE margin. A tip wider than the room starts at EDGE.
export function placeTip(left: number, width: number, viewportWidth: number): number {
  let shift = 0;
  if (left + width > viewportWidth - EDGE) shift = viewportWidth - EDGE - (left + width);
  if (left + shift < EDGE) shift = EDGE - left;
  return shift;
}
