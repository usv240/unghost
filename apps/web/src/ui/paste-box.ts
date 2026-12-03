// The paste box (spec 04 requirement 6, design "Paste reader").
// The field "Paste a listing as JSON" with the spec 02 listing form beside it, built from a demo
// listing (04:6.1); "Check this listing" reads the text with readPaste and runs a check exactly
// when the outcome is "accepted" (04:6.2, 04:6.4, 04:6.10); otherwise the sentence for the
// outcome's code is shown with the outcome's own numbers and key (04:6.3, 04:6.10). A checked
// listing is shown like a demo listing (04:6.4), with the 04:6.5 or 04:6.6 sentence when the
// result's listed NPI lookup or first name search is not recorded in the replay manifest
// (recordGap, from the result's structured fields; never a detail sentence).
// At most one pasted card or refusal is on the page: each "Check this listing" replaces the
// earlier one (04:6.8). "Clear the pasted listing" empties the field and drops the card and the
// result, and a check still running when it is cleared is ignored when it ends (04:6.9).
// Every pasted value enters the page as text (04:6.7). Visitor-facing words come from content/.
//
// DOM contract (test/paste-box.test.ts, e2e/paste.spec.ts): a <label> for the <textarea>,
// [data-field="paste-example"] holding the example JSON, [data-action="check-paste"] and
// [data-action="clear-paste"] buttons, and [data-field="pasted-slot"] holding either the card
// [data-listing-id="pasted"] (with [data-field="paste-outcome"] for 04:6.5 and 04:6.6) or one
// [data-paste-state="invalid"|"refused"] message with data-paste-code, the reader's code.
import type { CheckOutcome } from "../engine/client.js";
import type { CheckResult } from "../engine/protocol.js";
import { recordGap } from "../engine/record-gap.js";
import type { ReplayManifest } from "../engine/recorded-lookup.js";
import type { ReplayHashes } from "../evidence/classify-ref.js";
import { readPaste, type PasteKey, type PasteOutcome } from "../paste/reader.js";
import type { View } from "../state/prefs.js";
import { isAmbiguous, renderCandidateCard } from "./candidates.js";
import { insertBeforeActions, renderCard, renderPendingCard, type CardReport } from "./card.js";
import { fill, type CandidateWords, type PasteWords, type UiContent } from "./content.js";
import { el } from "./reason-panel.js";

export interface PasteBoxOptions {
  readonly doc: Document;
  readonly ui: UiContent;
  readonly words: PasteWords;
  readonly candidateWords: CandidateWords;
  readonly checkingText: string;
  readonly checkFailedText: string;
  readonly exampleListing: Readonly<Record<string, unknown>>;
  readonly replayHashes: ReplayHashes;
  readonly replayManifest: ReplayManifest;
  readonly runCheck: (listing: Readonly<Record<string, unknown>>) => Promise<CheckOutcome>;
  readonly runPick: (listing: Readonly<Record<string, unknown>>, npi: string) => Promise<CheckOutcome>;
  // Told of each refused paste and each clear, so the page state can follow (task 3.4).
  readonly onRefused?: (outcome: Exclude<PasteOutcome, { code: "accepted" }>) => void;
  readonly onCleared?: () => void;
  // The page's current Simple or Technical view (task 3.5), read when a card is drawn; Simple
  // when not given.
  readonly view?: () => View;
  // The report slot of the pasted verdict card and of its candidate cards (task 4.2); no slot
  // when not given.
  readonly report?: CardReport;
}

export interface PasteBox {
  readonly element: HTMLElement;
  // The pasted listing's result the page holds in memory, or null (04:6.9).
  pastedResult(): CheckResult | null;
}

const PASTED_ID = "pasted";
// The spec 02 listing form: its keys in the order spec 02 lists them (unghost.check.listing.FIELDS).
const LISTING_KEYS: readonly PasteKey[] = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"];

