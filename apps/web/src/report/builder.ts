// The Report_Builder (spec 04, design "Report builder", requirement 10). Task 4.2.
//
// buildReport: the plain-text report of one GHOST or LIKELY_GHOST result, built from the result
// alone with no network request (04:10.2). It begins with the sample marker (04:10.7) and holds
// the listing as shown (each raw field of `result.listing`), the plain label and the score, and
// for each reason with status `fired` its plain name, `detail`, public source, the date of the
// source version it cites in the UI date form (or the no-record sentence), and each evidence
// hash (04:10.3); the one legal sentence (04:10.4) and the short disclaimer (04:10.5). Every
// word the page owns comes from `content`; the builder holds no copy (04:7.11). Dates go through
// formatUiDate (P4.11). It describes listings and records only (04:10.6, 04:12.1).
//
// renderReportControl: the report slot of a Listing_Card. DOM contract (task 4.1 tests):
//   - the returned element carries data-report-slot;
//   - GHOST and LIKELY_GHOST: one <button type="button" data-action="copy-report"> with the words
//     `report.control` (04:10.1). A click builds the report and writes it with
//     env.clipboard.writeText. On success one [data-field="report-status"] element shows
//     `report.copied` (04:10.8). When env.clipboard is null, or writeText throws or rejects, the
//     slot shows `report.fallback` and one <textarea data-field="report-text" readonly> whose
//     value is the whole report, selectable (04:10.9);
//   - RECORDS_MATCH: no control; one [data-field="no-report"] with `report.noReportRecordsMatch`
//     (04:10.11);
//   - UNKNOWN: no control; one [data-field="no-report"] whose text begins with
//     `report.noReportUnknown`, followed by one space and `content.unknownNext`, the next step
//     of 04:7.5, when the page gives it (04:10.12, task 5.2);
//   - never a form, a link, a mailto: URL, a request or a new window (04:10.10).
// The report is built only on a click, so before a click the slot holds the control or the
// no-report sentence and nothing else. Every value enters as text (04:6.7).
import type { CheckResult, Reason } from "../engine/protocol.js";
import { classifyRef, type ReplayHashes } from "../evidence/classify-ref.js";
import { fill, type ReportWords, type UiContent } from "../ui/content.js";
import { citedDates, el, uiDate } from "../ui/reason-panel.js";

export interface ReportContent {
  readonly ui: UiContent;
  readonly report: ReportWords;
  // The Ghost_Guide's next step for this UNKNOWN result (04:7.5), which joins
  // `report.noReportUnknown` after one space (04:10.12, task 5.2); the sentence alone when not given.
  readonly unknownNext?: string;
}

// The part of the Clipboard API the slot uses; the page passes navigator.clipboard or null.
export interface ReportClipboard {
  writeText(text: string): Promise<void>;
}

export interface ReportEnv {
  readonly clipboard: ReportClipboard | null;
}

function shown(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === "string" ? value : JSON.stringify(value);
}

// The listing as shown, as the card shows it (card.ts listingBlock): every field of the result's
// listing in its order, a string as written, any other value as JSON text, the NPI, the last
// update date and the accepting status with their card words.
function listingLines(listing: Readonly<Record<string, unknown>>, ui: UiContent): string[] {
  const words = ui.listing;
  const lines: string[] = [];
  for (const [field, value] of Object.entries(listing)) {
    const v = shown(value);
    switch (field) {
      case "npi":
        if (v === null) lines.push(ui.card.noNpi);
        else lines.push(words ? fill(words.npi, { npi: v }) : v);
        break;
      case "last_updated_on":
        if (v !== null) {
          const date = typeof value === "string" ? uiDate(value, ui) : v;
          lines.push(words ? fill(words.lastUpdated, { date }) : date);
        }
        break;
      case "accepting":
        if (v !== null) lines.push(words ? fill(words.accepting, { accepting: v }) : v);
        break;
      default:
        if (v !== null) lines.push(v);
    }
  }
  return lines;
}

// One fired reason: its plain name, detail, source, the dates of the source versions it cites
// (or the no-record sentence) and each evidence hash.
function reasonLines(reason: Reason, result: CheckResult, ui: UiContent, replayHashes: ReplayHashes): string[] {
  const lines = [ui.signals[reason.signal] ?? reason.signal, reason.detail, ui.sources[reason.source] ?? reason.source];
  if (reason.source_record_ref.length === 0) lines.push(ui.panel.noRecord);
  const origins = reason.source_record_ref.map((ref) => classifyRef(ref, result, replayHashes));
  for (const date of citedDates(reason, result, origins)) lines.push(fill(ui.panel.sourceDate, { date: uiDate(date, ui) }));
  for (const ref of reason.source_record_ref) lines.push(ref.sha256);
  return lines;
}

export function buildReport(result: CheckResult, content: ReportContent, replayHashes: ReplayHashes): string {
  const { ui, report } = content;
  const blocks: string[][] = [
    [report.sampleMarker],
    listingLines(result.listing, ui),
    // Task 16.5 (04:4.19): the report keeps "Ghost Score {score}", so its text does not change.
    [ui.labels[result.label] ?? result.label, fill(ui.card.reportScore ?? ui.card.score, { score: String(result.score) })],
    ...result.reasons.filter((r) => r.status === "fired").map((r) => reasonLines(r, result, ui, replayHashes)),
    [report.legalSentence],
    [report.disclaimer],
  ];
  return blocks.filter((b) => b.length > 0).map((b) => b.join("\n")).join("\n\n") + "\n";
}

export function renderReportControl(
  result: CheckResult,
  content: ReportContent,
  replayHashes: ReplayHashes,
  doc: Document,
  env: ReportEnv,
): HTMLElement {
  const { report } = content;
  const slot = el(doc, "div");
  slot.className = "report-slot";
  slot.setAttribute("data-report-slot", "");

  if (result.label === "RECORDS_MATCH" || result.label === "UNKNOWN") {
    const unknown = content.unknownNext === undefined ? report.noReportUnknown : `${report.noReportUnknown} ${content.unknownNext}`;
    const sentence = el(doc, "p", result.label === "RECORDS_MATCH" ? report.noReportRecordsMatch : unknown);
    sentence.setAttribute("data-field", "no-report");
    slot.append(sentence);
    return slot;
  }

  const control = el(doc, "button", report.control);
  control.type = "button";
  control.setAttribute("data-action", "copy-report");
  // What the last click produced: the copied sentence, or the fallback sentence and text area.
  const outcome = el(doc, "div");
  outcome.className = "report-outcome";
  slot.append(control, outcome);

  const copied = (): void => {
    const status = el(doc, "p", report.copied);
    status.setAttribute("data-field", "report-status");
    status.setAttribute("role", "status");
    outcome.replaceChildren(status);
  };
  const fallback = (text: string): void => {
    // The sentence names the text area, so the area has an accessible name with no extra words.
    const label = el(doc, "label");
    label.className = "report-fallback";
    const sentence = el(doc, "span", report.fallback);
    const area = el(doc, "textarea");
    area.setAttribute("data-field", "report-text");
    area.readOnly = true;
    area.rows = 12;
    area.spellcheck = false;
    area.value = text;
    label.append(sentence, area);
    outcome.replaceChildren(label);
  };

  control.addEventListener("click", () => {
    const text = buildReport(result, content, replayHashes);
    const clipboard = env.clipboard;
    if (clipboard === null) {
      fallback(text);
      return;
    }
    let written: Promise<void>;
    try {
      written = Promise.resolve(clipboard.writeText(text));
    } catch {
      fallback(text);
      return;
    }
    written.then(copied, () => fallback(text));
  });

  return slot;
}
