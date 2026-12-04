// Example tests of spec 04 task 2.10: the six demo cards show each listing field (04:4.1, 04:8.3),
// the reason toggle opens and closes the panel (04:4.9), content/ holds one entry per spec 02
// value (04:2.11, 04:7.8) and the twelve month abbreviations of copy.md's UI date form.
// Validates: 04:2.11, 04:4.1, 04:4.9, 04:7.8, 04:8.3.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { CheckResult, Reason } from "../src/engine/protocol.ts";
import { renderCard, renderPendingCard } from "../src/ui/card.ts";
import type { SiteContent } from "../src/ui/content.ts";
// A plain ES module of the build, with no type declarations (tsconfig covers src/ only).
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const contentDir = join(repoRoot, "content", "haunted-directory");
const demoDir = join(repoRoot, "fixtures", "check-demo");
const checkDir = join(repoRoot, "services", "pipeline", "src", "unghost", "check");

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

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

interface DemoEntry { id: string; listing: string }
const demo = readJson<{ listings: DemoEntry[] }>(join(demoDir, "demo-synthetic.json"));

describe("the six demo cards (04:4.1, 04:8.3)", () => {
  test("the manifest names six listings", () => {
    expect(demo.listings).toHaveLength(6);
  });

  for (const entry of demo.listings) {
    test(`${entry.id}: the unchecked card shows every listing field and "Not checked yet"`, () => {
      const listing = readJson<Record<string, unknown>>(join(repoRoot, entry.listing));
      const doc = newDoc();
      const card = renderPendingCard(entry.id, listing, site.ui, site.page.notChecked, "unchecked", doc);
      doc.body.append(card);
      const text = card.textContent ?? "";
      expect(card.getAttribute("data-listing-id")).toBe(entry.id);
      expect(card.getAttribute("data-card-state")).toBe("unchecked");
      for (const field of ["name", "specialty", "address", "phone", "state"]) {
        expect(text, field).toContain(String(listing[field]));
      }
      if (typeof listing.npi === "string") expect(text).toContain(`NPI ${listing.npi}`);
      else expect(text).toContain("No NPI shown");
      // The demo listings' last update dates, in the UI date form.
      const expectedDates: Record<string, string> = {
        "2026-10-01": "Last updated Oct 1, 2026",
        "2026-05-01": "Last updated May 1, 2026",
        "2026-11-01": "Last updated Nov 1, 2026",
        "2026-10-15": "Last updated Oct 15, 2026",
      };
      expect(text).toContain(expectedDates[String(listing.last_updated_on)]);
      expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      if (listing.accepting !== undefined) expect(text).toContain(`New patients, as listed: ${String(listing.accepting)}`);
      else expect(text).not.toContain("New patients");
      expect(text).toContain("Not checked yet");
      // No verdict before the check (04:8.3).
      expect(card.querySelector('[data-field="label"], [data-field="score"], [data-action="toggle-reasons"]')).toBeNull();
    });
  }

  test('a card being checked says "Checking this listing"', () => {
    const entry = demo.listings[0]!;
    const listing = readJson<Record<string, unknown>>(join(repoRoot, entry.listing));
    const card = renderPendingCard(entry.id, listing, site.ui, site.page.checking, "checking", newDoc());
    expect(card.getAttribute("data-card-state")).toBe("checking");
    expect(card.textContent).toContain("Checking this listing");
    expect(card.textContent).not.toContain("Not checked yet");
  });
});

// A synthetic result for the records-match demo listing, made here: ten reasons in the signal
// table's order, each citing the stored listing, one note.
function syntheticResult(listing: Record<string, unknown>): CheckResult {
  const signals = Object.keys(site.ui.signals);
  const reasons: Reason[] = signals.map((signal) => ({
    signal,
    kind: "soft",
    status: "clear",
    points: 0,
    source: "listing",
    source_record_ref: [{ key: "checks/0123456789abcdef/listing.json", sha256: "0".repeat(64), locator: null }],
    detail: "Synthetic detail.",
  }));
  return {
    check_id: "0123456789abcdef", checked_at: "2026-11-20T12:00:00Z", listing, npi: "3000000059", npi_source: "listed",
    resolution: null, score: 0, label: "RECORDS_MATCH", reasons,
    source_versions: [], versions: { scorer: "synthetic" }, notes: ["Synthetic note."],
  };
}

