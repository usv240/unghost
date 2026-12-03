// Example tests of spec 04 task 3.2: the paste box.
// Validates: 04:6.1, 04:6.3, 04:6.5, 04:6.6, 04:6.7, 04:6.8, 04:6.9, 04:6.10.
//
// The results are the command line's own (test/fixtures/README.md): the two synthetic pasted
// listings checked with `uv run unghost check ... --deactivation-file ... --json`, one with a valid
// NPI whose lookup the replay set does not record, one with no NPI whose name search it does not
// record. The check runner handed to the paste box answers with those results; the engine path
// itself is the Playwright case in e2e/paste.spec.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { CheckOutcome } from "../src/engine/client.ts";
import type { CheckResult } from "../src/engine/protocol.ts";
import type { ReplayManifest } from "../src/engine/recorded-lookup.ts";
import type { SiteContent } from "../src/ui/content.ts";
import { renderPasteBox, type PasteBox } from "../src/ui/paste-box.ts";
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const demoDir = join(repoRoot, "fixtures", "check-demo");

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

const npiListingText = readFileSync(join(fixtures, "pasted-unrecorded-npi-listing-synthetic.json"), "utf8");
const nameListingText = readFileSync(join(fixtures, "pasted-unrecorded-name-listing-synthetic.json"), "utf8");
const npiResult = readJson<CheckResult>(join(fixtures, "pasted-unrecorded-npi-result-synthetic.json"));
const nameResult = readJson<CheckResult>(join(fixtures, "pasted-unrecorded-name-result-synthetic.json"));
const demoListing = readJson<Record<string, unknown>>(join(demoDir, "listings", "records-match-synthetic.json"));
const manifest = readJson<ReplayManifest>(join(demoDir, "replay-synthetic.json"));

// The exact words of requirement 6.
const LABEL = "Paste a listing as JSON";
const CHECK = "Check this listing";
const CLEAR = "Clear the pasted listing";
const NPI_NOT_RECORDED = "This demo has no recorded registry reply for NPI {npi}, so it cannot check it. The page does not contact the registry.";
const NAME_NOT_RECORDED = "This demo has no recorded registry search for this name and state, so it cannot look up an NPI. It will not guess one from the name.";
const NPI_REFUSED = "This demo checks synthetic listings only, and every synthetic NPI starts with 3.";
const KEY_ORDER = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"];

let site: SiteContent;
let window: Window;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
  window = new JSDOM("<!doctype html><html><body></body></html>").window as unknown as Window;
});
afterAll(() => window.close());

const flush = () => new Promise((r) => setTimeout(r, 0));

interface World { doc: Document; box: PasteBox; calls: Record<string, unknown>[] }

// The runner answers by the pasted name: the unrecorded NPI listing or the no-NPI listing.
function mount(answer?: (listing: Record<string, unknown>) => Promise<CheckOutcome>): World {
  const doc = window.document.implementation.createHTMLDocument("");
  const calls: Record<string, unknown>[] = [];
  const box = renderPasteBox({
    doc,
    ui: site.ui,
    words: site.paste,
    candidateWords: site.candidates,
    checkingText: site.page.checking,
    checkFailedText: site.page.checkFailed,
    exampleListing: demoListing,
    replayHashes: {},
    replayManifest: manifest,
    runCheck: async (listing) => {
      calls.push({ ...listing });
      if (answer) return answer({ ...listing });
      const result = listing.npi === undefined ? nameResult : npiResult;
      return { type: "result", id: "pasted", result, evidenceLines: [] };
    },
    runPick: async () => ({ type: "checkError", id: "pasted", exitCode: null, errorClass: "NotUsed" }),
  });
  doc.body.append(box.element);
  return { doc, box, calls };
}

function field(w: World): HTMLTextAreaElement {
  const label = [...w.doc.querySelectorAll("label")].filter((l) => l.textContent === LABEL);
  expect(label).toHaveLength(1);
  const target = w.doc.getElementById(label[0]!.htmlFor);
  expect(target?.tagName).toBe("TEXTAREA");
  return target as HTMLTextAreaElement;
}

function button(w: World, name: string): HTMLButtonElement {
  const found = [...w.doc.querySelectorAll<HTMLButtonElement>("button")].filter((b) => b.textContent === name);
  expect(found, name).toHaveLength(1);
  return found[0]!;
}

// Task 16.8 (04:6.11): the JSON text field sits in a closed details element, with its own
// "Check the pasted JSON"; "Check this listing" checks the form.
const CHECK_JSON = "Check the pasted JSON";

