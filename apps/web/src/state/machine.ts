// The page state machine (spec 04, design "Page state machine", "Data models", "Error handling").
// A pure reducer on the main thread: an event in, the next state and the commands to run out. It
// reads no clock (time arrives in events from an injected clock), touches no DOM, storage or
// worker, and holds codes and data only; the words come from content/ through visibleStatus
// (04:7.11). Commands are run by main.ts: "init" starts loading the engine, "check" asks the
// engine client for one check.
// Stub of task 3.3; task 3.4 implements it. apps/web/test/states.test.ts tests it.
import type { CheckResult, FailedStep } from "../engine/protocol.js";
import type { PasteOutcome } from "../paste/reader.js";
import type { PageContent, PasteWords, StateWords } from "../ui/content.js";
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
// of the check running now.
export interface PageState {
  readonly engine: EngineState;
  readonly loadedBytes: number;
  readonly totalBytes: number;
  readonly queued: boolean;
  readonly checkedCount: number;
  readonly theme: Theme;
  readonly view: View;
  readonly cards: Readonly<Record<string, CardState>>; // six demo ids plus at most one "pasted"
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

// The state at page load, with the command that starts loading the engine (04:16.4).
export function initialState(demoIds: readonly string[], now: number, prefs: { readonly theme: Theme; readonly view: View }): Transition {
  void demoIds;
  void now;
  void prefs;
  throw new Error("NotImplemented");
}

export function reduce(state: PageState, event: PageEvent): Transition {
  void state;
  void event;
  throw new Error("NotImplemented");
}

// What the page shows for a state, every sentence from content/.
export interface StateCopy {
  readonly page: PageContent;
  readonly paste: PasteWords;
  readonly states: StateWords;
}

export type ControlId = "checkDirectory" | "checkPasted" | "retryLoad";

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
}

// MB in the progress sentence: bytes / 1,000,000 with one decimal place, as 15 MB is 15,000,000
// bytes in the design's "Budgets".
export function visibleStatus(state: PageState, copy: StateCopy): VisibleStatus {
  void state;
  void copy;
  throw new Error("NotImplemented");
}
