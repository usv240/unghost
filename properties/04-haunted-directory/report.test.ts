// P4.6, P4.7 and P4.9 (spec 04 task 4.1): the Report_Builder of src/report/builder.ts over
// generated spec 02 results (strategies.ts). The page words are the real content/ files read by
// scripts/content.mjs, so the word list checks run on the copy the page ships; nothing here
// holds that English (04:7.11). The legal sentence and the disclaimer come from requirements.md
// and .kiro/steering/legal.md, read by report-words.ts, never typed here.
//
// Each run renders into a new jsdom document under Vitest's node environment, as render.test.ts
// does. Every test calls the builder before it reads a report word, so the red run of task 4.1
// fails with NotImplemented first.
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import type { CheckResult } from "../../apps/web/src/engine/protocol.ts";
import { buildReport, renderReportControl, type ReportClipboard } from "../../apps/web/src/report/builder.ts";
import { renderCard } from "../../apps/web/src/ui/card.ts";
import { fill, type Label, type SiteContent } from "../../apps/web/src/ui/content.ts";
// A plain ES module of the build, with no type declarations (tsconfig covers src/ only).
import { loadSiteContent } from "../../apps/web/scripts/content.mjs";
import { fcParams, profile } from "./fc-settings.ts";
import {
  citedDates, expectedUiDate, ownPersonSubjects, ownWords, readForbiddenWords, readLegalTexts, reportContent,
  reportWords, requirementQuote, resultValues, expectedListingLines, type ForbiddenWords, type LegalTexts,
} from "./report-words.ts";
import { renderWorldArb, type RenderWorld } from "./strategies.ts";

const RUNS = `(${profile} profile, ${fcParams.numRuns} runs)`;
const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

let site: SiteContent;
let legal: LegalTexts;
let fw: ForbiddenWords;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
  legal = readLegalTexts(repoRoot);
  fw = readForbiddenWords(repoRoot);
});

// A result world with the given labels.
function worldWith(labels: readonly Label[]): fc.Arbitrary<RenderWorld> {
  return renderWorldArb().chain((w) =>
    fc.constantFrom(...labels).map((label) => ({ ...w, result: { ...w.result, label } as CheckResult })));
}
const reportWorld = worldWith(["GHOST", "LIKELY_GHOST"]);

function occurrences(text: string, part: string): number {
  return part === "" ? 0 : text.split(part).length - 1;
}

// One jsdom window per test, as in render.test.ts.
let currentWindow: Window | null = null;
beforeEach(() => {
  currentWindow = new JSDOM("<!doctype html><html><head></head><body></body></html>").window as unknown as Window;
});
afterEach(() => {
  vi.unstubAllGlobals();
  currentWindow?.close();
  currentWindow = null;
});
function newDocument(): Document {
  if (currentWindow === null) throw new Error("a document outside a test");
  return currentWindow.document.implementation.createHTMLDocument("");
}

