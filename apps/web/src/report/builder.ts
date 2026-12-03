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
//   - GHOST and LIKELY_GHOST (task 16.7, 04:10.1, 04:10.13): one <button type="button"
//     data-action="show-report"> with the words `report.show`, aria-expanded and aria-controls
//     naming div.report-panel, hidden until the control opens it; the control then reads
//     `report.hide`. The open panel holds a label with `report.panelIntro` around one
//     <textarea data-field="report-text" readonly rows="12"> whose value is the whole report, then
//     <button data-action="copy-report"> with `report.copy`. A click on it writes the report with
//     env.clipboard.writeText; on success one [data-field="report-status"] shows `report.copied`
//     (04:10.8); when env.clipboard is null, or writeText throws or rejects, it shows
//     `report.fallback` and the text area stays, selectable (04:10.9);//   - RECORDS_MATCH: no control; one [data-field="no-report"] with `report.noReportRecordsMatch`
//     (04:10.11);
//   - UNKNOWN: no control; one [data-field="no-report"] whose text begins with
//     `report.noReportUnknown`, followed by one space and `content.unknownNext`, the next step
//     of 04:7.5, when the page gives it (04:10.12, task 5.2);
//   - never a form, a link, a mailto: URL, a request or a new window (04:10.10).
// The report is built only when the panel first opens, so before that the slot holds the control
// and its empty panel, or the no-report sentence, and nothing else. Every value enters as text (04:6.7).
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

// The eight listing fields of spec 02 in their order (unghost.check.listing.FIELDS), which is the
// order the card shows them in (04:4.1).
const LISTING_FIELDS = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"] as const;

// The raw value of one listing field (task 17.1, 04:10.14). The result's listing is the spec 02
// normalized listing, each field a {raw, reason, value} object; a plain value is read as the raw
// value. Null when the field is absent, its raw value is null, or spec 02 found no text (MISSING).
function rawText(value: unknown): string | null {
  let raw = value;
  if (value !== null && typeof value === "object" && !Array.isArray(value) && "raw" in value && "reason" in value) {
    const f = value as { raw: unknown; reason: unknown };
    if (f.reason === "MISSING") return null;
    raw = f.raw;
  }
  return shown(raw);
}

// The listing as shown (04:10.3, 04:10.14): one line per listing field in the card's order, from
// its raw value, a string as written and any other value as JSON text, with the card words for
// the NPI, the last update date and the accepting status. A missing field prints in its
// not-listed words. The fields spec 02 derived (address_key, phone_digits) are not printed.
function listingLines(listing: Readonly<Record<string, unknown>>, ui: UiContent): string[] {
  const words = ui.listing;
  const lines: string[] = [];
  for (const field of LISTING_FIELDS) {
    const v = rawText(listing[field]);
    switch (field) {
      case "npi":
        lines.push(v === null ? ui.card.noNpi : words ? fill(words.npi, { npi: v }) : v);
        break;
      case "last_updated_on":
        if (v !== null) lines.push(words ? fill(words.lastUpdated, { date: uiDate(v, ui) }) : uiDate(v, ui));
        else if (words) lines.push(fill(words.lastUpdated, { date: words.notListed }));
        break;
      case "accepting":
        if (v !== null) lines.push(words ? fill(words.accepting, { accepting: v }) : v);
        else if (words) lines.push(fill(words.accepting, { accepting: words.notListed }));
        break;
      default:
        if (v !== null) lines.push(v);
        else if (words) lines.push(words.missing[field]);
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

// Each report panel on the page gets its own id.
let panels = 0;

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

  // Task 16.7 (04:10.1, 04:10.13): the control opens the report panel in the card, with its
  // sentence, the report in a read-only text area and "Copy the report"; it reads "Hide the
  // report" while the panel is open. The report is built when the panel first opens (04:10.2).
  const panelId = `report-panel-${++panels}`;
  const control = el(doc, "button", report.show);
  control.type = "button";
  control.setAttribute("data-action", "show-report");
  control.setAttribute("aria-expanded", "false");
  control.setAttribute("aria-controls", panelId);
  const panel = el(doc, "div");
  panel.className = "report-panel";
  panel.id = panelId;
  panel.hidden = true;
  slot.append(control, panel);

  let text: string | null = null;
  const draw = (): string => {
    if (text !== null) return text;
    text = buildReport(result, content, replayHashes);
    // The sentence names the text area, so the area has an accessible name with no extra words.
    const label = el(doc, "label");
    label.className = "report-text";
    const intro = el(doc, "span", report.panelIntro);
    const area = el(doc, "textarea");
    area.setAttribute("data-field", "report-text");
    area.readOnly = true;
    area.rows = 12;
    area.spellcheck = false;
    area.value = text;
    label.append(intro, area);
    const copy = el(doc, "button", report.copy);
    copy.type = "button";
    copy.setAttribute("data-action", "copy-report");
    // What the last copy produced: the copied sentence, or the select-it sentence.
    const outcome = el(doc, "div");
    outcome.className = "report-outcome";
    const say = (sentence: string): void => {
      const status = el(doc, "p", sentence);
      status.setAttribute("data-field", "report-status");
      status.setAttribute("role", "status");
      outcome.replaceChildren(status);
    };
    copy.addEventListener("click", () => {
      const clipboard = env.clipboard;
      const fallback = (): void => say(report.fallback);
      if (clipboard === null) {
        fallback();
        return;
      }
      let written: Promise<void>;
      try {
        written = Promise.resolve(clipboard.writeText(text!));
      } catch {
        fallback();
        return;
      }
      written.then(() => say(report.copied), fallback);
    });
    panel.append(label, copy, outcome);
    return text;
  };

  control.addEventListener("click", () => {
    const open = panel.hidden;
    if (open) draw();
    panel.hidden = !open;
    control.setAttribute("aria-expanded", String(open));
    control.textContent = open ? report.hide : report.show;
  });
  return slot;
}
