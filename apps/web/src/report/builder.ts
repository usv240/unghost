// The Report_Builder (spec 04, design "Report builder", requirement 10). Stub of task 4.1: both
// functions throw NotImplemented until task 4.2.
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
//     `report.noReportUnknown`; the next step of 04:7.5 joins it in task 5.2 (04:10.12);
//   - never a form, a link, a mailto: URL, a request or a new window (04:10.10).
// Every value enters as text (04:6.7).
import type { CheckResult } from "../engine/protocol.js";
import type { ReplayHashes } from "../evidence/classify-ref.js";
import type { ReportWords, UiContent } from "../ui/content.js";

export interface ReportContent {
  readonly ui: UiContent;
  readonly report: ReportWords;
}

// The part of the Clipboard API the slot uses; the page passes navigator.clipboard or null.
export interface ReportClipboard {
  writeText(text: string): Promise<void>;
}

export interface ReportEnv {
  readonly clipboard: ReportClipboard | null;
}

export function buildReport(result: CheckResult, content: ReportContent, replayHashes: ReplayHashes): string {
  void result;
  void content;
  void replayHashes;
  throw new Error("NotImplemented");
}

export function renderReportControl(
  result: CheckResult,
  content: ReportContent,
  replayHashes: ReplayHashes,
  doc: Document,
  env: ReportEnv,
): HTMLElement {
  void result;
  void content;
  void replayHashes;
  void doc;
  void env;
  throw new Error("NotImplemented");
}
