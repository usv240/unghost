// P4.14: the payoff line counts the ghost labels, and only when every check is done (spec 04
// task 13.1). Validates: 04:8.14, 04:14.11.
//
// Contract fixed here for task 13.1:
// - payoffLine(cards, words, labels) in apps/web/src/ui/payoff.ts takes the demo card states in
//   manifest order, the words of content/haunted-directory/page.json "payoff" ({ headline, part })
//   and the plain label names of labels.json. It returns null when any card is not a verdict, and
//   otherwise { count, total, headline, parts }: count is the number of GHOST and LIKELY_GHOST
//   verdicts, total the number of cards, headline the headline template with {count} and {total}
//   filled, parts one filled part template ({label}, {count}) per label in the order GHOST,
//   LIKELY_GHOST, RECORDS_MATCH, UNKNOWN, zero counts included.
// - The headline and the parts are what the live region of 04:14.11 announces, so the property
//   over them covers the announced text as well as the shown text.
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { CheckResult } from "../../apps/web/src/engine/protocol.ts";
import type { CardState } from "../../apps/web/src/state/machine.ts";
import { fill } from "../../apps/web/src/ui/content.ts";
import { payoffLine, type PayoffWords } from "../../apps/web/src/ui/payoff.ts";
import { fcParams, profile } from "./fc-settings.ts";
import { LABELS, digitFreeText } from "./strategies.ts";

type Label = CheckResult["label"];
const RUNS = `(${profile} profile, ${fcParams.numRuns} runs)`;
const GHOSTLY: readonly Label[] = ["GHOST", "LIKELY_GHOST"];

// Only the label matters to the payoff; the rest of the result is a fixed minimal shape.
const verdict = (label: Label): CardState => ({
  kind: "verdict",
  result: { label, score: 0, reasons: [] } as unknown as CheckResult,
  evidenceLines: [],
});

const cardArb: fc.Arbitrary<CardState> = fc.oneof(
  { weight: 6, arbitrary: fc.constantFrom(...LABELS).map(verdict) },
  { weight: 1, arbitrary: fc.constant<CardState>({ kind: "unchecked" }) },
  { weight: 1, arbitrary: fc.constant<CardState>({ kind: "checking" }) },
  { weight: 1, arbitrary: fc.constant<CardState>({ kind: "error", exitCode: 1, errorClass: null }) },
);

// Templates with markup characters and non-ASCII letters around the placeholders; no digits, so a
// number in the output can only come from a placeholder.
const wordsArb: fc.Arbitrary<PayoffWords> = fc.record({
  headline: fc.tuple(digitFreeText, digitFreeText, digitFreeText).map(([a, b, c]) => `${a}{count}${b}{total}${c}`),
  part: fc.tuple(digitFreeText, digitFreeText).map(([a, b]) => `{label}${a}{count}${b}`),
  announce: fc.constant("{verdict} {headline}. {parts}"),
});
const labelsArb: fc.Arbitrary<Record<Label, string>> = fc.record({
  GHOST: digitFreeText,
  LIKELY_GHOST: digitFreeText,
  RECORDS_MATCH: digitFreeText,
  UNKNOWN: digitFreeText,
});

describe("P4.14", () => {
  test(`P4.14 | Validates: 04:8.14, 04:14.11 | the payoff line counts GHOST and LIKELY_GHOST, only when every card holds a verdict ${RUNS}`, () => {
    fc.assert(
      fc.property(fc.array(cardArb, { minLength: 1, maxLength: 12 }), wordsArb, labelsArb, (cards, words, labels) => {
        const got = payoffLine(cards, words, labels);
        if (cards.some((c) => c.kind !== "verdict")) {
          expect(got).toBeNull();
          return;
        }
        const of = (l: Label) => cards.filter((c) => c.kind === "verdict" && c.result.label === l).length;
        const count = of("GHOST") + of("LIKELY_GHOST");
        expect(got).not.toBeNull();
        expect(got!.count).toBe(count);
        expect(got!.total).toBe(cards.length);
        expect(got!.headline).toBe(fill(words.headline, { count: String(count), total: String(cards.length) }));
        expect(got!.parts).toEqual(LABELS.map((l) => fill(words.part, { label: labels[l], count: String(of(l)) })));
        expect(LABELS.map(of).reduce((a, b) => a + b, 0)).toBe(cards.length);
        expect(count).toBe(GHOSTLY.map(of).reduce((a, b) => a + b, 0));
      }),
      fcParams,
    );
  });

  test("P4.14 | Validates: 04:8.14 | the six demo labels give the user's line: at least 4 of 6", () => {
    const words = { headline: "At least {count} of {total} listings look like ghosts", part: "{label}: {count}.", announce: "{verdict} {headline}. {parts}" };
    const labels = { GHOST: "Ghost", LIKELY_GHOST: "Likely ghost", RECORDS_MATCH: "Records match", UNKNOWN: "Unknown" };
    const demo: Label[] = ["GHOST", "GHOST", "GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"];
    const got = payoffLine(demo.map(verdict), words, labels);
    expect(got?.headline).toBe("At least 4 of 6 listings look like ghosts");
    expect(got?.parts).toEqual(["Ghost: 3.", "Likely ghost: 1.", "Records match: 1.", "Unknown: 1."]);
  });
});
