// P4.10: the ghost guide shows one step, and keeps the plain line (design.md "Ghost guide",
// 04:7.1, 04:7.2, 04:7.3). Every page state and card state of 04:8.1 is generated as a
// GuideSituation of src/ui/guide.ts, with generated guide words and generated sentences for the
// parts the page passes in (the 04:6.3 location, the 04:5.4, 04:6.5, 04:6.6 and 04:6.10
// sentences, the 04:8.6 lines), so the test holds none of the English that content/ owns. Each
// run renders into a new jsdom document, as render.test.ts does.
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { GuideWords } from "../../apps/web/src/ui/content.ts";
import { guideFor, renderGuide, type GuideSituation, type GuideStateName } from "../../apps/web/src/ui/guide.ts";
import { fcParams, profile } from "./fc-settings.ts";
import { isOneSentence } from "./guide-words.ts";

// Error and empty states of 04:8.1 (04:7.2): "not checked" is the empty state.
const ERROR_OR_EMPTY: ReadonlySet<GuideStateName> = new Set(["notChecked", "invalidPaste", "pasteRefused", "engineFailed"]);

function charRange(first: string, last: string): string {
  const from = first.charCodeAt(0);
  const to = last.charCodeAt(0);
  return String.fromCharCode(...Array.from({ length: to - from + 1 }, (_, i) => from + i));
}
const LETTERS = `${charRange("a", "z")}${charRange("A", "Z")}éñüЖ`;
const word = fc.string({ unit: fc.constantFrom(...LETTERS), minLength: 1, maxLength: 9 });
const words = (min: number, max: number) => fc.array(word, { minLength: min, maxLength: max }).map((ws) => ws.join(" "));
const sentence = fc.tuple(words(1, 8), fc.constantFrom(".", "?")).map(([w, end]) => `${w}${end}`);
const sentences = fc.array(sentence, { minLength: 1, maxLength: 3 }).map((s) => s.join(" "));
const mb = fc.tuple(fc.nat({ max: 99 }), fc.nat({ max: 9 })).map(([a, b]) => `${a}.${b}`);
// A plain template with both progress placeholders somewhere in it.
const queuedPlain = fc.tuple(words(1, 4), words(1, 3), words(0, 3)).map(([a, b, c]) => `${a} {loaded} ${b} {total} ${c}`.trim() + ".");

const entry = fc.record({ playful: sentences, plain: sentences });
const withNext = fc.record({ playful: sentences, next: sentence });
const guideWordsArb: fc.Arbitrary<GuideWords> = fc.record({
  engineLoading: entry,
  notChecked: entry,
  checksQueued: fc.record({ playful: sentences, plain: queuedPlain, next: sentence }),
  checking: entry,
  ghost: entry,
  likelyGhost: entry,
  recordsMatch: entry,
  unknownCandidates: entry,
  unknownUnrecorded: withNext,
  invalidPaste: entry,
  pasteRefused: withNext,
  engineFailed: withNext,
});

const situationArb: fc.Arbitrary<GuideSituation> = fc.oneof(
  fc.constant({ state: "engineLoading" as const }),
  fc.constant({ state: "notChecked" as const }),
  fc.record({ state: fc.constant("checksQueued" as const), loaded: mb, total: mb }),
  fc.constant({ state: "checking" as const }),
  fc.constant({ state: "ghost" as const }),
  fc.constant({ state: "ghostTombstone" as const }),
  fc.constant({ state: "likelyGhost" as const }),
  fc.constant({ state: "recordsMatch" as const }),
  fc.constant({ state: "unknownCandidates" as const }),
  fc.record({ state: fc.constant("unknownUnrecorded" as const), sentence: sentences }),
  fc.record({ state: fc.constant("invalidPaste" as const), location: sentences }),
  fc.record({ state: fc.constant("pasteRefused" as const), sentence: sentences }),
  fc.record({ state: fc.constant("engineFailed" as const), message: fc.array(sentences, { minLength: 1, maxLength: 4 }) }),
);

const norm = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();

// Hidden from a visitor: the hidden attribute, aria-hidden, or an inline display none or
// visibility hidden on the element or an ancestor inside the guide.
function hiddenWithin(el: Element, root: Element): boolean {
  for (let n: Element | null = el; n !== null; n = n === root ? null : n.parentElement) {
    if (n.hasAttribute("hidden") || n.getAttribute("aria-hidden") === "true") return true;
    const style = (n as HTMLElement).style;
    if (style !== undefined && (style.display === "none" || style.visibility === "hidden")) return true;
  }
  return false;
}

let dom: JSDOM;
beforeAll(() => {
  dom = new JSDOM("<!doctype html><html><head></head><body></body></html>");
});
afterAll(() => {
  dom.window.close();
});

describe("P4.10", () => {
  test(`P4.10 | Validates: 04:7.1, 04:7.2, 04:7.3 | The ghost guide shows one step, and keeps the plain line (${profile} profile, ${fcParams.numRuns} runs)`, () => {
    fc.assert(
      fc.property(situationArb, guideWordsArb, (situation, gw) => {
        const lines = guideFor(situation, gw);

        // Exactly one next step, one sentence (04:7.1).
        expect(lines.plain.length).toBeGreaterThanOrEqual(1);
        expect(Number.isInteger(lines.next)).toBe(true);
        expect(lines.next).toBeGreaterThanOrEqual(0);
        expect(lines.next).toBeLessThan(lines.plain.length);
        expect(isOneSentence(lines.plain[lines.next]!), `next step "${lines.plain[lines.next]}"`).toBe(true);
        expect(norm(lines.plain.join(" "))).not.toBe("");

        // Two lines for an error or empty state (04:7.2).
        if (ERROR_OR_EMPTY.has(situation.state)) {
          expect(lines.playful, situation.state).not.toBeNull();
          expect(norm(lines.playful)).not.toBe("");
        }

        // On the page: one next step, and the plain line visible whenever the playful line is (04:7.3).
        const doc = dom.window.document.implementation.createHTMLDocument("");
        const root = renderGuide(lines, doc);
        doc.body.append(root);
        expect(root.matches("[data-guide]")).toBe(true);
        const next = root.querySelectorAll("[data-guide-next]");
        expect(next.length).toBe(1);
        expect(norm(next[0]!.textContent)).toBe(norm(lines.plain[lines.next]));
        const plain = root.querySelectorAll('[data-guide-line="plain"]');
        const playful = root.querySelectorAll('[data-guide-line="playful"]');
        expect(plain.length).toBe(1);
        expect(plain[0]!.contains(next[0]!)).toBe(true);
        expect(norm(plain[0]!.textContent)).toBe(norm(lines.plain.join(" ")));
        expect(hiddenWithin(plain[0]!, root)).toBe(false);
        expect(hiddenWithin(next[0]!, root)).toBe(false);
        if (lines.playful === null) {
          expect(playful.length).toBe(0);
        } else {
          expect(playful.length).toBe(1);
          expect(norm(playful[0]!.textContent)).toBe(norm(lines.playful));
          expect(hiddenWithin(playful[0]!, root)).toBe(false);
        }
        expect(root.querySelectorAll("[data-guide-line]").length).toBe(lines.playful === null ? 1 : 2);
      }),
      fcParams,
    );
  });
});
