// The tombstone's epitaph (spec 04, design "Listing card and the signature moment", 04:4.12 to
// 04:4.14). Task 6.2 stub: task 6.4 implements it.
import type { Reason } from "../engine/protocol.js";
import type { UiMonths } from "./content.js";

// content/haunted-directory/page.json "card.epitaph": the words of 04:4.12 and 04:4.13.
export interface EpitaphWords {
  readonly undated: string; // 04:4.12
  readonly dated: string;   // 04:4.13, "{date}"
}

export function epitaph(_reason: Reason, _words: EpitaphWords, _months: UiMonths): string {
  throw new Error("NotImplemented");
}