async function paste(w: World, text: string): Promise<void> {
  field(w).value = text;
  button(w, CHECK_JSON).click();
  await flush();
  await flush();
}

function pastedCards(w: World): HTMLElement[] {
  return [...w.doc.querySelectorAll<HTMLElement>('[data-listing-id="pasted"]')];
}

function message(w: World): HTMLElement | null {
  return w.doc.querySelector<HTMLElement>("[data-paste-state]");
}

describe("content holds the words of requirement 6", () => {
  test("page.json paste has the exact field, control and sentence words", () => {
    expect(site.paste.label).toBe(LABEL);
    expect(site.paste.check).toBe(CHECK);
    expect(site.paste.clear).toBe(CLEAR);
    expect(site.paste.npiNotRecorded).toBe(NPI_NOT_RECORDED);
    expect(site.paste.nameNotRecorded).toBe(NAME_NOT_RECORDED);
    expect(site.paste.npiRefused).toBe(NPI_REFUSED);
  });
});

describe("the field and its example (04:6.1)", () => {
  test('"Paste a listing as JSON", the listing form built from a demo listing beside it, "Check this listing" and "Clear the pasted listing"', () => {
    const w = mount();
    expect(field(w).value).toBe("");
    const example = w.doc.querySelectorAll<HTMLElement>('[data-field="paste-example"]');
    expect(example).toHaveLength(1);
    const shown = JSON.parse(example[0]!.textContent ?? "") as Record<string, unknown>;
    expect(shown).toEqual(demoListing);
    // The spec 02 listing form: its eight keys in the order spec 02 lists them.
    expect(Object.keys(shown)).toEqual(KEY_ORDER.filter((k) => k in demoListing));
    expect(button(w, CHECK).getAttribute("data-action")).toBe("check-paste");
    expect(button(w, CHECK_JSON).getAttribute("data-action")).toBe("check-json");
    expect(button(w, CLEAR).getAttribute("data-action")).toBe("clear-paste");
    expect(pastedCards(w)).toHaveLength(0);
    expect(w.calls).toHaveLength(0);
  });
});

describe("pasted listings with no recorded reply (04:6.4, 04:6.5, 04:6.6)", () => {
  test("a valid NPI whose lookup is not recorded gives UNKNOWN and the 04:6.5 sentence", async () => {
    const w = mount();
    await paste(w, npiListingText);
    expect(w.calls).toEqual([JSON.parse(npiListingText)]);
    const cards = pastedCards(w);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.getAttribute("data-card-state")).toBe("unknown");
    expect(cards[0]!.querySelector('[data-field="label"]')?.textContent).toContain("UNKNOWN");
    expect(npiResult.reasons.find((r) => r.signal === "npi_deactivated")?.detail).toContain("NOT_RECORDED");
    const said = cards[0]!.querySelectorAll('[data-field="paste-outcome"]');
    expect(said).toHaveLength(1);
    expect(said[0]!.textContent).toBe(NPI_NOT_RECORDED.replace("{npi}", "3000000091"));
    expect(w.box.pastedResult()).toBe(npiResult);
  });

  test("no NPI and a name search that is not recorded gives the 04:6.6 sentence", async () => {
    const w = mount();
    await paste(w, nameListingText);
    const cards = pastedCards(w);
    expect(cards).toHaveLength(1);
    expect(nameResult.resolution?.status).toBe("failed");
    expect(cards[0]!.querySelector('[data-field="label"]')?.textContent).toContain("UNKNOWN");
    const said = cards[0]!.querySelectorAll('[data-field="paste-outcome"]');
    expect(said).toHaveLength(1);
    expect(said[0]!.textContent).toBe(NAME_NOT_RECORDED);
  });

  test("a recorded lookup gets neither sentence; the decision ignores every detail sentence", async () => {
    // The runner answers with the unrecorded NPI result changed only in its npi to the recorded
    // synthetic NPI 3000000059. Its details still say NOT_RECORDED: the page decides from the
    // result's npi and the manifest alone.
    const recorded: CheckResult = { ...npiResult, npi: "3000000059" };
    expect(recorded.reasons.some((r) => r.detail.includes("NOT_RECORDED"))).toBe(true);
    const w = mount(async () => ({ type: "result", id: "pasted", result: recorded, evidenceLines: [] }));
    await paste(w, JSON.stringify({ name: "Jamie Synthetic", state: "OR", npi: "3000000059" }));
    expect(pastedCards(w)).toHaveLength(1);
    expect(w.doc.querySelectorAll('[data-field="paste-outcome"]')).toHaveLength(0);
  });
});

