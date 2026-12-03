// P4.16: an Info_Button opens and closes by the toggletip rules, and its text is only text (spec 04
// task 15.1, design revision 11). Validates: 04:21.2, 04:21.3, 04:21.4, 04:21.6.
//
// The model, per button: open, opened by a click, a pointer resting on it, a 400 ms timer
// pending; and the focused button. A focus move closes every popover but the focused one's. The actions are dispatched on one jsdom document, bound once
// for the whole test (a new JSDOM window per run is never freed), with the words object and the
// timers swapped in for each run.
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { afterAll, describe, expect, test } from "vitest";
import { bindInfoDots, infoDot, OPEN_DELAY_MS, type DotTimers, type DotWords } from "../../apps/web/src/ui/infodot.ts";
import { fcParams, profile } from "./fc-settings.ts";

const RUNS = `(${profile} profile, ${fcParams.numRuns} runs)`;
const dom = new JSDOM("<!doctype html><html><body></body></html>");
const doc = dom.window.document;
const win = dom.window;

// Timers driven by the test: "advance" runs every pending timer whose time has come.
interface Pending { id: number; at: number; run: () => void }
let now = 0;
let pending: Pending[] = [];
let nextHandle = 1;
const timers: DotTimers = {
  set: (run, ms) => {
    const id = nextHandle++;
    pending.push({ id, at: now + ms, run });
    return id;
  },
  clear: (handle) => {
    pending = pending.filter((p) => p.id !== handle);
  },
};
function advance(ms: number): void {
  now += ms;
  const due = pending.filter((p) => p.at <= now).sort((a, b) => a.at - b.at);
  pending = pending.filter((p) => p.at > now);
  for (const p of due) p.run();
}

const words: { button: string; entries: Record<string, { term: string; tip: string }> } = { button: "About {term}", entries: {} };
let unbind: (() => void) | null = null;
afterAll(() => unbind?.());

// Generated words hold markup characters and non-ASCII letters, so a tip that became markup or
// lost a character is seen.
const textArb = fc.string({ unit: fc.constantFrom("a", "b", "Z", " ", "<", ">", "&", "\"", "'", "/", "é", "ß", "語", "1"), minLength: 1, maxLength: 200 })
  .filter((s) => s.trim().length > 0);
