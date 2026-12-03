// P8.12 and P8.13: the "Check a real NPI" box sends only a valid NPI, only on press, only to the
// function; and a forwarded reply is checked as the one reply for its URL (spec 08, component 4).
// Each run renders into a new jsdom document; fetch and the engine are fakes, so nothing touches
// the network.
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import { liveRun } from "../../apps/web/src/engine/live.ts";
import { lookupUrl } from "../../apps/web/src/engine/recorded-lookup.ts";
import { forwarderRequest, npiIsValid, renderNpiBox, type NpiBoxWords } from "../../apps/web/src/live/npi-box.ts";
import { fcParams } from "../04-haunted-directory/fc-settings.ts";

const URL_ = "https://forwarder.example.invalid/";
const WORDS: NpiBoxWords = {
  heading: "Check a real NPI", intro: "i", privacy: "p", npiLabel: "NPI", nameLabel: "Name", addressLabel: "Address",
  phoneLabel: "Phone", button: "Check this NPI", invalid: "Not a valid NPI.", needEngine: "Load the checker first.",
  asking: "Asking.", checking: "Checking.", limited: "Wait {seconds} seconds.", upstream: "Registry problem.",
  unreachable: "Could not reach.", checkFailed: "Check failed.", done: "Checked live.", limits: "l",
};

function luhn(nine: string): string {
  let total = 0;
  [..."80840" + nine].reverse().forEach((ch, i) => {
    let d = Number(ch);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    total += d;
  });
  return nine + String((10 - (total % 10)) % 10);
}

const nine = fc.stringMatching(/^[0-9]{9}$/);
const validNpi = nine.map(luhn);
const typed = fc.oneof(
  validNpi,
  validNpi.map((n) => ` ${n} `),
  validNpi.map((n) => n.slice(0, 9) + String((Number(n[9]) + 1) % 10)),
  fc.stringMatching(/^[0-9]{0,12}$/),
  fc.string({ maxLength: 14 }),
  validNpi.map((n) => `${n.slice(0, 3)}-${n.slice(3)}`),
);

describe("P8.12 | Validates: 08:6.6 | the box sends only a valid NPI, only on press, only to the function", () => {
  test("P8.12 | Validates: 08:6.6 | npiIsValid is the NPI check digit over 10 ASCII digits", () => {
    fc.assert(fc.property(nine, (n) => {
      const npi = luhn(n);
      expect(npiIsValid(npi)).toBe(true);
      for (let d = 1; d < 10; d++) expect(npiIsValid(npi.slice(0, 9) + String((Number(npi[9]) + d) % 10))).toBe(false);
      expect(npiIsValid(`${npi} `)).toBe(false);
      expect(npiIsValid(npi.slice(0, 9))).toBe(false);
    }), fcParams);
  });

  test("P8.12 | Validates: 08:6.6 | any typing and pressing calls fetch only on a valid press, with only the NPI", async () => {
    await fc.assert(fc.asyncProperty(fc.array(fc.tuple(fc.constantFrom("type", "press"), typed), { minLength: 1, maxLength: 8 }), async (steps) => {
      const dom = new JSDOM("<!doctype html><body></body>");
      const doc = dom.window.document;
      const calls: { input: string; init: RequestInit }[] = [];
      const box = renderNpiBox({
        words: WORDS, url: URL_, doc,
        fetchImpl: async (input, init) => {
          calls.push({ input, init });
          return new dom.window.Response('{"result_count": 0, "results": []}', { status: 200 }) as unknown as Response;
        },
        engineReady: () => true,
        runLive: async () => ({ type: "checkError", id: "live", exitCode: 1, errorClass: "X" }),
        drawCard: () => doc.createElement("div"),
      });
      doc.body.append(box);
      const input = box.querySelector<HTMLInputElement>('input[name="npi"]')!;
      const button = box.querySelector<HTMLButtonElement>('[data-action="check-real-npi"]')!;
      let expected = 0;
      for (const [kind, text] of steps) {
        input.value = text;
        if (kind === "type") {
          input.dispatchEvent(new dom.window.Event("input"));
          expect(calls.length).toBe(expected);
          continue;
        }
        button.click();
        await new Promise((r) => setTimeout(r, 0));
        const trimmed = text.trim();
        if (npiIsValid(trimmed)) {
          expected += 1;
          const last = calls[calls.length - 1]!;
          expect(last.input).toBe(URL_);
          expect(last.init.method).toBe("POST");
          expect(last.init.credentials).toBe("omit");
          expect(last.init.body).toBe(JSON.stringify({ npi: trimmed }));
        } else {
          expect(box.querySelector('[data-field="npi-status"]')!.textContent).toBe(WORDS.invalid);
        }
        expect(calls.length).toBe(expected);
      }
    }), { ...fcParams, numRuns: Math.min(fcParams.numRuns, 100) });
  }, 120000);

  test("P8.12 | Validates: 08:6.6 | forwarderRequest builds exactly the one request, or none", () => {
    fc.assert(fc.property(typed, (text) => {
      const r = forwarderRequest(text, URL_);
      if (!npiIsValid(text.trim())) expect(r).toBeNull();
      else {
        expect(r!.url).toBe(URL_);
        expect(r!.npi).toBe(text.trim());
        expect(JSON.parse(String(r!.init.body))).toEqual({ npi: text.trim() });
        expect(Object.keys(JSON.parse(String(r!.init.body)))).toEqual(["npi"]);
      }
    }), fcParams);
  });

  test("P8.12 | Validates: 08:6.6 | with the engine not ready, a valid press sends nothing", async () => {
    const dom = new JSDOM("<!doctype html><body></body>");
    const doc = dom.window.document;
    let called = 0;
    const box = renderNpiBox({
      words: WORDS, url: URL_, doc, fetchImpl: async () => { called += 1; throw new Error("no"); },
      engineReady: () => false, runLive: async () => ({ type: "checkError", id: "live", exitCode: 1, errorClass: "X" }),
      drawCard: () => doc.createElement("div"),
    });
    box.querySelector<HTMLInputElement>('input[name="npi"]')!.value = luhn("312345678");
    box.querySelector<HTMLButtonElement>('[data-action="check-real-npi"]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(called).toBe(0);
    expect(box.querySelector('[data-field="npi-status"]')!.textContent).toBe(WORDS.needEngine);
  });
});

describe("P8.13 | Validates: 08:6.7 | a forwarded reply is checked as the one reply for its URL", () => {
  test("P8.13 | Validates: 08:6.7 | one recorded URL, the reply's exact text, a live argv", () => {
    const fields = fc.record({ name: fc.string({ maxLength: 20 }), address: fc.string({ maxLength: 30 }), phone: fc.string({ maxLength: 14 }) }, { requiredKeys: [] });
    fc.assert(fc.property(validNpi, fc.string({ maxLength: 200 }), fields, (npi, reply, extra) => {
      const run = liveRun(npi, reply, extra, "/out/live-1", "/listing/live-listing.json");
      expect(run.replies).toEqual([[lookupUrl(npi), reply]]);
      expect(run.listing.npi).toBe(npi);
      for (const [k, v] of Object.entries(extra)) if (v.trim() !== "") expect(run.listing[k]).toBe(v.trim());
      expect(Object.keys(run.listing).every((k) => ["npi", "name", "address", "phone"].includes(k))).toBe(true);
      expect(run.argv).toEqual(["check", "--listing", "/listing/live-listing.json", "--out", "/out/live-1", "--json"]);
      expect(run.argv).not.toContain("--replay");
      expect(run.argv).not.toContain("--deactivation-file");
    }), fcParams);
  });
});
