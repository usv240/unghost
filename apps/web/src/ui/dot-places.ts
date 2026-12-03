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

export const DOT_PLACES: readonly DotPlace[] = [
  { id: "demo-directory", selector: "#directory-heading", at: "inside" },
  { id: "technical-view", selector: '[data-action="toggle-view"]', at: "after" },
  { id: "ghost-score", selector: '[data-field="score"]', at: "inside" },
  { id: "deactivated", selector: '[data-field="epitaph"]', at: "inside" },
  { id: "reasons-found", selector: '[data-field="fired-count"]', at: "inside" },
  { id: "sha256", selector: "[data-evidence-hash] > .hash", at: "after", first: ".reason-panel" },
  { id: "candidates", selector: '[data-field="candidates-prompt"]', at: "inside" },
  { id: "at-least", selector: '[data-field="payoff-headline"] > span:first-child', at: "after" },
  { id: "report", selector: '[data-action="show-report"]', at: "after" },
  { id: "paste", selector: "#paste-heading", at: "inside" },
  { id: "how-built", selector: "#build-panel-heading", at: "inside" },
  { id: "evidence-log", selector: ".build-panel > h3:has(+ .evidence-rows)", at: "inside" },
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
    for (const el of els) put(el, p.at, p.id, doc, words);
  }
  for (const strong of Array.from(root.querySelectorAll(LABEL_PLACE))) {
    const id = LABEL_DOT_IDS[strong.parentElement?.querySelector(".label-code")?.textContent ?? ""];
    if (id) put(strong, "after", id, doc, words);
  }
}