describe("pasted text is untrusted (04:6.7)", () => {
  test("a value holding markup shows as text", async () => {
    const markup = '<img src=x onerror="alert(1)"><script>window.__pwned = 1</script><b>Synthetic</b>';
    const w = mount();
    await paste(w, JSON.stringify({ name: markup, specialty: "<style>*{display:none}</style>", npi: "3000000091" }));
    const c = pastedCards(w)[0]!;
    expect(c.querySelector('[data-listing-field="name"]')?.textContent).toBe(markup);
    expect(c.querySelector('[data-listing-field="specialty"]')?.textContent).toBe("<style>*{display:none}</style>");
    expect(w.doc.querySelectorAll("img, script, b, style")).toHaveLength(0);
  });
});

describe("one pasted card at most (04:6.8) and clearing (04:6.9)", () => {
  test("a second paste replaces the first card", async () => {
    const w = mount();
    await paste(w, npiListingText);
    await paste(w, nameListingText);
    const cards = pastedCards(w);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.querySelector('[data-listing-field="name"]')?.textContent).toBe("Casey Synthetic");
    expect(w.box.pastedResult()).toBe(nameResult);
  });

  test("clearing empties the field and removes the card and its result from memory", async () => {
    const w = mount();
    await paste(w, npiListingText);
    expect(w.box.pastedResult()).not.toBeNull();
    button(w, CLEAR).click();
    expect(field(w).value).toBe("");
    expect(pastedCards(w)).toHaveLength(0);
    expect(message(w)).toBeNull();
    expect(w.box.pastedResult()).toBeNull();
  });

  test("a result that arrives after clearing is dropped", async () => {
    let release: (o: CheckOutcome) => void = () => undefined;
    const w = mount(() => new Promise<CheckOutcome>((r) => { release = r; }));
    field(w).value = npiListingText;
    button(w, CHECK).click();
    await flush();
    button(w, CLEAR).click();
    release({ type: "result", id: "pasted", result: npiResult, evidenceLines: [] });
    await flush();
    expect(pastedCards(w)).toHaveLength(0);
    expect(w.box.pastedResult()).toBeNull();
  });
});

describe("refusals run no check and say what was wrong (04:6.3, 04:6.10)", () => {
  test('npi starting with 1 or 2 shows the exact 04:6.10 sentence, the "paste refused" state, and runs no check', async () => {
    for (const npi of ["1000000000", "2000000000"]) {
      const w = mount();
      await paste(w, JSON.stringify({ name: "Riley Synthetic", npi }));
      expect(w.calls).toHaveLength(0);
      expect(pastedCards(w)).toHaveLength(0);
      const m = message(w);
      expect(m?.getAttribute("data-paste-state")).toBe("refused");
      expect(m?.textContent).toBe(NPI_REFUSED);
      expect(w.box.pastedResult()).toBeNull();
    }
  });

  test("a refused paste replaces an earlier pasted card", async () => {
    const w = mount();
    await paste(w, npiListingText);
    await paste(w, '{"npi": 2000000000}');
    expect(pastedCards(w)).toHaveLength(0);
    expect(message(w)?.textContent).toBe(NPI_REFUSED);
    expect(w.box.pastedResult()).toBeNull();
  });

  test("each invalid paste shows its sentence with the outcome's location data and runs no check", async () => {
    const big = `{"name":"${"a".repeat(16380)}"}`;
    const cases: Array<[string, string, string]> = [
      [big, "tooLarge", site.paste.tooLarge.replace("{bytes}", "16,391").replace("{limit}", "16,384")],
      ['{\r\n  "name": "A",\r\n}', "invalidJson", site.paste.invalidJson.replace("{line}", "3").replace("{column}", "1")],
      ["[]", "notObject", site.paste.notObject.replace("{found}", site.paste.found.array)],
      ['{"name":"A","zeta":1}', "unknownKey", site.paste.unknownKey.replace("{key}", "zeta")],
      ['{"address":{"street":"1 Synthetic St"}}', "nestedValue", site.paste.nestedValue.replace("{key}", "address").replace("{found}", site.paste.found.object)],
    ];
    for (const [text, code, sentence] of cases) {
      const w = mount();
      await paste(w, text);
      expect(w.calls, code).toHaveLength(0);
      const m = message(w);
      expect(m?.getAttribute("data-paste-state"), code).toBe("invalid");
      expect(m?.getAttribute("data-paste-code"), code).toBe(code);
      expect(m?.textContent, code).toBe(sentence);
    }
  });
});

