// P9.6 and P9.9: reason rows read as questions with answers, with the record hashes behind a nested
// disclosure; and an open tooltip stays inside the viewport (spec 09, component 5). Generated results
// and copy come from the spec 04 strategies; each run renders into a new jsdom document.
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { expect, test } from "vitest";
import { placeTip } from "../../apps/web/src/ui/infodot.ts";
import { renderReasonPanel } from "../../apps/web/src/ui/reason-panel.ts";
import { fcParams } from "../04-haunted-directory/fc-settings.ts";
import { SIGNALS, renderWorldArb } from "../04-haunted-directory/strategies.ts";

const questionsArb = fc.tuple(...SIGNALS.map(() => fc.string({ minLength: 1, maxLength: 30 }).filter((s) => s.trim() !== "")))
  .map((qs) => Object.fromEntries(SIGNALS.map(([name], i) => [name, `${qs[i]!.trim()}?`])));

test("P9.6 | Validates: 09:5.1 | each reason row starts with its question, then its answer, and hides the record hashes", () => {
  fc.assert(
    fc.property(renderWorldArb(), questionsArb, fc.string({ minLength: 1, maxLength: 20 }), (w, questions, showHashes) => {
      const doc = new JSDOM("<!doctype html><body></body>").window.document;
      const content = { ...w.content, questions, panel: { ...w.content.panel, showHashes } };
      const panel = renderReasonPanel(w.result, content, w.replayHashes, doc, "p");
      const rows = [...panel.querySelectorAll("[data-reason-signal]")];
      expect(rows.length).toBe(w.result.reasons.length);
      w.result.reasons.forEach((reason, i) => {
        const head = rows[i]!.querySelector(".reason-head")!;
        const question = head.querySelector('[data-field="question"]')!.textContent;
        const answer = head.querySelector('[data-field="status"]')!.textContent;
        expect(question).toBe(questions[reason.signal]);
        expect(answer).toBe(content.statuses[reason.status]);
        expect(head.textContent!.startsWith(`${question} ${answer}`)).toBe(true);
        for (const hash of rows[i]!.querySelectorAll("[data-evidence-hash]")) {
          const details = hash.closest("details");
          expect(details, "every record hash is inside a disclosure").not.toBeNull();
          expect(details!.open).toBe(false);
          expect(details!.querySelector("summary")!.textContent).toBe(showHashes);
        }
      });
    }),
    fcParams,
  );
});

test("P9.9 | Validates: 09:5.7 | a tip stays at least 8 px inside both edges of the viewport", () => {
  fc.assert(
    fc.property(fc.integer({ min: 320, max: 1920 }), fc.integer({ min: 40, max: 320 }), fc.double({ min: 0, max: 1, noNaN: true }),
      (viewport, width, at) => {
        const tipWidth = Math.min(width, viewport - 16);
        const left = Math.round(at * viewport);
        const shift = placeTip(left, tipWidth, viewport);
        expect(left + shift).toBeGreaterThanOrEqual(8);
        expect(left + shift + tipWidth).toBeLessThanOrEqual(viewport - 8);
      }),
    { ...fcParams, examples: [[390, 320, 72 / 390]] },
  );
});
