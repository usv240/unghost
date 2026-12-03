// The payoff line under "The demo directory" (spec 04 task 13.1, 04:8.14, 04:14.11, design
// revision 10). Pure: from the demo card states it gives the line to show once every demo check
// has finished, or null while any card is unchecked, checking or in error.
import type { CheckResult } from "../engine/protocol.js";
import type { CardState } from "../state/machine.js";
import { fill } from "./content.js";

type Label = CheckResult["label"];

// The order of the label counts (04:8.14).
const ORDER: readonly Label[] = ["GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"];

// content/haunted-directory/page.json "payoff".
export interface PayoffWords {
  readonly headline: string; // "{count}", "{total}"
  readonly part: string;     // "{label}", "{count}"
  readonly announce: string; // "{verdict}", "{headline}", "{parts}": the live region write of 04:14.11
}

export interface Payoff {
  readonly count: number;
  readonly total: number;
  readonly headline: string;
  readonly parts: readonly string[];
}

export function payoffLine(cards: readonly CardState[], words: PayoffWords, labels: Readonly<Record<Label, string>>): Payoff | null {
  if (cards.length === 0) return null;
  const counts = new Map<Label, number>(ORDER.map((l) => [l, 0]));
  for (const card of cards) {
    if (card.kind !== "verdict") return null;
    counts.set(card.result.label, (counts.get(card.result.label) ?? 0) + 1);
  }
  const count = (counts.get("GHOST") ?? 0) + (counts.get("LIKELY_GHOST") ?? 0);
  const total = cards.length;
  return {
    count,
    total,
    headline: fill(words.headline, { count: String(count), total: String(total) }),
    parts: ORDER.map((l) => fill(words.part, { label: labels[l], count: String(counts.get(l) ?? 0) })),
  };
}

// The one live region write of 04:14.11: the verdict announcement that completed the checks, then
// the payoff headline and its label counts.
export function payoffAnnouncement(verdict: string, payoff: Payoff, words: PayoffWords): string {
  return fill(words.announce, { verdict, headline: payoff.headline, parts: payoff.parts.join(" ") });
}