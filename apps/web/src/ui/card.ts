// The Listing_Card (spec 04, design "Listing card and the signature moment"): the listing as
// shown (04:4.1), and either a pending status ("Not checked yet", "Checking this listing";
// 04:8.3, 04:8.5) or the verdict: the plain label with the exact spec 02 label, the score
// template, the fired reasons and their count, the reason toggle and its Reason_Panel. Every
// value enters as text (04:6.7). The page computes no label, score or reason (04:2.3).
//
// DOM contract (apps/web/e2e/parity.spec.ts): the returned element carries
// data-listing-id="<listingId>" and data-card-state (CardStateName, or PendingStateName before a
// verdict); inside a verdict card [data-field="label"], [data-field="score"] and one
// [data-action="toggle-reasons"] button with aria-expanded and aria-controls naming the panel of
// renderReasonPanel. Task 3.5: the panel is drawn by renderReasonPanelInView in the given view
// (Simple when not given, which is renderReasonPanel's panel node for node). Task 4.2: when the
// page passes `report`, the verdict card's last child is the [data-report-slot] element of
// src/report/builder.ts; the report text is built only when its control is clicked. Task 5.2:
// for an UNKNOWN result, `report.unknownNext` gives the next step that follows the no-report
// sentence (04:10.12).
import type { CheckResult } from "../engine/protocol.js";
import type { ReplayHashes } from "../evidence/classify-ref.js";
import { renderReportControl, type ReportEnv } from "../report/builder.js";
import type { View } from "../state/prefs.js";
import { fill, type ReportWords, type UiContent } from "./content.js";
import { formatUiDate } from "./date.js";
import { epitaph } from "./epitaph.js";
import { el } from "./reason-panel.js";
import { renderReasonPanelInView } from "./technical-view.js";

// The verdict states of 04:4.16: translucent ghost, tombstone (GHOST with npi_deactivated fired),
// likely ghost, records match (opaque and still), unknown.
export type CardStateName = "ghost" | "tombstone" | "likely-ghost" | "records-match" | "unknown";
// Before a verdict: an ordinary directory card (04:4.15).
export type PendingStateName = "unchecked" | "checking";

// What a verdict card needs for its report slot (requirement 10): the words of report.json and
// the clipboard the page passes (navigator.clipboard, or null).
export interface CardReport {
  readonly words: ReportWords;
  readonly env: ReportEnv;
  // The Ghost_Guide's next step for an UNKNOWN result, joined after the no-report sentence
  // (04:10.12, task 5.2). Called only for an UNKNOWN result; without it the sentence stands alone.
  readonly unknownNext?: (result: CheckResult) => string;
}

export function cardState(result: CheckResult): CardStateName {
  switch (result.label) {
    case "GHOST":
      return result.reasons.some((r) => r.signal === "npi_deactivated" && r.status === "fired") ? "tombstone" : "ghost";
    case "LIKELY_GHOST":
      return "likely-ghost";
    case "RECORDS_MATCH":
      return "records-match";
    case "UNKNOWN":
      return "unknown";
  }
}

function shown(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === "string" ? value : JSON.stringify(value);
}

// The listing as shown (04:4.1): name, specialty, address, phone, state, NPI or "No NPI shown",
// and, when given, the last update date in the UI date form and the accepting status.
function listingBlock(doc: Document, listing: Readonly<Record<string, unknown>>, content: UiContent): HTMLElement {
  const block = el(doc, "div");
  block.className = "listing";
  const name = el(doc, "h3", shown(listing.name) ?? "");
  name.setAttribute("data-listing-field", "name");
  block.append(name);
  const line = (field: string, text: string): void => {
    const p = el(doc, "p", text);
    p.setAttribute("data-listing-field", field);
    block.append(p);
  };
  for (const field of ["specialty", "address", "phone", "state"]) {
    const v = shown(listing[field]);
    if (v !== null) line(field, v);
  }
  const words = content.listing;
  const npi = shown(listing.npi);
  if (npi === null) line("npi", content.card.noNpi);
  else line("npi", words ? fill(words.npi, { npi }) : npi);

  const updated = shown(listing.last_updated_on);
  if (updated !== null) {
    let date = updated;
    try {
      date = formatUiDate(updated, content.months);
    } catch {
      // Not an ISO 8601 date: shown as the listing gives it.
    }
    line("last_updated_on", words ? fill(words.lastUpdated, { date }) : date);
  }
  const accepting = shown(listing.accepting);
  if (accepting !== null) line("accepting", words ? fill(words.accepting, { accepting }) : accepting);
  return block;
}

// Task 6.4: the ghost and tombstone figures, drawn in code (design-system.md, "Imagery"). The
// drawing is decorative; the figure element carries the verdict as its text alternative (04:14.8).
const SVG_NS = "http://www.w3.org/2000/svg";
const FIGURE_PATHS: Readonly<Record<"ghost" | "tombstone", string>> = {
  ghost: "M4 46V20a16 16 0 0 1 32 0v26l-5-4-5 4-5-4-5 4-5-4-5 4zM14 18h4v6h-4zM22 18h4v6h-4z",
  tombstone: "M4 46V12l8-8h16l8 8v34zM18 12h4v8h6v4h-6v12h-4V24h-6v-4h6z",
};

