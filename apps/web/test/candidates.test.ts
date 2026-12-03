// Example tests of spec 04 task 2.11: two candidates, pick or skip.
// Validates: 04:5.1, 04:5.2, 04:5.3, 04:5.4, 04:5.5, 04:5.6, 04:5.7.
//
// The results are the command line's own, in test/fixtures/ (see its README): the
// unknown-two-candidates demo result (resolution "ambiguous"), both picks after the spec 02 change
// (task 7.6: the lookups by number are recorded; 3000000067 RECORDS_MATCH 0, 3000000075 UNKNOWN
// 35), and both picks from before it (task 1.1, "-unrecorded-": UNKNOWN 0, NOT_RECORDED), used
// with a manifest that records neither lookup. The pick runner handed to the card answers with
// those results; the engine path itself is checked by EngineClient.pick below and by the parity
// test (04:3.6).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { EngineClient, type CheckOutcome } from "../src/engine/client.ts";
import type { CheckResult } from "../src/engine/protocol.ts";
import { lookupUrl, type ReplayManifest } from "../src/engine/recorded-lookup.ts";
import type { ReplayHashes } from "../src/evidence/classify-ref.ts";
import { isAmbiguous, renderCandidateCard } from "../src/ui/candidates.ts";
import { fill, type SiteContent } from "../src/ui/content.ts";
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const demoDir = join(repoRoot, "fixtures", "check-demo");

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

const LISTING_ID = "unknown-two-candidates";
const ambiguous = readJson<CheckResult>(join(fixtures, "unknown-two-candidates-result-synthetic.json"));
const picks: Record<string, CheckResult> = {
  "3000000067": readJson<CheckResult>(join(fixtures, "unknown-two-candidates-pick-3000000067-result-synthetic.json")),
  "3000000075": readJson<CheckResult>(join(fixtures, "unknown-two-candidates-pick-3000000075-result-synthetic.json")),
};
const unrecordedPicks: Record<string, CheckResult> = {
  "3000000067": readJson<CheckResult>(join(fixtures, "unknown-two-candidates-pick-3000000067-unrecorded-result-synthetic.json")),
  "3000000075": readJson<CheckResult>(join(fixtures, "unknown-two-candidates-pick-3000000075-unrecorded-result-synthetic.json")),
};
// The demo manifest's picks (02:13.24): label and score, and the card state each gives.
const PICK_OUTCOMES: Record<string, { label: string; score: number; state: string }> = {
  "3000000067": { label: "RECORDS_MATCH", score: 0, state: "records-match" },
  "3000000075": { label: "UNKNOWN", score: 35, state: "unknown" },
};
const demoManifest = readJson<{ listings: { id: string; picks?: { npi: string; expected_label: string; expected_score: number }[] }[] }>(
  join(demoDir, "demo-synthetic.json"),
);
const listing = readJson<Record<string, unknown>>(join(demoDir, "listings", "unknown-two-candidates-synthetic.json"));
const manifest = readJson<ReplayManifest>(join(demoDir, "replay-synthetic.json"));
const pageJson = readJson<{ candidates: Record<string, string>; checking: string; checkFailed: string }>(
  join(repoRoot, "content", "haunted-directory", "page.json"),
);

// The exact sentences of requirement 5.
const PROMPT = "{total} candidates, pick or skip";
const PICK = "Check with this NPI";
const SKIP = "Skip";
const BACK = "Go back to the candidates";
const PICKED = "Checked with the NPI you picked, {npi}.";
const NOT_RECORDED = "This demo has no recorded registry reply for NPI {npi}, so it cannot check it. The page does not contact the registry.";

let site: SiteContent;
let window: Window;
let replayHashes: ReplayHashes;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
  window = new JSDOM("<!doctype html><html><body></body></html>").window as unknown as Window;
  replayHashes = {};
});
afterAll(() => window.close());

const flush = () => new Promise((r) => setTimeout(r, 0));

interface World { doc: Document; slot: HTMLElement; calls: string[]; skips: number[] }