describe("the reason toggle (04:4.9)", () => {
  test('"Show the reasons" opens the panel and "Hide the reasons" closes it', () => {
    const listing = readJson<Record<string, unknown>>(join(demoDir, "listings", "records-match-synthetic.json"));
    const doc = newDoc();
    const card = renderCard("records-match", syntheticResult(listing), listing, site.ui, {}, doc);
    doc.body.append(card);
    const toggle = card.querySelector<HTMLElement>('[data-action="toggle-reasons"]')!;
    expect(toggle).not.toBeNull();
    expect(toggle.tagName).toBe("BUTTON");
    const panel = doc.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(panel).not.toBeNull();

    expect(toggle.textContent).toBe("Show the reasons");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hidden).toBe(true);

    toggle.click();
    expect(toggle.textContent).toBe("Hide the reasons");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(panel.hidden).toBe(false);
    expect(panel.querySelectorAll("[data-reason-signal]")).toHaveLength(10);

    toggle.click();
    expect(toggle.textContent).toBe("Show the reasons");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hidden).toBe(true);
  });
});

// The spec 02 value sets, read here from the engine's source on their own (not through the loader).
function spec02(): { signals: string[]; statuses: string[]; sources: string[]; labels: string[] } {
  const signalsPy = readFileSync(join(checkDir, "signals.py"), "utf8");
  const scorePy = readFileSync(join(checkDir, "score.py"), "utf8");
  const table = /^SIGNALS = \(([\s\S]*?)^\)/m.exec(signalsPy)![1]!;
  const signals = [...table.matchAll(/"([a-z_]+)", "(hard|soft)"/g)].map((m) => m[1]!);
  const calls = [...signalsPy.matchAll(/\breason\(\s*\S+,\s*"([a-z_]+)",\s*"([a-z-]+)"/g)];
  const labels = [.../^LABELS = \(([^)]*)\)/m.exec(scorePy)![1]!.matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]!);
  return {
    signals,
    statuses: [...new Set(calls.map((m) => m[1]!))].sort(),
    sources: [...new Set(calls.map((m) => m[2]!))].sort(),
    labels,
  };
}

