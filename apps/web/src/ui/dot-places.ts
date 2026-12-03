// The run-time places of the Info_Buttons (spec 04 requirement 21, design revision 11, "Info button
// places"): each glossary id, the selector of the element it explains, and whether the button goes
// right after that element or inside it at the end. `placeDots` is idempotent: a place that
// already holds its button is skipped, so it can run after every render and on every DOM change.
import type { DotWords } from "./infodot.js";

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
  { id: "report", selector: '[data-action="copy-report"]', at: "after" },
  { id: "paste", selector: "#paste-heading", at: "inside" },
  { id: "how-built", selector: "#build-panel-heading", at: "inside" },
  { id: "evidence-log", selector: ".build-panel > h3:has(+ .evidence-rows)", at: "inside" },
];

// Every glossary id a run-time place can use.
export const RUNTIME_DOT_IDS: readonly string[] = [...DOT_PLACES.map((p) => p.id), ...Object.values(LABEL_DOT_IDS)];

export function placeDots(_root: ParentNode, _doc: Document, _words: DotWords): void {
  throw new Error("NotImplemented");
}