const termArb = fc.string({ unit: fc.constantFrom("a", "B", " ", "é", "<", "&"), minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0);

type Action =
  | { type: "enter"; i: number }
  | { type: "leave"; i: number }
  | { type: "advance" }
  | { type: "focus"; i: number }
  | { type: "blur" }
  | { type: "click"; i: number }
  | { type: "escape" }
  | { type: "outside" };

const actionArb = (n: number): fc.Arbitrary<Action> => {
  const i = fc.integer({ min: 0, max: n - 1 });
  return fc.oneof(
    i.map((x) => ({ type: "enter", i: x }) as Action),
    i.map((x) => ({ type: "leave", i: x }) as Action),
    fc.constant<Action>({ type: "advance" }),
    i.map((x) => ({ type: "focus", i: x }) as Action),
    fc.constant<Action>({ type: "blur" }),
    i.map((x) => ({ type: "click", i: x }) as Action),
    fc.constant<Action>({ type: "escape" }),
    fc.constant<Action>({ type: "outside" }),
  );
};

interface Model { open: boolean; byClick: boolean; hover: boolean; timer: boolean }

function pointer(type: string, target: Element, related: Element | null): void {
  target.dispatchEvent(new win.MouseEvent(type, { bubbles: true, cancelable: true, relatedTarget: related }));
}

describe("P4.16", () => {
  test(`P4.16 | Validates: 04:21.2, 04:21.3, 04:21.4, 04:21.6 | an Info_Button opens and closes by the toggletip rules, and its text is only text ${RUNS}`, () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ term: termArb, tip: textArb }), { minLength: 1, maxLength: 3 }),
        fc.integer({ min: 1, max: 3 }).chain((n) => fc.tuple(fc.constant(n), fc.array(actionArb(n), { maxLength: 30 }))),
        (entries, [nWanted, actions]) => {
          const n = Math.min(nWanted, entries.length);
          // Actions name buttons 0 to nWanted - 1; with fewer entries they fold onto the ones that exist.
          const fold = (a: Action): Action => ("i" in a ? { ...a, i: a.i % n } : a);
          // A fresh page for this run, on the one bound document.
          doc.body.replaceChildren();
          pending = [];
          now = 0;
          words.entries = {};
          entries.forEach((e, k) => { words.entries[`id-${k}`] = e; });
          if (unbind === null) unbind = bindInfoDots(doc, words as DotWords, timers);
          const outside = doc.createElement("button");
          outside.type = "button";
          doc.body.append(outside);
          outside.focus();
          const wraps = Array.from({ length: n }, (_, k) => {
            const p = doc.createElement("p");
            p.append(`Term ${k} `, infoDot(doc, `id-${k}`, words as DotWords));
            doc.body.append(p);
            return p.lastElementChild as HTMLElement;
          });
          const buttons = wraps.map((w) => w.querySelector("button") as HTMLButtonElement);
          const tips = buttons.map((b) => doc.getElementById(b.getAttribute("aria-controls") ?? "") as HTMLElement);
          const model: Model[] = wraps.map(() => ({ open: false, byClick: false, hover: false, timer: false }));
          let focused: number | null = null;

          // The static contract of 04:21.2 and 04:21.6.
          buttons.forEach((b, k) => {
            expect(b.tagName).toBe("BUTTON");
            expect(b.getAttribute("type")).toBe("button");
            expect(b.getAttribute("aria-label")).toBe(`About ${entries[k]!.term}`);
            expect(b.hasAttribute("title")).toBe(false);
            expect(tips[k]).not.toBeNull();
            expect(b.getAttribute("aria-describedby")).toBe(tips[k]!.id);
          });
          expect(new Set(tips.map((t) => t.id)).size).toBe(n);

          const openAny = () => model.some((m) => m.open);
          const close = (m: Model) => { m.open = false; m.byClick = false; m.timer = false; };
          // 04:21.4 (task 15.5): focus moving to any element closes every popover but that
          // element's own, so an open popover never covers the focused control.
          const focusMoves = (to: number | null) => {
            model.forEach((m, k) => { if (k !== to) close(m); });
            focused = to;
          };

          for (const a of actions.map(fold)) {
            switch (a.type) {
              case "enter": {
                const m = model[a.i]!;
                if (m.hover) break;
                m.hover = true;
                if (!m.open) {
                  if (openAny()) m.open = true;
                  else m.timer = true;
                }
                pointer("pointerover", buttons[a.i]!, outside);
                break;
              }
              case "leave": {
                const m = model[a.i]!;
                if (!m.hover) break;
                m.hover = false;
                m.timer = false;
                if (m.open && focused !== a.i && !m.byClick) close(m);
                pointer("pointerout", buttons[a.i]!, outside);
                break;
              }
              case "advance":
                for (const m of model) if (m.timer) { m.timer = false; m.open = true; }
                advance(OPEN_DELAY_MS);
                break;
              case "focus":
                if (focused === a.i) break;
                focusMoves(a.i);
                model[a.i]!.open = true;
                model[a.i]!.timer = false;
                buttons[a.i]!.focus();
                break;
              case "blur":
                if (focused === null && doc.activeElement === outside) break;
                focusMoves(null);
                outside.focus();
                break;
              case "click": {
                const m = model[a.i]!;
                if (m.open && m.byClick) close(m);
                else { m.open = true; m.byClick = true; m.timer = false; }
                buttons[a.i]!.click();
                break;
              }
              case "escape": {
                const before = doc.activeElement;
                for (const m of model) close(m);
                doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
                expect(doc.activeElement, "Escape moves no focus").toBe(before);
                break;
              }
              case "outside":
                for (const m of model) close(m);
                pointer("pointerdown", outside, null);
                break;
            }
            model.forEach((m, k) => {
              const b = buttons[k]!;
              const tip = tips[k]!;
              const where = `button ${k} after ${JSON.stringify(a)}`;
              expect(b.getAttribute("aria-expanded"), where).toBe(String(m.open));
              expect(tip.hidden, where).toBe(!m.open);
              expect(tip.textContent, where).toBe(m.open ? entries[k]!.tip : "");
              expect(tip.children.length, `${where}: the tip is text only`).toBe(0);
            });
          }
          // Leave every button closed for the next run.
          doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        },
      ),
      {
        ...fcParams,
        // Shrunk counterexamples kept for good (testing.md): a removed button counted as open, and a
        // pending hover open that a focus move left running.
        examples: [
          [[{ term: "a", tip: "a" }], [2, [{ type: "enter", i: 0 }]]],
          [[{ term: "a", tip: "a" }, { term: "a", tip: "a" }], [2, [{ type: "enter", i: 1 }, { type: "focus", i: 0 }, { type: "advance" }]]],
        ],
      },
    );
  }, 60_000);
});