function figure(doc: Document, kind: "ghost" | "tombstone", alt: string): HTMLElement {
  const box = el(doc, "div");
  box.className = "card-figure";
  box.setAttribute("data-figure", kind);
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", alt);
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 40 48");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = doc.createElementNS(SVG_NS, "path");
  path.setAttribute("d", FIGURE_PATHS[kind]);
  path.setAttribute("fill-rule", "evenodd");
  svg.append(path);
  box.append(svg);
  return box;
}

function cardElement(doc: Document, listingId: string, state: string): HTMLElement {
  const card = el(doc, "article");
  card.className = "card";
  card.setAttribute("data-listing-id", listingId);
  card.setAttribute("data-card-state", state);
  return card;
}

export function renderPendingCard(
  listingId: string,
  listing: Readonly<Record<string, unknown>>,
  content: UiContent,
  statusText: string,
  state: PendingStateName,
  doc: Document,
): HTMLElement {
  const card = cardElement(doc, listingId, state);
  const status = el(doc, "p", statusText);
  status.className = "card-status";
  status.setAttribute("data-field", "status");
  card.append(listingBlock(doc, listing, content), status);
  return card;
}

export function renderCard(
  listingId: string,
  result: CheckResult,
  listing: Readonly<Record<string, unknown>>,
  content: UiContent,
  replayHashes: ReplayHashes,
  doc: Document,
  // The Simple or Technical view of the reason panel (task 3.5); Simple when not given.
  view: View = "simple",
  // The report slot's words and clipboard (task 4.2). When given, the card ends with the slot of
  // renderReportControl; when not, the card is drawn without it.
  report?: CardReport,
): HTMLElement {
  const state = cardState(result);
  const card = cardElement(doc, listingId, state);
  const verdict = el(doc, "div");
  verdict.className = "verdict";

  const label = el(doc, "p");
  label.setAttribute("data-field", "label");
  const code = el(doc, "span", result.label);
  code.className = "label-code";
  label.append(el(doc, "strong", content.labels[result.label]), " ", code);

  const score = el(doc, "p", fill(content.card.score, { score: String(result.score) }));
  score.setAttribute("data-field", "score");

  const fired = result.reasons.filter((r) => r.status === "fired");
  const count = el(doc, "p", fill(fired.length === 1 ? content.card.firedCount.one : content.card.firedCount.other, { count: String(fired.length) }));
  count.setAttribute("data-field", "fired-count");
  // A newline between blocks, so copied or extracted text keeps the exact label a separate word.
  verdict.append(label, "\n", score, "\n", count);

  // A ghost or likely ghost card names its fired reasons before the panel opens (04:4.2, 04:4.4).
  if ((result.label === "GHOST" || result.label === "LIKELY_GHOST") && fired.length > 0) {
    const list = el(doc, "ul");
    list.className = "fired";
    for (const r of fired) list.append(el(doc, "li", content.signals[r.signal] ?? r.signal));
    verdict.append("\n", list);
  }

  const panelId = `reasons-${listingId}`;
  const drawnPanel = renderReasonPanelInView(result, content, replayHashes, doc, panelId, view);
  drawnPanel.hidden = true;
  const toggle = el(doc, "button", content.card.showReasons);
  toggle.type = "button";
  toggle.setAttribute("data-action", "toggle-reasons");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", panelId);
  toggle.addEventListener("click", () => {
    // applyView may have redrawn the panel in another view: use the one the card holds now.
    const panel = [...card.children].find((c): c is HTMLElement => c.classList.contains("reason-panel")) ?? drawnPanel;
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? content.card.hideReasons : content.card.showReasons;
  });

  // Task 6.4: the tombstone's epitaph (04:4.3, 04:4.12 to 04:4.14) and the figure of a GHOST card
  // (04:14.8). The epitaph comes from the first fired npi_deactivated reason only.
  let figureEl: HTMLElement | null = null;
  if (state === "tombstone") {
    const deactivated = result.reasons.find((r) => r.signal === "npi_deactivated" && r.status === "fired");
    const words = content.card.epitaph;
    const text = deactivated && words ? epitaph(deactivated, words, content.months) : null;
    if (text !== null) {
      const line = el(doc, "p", text);
      line.className = "epitaph";
      line.setAttribute("data-field", "epitaph");
      verdict.append("\n", line);
    }
    figureEl = figure(doc, "tombstone", text === null ? content.labels.GHOST : `${content.labels.GHOST}. ${text}`);
  } else if (state === "ghost") {
    figureEl = figure(doc, "ghost", content.labels.GHOST);
  }
  if (figureEl) card.append(figureEl);

  card.append(listingBlock(doc, listing, content), "\n", verdict, "\n", toggle, "\n", drawnPanel);
  if (report) {
    const next = result.label === "UNKNOWN" ? report.unknownNext?.(result) : undefined;
    const words = next === undefined ? { ui: content, report: report.words } : { ui: content, report: report.words, unknownNext: next };
    card.append("\n", renderReportControl(result, words, replayHashes, doc, report.env));
  }
  return card;
}
