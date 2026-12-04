// The run-time places of the Info_Buttons (spec 04 requirement 21, design revision 11, "Info button
// places"): each glossary id, the selector of the element it explains, and whether the button goes
// right after that element or inside it at the end. `placeDots` is idempotent: a place that
// already holds its button is skipped, so it can run after every render and on every DOM change.
import { infoDot, type DotWords } from "./infodot.js";

export interface DotPlace {
  readonly id: string;
  readonly selector: string;
  readonly at: "after" | "inside";
  // When set, only the first match inside each element of this selector is a place.
  readonly first?: string;
  // Spec 09 (09:5.5): only the first match in the page is a place, so a term is explained once, on the
  // first card, not on every card.
  readonly once?: boolean;
}

// The verdict label's glossary id, by the exact spec 02 label beside it (.label-code).
export const LABEL_DOT_IDS: Readonly<Record<string, string>> = {
  GHOST: "label-ghost",
  LIKELY_GHOST: "label-likely-ghost",
  RECORDS_MATCH: "label-records-match",
  UNKNOWN: "label-unknown",
};

// The label place: its id comes from LABEL_DOT_IDS.
export const LABEL_PLACE = '[data-field="label"] > strong';

// Spec 09 (09:5.5, the judge's fix 4): an Info_Button only on a word a newcomer may not know, and on the
// first card only. Section headings and plain buttons carry none.
export const DOT_PLACES: readonly DotPlace[] = [
  { id: "technical-view", selector: '[data-action="toggle-view"]', at: "after" },
  { id: "ghost-score", selector: '[data-field="score"]', at: "inside", once: true },
  { id: "deactivated", selector: '[data-field="epitaph"]', at: "inside", once: true },
  { id: "reasons-found", selector: '[data-field="fired-count"]', at: "inside", once: true },
  { id: "sha256", selector: "[data-evidence-hash] > .hash", at: "after", first: ".reason-panel", once: true },
  { id: "candidates", selector: '[data-field="candidates-prompt"]', at: "inside", once: true },
  { id: "at-least", selector: '[data-field="payoff-headline"] > span:first-child', at: "after" },
];
// Every glossary id a run-time place can use.
export const RUNTIME_DOT_IDS: readonly string[] = [...DOT_PLACES.map((p) => p.id), ...Object.values(LABEL_DOT_IDS)];

const has = (el: Element, at: "after" | "inside"): boolean =>
  (at === "after" ? el.nextElementSibling : el.lastElementChild)?.classList.contains("infodot-wrap") === true;

function put(el: Element, at: "after" | "inside", id: string, doc: Document, words: DotWords): void {
  if (has(el, at) || words.entries[id] === undefined) return;
  const dot = infoDot(doc, id, words);
  if (at === "after") el.after(dot);
  else el.append(dot);
}

export function placeDots(root: ParentNode, doc: Document, words: DotWords): void {
  for (const p of DOT_PLACES) {
    const els = p.first
      ? Array.from(root.querySelectorAll(p.first)).map((s) => s.querySelector(p.selector)).filter((e): e is Element => e !== null)
      : Array.from(root.querySelectorAll(p.selector));
    for (const el of p.once ? els.slice(0, 1) : els) put(el, p.at, p.id, doc, words);
  }
  // Each label is explained on its first card only (09:5.5).
  const seen = new Set<string>();
  for (const strong of Array.from(root.querySelectorAll(LABEL_PLACE))) {
    const id = LABEL_DOT_IDS[strong.parentElement?.querySelector(".label-code")?.textContent ?? ""];
    if (!id) continue;
    if (seen.has(id) && !has(strong, "after")) continue;
    seen.add(id);
    put(strong, "after", id, doc, words);
  }
}
