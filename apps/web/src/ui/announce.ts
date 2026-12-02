// The polite live region (spec 04 task 9.1, 04:14.3). When a verdict appears or changes on a card,
// the page writes one sentence into the region: the listing's name, the plain label, the Ghost
// Score and the count of reasons found, from content/haunted-directory/page.json
// "card.announce" (or "card.announceNoName" for a listing with no name). Text only.
import type { CheckResult } from "../engine/protocol.js";
import { fill, type UiContent } from "./content.js";

export function announcement(result: CheckResult, listing: Readonly<Record<string, unknown>>, content: UiContent): string {
  const name = typeof listing.name === "string" && listing.name.trim() !== "" ? listing.name : null;
  const n = result.reasons.filter((r) => r.status === "fired").length;
  const count = fill(n === 1 ? content.card.firedCount.one : content.card.firedCount.other, { count: String(n) });
  const template = (name === null ? content.card.announceNoName : content.card.announce) ?? "{label}";
  return fill(template, {
    name: name ?? "",
    label: content.labels[result.label],
    score: fill(content.card.score, { score: String(result.score) }),
    count,
  });
}

// One region for the page, visually hidden by the .visually-hidden rule of styles.css and still
// in the accessibility tree.
export function renderLiveRegion(doc: Document): HTMLElement {
  const region = doc.createElement("div");
  region.className = "visually-hidden";
  region.setAttribute("data-field", "announce");
  region.setAttribute("role", "status");
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-atomic", "true");
  return region;
}
