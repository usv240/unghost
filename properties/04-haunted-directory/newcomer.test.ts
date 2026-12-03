// P4.17: the strip's closed state is the only session value, and it follows the visitor (spec 04
// task 15.1, design revision 11). Validates: 04:22.2, 04:22.3, 04:22.4, 04:12.6.
//
// The strip is the markup of design revision 11 ("The Newcomer_Strip"): section[data-newcomer]
// with an ol of steps and the two buttons [data-action="newcomer-close"] and
// [data-action="newcomer-show"]. Closed means data-closed on the section, the show button shown
// and the close button hidden from assistive technology.
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import { bindNewcomer, NEWCOMER_CLOSED, NEWCOMER_KEY, readNewcomer, writeNewcomer, type SessionStore } from "../../apps/web/src/state/newcomer.ts";
import { fcParams, profile } from "./fc-settings.ts";

const RUNS = `(${profile} profile, ${fcParams.numRuns} runs)`;
const doc = new JSDOM("<!doctype html><html><body></body></html>").window.document;

interface Call { api: string; args: string[] }
class RecordingSession implements SessionStore {
  calls: Call[] = [];
  constructor(private value: string | null, private readonly throws: { read: boolean; write: boolean }) {}
  getItem(key: string): string | null {
    this.calls.push({ api: "getItem", args: [key] });
    if (this.throws.read) throw new Error("blocked");
    return key === NEWCOMER_KEY ? this.value : null;
  }
  setItem(key: string, value: string): void {
    this.calls.push({ api: "setItem", args: [key, value] });
    if (this.throws.write) throw new Error("blocked");
    if (key === NEWCOMER_KEY) this.value = value;
  }
  removeItem(key: string): void {
    this.calls.push({ api: "removeItem", args: [key] });
    if (this.throws.write) throw new Error("blocked");
    if (key === NEWCOMER_KEY) this.value = null;
  }
  clear(): void {
    this.calls.push({ api: "clear", args: [] });
  }
}

function strip(): HTMLElement {
  const section = doc.createElement("section");
  section.setAttribute("data-newcomer", "");
  const ol = doc.createElement("ol");
  ol.append(doc.createElement("li"));
  const close = doc.createElement("button");
  close.type = "button";
  close.setAttribute("data-action", "newcomer-close");
  const show = doc.createElement("button");
  show.type = "button";
  show.setAttribute("data-action", "newcomer-show");
  show.hidden = true;
  section.append(ol, close, show);
  doc.body.replaceChildren(section);
  return section;
}

const storedArb = fc.oneof(fc.constant<string | null>(null), fc.constant<string | null>(NEWCOMER_CLOSED), fc.string({ maxLength: 12 }));

describe("P4.17", () => {
  test(`P4.17 | Validates: 04:22.2, 04:22.3, 04:22.4, 04:12.6 | the strip's closed state is the only session value, and it follows the visitor ${RUNS}`, () => {
    fc.assert(
      fc.property(
        storedArb,
        fc.record({ read: fc.boolean(), write: fc.boolean() }),
        fc.array(fc.constantFrom<"close" | "show">("close", "show"), { maxLength: 20 }),
        (stored, throws, actions) => {
          const storage = new RecordingSession(stored, throws);
          expect(readNewcomer(storage)).toBe(!throws.read && stored === NEWCOMER_CLOSED);
          storage.calls = [];
          const section = strip();
          bindNewcomer(section, storage);
          let closed = !throws.read && stored === NEWCOMER_CLOSED;
          const closeBtn = section.querySelector<HTMLButtonElement>('[data-action="newcomer-close"]')!;
          const showBtn = section.querySelector<HTMLButtonElement>('[data-action="newcomer-show"]')!;
          const check = (where: string) => {
            expect(section.hasAttribute("data-closed"), where).toBe(closed);
            expect(showBtn.hidden, where).toBe(!closed);
            expect(closeBtn.getAttribute("aria-hidden") === "true" || closeBtn.hidden, where).toBe(closed);
          };
          check("on load");
          for (const [k, a] of actions.entries()) {
            const before = storage.calls.length;
            if (a === "close" && !closed) {
              closeBtn.click();
              closed = true;
              expect(doc.activeElement, "focus moves to Show the three steps").toBe(showBtn);
              expect(storage.calls.slice(before)).toEqual([{ api: "setItem", args: [NEWCOMER_KEY, NEWCOMER_CLOSED] }]);
            } else if (a === "show" && closed) {
              showBtn.click();
              closed = false;
              expect(doc.activeElement, "focus moves to Close these steps").toBe(closeBtn);
              expect(storage.calls.slice(before)).toEqual([{ api: "removeItem", args: [NEWCOMER_KEY] }]);
            }
            check(`after action ${k}, ${a}`);
          }
          for (const c of storage.calls) {
            expect(c.args[0], "only the one key").toBe(NEWCOMER_KEY);
            if (c.api === "setItem") expect(c.args[1]).toBe(NEWCOMER_CLOSED);
            expect(["getItem", "setItem", "removeItem"]).toContain(c.api);
          }
        },
      ),
      fcParams,
    );
  });

  test("P4.17 | Validates: 04:22.4 | no storage at all reads as open and writing does nothing", () => {
    expect(readNewcomer(null)).toBe(false);
    expect(() => writeNewcomer(null, true)).not.toThrow();
  });
});