const NOT_RENDERED = new Set(["SCRIPT", "STYLE", "TEMPLATE"]);
function isHidden(el: Element): boolean {
  for (let e: Element | null = el; e !== null; e = e.parentElement) {
    if (e.hasAttribute("hidden") || e.getAttribute("aria-hidden") === "true" || e.hasAttribute("inert") || NOT_RENDERED.has(e.tagName)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// P4.6

test(`P4.6 | Validates: 04:10.3, 04:10.4, 04:10.5, 04:10.6, 04:10.7, 04:10.14 | The report carries every fired reason, the law and the disclaimer, and no clinician claim ${RUNS}`, () => {
  fc.assert(
    fc.property(reportWorld, (w) => {
      const { result, replayHashes } = w;
      const report = buildReport(result, reportContent(site), replayHashes);
      const words = reportWords(site);
      const ui = site.ui;

      // 04:10.7: every report this page builds is a sample, and says so first.
      expect(words.sampleMarker, "report.json sampleMarker is the sentence of 04:10.7").toBe(requirementQuote(repoRoot, 10, 7));
      expect(report.startsWith(words.sampleMarker), "begins with the sample marker").toBe(true);

      // 04:10.3 and 04:10.14: the listing as shown, one plain line per field in the card's order,
      // straight after the sample marker; then the plain label and the score.
      const block = expectedListingLines(result.listing, ui).join("\n");
      expect(report.startsWith(`${words.sampleMarker}\n\n${block}\n\n`), `the listing block:\n${block}`).toBe(true);
      expect(report, "plain label").toContain(ui.labels[result.label]);
      expect(report, "score").toContain(fill(ui.card.reportScore ?? ui.card.score, { score: String(result.score) }));

      // 04:10.3: each fired reason's plain name, detail, source, date and evidence hashes.
      for (const reason of result.reasons.filter((r) => r.status === "fired")) {
        const where = `fired reason ${reason.signal}`;
        expect(report, `${where}: plain name`).toContain(ui.signals[reason.signal]);
        expect(report, `${where}: detail`).toContain(reason.detail);
        expect(report, `${where}: source`).toContain(ui.sources[reason.source]);
        if (reason.source_record_ref.length === 0) expect(report, `${where}: no record sentence (04:2.7)`).toContain(ui.panel.noRecord);
        for (const date of citedDates(reason, result, replayHashes)) {
          expect(report, `${where}: date of the cited source version ${date}`).toContain(expectedUiDate(date, ui.months));
        }
        for (const ref of reason.source_record_ref) expect(report, `${where}: evidence hash`).toContain(ref.sha256);
      }

      // 04:10.4 and 04:10.5: the one legal sentence and the disclaimer, verbatim, once each.
      expect(occurrences(report, legal.sentence), "the legal sentence, once").toBe(1);
      expect(occurrences(report, legal.disclaimer), "the short disclaimer, once").toBe(1);

      // 04:10.4 and 04:10.6: in the words the page adds, no other legal claim, no clinical role,
      // no person as the subject, no claim of intent, of error by a person, or of a remedy.
      const fromResult = resultValues(result, ui.months);
      const fixed = [...fromResult, legal.sentence, legal.disclaimer];
      expect(ownWords(report, fw.legalClaims, fixed), "no other legal claim").toEqual([]);
      expect(ownWords(report, fw.clinicalRoles, fromResult), "no licensed clinical role").toEqual([]);
      expect(ownPersonSubjects(report, fw, fromResult), "no person as the subject").toEqual([]);
      expect(ownWords(report, fw.intent, fromResult), "no claim of intent").toEqual([]);
      expect(ownWords(report, fw.personError, fromResult), "no error by a person").toEqual([]);
      expect(ownWords(report, fw.remedy, fromResult), "no remedy").toEqual([]);
    }),
    fcParams,
  );
});

// ---------------------------------------------------------------------------------------------
// P4.7

type ClipboardMode = "resolves" | "unavailable" | "rejects" | "throws";
const clipboardMode = fc.constantFrom<ClipboardMode>("resolves", "unavailable", "rejects", "throws");

// Every way a page can send something: each call is counted.
function watchRequests(win: Window): { count: () => number } {
  let n = 0;
  const hit = (): never => {
    n += 1;
    throw new Error("request attempted");
  };
  class NoRequest {
    constructor() {
      hit();
    }
  }
  vi.stubGlobal("fetch", vi.fn(hit));
  vi.stubGlobal("XMLHttpRequest", NoRequest);
  vi.stubGlobal("WebSocket", NoRequest);
  vi.stubGlobal("EventSource", NoRequest);
  vi.stubGlobal("open", vi.fn(hit));
  const w = win as unknown as Record<string, unknown>;
  w.fetch = vi.fn(hit);
  w.XMLHttpRequest = NoRequest;
  w.open = vi.fn(hit);
  Object.defineProperty(win.navigator, "sendBeacon", { value: vi.fn(hit), configurable: true });
  const proto = (win as unknown as { HTMLFormElement: { prototype: Record<string, unknown> } }).HTMLFormElement.prototype;
  proto.submit = vi.fn(hit);
  proto.requestSubmit = vi.fn(hit);
  return { count: () => n };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0));
}

test(`P4.7 | Validates: 04:10.2, 04:10.9, 04:10.10 | The report leaves the browser nowhere ${RUNS}`, async () => {
  await fc.assert(
    fc.asyncProperty(reportWorld, clipboardMode, async (w, mode) => {
      const { result, replayHashes } = w;
      const doc = newDocument();
      const requests = watchRequests(currentWindow!);
      let submits = 0;
      doc.addEventListener("submit", () => { submits += 1; }, true);

      const written: string[] = [];
      const clipboard: ReportClipboard | null = mode === "unavailable" ? null : {
        writeText: (text: string): Promise<void> => {
          written.push(text);
          if (mode === "throws") throw new Error("clipboard blocked");
          return mode === "rejects" ? Promise.reject(new Error("NotAllowedError")) : Promise.resolve();
        },
      };
      const slot = renderReportControl(result, reportContent(site), replayHashes, doc, { clipboard });
      doc.body.append(slot);
      // Task 16.7 (04:10.13): the card's control opens the panel, whose control copies.
      const shows = slot.querySelectorAll<HTMLButtonElement>('button[data-action="show-report"]');
      expect(shows.length, "one report control").toBe(1);
      shows[0]!.click();
      const buttons = slot.querySelectorAll<HTMLButtonElement>('button[data-action="copy-report"]');
      expect(buttons.length, "one copy control").toBe(1);
      buttons[0]!.click();
      await settle();

      const report = buildReport(result, reportContent(site), replayHashes);
      const words = reportWords(site);

      // 04:10.2, 04:10.10: no request, no form, no mailto: link, no new window.
      expect(requests.count(), "no request").toBe(0);
      expect(submits, "no form submission").toBe(0);
      expect(doc.querySelectorAll("form").length, "no form").toBe(0);
      expect(doc.querySelectorAll("[action], [formaction]").length, "no form target").toBe(0);
      for (const el of doc.querySelectorAll("[href], [src]")) {
        const target = (el.getAttribute("href") ?? el.getAttribute("src") ?? "").trim().toLowerCase();
        expect(target.startsWith("mailto:"), `no mailto: link (${el.tagName})`).toBe(false);
      }

      if (mode !== "unavailable") expect(written, "the whole report, written once").toEqual([report]);
      if (mode === "resolves") return;

      // 04:10.9: the full report in a read-only, selectable text area, with the sentence.
      const areas = slot.querySelectorAll<HTMLTextAreaElement>('textarea[data-field="report-text"]');
      expect(areas.length, `one text area (${mode})`).toBe(1);
      const area = areas[0]!;
      // Design revision 5: a text area's value turns CRLF and CR into LF (HTML standard), so the
      // value is compared after that change; the clipboard check above stays byte for byte.
      expect(area.value, "the full report, line breaks as LF").toBe(report.replace(/\r\n?/g, "\n"));
      expect(area.readOnly, "read-only").toBe(true);
      expect(area.disabled, "not disabled, so it can be selected").toBe(false);
      expect(isHidden(area), "shown").toBe(false);
      expect((area.getAttribute("style") ?? "").replace(/\s/g, "").toLowerCase(), "selectable").not.toContain("user-select:none");
      expect(slot.textContent ?? "", "the fallback sentence").toContain(words.fallback);
    }),
    fcParams,
  );
}, 120_000);

// ---------------------------------------------------------------------------------------------
// P4.9

test(`P4.9 | Validates: 04:7.8, 04:10.11 | A records match card never claims confirmation ${RUNS}`, () => {
  fc.assert(
    fc.property(worldWith(["RECORDS_MATCH"]), (w) => {
      const { result, replayHashes } = w;
      const doc = newDocument();
      const slot = renderReportControl(result, reportContent(site), replayHashes, doc, { clipboard: null });
      const card = renderCard(w.listingId, result, w.listing, site.ui, replayHashes, doc);
      doc.body.append(card, slot);

      // The card with its reason panel (open or not) and the report slot.
      const text = `${card.textContent ?? ""}\n${slot.textContent ?? ""}`;
      const fromResult = resultValues(result, site.ui.months);
      expect(ownWords(text, fw.recordsMatchConfirmation, fromResult), "no word that says someone confirmed the listing").toEqual([]);
      expect(slot.querySelectorAll('[data-action="show-report"], [data-action="copy-report"]').length, "no report control").toBe(0);
    }),
    fcParams,
  );
});