describe("content/ holds one entry per spec 02 value (04:2.11)", () => {
  const values = spec02();

  test("the engine source names ten signals, four statuses and four labels", () => {
    expect(values.signals).toHaveLength(10);
    expect(values.statuses).toEqual(["clear", "fired", "not_applicable", "not_checked"]);
    expect(values.labels).toEqual(["GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"]);
  });

  for (const [file, key] of [["signals.json", "signals"], ["statuses.json", "statuses"], ["sources.json", "sources"], ["labels.json", "labels"]] as const) {
    test(`${file} has exactly one non-empty entry per spec 02 ${key} value`, () => {
      const data = readJson<Record<string, unknown>>(join(contentDir, file));
      expect(Object.keys(data).sort()).toEqual([...values[key]].sort());
      for (const v of values[key]) expect(typeof data[v] === "string" && (data[v] as string).trim() !== "", v).toBe(true);
    });
  }

  test("the words of 04:2.1, 04:2.5 and 04:2.6 are the exact words of the requirements", () => {
    expect(readJson(join(contentDir, "labels.json"))).toEqual({
      GHOST: "Ghost", LIKELY_GHOST: "Likely ghost", RECORDS_MATCH: "Records match", UNKNOWN: "Unknown",
    });
    expect(readJson(join(contentDir, "statuses.json"))).toEqual({
      // Spec 09 (09:5.1) replaces the status words of 04:2.5 with the answers of a reason row's question.
      fired: "Yes.", clear: "No.", not_checked: "Not checked.", not_applicable: "Does not apply.",
    });
    const sources = readJson<Record<string, string>>(join(contentDir, "sources.json"));
    expect(sources["nppes-api"]).toBe("the federal provider registry (NPPES API)");
    expect(sources["nppes-deactivation"]).toBe("the federal list of deactivated NPIs (NPPES Deactivation File)");
    expect(sources["nucc-taxonomy"]).toBe("the taxonomy classes (synthetic codes in place of the NUCC code set)");
    expect(sources.listing).toBe("the listing as shown");
    expect(readJson<Record<string, string>>(join(contentDir, "signals.json")).npi_deactivated).toBe("The NPI was deactivated");
  });

  test("the Records match label claims no confirmation (04:7.8, decision 0003)", () => {
    const label = readJson<Record<string, string>>(join(contentDir, "labels.json")).RECORDS_MATCH!;
    expect(label).not.toMatch(/verif|confirm|real|legitimate|genuine|valid/i);
  });

  test("the loader fails on a missing entry, naming the file and the value", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "unghost-content-"));
    try {
      cpSync(contentDir, tmp, { recursive: true });
      const signals = readJson<Record<string, string>>(join(tmp, "signals.json"));
      delete signals.name_mismatch;
      writeFileSync(join(tmp, "signals.json"), JSON.stringify(signals));
      await expect(loadSiteContent(repoRoot, tmp)).rejects.toThrow(/signals\.json: no entry for "name_mismatch"/);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe("the UI date form (copy.md)", () => {
  test("dates.json holds the twelve month abbreviations, January first", () => {
    expect(readJson(join(contentDir, "dates.json"))).toEqual({
      months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    });
    expect(site.ui.months).toEqual(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
  });
});

// Spec 04 task 7.6 (04:4.13): the ghost-deactivated result of the command line after the spec 02
// change (test/fixtures/ghost-deactivated-result-synthetic.json, see its README) carries
// deactivated_on, and the tombstone's epitaph shows it in the UI date form.
describe("the tombstone's carved date (04:4.13)", () => {
  test('ghost-deactivated reads "Deactivated Mar 14, 2025, per the CMS Deactivation File. Still listed."', () => {
    const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
    const result = readJson<CheckResult>(join(fixtures, "ghost-deactivated-result-synthetic.json"));
    const fired = result.reasons.find((r) => r.signal === "npi_deactivated");
    expect(fired?.status).toBe("fired");
    expect(fired?.deactivated_on).toBe("2025-03-14");
    const listing = readJson<Record<string, unknown>>(join(demoDir, "listings", "ghost-deactivated-synthetic.json"));
    const doc = newDoc();
    const card = renderCard("ghost-deactivated", result, listing, site.ui, {}, doc);
    doc.body.append(card);
    const epitaph = card.querySelectorAll('[data-field="epitaph"]');
    expect(epitaph).toHaveLength(1);
    expect(epitaph[0]!.textContent).toBe("Deactivated Mar 14, 2025, per the CMS Deactivation File. Still listed.");
    expect(card.querySelector('[data-figure="tombstone"]')?.getAttribute("aria-label")).toBe(
      `${site.ui.labels.GHOST}. Deactivated Mar 14, 2025, per the CMS Deactivation File. Still listed.`,
    );
  });
});

// Task 16.5 (04:4.18, 04:4.19, 04:4.20, requirements revision 9). Contract: renderLegend of
// src/ui/legend.ts gives div.legend[data-field="legend"] holding a dl with one dt (the plain label of labels.json)
// and one dd (page.json legend.<LABEL>) per label in the order Ghost, Likely ghost, Records match,
// Unknown, and after the dl p.legend-score with legend.score; a verdict card shows "Ghost Score {score} of 100"
// (page.json card.score) and, on GHOST and LIKELY_GHOST cards only, p.next-step[data-field="next-step"]
// with card.nextStep after .findings and before .card-actions. The report keeps "Ghost Score {score}"
// (card.reportScore).
describe("every verdict explains itself (04:4.18 to 04:4.20)", () => {
  const pageJson = readJson<{ legend: Record<string, string>; card: { score: string; nextStep: string; reportScore: string } }>(join(contentDir, "page.json"));
  const ORDER = ["GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"] as const;

  test("the legend names the four labels in order, each with its sentence, then the score's range", async () => {
    const { renderLegend } = await import("../src/ui/legend.ts");
    const doc = newDoc();
    const legend = renderLegend(site.page.legend!, site.ui.labels, doc);
    expect(legend.querySelectorAll("dl")).toHaveLength(1);
    expect(legend.getAttribute("data-field")).toBe("legend");
    expect(Array.from(legend.querySelectorAll("dt")).map((d) => d.textContent)).toEqual(ORDER.map((l) => site.ui.labels[l]));
    expect(Array.from(legend.querySelectorAll("dd")).map((d) => d.textContent)).toEqual(ORDER.map((l) => pageJson.legend[l]));
    expect(legend.querySelector(".legend-score")?.textContent).toBe(pageJson.legend.score);
    // The two thresholds are spec 02's (02:8.2, 02:8.3) and the range is 0 to 100.
    const scorePy = readFileSync(join(checkDir, "score.py"), "utf8");
    expect(scorePy).toMatch(/HARD_FLOOR = 90/);
    expect(scorePy).toMatch(/LIKELY_GHOST_MIN = 50/);
    for (const w of ["0 to 100", "90 or more", "50 or more"]) expect(pageJson.legend.score).toContain(w);
  });

  const fired = (label: CheckResult["label"], listing: Record<string, unknown>): CheckResult => {
    const base = syntheticResult(listing);
    return { ...base, label, score: label === "GHOST" ? 90 : label === "LIKELY_GHOST" ? 55 : 0 };
  };

  for (const label of ORDER) {
    test(`${label}: the score reads "of 100", and a next step shows only on a ghost or likely ghost card`, () => {
      const listing = readJson<Record<string, unknown>>(join(demoDir, "listings", "records-match-synthetic.json"));
      const doc = newDoc();
      const result = fired(label, listing);
      const card = renderCard("x", result, listing, site.ui, {}, doc);
      expect(pageJson.card.score).toBe("Ghost Score {score} of 100");
      expect(card.querySelector('[data-field="score"]')?.textContent).toBe(`Ghost Score ${result.score} of 100`);
      const next = card.querySelectorAll('[data-field="next-step"]');
      if (label === "GHOST" || label === "LIKELY_GHOST") {
        expect(next).toHaveLength(1);
        expect(next[0]!.textContent).toBe(pageJson.card.nextStep);
        expect(next[0]!.previousElementSibling?.classList.contains("findings"), "after the reasons found").toBe(true);
        expect(next[0]!.nextElementSibling?.classList.contains("card-actions"), "before the actions").toBe(true);
      } else {
        expect(next).toHaveLength(0);
      }
    });
  }

  test("the report keeps its own score words, so the report text does not change", () => {
    expect(pageJson.card.reportScore).toBe("Ghost Score {score}");
    expect(site.ui.card.reportScore).toBe("Ghost Score {score}");
  });
});

// Task 16.6 (04:8.15, requirements revision 9). Contract: renderDemoNote of src/ui/demo-note.ts gives
// p.demo-note[data-field="demo-note"] opening with span.stitched-kind[data-kind="synthetic"] holding
// the "Synthetic stand-in" badge of stitched.json, then one space and page.json demoNote. The loading
// status of states.json is the shorter sentence of design revision 12.
describe("the directory says once that its listings are made up (04:8.15)", () => {
  const pageJson = readJson<{ demoNote: string }>(join(contentDir, "page.json"));
  const stitchedJson = readJson<{ kinds: { synthetic: string } }>(join(contentDir, "stitched.json"));
  const statesJson = readJson<{ status: { engineLoading: string } }>(join(contentDir, "states.json"));

  test("the note opens with the shared synthetic badge, then says the listings are made up and why every name ends in Synthetic", async () => {
    const { renderDemoNote } = await import("../src/ui/demo-note.ts");
    expect(pageJson.demoNote).toBe("Six made-up listings for this demo. Every name ends in Synthetic, so none can be mistaken for a real office.");
    expect(site.page.demoNote).toBe(pageJson.demoNote);
    expect(site.page.syntheticBadge).toBe(stitchedJson.kinds.synthetic);
    const note = renderDemoNote(site.page.demoNote!, site.page.syntheticBadge!, newDoc());
    expect(note.matches('p.demo-note[data-field="demo-note"]')).toBe(true);
    const badge = note.firstElementChild!;
    expect(badge.matches('span.stitched-kind[data-kind="synthetic"]')).toBe(true);
    expect(badge.textContent).toBe("Synthetic stand-in");
    expect(note.textContent).toBe(`Synthetic stand-in ${pageJson.demoNote}`);
    // Every demo name ends in Synthetic, as the note says (04:12.2).
    for (const entry of demo.listings) {
      const listing = readJson<{ name: string }>(join(repoRoot, entry.listing));
      expect(listing.name).toMatch(/Synthetic$/);
    }
  });

  test("the loading status is the shorter sentence", () => {
    expect(statesJson.status.engineLoading).toBe("You can read the listings while the checker loads.");
  });
});

// Task 17.2 (04:2.15): a fired hard reason says why the score is what it is, from the scoring rule
// of 02:8.2 (score.py), filled with the result's score; its points, status word and detail stay.
describe("a hard finding says why the score is 90 (04:2.15)", () => {
  const pageJson = readJson<{ panel: { hardRule: string; points: string } }>(join(contentDir, "page.json"));

  test("ghost-deactivated: the fired hard reason carries the rule with the score, and no other reason does", () => {
    const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
    const result = readJson<CheckResult>(join(fixtures, "ghost-deactivated-result-synthetic.json"));
    const listing = readJson<Record<string, unknown>>(join(demoDir, "listings", "ghost-deactivated-synthetic.json"));
    const doc = newDoc();
    const card = renderCard("ghost-deactivated", result, listing, site.ui, {}, doc);
    doc.body.append(card);
    const rows = Array.from(card.querySelectorAll<HTMLElement>("[data-reason-signal]"));
    expect(rows).toHaveLength(10);
    for (const [i, row] of rows.entries()) {
      const reason = result.reasons[i]!;
      const rule = row.querySelectorAll('[data-field="hard-rule"]');
      if (reason.kind === "hard" && reason.status === "fired") {
        expect(rule, reason.signal).toHaveLength(1);
        expect(rule[0]!.textContent).toBe(pageJson.panel.hardRule.replace("{score}", "90"));
        expect(row.querySelector('[data-field="points"]')?.textContent).toBe(pageJson.panel.points.replace("{points}", "0"));
        expect(row.querySelector('[data-field="detail"]')?.textContent).toBe(reason.detail);
      } else {
        expect(rule, reason.signal).toHaveLength(0);
      }
    }
  });

  test("the rule's numbers are spec 02's: a ghost scores 90 and the score is capped at 100", () => {
    const scorePy = readFileSync(join(checkDir, "score.py"), "utf8");
    expect(scorePy).toMatch(/HARD_FLOOR = 90/);
    expect(scorePy).toMatch(/min\(100, max\(HARD_FLOOR, soft\)\)/);
    expect(pageJson.panel.hardRule).toContain("{score}");
    expect(pageJson.panel.hardRule.match(/\d+/g)).toEqual(["90", "90", "100"]);
  });
});