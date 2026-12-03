// The page state machine (spec 04, design "Page state machine", "Data models", "Error handling").
// A pure reducer on the main thread: an event in, the next state and the commands to run out. It
// reads no clock (time arrives in events from an injected clock), touches no DOM, storage or
// worker, and holds codes and data only; the words come from content/ through visibleStatus
// (04:7.11). Commands are run by main.ts: "init" starts loading the engine, "check" asks the
// engine client for one check.
// Task 3.3 wrote the types and apps/web/test/states.test.ts; task 3.4 implements it.
//
// The rules, in the design's state diagram:
//   - Page load: engine loading, every demo card unchecked, one "init" command (04:16.4).
//   - No check starts until the visitor asks: "Check the directory", "Check this listing", a
//     candidate pick or "Run this check again" (04:8.10).
//   - "Check the directory" while the engine loads (or after it failed) queues the directory run;
//     the run starts on ready (04:8.12, 04:8.13). With the engine ready it starts at once. The run
//     checks one demo card at a time in the manifest's order: the next command is issued when the
//     running card's result or error arrives (04:8.11). It visits every card that is unchecked or
//     shows an error; a run with nothing to visit does nothing.
//   - A pasted check, a pick and a rerun are issued at once; the engine client runs checks one at
//     a time in the order they were asked for.
//   - The load fails on a "failed" message or when a tick finds the load running for
//     ENGINE_LOAD_TIMEOUT_MS or more (04:8.6). "Try loading the checker again" issues "init" for a
//     new load and restarts the timeout; the failure is kept until ready, so the page shows
//     not_checked (or checks_queued) while it reloads, as the diagram says.
//   - A result or error is taken only for a card that is checking; anything else is ignored.
import type { CheckResult, FailedStep } from "../engine/protocol.js";
import type { PasteOutcome } from "../paste/reader.js";
import { fill, type PageContent, type PasteWords, type StateWords } from "../ui/content.js";
import { payoffLine, type Payoff } from "../ui/payoff.js";
import type { Theme, View } from "./prefs.js";

// Engine load timeout before `failed`, from worker start (or from "Try loading the checker
// again") to ready: design revision 3, "Budgets" (04:8.6).
export const ENGINE_LOAD_TIMEOUT_MS = 60_000;

export type EngineState = "loading" | "ready" | "checking" | "failed";

export type CardState =
  | { readonly kind: "unchecked" }
  | { readonly kind: "verdict"; readonly result: CheckResult; readonly evidenceLines: readonly string[] }
  | { readonly kind: "error"; readonly exitCode: number | null; readonly errorClass: string | null }
  | { readonly kind: "checking" };

// The page-wide states of 04:8.1 and the design's state diagram. The verdict states are per card
// and the paste states belong to the pasted card.
export type PageStateName = "engine_loading" | "not_checked" | "checks_queued" | "checking" | "verdicts" | "engine_failed";

// What stopped the engine: a step the worker names, or the load timeout.
export type FailureStep = FailedStep | "timeout";

// A paste the reader refused; the page shows its sentence from content/.
export type PasteRefusal = Exclude<PasteOutcome, { code: "accepted" }>;

// The design's PageState, plus four fields the reducer needs (task 3.3): the demo ids in the
// manifest's order, what failed, when the current load started (injected clock, ms), and the id
// of the card the directory run is checking now (null when no run is in progress).
export interface PageState {
  readonly engine: EngineState;
  readonly loadedBytes: number;
  readonly totalBytes: number;
  readonly queued: boolean;
  readonly checkedCount: number;
  readonly theme: Theme;
  readonly view: View;
  readonly cards: Readonly<Record<string, CardState>>; // the demo ids; the pasted card is in `pasted`
  readonly pasted: { readonly card: CardState | null; readonly refusal: PasteRefusal | null } | null;
  readonly order: readonly string[];
  readonly failure: { readonly step: FailureStep; readonly file: string | null } | null;
  readonly loadStartedAt: number;
  readonly running: string | null;
}

