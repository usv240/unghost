// Example tests of spec 04 task 3.5: the Simple and Technical view (design "Reason panel",
// "Privacy and no storage", design-system.md "Simple and Technical"). With Technical on, the
// reason panel shows each reason's raw `signal`, `status` and `source` values and its
// `source_record_ref` keys, the result's `versions` and `source_versions`, and the sentence that
// SafeTransport is present in the wheel and never constructed on the page; with it off, the
// panel is exactly the Simple panel and shows none of these. The choice goes through the
// reducer's `setView` and is stored by prefs.ts. The DOM contract is written at the top of
// src/ui/technical-view.ts. Every value is read back as text, so none can enter as markup.
// Validates: 04:2.12, 04:12.6, 04:17.10.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { CheckResult } from "../src/engine/protocol.ts";
import { initialState, reduce } from "../src/state/machine.ts";
import { PREF_KEYS, readPrefs, savePrefs, type View } from "../src/state/prefs.ts";
import type { SiteContent, TechnicalWords } from "../src/ui/content.ts";
import { renderReasonPanel } from "../src/ui/reason-panel.ts";
import { renderReasonPanelInView, renderViewToggle } from "../src/ui/technical-view.ts";
// A plain ES module of the build, with no type declarations (tsconfig covers src/ only).
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

// A real command line result (task 1.1 fixture, see test/fixtures/README.md): ten reasons, one
// citing the stored listing, five `versions` entries, one `source_versions` entry, one note.
const PICK = readJson<CheckResult>(join(fixtures, "unknown-two-candidates-pick-3000000067-unrecorded-result-synthetic.json"));

// The same result with the `npi_deactivated` reason citing the two references of the
// `ghost-deactivated` demo command, copied from the table in design "Where an evidence hash
// comes from" (a built file and a replay set file), so one reason has two keys in order.
const GHOST_REFS = [
  {
    key: "sources/nppes/deactivation/version=f0b2f19d30e3f091eb343831d8307bedc0ce518cb5b095b0b0851f04b344ccd1/index.json",
    sha256: "b2ac22a6c41a193a2f7e90fd0292ed604773f891f414152dcef2c7b9be4cfd7f",
    locator: null,
  },
  {
    key: "raw/nppes/api/3769ea69507ec6230f8f6457eab684b4a3ecb630514a47fb8a8d00c530d732b0/e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804.json",
    sha256: "e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804",
    locator: null,
  },
];
const TWO_REFS: CheckResult = {
  ...PICK,
  reasons: PICK.reasons.map((r) => (r.signal === "npi_deactivated" ? { ...r, source_record_ref: GHOST_REFS } : r)),
};

const RESULTS: readonly [string, CheckResult][] = [
  ["the pick result", PICK],
  ["the pick result with two references on one reason", TWO_REFS],
];

// The replay set's file hashes as the build writes them (replay-hashes.json). Which origin each
// hash gets does not change what the Technical rows show.
const REPLAY_HASHES: Record<string, string> = {
  "deactivation-synthetic.zip": "f0b2f19d30e3f091eb343831d8307bedc0ce518cb5b095b0b0851f04b344ccd1",
  "replies/reply-empty-synthetic.json": "e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804",
};

const PANEL_ID = "reasons-test";

let site: SiteContent;
let window: Window;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
  window = new JSDOM("<!doctype html><html><body></body></html>").window as unknown as Window;
});
afterAll(() => window.close());

function newDoc(): Document {
  return window.document.implementation.createHTMLDocument("");
}

// The Technical words. Read after the function under test has run, so a stub fails with
// NotImplemented first; until the loader returns them this fails naming the file.
function words(): TechnicalWords {
  const technical = site.ui.technical;
  expect(technical, "content/haunted-directory/technical.json, returned by loadSiteContent as `ui.technical` (task 3.5)").toBeDefined();
  return technical!;
}

function only(root: ParentNode, selector: string): Element {
  const found = root.querySelectorAll(selector);
  expect(found, selector).toHaveLength(1);
  return found[0]!;
}