function mount(options: { manifest?: ReplayManifest; fail?: boolean; results?: Record<string, CheckResult> } = {}): World {
  const answers = options.results ?? picks;
  const doc = window.document.implementation.createHTMLDocument("");
  const calls: string[] = [];
  const skips: number[] = [];
  const slot = renderCandidateCard({
    listingId: LISTING_ID,
    result: ambiguous,
    listing,
    ui: site.ui,
    words: site.candidates,
    checkingText: site.page.checking,
    checkFailedText: site.page.checkFailed,
    replayHashes,
    replayManifest: options.manifest ?? manifest,
    doc,
    runPick: async (npi: string): Promise<CheckOutcome> => {
      calls.push(npi);
      if (options.fail) return { type: "checkError", id: "pasted", exitCode: 1, errorClass: "RuntimeError" };
      return { type: "result", id: "pasted", result: answers[npi]!, evidenceLines: [] };
    },
    onSkip: () => skips.push(1),
  });
  doc.body.append(slot);
  return { doc, slot, calls, skips };
}

function card(w: World): HTMLElement {
  const found = w.slot.querySelectorAll<HTMLElement>(`[data-listing-id="${LISTING_ID}"]`);
  expect(found).toHaveLength(1);
  return found[0]!;
}

function buttons(root: HTMLElement, name: string): HTMLButtonElement[] {
  return [...root.querySelectorAll<HTMLButtonElement>("button")].filter((b) => b.textContent === name);
}

function details(root: HTMLElement): string[] {
  return [...root.querySelectorAll('[data-field="detail"]')].map((d) => d.textContent ?? "");
}

function labelText(root: HTMLElement): string {
  return root.querySelector('[data-field="label"]')?.textContent ?? "";
}

describe("content holds the words of requirement 5", () => {
  test("page.json candidates are the exact sentences and control names", () => {
    expect(pageJson.candidates).toEqual({ prompt: PROMPT, pick: PICK, skip: SKIP, back: BACK, picked: PICKED, notRecorded: NOT_RECORDED });
    expect(site.candidates).toEqual(pageJson.candidates);
  });
});

describe("the ambiguous result (04:5.1, 04:5.2)", () => {
  test("the fixture is the ambiguous result with two candidates", () => {
    expect(ambiguous.resolution?.status).toBe("ambiguous");
    expect(ambiguous.resolution?.total).toBe(2);
    expect(ambiguous.resolution?.candidates.map((c) => c.npi)).toEqual(["3000000067", "3000000075"]);
    expect(isAmbiguous(ambiguous)).toBe(true);
    for (const p of Object.values(picks)) expect(isAmbiguous(p)).toBe(false);
  });

  test('"{total} candidates, pick or skip", each candidate with name and NPI, one pick control each and one "Skip" (04:5.1)', () => {
    const w = mount();
    const c = card(w);
    const prompt = c.querySelectorAll('[data-field="candidates-prompt"]');
    expect(prompt).toHaveLength(1);
    expect(prompt[0]!.textContent).toBe("2 candidates, pick or skip");

    const items = c.querySelectorAll<HTMLElement>("[data-candidate-npi]");
    expect([...items].map((i) => i.getAttribute("data-candidate-npi"))).toEqual(["3000000067", "3000000075"]);
    for (const [i, candidate] of ambiguous.resolution!.candidates.entries()) {
      const item = items[i]!;
      expect(item.querySelector('[data-field="candidate-name"]')?.textContent).toBe(candidate.name);
      expect(item.querySelector('[data-field="candidate-npi"]')?.textContent).toContain(candidate.npi);
      const pick = buttons(item, PICK);
      expect(pick).toHaveLength(1);
      expect(pick[0]!.getAttribute("data-action")).toBe("pick-candidate");
      // The repeated control name is told apart for assistive technology by the candidate it belongs to.
      const describedBy = pick[0]!.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      const description = w.doc.getElementById(describedBy!)?.textContent ?? "";
      expect(description).toContain(candidate.name);
      expect(description).toContain(candidate.npi);
    }
    expect(buttons(c, PICK)).toHaveLength(2);
    const skip = buttons(c, SKIP);
    expect(skip).toHaveLength(1);
    expect(skip[0]!.getAttribute("data-action")).toBe("skip-candidates");
    expect(buttons(c, BACK)).toHaveLength(0);
  });

  test("no check runs and nothing from a candidate's record shows before a pick (04:5.2)", async () => {
    const w = mount();
    await flush();
    expect(w.calls).toEqual([]);
    const c = card(w);
    expect(c.getAttribute("data-card-state")).toBe("unknown");
    expect(labelText(c)).toMatch(/(^|[^A-Z_])UNKNOWN([^A-Z_]|$)/);
    expect(c.querySelector('[data-field="score"]')?.textContent).toBe(fill(site.ui.card.score, { score: String(ambiguous.score) }));
    // Every reason is the ambiguous result's own, in order.
    expect(details(c)).toEqual(ambiguous.reasons.map((r) => r.detail));
    for (const p of Object.values(picks)) {
      for (const r of p.reasons) if (!ambiguous.reasons.some((a) => a.detail === r.detail)) expect(c.textContent).not.toContain(r.detail);
    }
    expect(c.querySelector('[data-field="pick-outcome"]')).toBeNull();
    // The listing as shown names no NPI.
    expect(c.textContent).toContain(site.ui.card.noNpi);
    expect(c.hasAttribute("data-picked-npi")).toBe(false);
  });
});