export type PageEvent =
  // From the worker, through the engine client.
  | { readonly type: "progress"; readonly loadedBytes: number; readonly totalBytes: number }
  | { readonly type: "ready" }
  | { readonly type: "failed"; readonly step: FailedStep; readonly file: string | null }
  | { readonly type: "result"; readonly id: string; readonly result: CheckResult; readonly evidenceLines: readonly string[] }
  | { readonly type: "checkError"; readonly id: string; readonly exitCode: number | null; readonly errorClass: string | null }
  // From the injected clock.
  | { readonly type: "tick"; readonly now: number }
  // From the visitor.
  | { readonly type: "checkDirectory" }
  | { readonly type: "checkPasted"; readonly outcome: PasteOutcome }
  | { readonly type: "pasteCleared" }
  | { readonly type: "pick"; readonly id: string; readonly npi: string }
  | { readonly type: "retryLoad"; readonly now: number }
  | { readonly type: "retryCheck"; readonly id: string }
  | { readonly type: "setTheme"; readonly theme: Theme }
  | { readonly type: "setView"; readonly view: View };

// "check" with `npi` null checks the card's listing as shown; with an NPI it is a candidate pick.
// The id is the card's: a demo id or "pasted".
export type Command = { readonly type: "init" } | { readonly type: "check"; readonly id: string; readonly npi: string | null };

export interface Transition {
  readonly state: PageState;
  readonly commands: readonly Command[];
}

export const PASTED_ID = "pasted";

const UNCHECKED: CardState = { kind: "unchecked" };
const CHECKING: CardState = { kind: "checking" };
const NONE: readonly Command[] = [];

// The state at page load, with the command that starts loading the engine (04:16.4).
export function initialState(demoIds: readonly string[], now: number, prefs: { readonly theme: Theme; readonly view: View }): Transition {
  const order = [...demoIds];
  const cards: Record<string, CardState> = {};
  for (const id of order) cards[id] = UNCHECKED;
  const state: PageState = {
    engine: "loading",
    loadedBytes: 0,
    totalBytes: 0,
    queued: false,
    checkedCount: 0,
    theme: prefs.theme,
    view: prefs.view,
    cards,
    pasted: null,
    order,
    failure: null,
    loadStartedAt: now,
    running: null,
  };
  return { state, commands: [{ type: "init" }] };
}

const engineUp = (s: PageState): boolean => s.engine === "ready" || s.engine === "checking";

function hasCard(s: PageState, id: string): boolean {
  return Object.prototype.hasOwnProperty.call(s.cards, id);
}

function cardOf(s: PageState, id: string): CardState | null {
  if (id === PASTED_ID) return s.pasted?.card ?? null;
  return hasCard(s, id) ? s.cards[id]! : null;
}

function withCard(s: PageState, id: string, card: CardState): PageState {
  if (id === PASTED_ID) return { ...s, pasted: { card, refusal: null } };
  return { ...s, cards: { ...s.cards, [id]: card } };
}

// The engine's ready or checking state and the verdict count follow from the cards.
function settle(s: PageState, commands: readonly Command[]): Transition {
  let engine = s.engine;
  if (engineUp(s)) {
    const busy = s.order.some((id) => s.cards[id]?.kind === "checking") || s.pasted?.card?.kind === "checking";
    engine = busy ? "checking" : "ready";
  }
  const checkedCount = s.order.filter((id) => s.cards[id]?.kind === "verdict").length;
  const state = engine === s.engine && checkedCount === s.checkedCount ? s : { ...s, engine, checkedCount };
  return { state, commands };
}

// The next demo card of the directory run after position `after`: unchecked or showing an error.
function runFrom(s: PageState, after: number): Transition {
  for (let i = after + 1; i < s.order.length; i++) {
    const id = s.order[i]!;
    const kind = s.cards[id]?.kind;
    if (kind === "unchecked" || kind === "error") {
      return { state: { ...withCard(s, id, CHECKING), running: id }, commands: [{ type: "check", id, npi: null }] };
    }
  }
  return { state: s.running === null ? s : { ...s, running: null }, commands: NONE };
}

// A result or an error for a card that is checking; the directory run moves on when it was its card.
function land(s: PageState, id: string, card: CardState): Transition {
  if (cardOf(s, id)?.kind !== "checking") return { state: s, commands: NONE };
  const next = withCard(s, id, card);
  if (id !== s.running) return { state: next, commands: NONE };
  return runFrom(next, s.order.indexOf(id));
}