// An integer with a comma between each group of three digits, as copy.md writes numbers.
function grouped(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// The sentence for a refusal, its placeholders filled from the outcome's own data. The page's
// Ghost_Guide shows the same sentence as the location of 04:6.3 (task 5.2).
export function refusalText(outcome: Exclude<PasteOutcome, { code: "accepted" }>, words: PasteWords): string {
  switch (outcome.code) {
    case "tooLarge":
      return fill(words.tooLarge, { bytes: grouped(outcome.bytes), limit: grouped(outcome.limit) });
    case "invalidJson":
      return fill(words.invalidJson, { line: grouped(outcome.line), column: grouped(outcome.column) });
    case "notObject":
      return fill(words.notObject, { found: words.found[outcome.found] });
    case "unknownKey":
      return fill(words.unknownKey, { key: outcome.key });
    case "nestedValue":
      return fill(words.nestedValue, { key: outcome.key, found: words.found[outcome.found] });
    case "npiRefused":
      return words.npiRefused;
  }
}

function exampleText(listing: Readonly<Record<string, unknown>>): string {
  const ordered: Record<string, unknown> = {};
  for (const key of LISTING_KEYS) if (Object.prototype.hasOwnProperty.call(listing, key)) ordered[key] = listing[key];
  return JSON.stringify(ordered, null, 2);
}

function button(doc: Document, text: string, action: string): HTMLButtonElement {
  const b = el(doc, "button", text);
  b.type = "button";
  b.setAttribute("data-action", action);
  return b;
}

// Puts a sentence into a card before its reason toggle.
function addSentence(card: HTMLElement, doc: Document, text: string): void {
  const said = el(doc, "p", text);
  said.setAttribute("data-field", "paste-outcome");
  insertBeforeActions(card, said);
}

export function renderPasteBox(options: PasteBoxOptions): PasteBox {
  const { doc, words, ui } = options;

  const section = el(doc, "section");
  section.className = "paste";
  section.setAttribute("data-section", "paste");
  const heading = el(doc, "h2", words.heading);
  heading.id = "paste-heading";
  section.setAttribute("aria-labelledby", heading.id);

  // Task 16.8 (04:6.11): a form of the eight listing fields, each with a visible label above it,
  // filled with the example listing. "Check this listing" builds the listing from it.
  const ACCEPTING = ["accepting", "not accepting", "accepting in some locations"] as const;
  const form = el(doc, "div");
  form.className = "paste-form";
  if (words.intro) form.append(el(doc, "p", words.intro));
  const inputs = new Map<PasteKey, HTMLInputElement | HTMLSelectElement>();
  for (const key of LISTING_KEYS) {
    const row = el(doc, "div");
    row.className = "paste-row";
    const id = `paste-${key.replace(/_/g, "-")}`;
    const name = el(doc, "label", words.fields?.[key] ?? key);
    name.htmlFor = id;
    let control: HTMLInputElement | HTMLSelectElement;
    if (key === "accepting") {
      const select = el(doc, "select");
      const option = (value: string, text: string): void => {
        const o = el(doc, "option", text);
        o.value = value;
        select.append(o);
      };
      option("", words.acceptingOptions?.none ?? "");
      for (const v of ACCEPTING) option(v, words.acceptingOptions?.[v] ?? v);
      control = select;
    } else {
      const input = el(doc, "input");
      input.type = "text";
      input.setAttribute("autocomplete", "off");
      input.spellcheck = false;
      control = input;
    }
    control.id = id;
    control.setAttribute("data-paste-key", key);
    inputs.set(key, control);
    row.append(name, control);
    form.append(row);
  }
  const fillForm = (listing: Readonly<Record<string, unknown>>): void => {
    for (const [key, control] of inputs) {
      const v = listing[key];
      control.value = v === undefined || v === null ? "" : typeof v === "string" ? v : JSON.stringify(v);
    }
  };
  fillForm(options.exampleListing);
  // The listing the form shows: every field that is not empty, as text, in the spec 02 order.
  const formText = (): string => {
    const listing: Record<string, string> = {};
    for (const [key, control] of inputs) if (control.value !== "") listing[key] = control.value;
    return JSON.stringify(listing);
  };

  const entry = el(doc, "div");
  entry.className = "paste-entry";
  const label = el(doc, "label", words.label);
  label.htmlFor = "paste-field";
  const field = el(doc, "textarea");
  field.id = "paste-field";
  field.rows = 12;
  field.spellcheck = false;
  field.setAttribute("autocomplete", "off");
  entry.append(label, field);

  const example = el(doc, "figure");
  example.className = "paste-example";
  const caption = el(doc, "figcaption", words.example);
  const pre = el(doc, "pre");
  const code = el(doc, "code", exampleText(options.exampleListing));
  code.setAttribute("data-field", "paste-example");
  pre.append(code);
  example.append(caption, pre);

  const layout = el(doc, "div");
  layout.className = "paste-layout";
  layout.append(entry, example);

  const checkButton = button(doc, words.check, "check-paste");
  const fillButton = button(doc, words.fillExample ?? "", "fill-example");
  const clearButton = button(doc, words.clear, "clear-paste");
  const actions = el(doc, "div");
  actions.className = "paste-actions";
  actions.append(checkButton, " ", fillButton, " ", clearButton);

  // The JSON text field, its example and its own check, in a closed details element (04:6.11).
  const checkJsonButton = button(doc, words.checkJson ?? words.check, "check-json");
  const jsonActions = el(doc, "div");
  jsonActions.className = "paste-actions";
  jsonActions.append(checkJsonButton);
  const details = el(doc, "details");
  details.className = "paste-json";
  details.append(el(doc, "summary", words.jsonSummary ?? words.label), layout, jsonActions);

  const slot = el(doc, "div");
  slot.className = "pasted-slot";
  slot.setAttribute("data-field", "pasted-slot");
  slot.setAttribute("aria-live", "polite");

  section.append(heading, form, actions, details, slot);
  // What the page holds for the pasted listing. A new paste or a clear starts a new generation,
  // and a check of an older generation is ignored when it ends.
  let generation = 0;
  let held: CheckResult | null = null;

  const show = (node: HTMLElement | null): void => {
    slot.replaceChildren(...(node ? [node] : []));
  };

  const drop = (): void => {
    generation += 1;
    held = null;
    show(null);
  };

  const finish = (mine: number, listing: Readonly<Record<string, unknown>>, outcome: CheckOutcome | null): void => {
    if (mine !== generation) return;
    if (outcome === null || outcome.type !== "result") {
      show(renderPendingCard(PASTED_ID, listing, ui, options.checkFailedText, "unchecked", doc));
      return;
    }
    const result = outcome.result;
    held = result;
    if (isAmbiguous(result)) {
      show(
        renderCandidateCard({
          listingId: PASTED_ID,
          result,
          listing,
          ui,
          words: options.candidateWords,
          checkingText: options.checkingText,
          checkFailedText: options.checkFailedText,
          replayHashes: options.replayHashes,
          replayManifest: options.replayManifest,
          doc,
          runPick: (npi) => options.runPick(listing, npi),
          ...(options.view ? { view: options.view } : {}),
          ...(options.report ? { report: options.report } : {}),
        }),
      );
      return;
    }
    const card = renderCard(PASTED_ID, result, listing, ui, options.replayHashes, doc, options.view?.() ?? "simple", options.report);
    const gap = recordGap(result, options.replayManifest);
    if (gap !== null) addSentence(card, doc, gap.kind === "npi" ? fill(words.npiNotRecorded, { npi: gap.npi }) : words.nameNotRecorded);
    show(card);
  };

  // Both paths read their text with readPaste, so every validation, refusal and message is the
  // same (04:6.2, 04:6.3, 04:6.10, 04:6.11).
  const check = (text: string): void => {
    drop();
    const mine = generation;
    const outcome = readPaste(text);
    if (outcome.code !== "accepted") {
      const message = el(doc, "p", refusalText(outcome, words));
      message.className = "paste-message";
      message.setAttribute("data-paste-state", outcome.code === "npiRefused" ? "refused" : "invalid");
      message.setAttribute("data-paste-code", outcome.code);
      show(message);
      options.onRefused?.(outcome);
      return;
    }
    const listing = outcome.listing as Readonly<Record<string, unknown>>;
    show(renderPendingCard(PASTED_ID, listing, ui, options.checkingText, "checking", doc));
    options.runCheck(listing).then(
      (result) => finish(mine, listing, result),
      () => finish(mine, listing, null),
    );
  };
  checkButton.addEventListener("click", () => check(formText()));
  checkJsonButton.addEventListener("click", () => check(field.value));
  fillButton.addEventListener("click", () => fillForm(options.exampleListing));
  clearButton.addEventListener("click", () => {
    field.value = "";
    for (const control of inputs.values()) control.value = "";
    drop();
    options.onCleared?.();
  });

  return {
    element: section,
    pastedResult: () => held,
  };
}