describe("the Technical view adds the raw values (04:2.12, 04:17.10)", () => {
  for (const [name, result] of RESULTS) {
    test(`${name}: each reason shows its signal, status and source values and its reference keys, in order`, () => {
      const panel = renderReasonPanelInView(result, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID, "technical");
      words();
      const items = [...panel.querySelectorAll("[data-reason-signal]")];
      expect(items).toHaveLength(result.reasons.length);
      result.reasons.forEach((reason, i) => {
        const item = items[i]!;
        expect(item.getAttribute("data-reason-signal")).toBe(reason.signal);
        const rows = only(item, '[data-technical="reason"]');
        expect(only(rows, '[data-field="signal-value"]').textContent).toBe(reason.signal);
        expect(only(rows, '[data-field="status-value"]').textContent).toBe(reason.status);
        expect(only(rows, '[data-field="source-value"]').textContent).toBe(reason.source);
        const keys = [...rows.querySelectorAll('[data-field="ref-key"]')].map((k) => k.textContent);
        expect(keys).toEqual(reason.source_record_ref.map((ref) => ref.key));
      });
    });

    test(`${name}: the panel shows the result's versions and source versions`, () => {
      const panel = renderReasonPanelInView(result, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID, "technical");
      const w = words();
      const versions = only(panel, '[data-technical="versions"]');
      expect(versions.textContent).toContain(w.versions);
      const entries = Object.entries(result.versions);
      expect(versions.querySelectorAll("[data-version-name]")).toHaveLength(entries.length);
      for (const [key, value] of entries) {
        const row = only(versions, `[data-version-name="${key}"]`);
        expect(row.textContent).toContain(key);
        expect(only(row, '[data-field="version-value"]').textContent).toBe(value);
      }
      const sources = only(panel, '[data-technical="source-versions"]');
      expect(sources.textContent).toContain(w.sourceVersions);
      const rows = [...sources.querySelectorAll("[data-source-version]")];
      expect(rows).toHaveLength(result.source_versions.length);
      result.source_versions.forEach((sv, i) => {
        const row = rows[i]!;
        expect(only(row, '[data-field="url"]').textContent).toBe(sv.url);
        expect(only(row, '[data-field="fetched-at"]').textContent).toBe(sv.fetched_at);
        expect(only(row, '[data-field="sha256"]').textContent).toBe(sv.sha256);
        expect(only(row, '[data-field="bytes"]').textContent).toBe(String(sv.bytes));
      });
    });
  }

  test("the panel says SafeTransport is present in the wheel and never constructed on the page (04:17.10)", () => {
    const panel = renderReasonPanelInView(PICK, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID, "technical");
    const w = words();
    expect(w.safeTransport).toContain("SafeTransport");
    expect(w.safeTransport).toMatch(/present in the .*wheel/);
    expect(w.safeTransport).toMatch(/never constructed on (this|the) page/);
    expect(only(panel, '[data-technical="safe-transport"]').textContent).toBe(w.safeTransport);
  });

  test("the Technical panel keeps every Simple field of the parity contract", () => {
    const panel = renderReasonPanelInView(TWO_REFS, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID, "technical");
    const simple = renderReasonPanel(TWO_REFS, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID);
    expect(panel.id).toBe(PANEL_ID);
    // Each element of the Simple contract is unchanged; a reason item is compared without the
    // technical rows it gains.
    const html = (root: Element, selector: string): string[] =>
      [...root.querySelectorAll(selector)].map((n) => {
        const copy = n.cloneNode(true) as Element;
        copy.querySelectorAll("[data-technical]").forEach((t) => t.remove());
        return copy.outerHTML;
      });
    for (const selector of ["[data-reason-signal]", '[data-field="points"]', '[data-field="detail"]', "[data-evidence-hash]", "[data-note]"]) {
      expect(html(panel, selector), selector).toEqual(html(simple, selector));
    }
  });
});

describe("the Simple view shows none of the raw values (04:2.12, 04:17.10)", () => {
  for (const [name, result] of RESULTS) {
    test(`${name}: the Simple panel is the panel of renderReasonPanel, node for node`, () => {
      const panel = renderReasonPanelInView(result, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID, "simple");
      const simple = renderReasonPanel(result, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID);
      expect(panel.outerHTML).toBe(simple.outerHTML);
    });

    test(`${name}: no technical row, reference key, version or source version shows`, () => {
      const panel = renderReasonPanelInView(result, site.ui, REPLAY_HASHES, newDoc(), PANEL_ID, "simple");
      const w = words();
      expect(panel.querySelector("[data-technical]")).toBeNull();
      expect(panel.querySelector('[data-field="signal-value"], [data-field="status-value"], [data-field="source-value"], [data-field="ref-key"]')).toBeNull();
      expect(panel.querySelector("[data-version-name], [data-source-version]")).toBeNull();
      const text = panel.textContent ?? "";
      for (const reason of result.reasons) for (const ref of reason.source_record_ref) expect(text).not.toContain(ref.key);
      for (const value of Object.values(result.versions)) expect(text).not.toContain(value);
      for (const sv of result.source_versions) {
        expect(text).not.toContain(sv.url);
        expect(text).not.toContain(sv.fetched_at);
      }
      expect(text).not.toContain(w.safeTransport);
      expect(text).not.toContain("SafeTransport");
    });
  }
});

describe("the header toggle (04:12.6, design-system.md)", () => {
  test("a button with aria-pressed, from content, that asks for the other view", () => {
    const asked: View[] = [];
    const doc = newDoc();
    const off = renderViewToggle("simple", site.ui.technical ?? ({} as TechnicalWords), doc, (v) => asked.push(v));
    const w = words();
    expect(off.tagName).toBe("BUTTON");
    expect(off.getAttribute("type")).toBe("button");
    expect(off.getAttribute("data-action")).toBe("toggle-view");
    expect(off.textContent).toBe(w.toggle);
    expect(off.getAttribute("aria-pressed")).toBe("false");
    off.click();
    const on = renderViewToggle("technical", w, doc, (v) => asked.push(v));
    expect(on.getAttribute("aria-pressed")).toBe("true");
    expect(on.textContent).toBe(w.toggle);
    on.click();
    expect(asked).toEqual(["technical", "simple"]);
  });

  test("the choice goes through setView and prefs.ts stores only the view key", () => {
    const writes: [string, string][] = [];
    const storage = { setItem: (k: string, v: string) => void writes.push([k, v]) };
    let state = initialState(["a"], 0, { theme: "dark", view: readPrefs({ getItem: () => null }).view }).state;
    expect(state.view).toBe("simple");
    const doc = newDoc();
    const toggle = renderViewToggle(state.view, site.ui.technical ?? ({} as TechnicalWords), doc, (view) => {
      const next = reduce(state, { type: "setView", view }).state;
      savePrefs(state, next, storage);
      state = next;
    });
    toggle.click();
    expect(state.view).toBe("technical");
    expect(writes).toEqual([[PREF_KEYS.view, "technical"]]);
    const stored = new Map(writes);
    expect(readPrefs({ getItem: (k: string) => stored.get(k) ?? null }).view).toBe("technical");
    renderViewToggle(state.view, words(), doc, (view) => {
      const next = reduce(state, { type: "setView", view }).state;
      savePrefs(state, next, storage);
      state = next;
    }).click();
    expect(state.view).toBe("simple");
    expect(writes).toEqual([[PREF_KEYS.view, "technical"], [PREF_KEYS.view, "simple"]]);
  });
});