// Task 16.8 (04:6.11, requirements revision 9). Contract: the paste box holds, before the details
// element, a form of the eight listing fields, each an input (a select for accepting) with a
// visible label above it and data-paste-key=<key>, filled with the example listing on load;
// "Check this listing" builds the listing from the fields (an empty field left out, "Not shown"
// leaving accepting out) and passes its JSON text through readPaste, as the JSON path does;
// "Fill in the example listing" (data-action="fill-example") fills the example again; "Clear the
// pasted listing" empties the form and the text field and drops the result. The JSON text field,
// the example and "Check the pasted JSON" are inside one details element, closed, whose summary is
// page.json paste.jsonSummary.
describe("a plain form for the pasted listing (04:6.11)", () => {
  const FIELDS = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"];
  const input = (w: World, key: string) => w.doc.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-paste-key="${key}"]`)!;
  const checkForm = async (w: World) => { button(w, CHECK).click(); await flush(); await flush(); };

  test("eight labelled fields filled with the example, before a closed details element holding the JSON field", () => {
    const w = mount();
    for (const key of FIELDS) {
      const el = input(w, key);
      expect(el, key).not.toBeNull();
      const label = w.doc.querySelector(`label[for="${el.id}"]`);
      expect(label?.textContent, `${key} has its label`).toBe(site.paste.fields![key as keyof typeof site.paste.fields]);
      expect(el.value, `${key} holds the example`).toBe(key in demoListing ? String(demoListing[key]) : key === "accepting" ? "" : "");
    }
    expect(input(w, "accepting").tagName).toBe("SELECT");
    const options = Array.from((input(w, "accepting") as HTMLSelectElement).options).map((o) => [o.value, o.textContent]);
    expect(options).toEqual([["", site.paste.acceptingOptions!.none], ["accepting", site.paste.acceptingOptions!.accepting], ["not accepting", site.paste.acceptingOptions!["not accepting"]], ["accepting in some locations", site.paste.acceptingOptions!["accepting in some locations"]]]);
    const details = w.doc.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(details.querySelector("summary")?.textContent).toBe(site.paste.jsonSummary);
    expect(details.contains(field(w))).toBe(true);
    expect(details.contains(button(w, CHECK_JSON))).toBe(true);
    expect(details.contains(button(w, CHECK))).toBe(false);
    expect(input(w, "name").compareDocumentPosition(details) & 4, "the form comes first").toBe(4);
  });

  test("Check this listing on the example checks the same listing as the JSON path", async () => {
    const w = mount();
    await checkForm(w);
    const viaJson = mount();
    await paste(viaJson, JSON.stringify(demoListing));
    expect(w.calls).toEqual(viaJson.calls);
    expect(w.calls).toEqual([demoListing]);
  });

  test("an empty field and Not shown are left out of the listing", async () => {
    const w = mount();
    input(w, "phone").value = "";
    input(w, "accepting").value = "";
    await checkForm(w);
    expect(w.calls).toHaveLength(1);
    expect(Object.keys(w.calls[0]!)).not.toContain("phone");
    expect(Object.keys(w.calls[0]!)).not.toContain("accepting");
  });

  test("an NPI starting with 1 is refused as on the JSON path, and runs no check", async () => {
    const w = mount();
    input(w, "npi").value = "1000000000";
    await checkForm(w);
    expect(w.calls).toHaveLength(0);
    expect(message(w)?.getAttribute("data-paste-state")).toBe("refused");
    expect(message(w)?.textContent).toBe(NPI_REFUSED);
  });

  test("a bad date reaches the check as written, as on the JSON path", async () => {
    const w = mount();
    input(w, "last_updated_on").value = "2026-13-45";
    await checkForm(w);
    const viaJson = mount();
    await paste(viaJson, JSON.stringify({ ...demoListing, last_updated_on: "2026-13-45" }));
    expect(w.calls).toEqual(viaJson.calls);
  });

  test("Fill in the example listing fills the example again; Clear the pasted listing empties the form, the field and the result", async () => {
    const w = mount();
    input(w, "name").value = "Changed Synthetic";
    button(w, site.paste.fillExample!).click();
    expect(input(w, "name").value).toBe(String(demoListing.name));
    await checkForm(w);
    expect(pastedCards(w)).toHaveLength(1);
    field(w).value = "{}";
    button(w, CLEAR).click();
    for (const key of FIELDS) expect(input(w, key).value, key).toBe("");
    expect(field(w).value).toBe("");
    expect(pastedCards(w)).toHaveLength(0);
    expect(w.box.pastedResult()).toBeNull();
  });
});
