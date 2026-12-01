// The tombstone's epitaph (spec 04, design "Listing card and the signature moment", 04:4.12 to
// 04:4.14). Built only from the fixed words of content/haunted-directory/page.json
// "card.epitaph" and the reason's `deactivated_on`: it parses no `detail` sentence, reads no
// Deactivation File row and adds no word about a person. P4.4 tests it.
import type { Reason } from "../engine/protocol.js";
import { fill, type UiMonths } from "./content.js";
import { formatUiDate } from "./date.js";

// content/haunted-directory/page.json "card.epitaph": the words of 04:4.12 and 04:4.13.
export interface EpitaphWords {
  readonly undated: string; // 04:4.12
  readonly dated: string;   // 04:4.13, "{date}"
}

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// The 04:4.13 words with the date in the UI form when the reason carries an ISO 8601 date in
// `deactivated_on` (after the spec 02 change), and the 04:4.12 words otherwise.
export function epitaph(reason: Reason, words: EpitaphWords, months: UiMonths): string {
  const on = reason.deactivated_on;
  if (on === undefined || !ISO_DATE_ONLY.test(on)) return words.undated;
  let date: string;
  try {
    date = formatUiDate(on, months);
  } catch {
    return words.undated;
  }
  return fill(words.dated, { date });
}
