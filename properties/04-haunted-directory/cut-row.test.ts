// P4.15: a cut evidence row loses and changes nothing (spec 04 task 13.3). Validates: 04:19.5.
//
// Contract fixed here for task 13.3:
// - cutRow(sentence) in apps/web/src/ui/build-panel.ts returns { first, rest } with
//   first + rest === sentence, always.
// - A cut point is a full stop, question mark, exclamation mark or colon followed by a whitespace
//   character. rest is "" when the sentence is at most CUT_AFTER (160) characters, or holds no cut
//   point, or holds only whitespace after its first cut point; otherwise first ends with the first
//   cut point's mark and holds no earlier cut point.
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { CUT_AFTER, cutRow } from "../../apps/web/src/ui/build-panel.ts";
import { fcParams, profile } from "./fc-settings.ts";
import { NON_ASCII } from "./strategies.ts";

const RUNS = `(${profile} profile, ${fcParams.numRuns} runs)`;
const MARKS = [".", "?", "!", ":"];
const SPACES = [" ", "\t", "\n", "\u00a0", "\u2003"];

// The model: the index of the first mark followed by whitespace, or -1.
function firstCut(s: string): number {
  for (let i = 0; i < s.length - 1; i++) if (MARKS.includes(s[i]!) && /\s/.test(s[i + 1]!)) return i;
  return -1;
}

// Text built from words, marks (often right before a space, sometimes not, as in "02:3.7") and
// whitespace of several kinds, so cut points land anywhere, and lengths straddle 160.
const piece = fc.oneof(
  { weight: 6, arbitrary: fc.stringMatching(/^[A-Za-z0-9_+#()'"{}<>/=-]{1,12}$/) },
  { weight: 2, arbitrary: fc.constantFrom(...SPACES) },
  { weight: 2, arbitrary: fc.constantFrom(...MARKS) },
  { weight: 1, arbitrary: fc.constantFrom(...NON_ASCII) },
);
const sentence = fc.oneof(
  fc.array(piece, { maxLength: 40 }).map((p) => p.join("")),
  fc.array(piece, { minLength: 30, maxLength: 400 }).map((p) => p.join("").slice(0, 2_000)),
);

describe("P4.15", () => {
  test(`P4.15 | Validates: 04:19.5 | cutRow keeps every character and cuts only a long row at its first cut point ${RUNS}`, () => {
    fc.assert(
      fc.property(sentence, (s) => {
        const { first, rest } = cutRow(s);
        expect(first + rest).toBe(s);
        const i = firstCut(s);
        const cuts = s.length > CUT_AFTER && i >= 0 && s.slice(i + 1).trim() !== "";
        if (!cuts) {
          expect(rest).toBe("");
          return;
        }
        expect(first).toBe(s.slice(0, i + 1));
        expect(firstCut(first + " ")).toBe(first.length - 1);
      }),
      { ...fcParams, examples: [["x".repeat(161)], [`${"a".repeat(170)}. `], [`P2.3 (validates 02:2.4, 02:3.2) failed at ed90792+dirty with counterexample AssertionError: ${"b".repeat(150)}`]] },
    );
  });

  test("P4.15 | Validates: 04:19.5 | a real pbt-failure row is cut before its counterexample", () => {
    const row = `P2.13 (validates 02:2.5, 02:3.7, 02:9.1) failed at ed90792+dirty with counterexample AssertionError: {'detail': 'NPPES returns no record, and the Deactivation File lists this NPI. The rest.'}`;
    const { first, rest } = cutRow(row);
    expect(first).toBe("P2.13 (validates 02:2.5, 02:3.7, 02:9.1) failed at ed90792+dirty with counterexample AssertionError:");
    expect(rest.startsWith(" {'detail'")).toBe(true);
    expect(cutRow("Task 13.1 done: The payoff line")).toEqual({ first: "Task 13.1 done: The payoff line", rest: "" });
  });
});