function step(s: PageState, e: PageEvent): Transition {
  switch (e.type) {
    case "progress":
      if (s.engine !== "loading") return { state: s, commands: NONE };
      return { state: { ...s, loadedBytes: e.loadedBytes, totalBytes: e.totalBytes }, commands: NONE };

    case "ready": {
      if (s.engine !== "loading") return { state: s, commands: NONE };
      const up: PageState = { ...s, engine: "ready", failure: null, queued: false };
      return s.queued ? runFrom(up, -1) : { state: up, commands: NONE };
    }

    case "failed":
      if (s.engine !== "loading") return { state: s, commands: NONE };
      return { state: { ...s, engine: "failed", failure: { step: e.step, file: e.file } }, commands: NONE };

    case "tick":
      if (s.engine !== "loading" || e.now - s.loadStartedAt < ENGINE_LOAD_TIMEOUT_MS) return { state: s, commands: NONE };
      return { state: { ...s, engine: "failed", failure: { step: "timeout", file: null } }, commands: NONE };

    case "result":
      return land(s, e.id, { kind: "verdict", result: e.result, evidenceLines: e.evidenceLines });

    case "checkError":
      return land(s, e.id, { kind: "error", exitCode: e.exitCode, errorClass: e.errorClass });

    case "checkDirectory":
      if (!engineUp(s)) return { state: s.queued ? s : { ...s, queued: true }, commands: NONE };
      if (s.running !== null) return { state: s, commands: NONE };
      return runFrom(s, -1);

    case "checkPasted":
      if (e.outcome.code !== "accepted") return { state: { ...s, pasted: { card: null, refusal: e.outcome } }, commands: NONE };
      if (!engineUp(s)) return { state: s, commands: NONE };
      return { state: withCard(s, PASTED_ID, CHECKING), commands: [{ type: "check", id: PASTED_ID, npi: null }] };

    case "pasteCleared":
      return { state: s.pasted === null ? s : { ...s, pasted: null }, commands: NONE };

    case "pick": {
      const card = cardOf(s, e.id);
      if (!engineUp(s) || card === null || card.kind === "checking") return { state: s, commands: NONE };
      return { state: withCard(s, e.id, CHECKING), commands: [{ type: "check", id: e.id, npi: e.npi }] };
    }

    case "retryLoad":
      if (s.engine !== "failed") return { state: s, commands: NONE };
      return { state: { ...s, engine: "loading", loadedBytes: 0, loadStartedAt: e.now }, commands: [{ type: "init" }] };

    case "retryCheck":
      if (!engineUp(s) || cardOf(s, e.id)?.kind !== "error") return { state: s, commands: NONE };
      return { state: withCard(s, e.id, CHECKING), commands: [{ type: "check", id: e.id, npi: null }] };

    case "setTheme":
      return { state: e.theme === s.theme ? s : { ...s, theme: e.theme }, commands: NONE };

    case "setView":
      return { state: e.view === s.view ? s : { ...s, view: e.view }, commands: NONE };
  }
}

export function reduce(state: PageState, event: PageEvent): Transition {
  const t = step(state, event);
  return settle(t.state, t.commands);
}

// What the page shows for a state, every sentence from content/.
export interface StateCopy {
  readonly page: PageContent;
  readonly paste: PasteWords;
  readonly states: StateWords;
  readonly labels: Readonly<Record<CheckResult["label"], string>>; // labels.json, for the payoff line (04:8.14)
}

export type ControlId = "checkDirectory" | "checkPasted" | "retryLoad" | "retryCheck";

export interface ControlView {
  readonly id: ControlId;
  readonly label: string;
  readonly available: boolean;
  readonly reason: string | null; // why it is unavailable (04:8.9), null when available
}

export interface CardView {
  readonly status: string | null;          // "Not checked yet", "Checking this listing", the 04:8.7 sentence; null for a verdict
  readonly errorDetail: readonly string[]; // the exit code sentence, then the error class sentence (04:8.7)
  readonly retry: ControlView | null;      // "Run this check again" on an error card (04:8.7)
}

