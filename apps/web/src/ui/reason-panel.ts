// The Reason_Panel (spec 04, design "Reason panel"): every reason in the result's order with its
// plain name, status words, points, detail, source, date or the no-record reason, each evidence
// hash with its origin by classifyRef, and every note. Every value enters as text (04:6.7).
//
// DOM contract (apps/web/e2e/parity.spec.ts): the returned element has the given id; one
// [data-reason-signal] per reason with data-reason-status and data-reason-source; inside it
// [data-field="points"], [data-field="detail"] and one [data-evidence-hash] per source_record_ref
// entry with data-evidence-origin and, by case, data-evidence-file or data-evidence-source-file
// and data-evidence-source-sha256; one [data-note] per note.
import type { CheckResult, Reason, RecordRef } from "../engine/protocol.js";
import { classifyRef, type RefOrigin, type ReplayHashes } from "../evidence/classify-ref.js";
import { fill, type UiContent } from "./content.js";
import { formatUiDate } from "./date.js";

export function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, text?: string): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

// The fetched_at of each source version a reason cites: an entry whose sha256 is a reference's
// sha256, or, for a built file, the file: entry whose sha256 is the key's version= segment.
// Shared with the Report_Builder, so the report and the panel give a reason the same dates.
export function citedDates(reason: Reason, result: CheckResult, origins: readonly RefOrigin[]): string[] {
  const dates: string[] = [];
  reason.source_record_ref.forEach((ref, i) => {
    const origin = origins[i];
    for (const sv of result.source_versions) {
      const built = origin?.case === "built" && sv.sha256 === origin.sourceSha256 && sv.url === `file:${origin.sourceFile}`;
      if ((sv.sha256 === ref.sha256 || built) && !dates.includes(sv.fetched_at)) dates.push(sv.fetched_at);
    }
  });
  return dates;
}

export function uiDate(iso: string, content: UiContent): string {
  try {
    return formatUiDate(iso, content.months);
  } catch {
    return iso;
  }
}

function evidenceItem(doc: Document, ref: RecordRef, origin: RefOrigin, content: UiContent): HTMLLIElement {
  const o = content.panel.origin;
  const item = el(doc, "li");
  item.setAttribute("data-evidence-hash", ref.sha256);
  item.setAttribute("data-evidence-origin", origin.case);
  const hash = el(doc, "span", ref.sha256);
  hash.className = "hash";
  item.append(hash, " ");
  switch (origin.case) {
    case "replayFile":
      item.setAttribute("data-evidence-file", origin.file);
      item.append(el(doc, "span", fill(o.replayFile, { file: origin.file })));
      break;
    case "storedListing":
      item.append(el(doc, "span", o.storedListing));
      break;
    case "built": {
      item.setAttribute("data-evidence-source-file", origin.sourceFile);
      item.setAttribute("data-evidence-source-sha256", origin.sourceSha256);
      const sha = el(doc, "span", fill(o.builtSourceSha256, { sha: origin.sourceSha256 }));
      sha.className = "hash";
      item.append(el(doc, "span", fill(o.built, { file: origin.sourceFile })), " ", sha);
      break;
    }
    case "unnamed":
      item.append(el(doc, "span", o.unnamed));
      break;
  }
  return item;
}

function reasonItem(doc: Document, reason: Reason, result: CheckResult, content: UiContent, replayHashes: ReplayHashes): HTMLLIElement {
  const item = el(doc, "li");
  item.className = "reason";
  item.setAttribute("data-reason-signal", reason.signal);
  item.setAttribute("data-reason-status", reason.status);
  item.setAttribute("data-reason-source", reason.source);

  const head = el(doc, "p");
  head.className = "reason-head";
  // Spec 09 (09:5.1): the row is a question and its answer: "Was the NPI deactivated? No." The plain name
  // stays for assistive technology and for the report, which reads statements.
  const name = el(doc, "strong", content.questions?.[reason.signal] ?? content.signals[reason.signal] ?? reason.signal);
  name.setAttribute("data-field", "question");
  const status = el(doc, "span", content.statuses[reason.status] ?? reason.status);
  status.setAttribute("data-field", "status");
  const points = el(doc, "span", fill(content.panel.points, { points: String(reason.points) }));
  points.setAttribute("data-field", "points");
  head.append(name, " ", status, " ", points);

  const detail = el(doc, "p", reason.detail);
  detail.setAttribute("data-field", "detail");

  const source = el(doc, "p", content.sources[reason.source] ?? reason.source);
  source.setAttribute("data-field", "source");
  item.append(head);
  // Task 17.2 (04:2.15): a fired hard reason adds no points but sets the score; this says how, from
  // the scoring rule of 02:8.2, with the score the result gives. The page computes nothing.
  if (reason.kind === "hard" && reason.status === "fired") {
    const rule = el(doc, "p", fill(content.panel.hardRule, { score: String(result.score) }));
    rule.setAttribute("data-field", "hard-rule");
    item.append(rule);
  }
  item.append(detail, source);

  const origins = reason.source_record_ref.map((ref) => classifyRef(ref, result, replayHashes));
  if (reason.source_record_ref.length === 0) {
    const none = el(doc, "p", content.panel.noRecord);
    none.setAttribute("data-field", "no-record");
    item.append(none);
  }
  for (const date of citedDates(reason, result, origins)) {
    const d = el(doc, "p", fill(content.panel.sourceDate, { date: uiDate(date, content) }));
    d.setAttribute("data-field", "source-date");
    item.append(d);
  }
  if (reason.source_record_ref.length > 0) {
    const hashes = el(doc, "ul");
    hashes.className = "evidence";
    reason.source_record_ref.forEach((ref, i) => hashes.append(evidenceItem(doc, ref, origins[i]!, content)));
    // Spec 09 (09:5.1): the record hashes sit behind their own disclosure.
    const more = el(doc, "details");
    more.className = "hashes";
    more.append(el(doc, "summary", content.panel.showHashes ?? ""), hashes);
    item.append(more);
  }
  return item;
}

export function renderReasonPanel(
  result: CheckResult,
  content: UiContent,
  replayHashes: ReplayHashes,
  doc: Document,
  id: string,
): HTMLElement {
  const panel = el(doc, "div");
  panel.id = id;
  panel.className = "reason-panel";
  const list = el(doc, "ol");
  list.className = "reasons";
  for (const reason of result.reasons) list.append(reasonItem(doc, reason, result, content, replayHashes));
  panel.append(list);
  if (result.notes.length > 0) {
    const notes = el(doc, "ul");
    notes.className = "notes";
    for (const note of result.notes) {
      const n = el(doc, "li", note);
      n.setAttribute("data-note", "");
      notes.append(n);
    }
    panel.append(notes);
  }
  return panel;
}
