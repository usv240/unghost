// Two candidates, pick or skip (spec 04 requirement 5, design "Picking a candidate").
// An ambiguous result is shown as its own UNKNOWN card plus the candidates: "{total} candidates,
// pick or skip", each candidate's name and NPI with one "Check with this NPI", and one "Skip"
// (04:5.1). The page chooses no candidate and shows nothing from a candidate's record before a
// pick (04:5.2). A pick reruns the same listing with npi set to the candidate's NPI and shows the
// result spec 02 returns, with the sentence of 04:5.3 or 04:5.4 chosen by isRecordedLookup from
// the replay manifest, never from a detail sentence (04:5.7). "Go back to the candidates" puts
// the ambiguous card back as it was, with no new check (04:5.6). "Skip" leaves the card unchanged
// (04:5.5; the guide line is task 5.2). Every value enters as text (04:6.7).
//
// DOM contract (apps/web/e2e/parity.spec.ts): the returned slot holds exactly one card
// [data-listing-id]; in the ambiguous card [data-field="candidates-prompt"], one
// [data-candidate-npi] per candidate with [data-field="candidate-name"], [data-field="candidate-npi"]
// and a [data-action="pick-candidate"] button, and one [data-action="skip-candidates"] button; a
// picked card carries data-picked-npi, [data-field="pick-outcome"] and a
// [data-action="back-to-candidates"] button.
import type { CheckOutcome } from "../engine/client.js";
import type { CheckResult } from "../engine/protocol.js";
import { isRecordedLookup, type ReplayManifest } from "../engine/recorded-lookup.js";
import type { ReplayHashes } from "../evidence/classify-ref.js";
import type { View } from "../state/prefs.js";
import { renderCard, renderPendingCard, type CardReport } from "./card.js";
import { fill, type CandidateWords, type UiContent } from "./content.js";
import { el } from "./reason-panel.js";
import { applyView } from "./technical-view.js";

export interface CandidateCardOptions {
  readonly listingId: string;
  readonly result: CheckResult;
  readonly listing: Readonly<Record<string, unknown>>;
  readonly ui: UiContent;
  readonly words: CandidateWords;
  readonly checkingText: string;
  readonly checkFailedText: string;
  readonly replayHashes: ReplayHashes;
  readonly replayManifest: ReplayManifest;
  readonly doc: Document;
  readonly runPick: (npi: string) => Promise<CheckOutcome>;
  readonly onSkip?: () => void;
  // The page's current Simple or Technical view (task 3.5), read each time a card is drawn or
  // shown again; Simple when not given.
  readonly view?: () => View;
  // The report slot of each verdict card drawn here (task 4.2); no slot when not given.
  readonly report?: CardReport;
}

export function isAmbiguous(result: CheckResult): boolean {
  return result.resolution !== null && result.resolution.status === "ambiguous";
}

function button(doc: Document, text: string, action: string): HTMLButtonElement {
  const b = el(doc, "button", text);
  b.type = "button";
  b.setAttribute("data-action", action);
  return b;
}

// A safe id fragment from a listing id or an NPI (both come from data).
function idPart(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "_");
}

export function renderCandidateCard(options: CandidateCardOptions): HTMLElement {
  const { listingId, result, listing, ui, words, doc } = options;
  const candidates = result.resolution?.candidates ?? [];
  const total = String(result.resolution?.total ?? candidates.length);
  const view = (): View => options.view?.() ?? "simple";

  const slot = el(doc, "div");
  slot.className = "card-slot";

  // The ambiguous card: the result as spec 02 returned it, plus the candidates.
  const ambiguousCard = renderCard(listingId, result, listing, ui, options.replayHashes, doc, view(), options.report);
  const block = el(doc, "div");
  block.className = "candidates";
  const prompt = el(doc, "p", fill(words.prompt, { total }));
  prompt.setAttribute("data-field", "candidates-prompt");
  const list = el(doc, "ul");
  list.className = "candidate-list";
  const pickButtons = new Map<string, HTMLButtonElement>();
  for (const candidate of candidates) {
    const item = el(doc, "li");
    item.setAttribute("data-candidate-npi", candidate.npi);
    const about = el(doc, "span");
    about.id = `candidate-${idPart(listingId)}-${idPart(candidate.npi)}`;
    const name = el(doc, "strong", candidate.name);
    name.setAttribute("data-field", "candidate-name");
    const npi = el(doc, "span", ui.listing ? fill(ui.listing.npi, { npi: candidate.npi }) : candidate.npi);
    npi.setAttribute("data-field", "candidate-npi");
    about.append(name, " ", npi);
    const pick = button(doc, words.pick, "pick-candidate");
    // The control name repeats per candidate; the candidate it belongs to tells them apart.
    pick.setAttribute("aria-describedby", about.id);
    pick.addEventListener("click", () => runPick(candidate.npi));
    pickButtons.set(candidate.npi, pick);
    item.append(about, " ", pick);
    list.append(item);
  }
  const skip = button(doc, words.skip, "skip-candidates");
  skip.addEventListener("click", () => options.onSkip?.());
  block.append(prompt, list, skip);
  const toggle = ambiguousCard.querySelector('[data-action="toggle-reasons"]');
  if (toggle && toggle.parentNode === ambiguousCard) ambiguousCard.insertBefore(block, toggle);
  else ambiguousCard.append(block);
  slot.append(ambiguousCard);

  let current: HTMLElement = ambiguousCard;
  let running = false;
  const show = (card: HTMLElement): void => {
    current.replaceWith(card);
    current = card;
  };

  const backButton = (pickedNpi: string): HTMLButtonElement => {
    const back = button(doc, words.back, "back-to-candidates");
    back.addEventListener("click", () => {
      // The ambiguous card as it was: no new check (04:5.6). Its panel follows a view change
      // made while it was off the page.
      show(ambiguousCard);
      applyView(ambiguousCard, view());
      pickButtons.get(pickedNpi)?.focus();
    });
    return back;
  };

  function runPick(npi: string): void {
    if (running) return;
    running = true;
    const picked = { ...listing, npi };
    show(renderPendingCard(listingId, picked, ui, options.checkingText, "checking", doc));
    void options.runPick(npi).then(
      (outcome) => finish(npi, picked, outcome),
      () => finish(npi, picked, null),
    );
  }

  function finish(npi: string, picked: Readonly<Record<string, unknown>>, outcome: CheckOutcome | null): void {
    running = false;
    let card: HTMLElement;
    if (outcome !== null && outcome.type === "result") {
      card = renderCard(listingId, outcome.result, picked, ui, options.replayHashes, doc, view(), options.report);
      const sentence = isRecordedLookup(npi, options.replayManifest) ? words.picked : words.notRecorded;
      const said = el(doc, "p", fill(sentence, { npi }));
      said.setAttribute("data-field", "pick-outcome");
      const toggle = card.querySelector('[data-action="toggle-reasons"]');
      if (toggle && toggle.parentNode === card) card.insertBefore(said, toggle);
      else card.append(said);
    } else {
      card = renderPendingCard(listingId, picked, ui, options.checkFailedText, "unchecked", doc);
    }
    card.setAttribute("data-picked-npi", npi);
    const back = backButton(npi);
    card.append("\n", back);
    show(card);
    back.focus();
  }

  return slot;
}