export interface VisibleStatus {
  readonly name: PageStateName;
  readonly status: string;                // the heading or status sentence (04:8.1)
  readonly progress: string | null;       // "Loading the checker: {loaded} of {total} MB" (04:8.2)
  readonly failure: readonly string[] | null; // engine_failed only: which step, which file, still the demo listings (04:8.6)
  readonly controls: readonly ControlView[];
  readonly cards: Readonly<Record<string, CardView>>;
  readonly payoff: Payoff | null;         // 04:8.14: once every demo card holds a verdict, else null
}

export function pageStateName(s: PageState): PageStateName {
  if (s.engine === "failed") return "engine_failed";
  if (s.engine === "loading") {
    if (s.queued) return "checks_queued";
    // Reloading after "Try loading the checker again" with nothing queued (the design's diagram).
    return s.failure !== null ? "not_checked" : "engine_loading";
  }
  if (s.running !== null || s.order.some((id) => s.cards[id]?.kind === "checking")) return "checking";
  return s.checkedCount > 0 ? "verdicts" : "not_checked";
}

// MB in the progress sentence: bytes / 1,000,000 with one decimal place, as 15 MB is 15,000,000
// bytes in the design's "Budgets".
// Exported for the Ghost_Guide's checks queued line (task 5.2).
export function mb(bytes: number): string {
  return (Math.max(0, bytes) / 1_000_000).toFixed(1);
}

// Why a control that needs the engine cannot be used now, or null when it can (04:8.9).
function unavailableReason(s: PageState, words: StateWords): string | null {
  if (s.engine === "loading") return words.unavailableLoading;
  if (s.engine === "failed") return words.unavailableFailed;
  return null;
}

function cardView(card: CardState, reason: string | null, copy: StateCopy): CardView {
  switch (card.kind) {
    case "unchecked":
      return { status: copy.page.notChecked, errorDetail: [], retry: null };
    case "checking":
      return { status: copy.page.checking, errorDetail: [], retry: null };
    case "verdict":
      return { status: null, errorDetail: [], retry: null };
    case "error": {
      const detail: string[] = [];
      if (card.exitCode !== null) detail.push(fill(copy.states.checkErrorExitCode, { code: String(card.exitCode) }));
      if (card.errorClass !== null) detail.push(fill(copy.states.checkErrorClass, { name: card.errorClass }));
      return {
        status: copy.page.checkFailed,
        errorDetail: detail,
        retry: { id: "retryCheck", label: copy.states.retryCheck, available: reason === null, reason },
      };
    }
  }
}

export function visibleStatus(state: PageState, copy: StateCopy): VisibleStatus {
  const { page, paste, states } = copy;
  const name = pageStateName(state);
  const total = String(state.order.length);

  let status: string;
  switch (name) {
    case "engine_loading":
      status = states.status.engineLoading;
      break;
    case "not_checked":
      status = states.status.notChecked;
      break;
    case "checks_queued":
      status = fill(states.status.checksQueued, { count: total });
      break;
    case "engine_failed":
      status = states.status.engineFailed;
      break;
    case "checking":
    case "verdicts":
      status = fill(page.progress, { n: String(state.checkedCount), total });
      break;
  }

  const progress =
    state.engine === "loading" && state.totalBytes > 0 ? fill(states.loadingProgress, { loaded: mb(state.loadedBytes), total: mb(state.totalBytes) }) : null;

  let failure: string[] | null = null;
  if (name === "engine_failed" && state.failure !== null) {
    failure = [fill(states.failedStep, { step: states.steps[state.failure.step] })];
    if (state.failure.file !== null) failure.push(fill(states.failedFile, { file: state.failure.file }));
    failure.push(states.stillDemo);
  }

  const reason = unavailableReason(state, states);
  const controls: ControlView[] = [
    { id: "checkDirectory", label: page.checkDirectory, available: true, reason: null },
    { id: "checkPasted", label: paste.check, available: reason === null, reason },
  ];
  if (name === "engine_failed") controls.push({ id: "retryLoad", label: states.retryLoad, available: true, reason: null });

  const cards: Record<string, CardView> = {};
  for (const id of state.order) cards[id] = cardView(state.cards[id] ?? UNCHECKED, reason, copy);
  if (state.pasted?.card) cards[PASTED_ID] = cardView(state.pasted.card, reason, copy);

  const payoff = payoffLine(state.order.map((id) => state.cards[id] ?? UNCHECKED), page.payoff, copy.labels);
  return { name, status, progress, failure, controls, cards, payoff };
}