describe("a pick (04:5.3, 04:5.4, 04:5.7)", () => {
  test("the fixtures are the demo manifest's picks (02:13.24)", () => {
    const entry = demoManifest.listings.find((l) => l.id === LISTING_ID)!;
    expect(entry.picks?.map((p) => [p.npi, p.expected_label, p.expected_score])).toEqual(
      Object.entries(PICK_OUTCOMES).map(([npi, o]) => [npi, o.label, o.score]),
    );
    for (const [npi, o] of Object.entries(PICK_OUTCOMES)) {
      expect([picks[npi]!.npi, picks[npi]!.label, picks[npi]!.score]).toEqual([npi, o.label, o.score]);
    }
  });

  for (const npi of ["3000000067", "3000000075"]) {
    test(`picking ${npi}, a recorded lookup, shows "Checked with the NPI you picked" and the demo manifest's result (04:5.3, 04:5.8)`, async () => {
      const w = mount();
      buttons(card(w).querySelector<HTMLElement>(`[data-candidate-npi="${npi}"]`)!, PICK)[0]!.click();
      expect(w.calls).toEqual([npi]);
      await flush();
      const c = card(w);
      const result = picks[npi]!;
      const expected = PICK_OUTCOMES[npi]!;
      expect(c.getAttribute("data-picked-npi")).toBe(npi);
      expect(c.getAttribute("data-card-state")).toBe(expected.state);
      expect(labelText(c)).toMatch(new RegExp(`(^|[^A-Z_])${expected.label}([^A-Z_]|$)`));
      expect(c.querySelector('[data-field="score"]')?.textContent).toBe(fill(site.ui.card.score, { score: String(expected.score) }));
      expect(details(c)).toEqual(result.reasons.map((r) => r.detail));
      const outcome = c.querySelectorAll('[data-field="pick-outcome"]');
      expect(outcome).toHaveLength(1);
      expect(outcome[0]!.textContent).toBe(PICKED.replace("{npi}", npi));
      expect(c.textContent).not.toContain("This demo has no recorded registry reply");
      expect(c.textContent).toContain(`NPI ${npi}`);
      expect(c.querySelector("[data-candidate-npi]")).toBeNull();
      expect(buttons(c, BACK)).toHaveLength(1);
    });
  }

  for (const npi of ["3000000067", "3000000075"]) {
    test(`picking ${npi} with a manifest that does not record its lookup reruns with that NPI and says so (04:5.4, 04:5.7)`, async () => {
      const w = mount({ manifest: { requests: [] }, results: unrecordedPicks });
      buttons(card(w).querySelector<HTMLElement>(`[data-candidate-npi="${npi}"]`)!, PICK)[0]!.click();
      expect(w.calls).toEqual([npi]);
      expect(typeof w.calls[0]).toBe("string");
      await flush();
      const c = card(w);
      const result = unrecordedPicks[npi]!;
      expect(c.getAttribute("data-picked-npi")).toBe(npi);
      expect(c.getAttribute("data-card-state")).toBe("unknown");
      expect(labelText(c)).toMatch(new RegExp(`(^|[^A-Z_])${result.label}([^A-Z_]|$)`));
      expect(c.querySelector('[data-field="score"]')?.textContent).toBe(fill(site.ui.card.score, { score: String(result.score) }));
      expect(details(c)).toEqual(result.reasons.map((r) => r.detail));
      const outcome = c.querySelectorAll('[data-field="pick-outcome"]');
      expect(outcome).toHaveLength(1);
      expect(outcome[0]!.textContent).toBe(NOT_RECORDED.replace("{npi}", npi));
      expect(c.textContent).not.toContain("Checked with the NPI you picked");
      // The card shows the listing it checked: the same listing with the picked NPI.
      expect(c.textContent).toContain(`NPI ${npi}`);
      expect(c.querySelector("[data-candidate-npi]")).toBeNull();
      expect(buttons(c, BACK)).toHaveLength(1);
      expect(buttons(c, BACK)[0]!.getAttribute("data-action")).toBe("back-to-candidates");
    });
  }

  test("a pick whose lookup the manifest records says 04:5.3, decided from the manifest alone", async () => {
    const npi = "3000000067";
    const w = mount({ manifest: { requests: [{ url: lookupUrl(npi) }] } });
    buttons(card(w).querySelector<HTMLElement>(`[data-candidate-npi="${npi}"]`)!, PICK)[0]!.click();
    await flush();
    const outcome = card(w).querySelectorAll('[data-field="pick-outcome"]');
    expect(outcome).toHaveLength(1);
    expect(outcome[0]!.textContent).toBe(PICKED.replace("{npi}", npi));
  });

  test("while the pick runs the card says it is checking; a failed pick says so and offers the way back", async () => {
    const w = mount({ fail: true });
    buttons(card(w).querySelector<HTMLElement>('[data-candidate-npi="3000000075"]')!, PICK)[0]!.click();
    expect(card(w).getAttribute("data-card-state")).toBe("checking");
    expect(card(w).textContent).toContain(pageJson.checking);
    await flush();
    const c = card(w);
    expect(c.textContent).toContain(pageJson.checkFailed);
    expect(c.querySelector('[data-field="label"]')).toBeNull();
    expect(buttons(c, BACK)).toHaveLength(1);
  });
});

