// The Simple and Technical view (spec 04, design "Reason panel", design-system.md "Simple and
// Technical"). Simple is the default and is exactly what renderReasonPanel draws. Technical adds,
// as text only: each reason's raw `signal`, `status` and `source` values and its
// `source_record_ref` keys, the result's `versions` and `source_versions`, and the sentence that
// SafeTransport is present in the wheel and never constructed on the page (04:2.12, 04:17.10).
// The choice goes through the reducer's `setView` and is stored by prefs.ts (04:12.6).
//
// DOM contract (apps/web/test/technical-view.test.ts):
// - the panel keeps the whole contract of reason-panel.ts; in Simple it is node for node what
//   renderReasonPanel returns, and it holds no [data-technical] element;
// - in Technical, inside each [data-reason-signal]: one [data-technical="reason"] holding
//   [data-field="signal-value"], [data-field="status-value"] and [data-field="source-value"],
//   each with the raw value as its whole text, and one [data-field="ref-key"] per
//   source_record_ref entry, in order, with the key as its whole text;
// - in Technical, in the panel: one [data-technical="versions"] with one [data-version-name="<k>"]
//   per `versions` entry whose [data-field="version-value"] text is the value; one
//   [data-technical="source-versions"] with one [data-source-version] per entry, in order,
//   holding [data-field="url"], [data-field="fetched-at"], [data-field="sha256"] and
//   [data-field="bytes"] with the raw values; one [data-technical="safe-transport"] whose text
//   is the content sentence;
// - the toggle: a <button type="button"> with data-action="toggle-view", text the content
//   `toggle` words and aria-pressed "true" exactly when the view is Technical; a click calls
//   onChange with the other view.
//
// A panel drawn here remembers how to draw itself again, so applyView can redraw every panel in
// a part of the page when the view changes, keeping its id and whether it is open. The memory is
// a WeakMap, so the panel's own DOM carries nothing extra and Simple stays node for node equal.
// The names of the four source version fields are the result's own keys, shown as data.
import type { CheckResult, Reason } from "../engine/protocol.js";
import type { ReplayHashes } from "../evidence/classify-ref.js";
import type { View } from "../state/prefs.js";
import type { TechnicalWords, UiContent } from "./content.js";
import { el, renderReasonPanel } from "./reason-panel.js";

interface Drawn {
  readonly view: View;
  readonly redraw: (view: View) => HTMLElement;
}
const drawn = new WeakMap<HTMLElement, Drawn>();

// A <dt> label and one <dd> per value, each value the whole text of its <dd>.
function pair(doc: Document, list: HTMLElement, label: string, field: string, values: readonly string[]): void {
  if (values.length === 0) return;
  list.append(el(doc, "dt", label));
  for (const value of values) {
    const dd = el(doc, "dd", value);
    dd.setAttribute("data-field", field);
    list.append(dd);
  }
}

function heading(doc: Document, text: string): HTMLParagraphElement {
  const p = el(doc, "p");
  p.className = "technical-heading";
  p.append(el(doc, "strong", text));
  return p;
}

function reasonRows(doc: Document, reason: Reason, words: TechnicalWords): HTMLElement {
  const rows = el(doc, "div");
  rows.className = "technical";
  rows.setAttribute("data-technical", "reason");
  const list = el(doc, "dl");
  pair(doc, list, words.signal, "signal-value", [reason.signal]);
  pair(doc, list, words.status, "status-value", [reason.status]);
  pair(doc, list, words.source, "source-value", [reason.source]);
  pair(doc, list, words.refKey, "ref-key", reason.source_record_ref.map((ref) => ref.key));
  rows.append(heading(doc, words.reasonHeading), list);
  return rows;
}

function versionsBlock(doc: Document, result: CheckResult, words: TechnicalWords): HTMLElement {
  const block = el(doc, "div");
  block.className = "technical";
  block.setAttribute("data-technical", "versions");
  const list = el(doc, "dl");
  for (const [name, value] of Object.entries(result.versions)) {
    const row = el(doc, "div");
    row.setAttribute("data-version-name", name);
    const dd = el(doc, "dd", value);
    dd.setAttribute("data-field", "version-value");
    row.append(el(doc, "dt", name), dd);
    list.append(row);
  }
  block.append(heading(doc, words.versions), list);
  return block;
}

function sourceVersionsBlock(doc: Document, result: CheckResult, words: TechnicalWords): HTMLElement {
  const block = el(doc, "div");
  block.className = "technical";
  block.setAttribute("data-technical", "source-versions");
  const list = el(doc, "ol");
  for (const sv of result.source_versions) {
    const item = el(doc, "li");
    item.setAttribute("data-source-version", "");
    const fields = el(doc, "dl");
    pair(doc, fields, "url", "url", [sv.url]);
    pair(doc, fields, "fetched_at", "fetched-at", [sv.fetched_at]);
    pair(doc, fields, "sha256", "sha256", [sv.sha256]);
    pair(doc, fields, "bytes", "bytes", [String(sv.bytes)]);
    item.append(fields);
    list.append(item);
  }
  block.append(heading(doc, words.sourceVersions), list);
  return block;
}

export function renderReasonPanelInView(
  result: CheckResult,
  content: UiContent,
  replayHashes: ReplayHashes,
  doc: Document,
  id: string,
  view: View,
): HTMLElement {
  const panel = renderReasonPanel(result, content, replayHashes, doc, id);
  drawn.set(panel, { view, redraw: (next) => renderReasonPanelInView(result, content, replayHashes, doc, id, next) });
  const words = content.technical;
  // Without the Technical words no Technical row can be drawn: the panel stays Simple.
  if (view !== "technical" || words === undefined) return panel;

  const items = panel.querySelectorAll<HTMLElement>("[data-reason-signal]");
  result.reasons.forEach((reason, i) => items[i]?.append(reasonRows(doc, reason, words)));

  const safe = el(doc, "p", words.safeTransport);
  safe.className = "technical";
  safe.setAttribute("data-technical", "safe-transport");
  panel.append(versionsBlock(doc, result, words), sourceVersionsBlock(doc, result, words), safe);
  return panel;
}

// Redraws, in the given view, every panel under root that renderReasonPanelInView drew in
// another view. The new panel keeps the old one's id and its hidden state.
export function applyView(root: ParentNode, view: View): void {
  for (const panel of [...root.querySelectorAll<HTMLElement>(".reason-panel")]) {
    const entry = drawn.get(panel);
    if (entry === undefined || entry.view === view) continue;
    const next = entry.redraw(view);
    next.hidden = panel.hidden;
    panel.replaceWith(next);
  }
}

// The header toggle. A click asks for the view other than the one aria-pressed shows, so the page
// can update the same button in place (keeping focus) by setting aria-pressed.
export function renderViewToggle(
  view: View,
  words: TechnicalWords,
  doc: Document,
  onChange: (next: View) => void,
): HTMLButtonElement {
  const button = el(doc, "button", words.toggle);
  button.type = "button";
  button.setAttribute("data-action", "toggle-view");
  button.setAttribute("aria-pressed", String(view === "technical"));
  button.addEventListener("click", () => {
    onChange(button.getAttribute("aria-pressed") === "true" ? "simple" : "technical");
  });
  return button;
}
