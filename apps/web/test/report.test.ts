// Example tests of spec 04 task 4.1: the report slot and the report of src/report/builder.ts
// (design "Report builder", requirement 10, 04:12.1). The result is a real command line result
// (test/fixtures/unknown-two-candidates-pick-3000000067-unrecorded-result-synthetic.json) given each label;
// the label is the only field changed, except in the 04:12.1 example, which also marks every
// reason fired so that every signal's plain name reaches the report. Each sentence is compared
// with the quote of its criterion in requirements.md and with content/, never typed here. Every
// test calls the builder before it reads a report word, so the red run fails with NotImplemented.
// Validates: 04:10.1, 04:10.8, 04:10.11, 04:10.12, 04:12.1.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { CheckResult } from "../src/engine/protocol.ts";
import { buildReport, renderReportControl, type ReportEnv } from "../src/report/builder.ts";
import type { Label, SiteContent } from "../src/ui/content.ts";
// A plain ES module of the build, with no type declarations (tsconfig covers src/ only).
import { loadSiteContent } from "../scripts/content.mjs";
import {
  ownPersonSubjects, ownWords, readForbiddenWords, reportContent, reportWords, requirementQuote, resultValues,
  type ForbiddenWords,
} from "../../../properties/04-haunted-directory/report-words.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));

const PICK = JSON.parse(readFileSync(join(fixtures, "unknown-two-candidates-pick-3000000067-unrecorded-result-synthetic.json"), "utf8")) as CheckResult;
const withLabel = (label: Label): CheckResult => ({ ...PICK, label });
const allFired = (label: Label): CheckResult => ({ ...PICK, label, reasons: PICK.reasons.map((r) => ({ ...r, status: "fired" as const })) });

// The replay set's file hashes as the build writes them (as in technical-view.test.ts).
const REPLAY_HASHES: Record<string, string> = {
  "deactivation-synthetic.zip": "f0b2f19d30e3f091eb343831d8307bedc0ce518cb5b095b0b0851f04b344ccd1",
  "replies/reply-empty-synthetic.json": "e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804",
};
const NO_CLIPBOARD: ReportEnv = { clipboard: null };

let site: SiteContent;
let fw: ForbiddenWords;
let window: Window;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
  fw = readForbiddenWords(repoRoot);
  window = new JSDOM("<!doctype html><html><head></head><body></body></html>").window as unknown as Window;
});
afterAll(() => window.close());

function newDocument(): Document {
  return window.document.implementation.createHTMLDocument("");
}
function slotFor(result: CheckResult, env: ReportEnv = NO_CLIPBOARD): { doc: Document; slot: HTMLElement } {
  const doc = newDocument();
  const slot = renderReportControl(result, reportContent(site), REPLAY_HASHES, doc, env);
  doc.body.append(slot);
  return { doc, slot };
}
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0));
}

describe("04:10.1 | the report control appears only for GHOST and LIKELY_GHOST", () => {
  for (const label of ["GHOST", "LIKELY_GHOST"] as const) {
    test(`${label}: one report control with the words of 04:10.1`, () => {
      const { slot } = slotFor(withLabel(label));
      expect(slot.hasAttribute("data-report-slot")).toBe(true);
      const buttons = slot.querySelectorAll<HTMLButtonElement>('button[data-action="copy-report"]');
      expect(buttons.length).toBe(1);
      expect(buttons[0]!.type).toBe("button");
      expect(buttons[0]!.textContent).toBe(requirementQuote(repoRoot, 10, 1));
      expect(buttons[0]!.textContent).toBe(reportWords(site).control);
    });
  }
  for (const label of ["RECORDS_MATCH", "UNKNOWN"] as const) {
    test(`${label}: no report control`, () => {
      const { slot } = slotFor(withLabel(label));
      expect(slot.hasAttribute("data-report-slot")).toBe(true);
      expect(slot.querySelectorAll('[data-action="copy-report"]').length).toBe(0);
      expect(slot.querySelectorAll("button, textarea").length).toBe(0);
    });
  }
});

test("04:10.8 | with the clipboard available, the report is copied and the page says so", async () => {
  const written: string[] = [];
  const env: ReportEnv = { clipboard: { writeText: async (text: string) => { written.push(text); } } };
  const result = withLabel("GHOST");
  const { slot } = slotFor(result, env);
  slot.querySelector<HTMLButtonElement>('button[data-action="copy-report"]')!.click();
  await settle();

  expect(written).toEqual([buildReport(result, reportContent(site), REPLAY_HASHES)]);
  const status = slot.querySelectorAll('[data-field="report-status"]');
  expect(status.length).toBe(1);
  expect(status[0]!.textContent).toBe(requirementQuote(repoRoot, 10, 8));
  expect(status[0]!.textContent).toBe(reportWords(site).copied);
  expect(slot.querySelectorAll("textarea").length, "no fallback when the copy worked").toBe(0);
});

test("04:10.11 | RECORDS_MATCH: no report, and the sentence in its place", () => {
  const { slot } = slotFor(withLabel("RECORDS_MATCH"));
  const sentence = slot.querySelectorAll('[data-field="no-report"]');
  expect(sentence.length).toBe(1);
  expect(sentence[0]!.textContent).toBe(requirementQuote(repoRoot, 10, 11));
  expect(sentence[0]!.textContent).toBe(reportWords(site).noReportRecordsMatch);
});

test("04:10.12 | UNKNOWN: no report, and the sentence in its place", () => {
  // The next step of 04:7.5 that follows the sentence joins it in task 5.2.
  const { slot } = slotFor(withLabel("UNKNOWN"));
  const sentence = slot.querySelectorAll('[data-field="no-report"]');
  expect(sentence.length).toBe(1);
  const text = sentence[0]!.textContent ?? "";
  expect(text.startsWith(requirementQuote(repoRoot, 10, 12)), text).toBe(true);
  expect(text.startsWith(reportWords(site).noReportUnknown), text).toBe(true);
});

describe("04:12.1 | a person is never the subject of a verdict, a reason or a report", () => {
  for (const label of ["GHOST", "LIKELY_GHOST"] as const) {
    test(`${label} report with every reason fired`, () => {
      const result = allFired(label);
      const report = buildReport(result, reportContent(site), REPLAY_HASHES);
      const fromResult = resultValues(result, site.ui.months);
      expect(ownPersonSubjects(report, fw, fromResult), "no person as the subject").toEqual([]);
      expect(ownWords(report, fw.clinicalRoles, fromResult), "no clinical role").toEqual([]);
    });
  }

  test("the words of every label, signal, status, source and report sentence", () => {
    // Called first, so the red run fails with NotImplemented.
    buildReport(withLabel("GHOST"), reportContent(site), REPLAY_HASHES);
    const ui = site.ui;
    const entries: [string, string][] = [
      ...Object.entries(ui.labels).map(([k, v]): [string, string] => [`labels.json ${k}`, v]),
      ...Object.entries(ui.signals).map(([k, v]): [string, string] => [`signals.json ${k}`, v]),
      ...Object.entries(ui.statuses).map(([k, v]): [string, string] => [`statuses.json ${k}`, v]),
      ...Object.entries(ui.sources).map(([k, v]): [string, string] => [`sources.json ${k}`, v ?? ""]),
      ...Object.entries(reportWords(site)).map(([k, v]): [string, string] => [`report.json ${k}`, v]),
    ];
    const found = entries.flatMap(([where, text]) =>
      [...ownPersonSubjects(text, fw, []), ...ownWords(text, fw.clinicalRoles, [])].map((w) => `${where}: "${w}"`));
    expect(found).toEqual([]);
  });
});