describe('"Skip" and "Go back to the candidates" (04:5.5, 04:5.6)', () => {
  test('"Skip" keeps the UNKNOWN result unchanged and runs no check (04:5.5)', async () => {
    const w = mount();
    const before = card(w);
    const text = before.textContent;
    buttons(before, SKIP)[0]!.click();
    await flush();
    expect(w.calls).toEqual([]);
    expect(w.skips).toEqual([1]);
    const after = card(w);
    expect(after).toBe(before);
    expect(after.textContent).toBe(text);
    expect(labelText(after)).toMatch(/(^|[^A-Z_])UNKNOWN([^A-Z_]|$)/);
  });

  test('"Go back to the candidates" restores the ambiguous result with no new check (04:5.6)', async () => {
    const w = mount();
    const original = card(w).textContent;
    buttons(card(w).querySelector<HTMLElement>('[data-candidate-npi="3000000067"]')!, PICK)[0]!.click();
    await flush();
    buttons(card(w), BACK)[0]!.click();
    await flush();
    expect(w.calls).toEqual(["3000000067"]);
    const c = card(w);
    expect(c.textContent).toBe(original);
    expect(c.hasAttribute("data-picked-npi")).toBe(false);
    expect(c.querySelector('[data-field="pick-outcome"]')).toBeNull();
    expect(details(c)).toEqual(ambiguous.reasons.map((r) => r.detail));
    expect(c.querySelectorAll("[data-candidate-npi]")).toHaveLength(2);
    // The other candidate can be picked next.
    buttons(c.querySelector<HTMLElement>('[data-candidate-npi="3000000075"]')!, PICK)[0]!.click();
    await flush();
    expect(w.calls).toEqual(["3000000067", "3000000075"]);
    expect(card(w).getAttribute("data-picked-npi")).toBe("3000000075");
  });
});

describe("EngineClient.pick (04:5.3, 04:5.4)", () => {
  type Listener = (event: { data: unknown }) => void;
  class RecordingWorker {
    readonly posted: Record<string, unknown>[] = [];
    private listeners: Listener[] = [];
    addEventListener(type: string, listener: Listener): void {
      if (type === "message") this.listeners.push(listener);
    }
    postMessage(message: Record<string, unknown>): void {
      this.posted.push(message);
    }
    terminate(): void {}
    reply(data: unknown): void {
      for (const l of this.listeners) l({ data });
    }
  }

  test("reruns the same listing with npi set to the candidate's NPI as a string, as a pasted listing", async () => {
    const w = new RecordingWorker();
    const c = new EngineClient({ createWorker: () => w as unknown as Worker });
    void c.init();
    w.reply({ type: "ready" });
    const copy = structuredClone(listing);
    const run = c.pick(listing, "3000000067");
    await flush();
    const checks = w.posted.filter((m) => m.type === "check");
    expect(checks).toEqual([{ type: "check", id: "pasted", listing: { ...copy, npi: "3000000067" }, deactivation: true }]);
    expect(listing).toEqual(copy);
    w.reply({ type: "result", id: "pasted", result: picks["3000000067"], evidenceLines: [] });
    expect(await run).toMatchObject({ type: "result", id: "pasted" });
  });
});
