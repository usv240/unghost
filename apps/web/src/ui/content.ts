// The page copy, as scripts/content.mjs assembles it at build time from the files under
// content/haunted-directory/ (04:2.11, 04:7.6, 04:7.11) and the build defines it for main.ts.
// Types only: this file holds no visitor-facing text. A template holds its placeholders in
// braces, for example "{score}".
import type { LetterWords } from "../letter/letter.js";
import type { NpiBoxWords } from "../live/npi-box.js";
import type { CheckResult, FailedStep, Reason, Status } from "../engine/protocol.js";
import type { PasteKey } from "../paste/reader.js";
import type { BuildPanelWords } from "./build-panel.js";
import type { DotWords } from "./infodot.js";
import type { PayoffWords } from "./payoff.js";
import type { RealListingWords } from "./real-listing.js";
import type { CloseWords } from "./close.js";

export type Label = CheckResult["label"];

// page.json "legend" (task 16.5, 04:4.18): one sentence per label and the score's range.
export type LegendWords = Readonly<Record<Label, string>> & { readonly score: string };
export type Source = Reason["source"];

// The twelve month abbreviations of the UI date form, January first.
export type UiMonths = readonly [string, string, string, string, string, string, string, string, string, string, string, string];

// The words the card puts beside a listing field (04:4.1). Optional in the type because the
// render properties generate only the copy they assert; the build loader requires every entry.
// Without it the card shows the field's value alone.
export interface ListingWords {
  readonly npi: string;          // "{npi}"
  readonly lastUpdated: string;  // "{date}"
  readonly accepting: string;    // "{accepting}"
  // Task 17.1 (04:10.14): the report's words for a field the listing does not give: "not listed"
  // in the last update and accepting templates, and one sentence for each of the other fields.
  readonly notListed: string;
  readonly missing: Readonly<Record<"name" | "specialty" | "address" | "phone" | "state", string>>;
}

// content/haunted-directory/technical.json: the words of the Simple and Technical view
// (design-system.md "Simple and Technical", 04:2.12, 04:17.10). Named by task 3.5; the build
// loader requires every entry (task 3.5, implementation). Each label stands beside a value that
// is shown as it is in the result, so no label holds a placeholder.
export interface TechnicalWords {
  readonly toggle: string;         // the header button, pressed when the Technical view is on
  readonly reasonHeading: string;  // above a reason's technical rows
  readonly signal: string;         // beside the raw `signal` value
  readonly status: string;         // beside the raw `status` value
  readonly source: string;         // beside the raw `source` value
  readonly refKey: string;         // beside each `source_record_ref` key
  readonly versions: string;       // the heading of the result's `versions`
  readonly sourceVersions: string; // the heading of the result's `source_versions`
  readonly safeTransport: string;  // 04:17.10: SafeTransport is in the wheel, never constructed
}

export interface UiContent {
  // technical.json. Optional in the type because the render properties generate only the copy
  // they assert; the build loader requires it. Without it no Technical row can be drawn.
  readonly technical?: TechnicalWords;
  // labels.json: the plain label of each spec 02 label (04:2.1).
  readonly labels: Readonly<Record<Label, string>>;
  // signals.json: the plain name of each spec 02 signal (04:2.5).
  readonly signals: Readonly<Record<string, string>>;
  // statuses.json: the status in words (04:2.5).
  readonly statuses: Readonly<Record<Status, string>>;
  // questions.json (spec 09, 09:5.1): each signal as a question; the reason row reads "<question> <answer>".
  // Optional in the type, as technical is; without it the row starts with the signal's plain name.
  readonly questions?: Readonly<Record<string, string>>;
  // sources.json: the public source in plain words, technical name second (04:2.6).
  readonly sources: Readonly<Partial<Record<Source, string>>>;
  // dates.json: the month abbreviations of the UI date form (copy.md, 04:2.7).
  readonly months: UiMonths;
  // page.json "listing".
  readonly listing?: ListingWords;
  // page.json "card".
  readonly card: {
    readonly score: string;                                         // "{score}"
    // Task 16.5 (04:4.19, 04:4.20). Optional in the type for the same reason as `listing`; the
    // build loader requires both. The report uses `reportScore` ("{score}"), or `score` without it.
    readonly reportScore?: string;
    readonly nextStep?: string;
    readonly firedCount: { readonly one: string; readonly other: string }; // "{count}"
    readonly showReasons: string;
    readonly hideReasons: string;
    readonly noNpi: string;
    // The epitaph of the tombstone (04:4.12, 04:4.13; task 6.2): `dated` holds "{date}".
    // Optional in the type for the same reason as `listing`; the build loader requires it.
    // Without it the tombstone carries no epitaph line.
    readonly epitaph?: { readonly undated: string; readonly dated: string };
    // The live region sentence of 04:14.3 (task 9.1): "{name}", "{label}", "{score}" and "{count}",
    // with `announceNoName` for a listing with no name. Optional for the same reason; the build
    // loader requires both.
    readonly announce?: string;
    readonly announceNoName?: string;
  };
  // page.json "panel".
  readonly panel: {
    readonly points: string;      // "{points}"
    readonly sourceDate: string;  // "{date}", the date of the source version a reason cites
    readonly noRecord: string;    // a reason that cites no record (04:2.7)
    // Task 17.2 (04:2.15): the scoring rule of 02:8.2 on a fired hard reason, "{score}".
    readonly hardRule: string;
    // Spec 09 (09:5.1): the summary of the nested disclosure that holds a reason's record hashes.
    readonly showHashes?: string;
    readonly origin: {
      readonly replayFile: string;        // "{file}"
      readonly storedListing: string;
      readonly built: string;             // "{file}"
      readonly builtSourceSha256: string; // "{sha}"
      readonly unnamed: string;           // 04:2.14
    };
  };
}

// page.json: the page-level copy main.ts shows.
export interface PageContent {
  readonly title: string;
  readonly h1: string;
  readonly checkDirectory: string;
  readonly themeToggle: string;   // the header button, pressed when the dark theme is on (task 6.3)
  readonly skipToCards: string;   // the skip link, the first focusable element (task 9.3, 04:14.2)
  readonly cardsHeading: string;
  // Task 16.5 (04:4.18): the legend under "The demo directory". Optional for the render
  // properties; the build loader requires it.
  readonly legend?: LegendWords;
  // Task 16.6 (04:8.15): the demo note and the shared badge that opens it. Optional for the same
  // reason; the build loader requires both.
  readonly demoNote?: string;
  // Task 16.10 (04:25.1): the close. Optional for the same reason; the build loader requires it.
  readonly close?: CloseWords;
  readonly syntheticBadge?: string;
  readonly progress: string;      // "{n}", "{total}" (04:8.11)
  readonly payoff: PayoffWords;   // the payoff line (04:8.14, task 13.1)
  readonly notChecked: string;    // 04:8.3
  readonly checking: string;      // 04:8.5
  readonly checkFailed: string;   // 04:8.7, the first sentence; the rest is in StateWords
  readonly demoFailed: string;    // the demo files could not be read from the own origin
  readonly engineWaits?: string;  // spec 09 (09:5.8): the status before the engine is wanted
}

// page.json "candidates": the words of requirement 5 (pick or skip).
export interface CandidateWords {
  readonly prompt: string;      // "{total}" (04:5.1)
  readonly pick: string;        // the control per candidate (04:5.1)
  readonly skip: string;        // 04:5.1, 04:5.5
  readonly back: string;        // 04:5.6
  readonly picked: string;      // "{npi}" (04:5.3)
  readonly notRecorded: string; // "{npi}" (04:5.4)
}

// page.json "paste": the words of requirement 6 (paste one listing). One sentence per refusal
// code of src/paste/reader.ts; the page fills each placeholder from the outcome's own data.
export interface PasteWords {
  readonly heading: string;
  readonly label: string;           // 04:6.1, the field
  readonly example: string;         // 04:6.1, the caption of the example built from a demo listing
  readonly check: string;           // 04:6.1
  readonly clear: string;           // 04:6.9
  // Task 16.8 (04:6.11): the form of the eight listing fields, the accepting choices (spec 02's
  // three values and "none" for Not shown), and the closed JSON box. Optional in the type for the
  // tests that build the words by hand; the build loader requires each.
  readonly intro?: string;
  readonly fields?: Readonly<Record<PasteKey, string>>;
  readonly acceptingOptions?: { readonly none: string; readonly accepting: string; readonly "not accepting": string; readonly "accepting in some locations": string };
  readonly fillExample?: string;
  readonly jsonSummary?: string;
  readonly checkJson?: string;
  readonly tooLarge: string;        // "{bytes}", "{limit}" (04:6.3)
  readonly invalidJson: string;     // "{line}", "{column}" (04:6.3)
  readonly notObject: string;       // "{found}" (04:6.3)
  readonly unknownKey: string;      // "{key}" (04:6.3)
  readonly nestedValue: string;     // "{key}", "{found}" (04:6.3)
  readonly npiRefused: string;      // 04:6.10
  readonly found: {
    readonly array: string;
    readonly object: string;
    readonly string: string;
    readonly number: string;
    readonly boolean: string;
    readonly null: string;
  };
  readonly npiNotRecorded: string;  // "{npi}" (04:6.5)
  readonly nameNotRecorded: string; // 04:6.6
}

// content/haunted-directory/states.json: the words of the page states of requirement 8. Named by
// task 3.3 (the tests of src/state/machine.ts read these keys); scripts/content.mjs requires
// every entry with its placeholders (task 3.4).
export interface StateWords {
  // The status sentence of each page-wide state of 04:8.1. "checking" and "verdicts" use
  // page.json "progress" (04:8.11).
  readonly status: {
    readonly engineLoading: string;
    readonly notChecked: string;
    readonly checksQueued: string;  // "{count}" (04:8.12)
    readonly engineFailed: string;  // what failed (04:8.6)
  };
  readonly loadingProgress: string; // "{loaded}", "{total}", in MB (04:8.2)
  readonly failedStep: string;      // "{step}", filled with a `steps` entry (04:8.6)
  readonly failedFile: string;      // "{file}" (04:8.6)
  readonly steps: Readonly<Record<FailedStep | "timeout", string>>;
  readonly stillDemo: string;       // the listings shown are still the demo listings (04:8.6)
  readonly retryLoad: string;       // the control of 04:8.6
  readonly checkErrorExitCode: string; // "{code}" (04:8.7)
  readonly checkErrorClass: string;    // "{name}" (04:8.7)
  readonly retryCheck: string;      // the control of 04:8.7
  readonly unavailableLoading: string; // why a control is unavailable while loading (04:8.9)
  readonly unavailableFailed: string;  // why a control is unavailable after a failure (04:8.9)
}

// content/haunted-directory/report.json: the words of requirement 10 (report this listing).
// Named by task 4.1 (the tests of src/report/builder.ts read these keys); scripts/content.mjs
// requires every entry (task 4.2). The legal sentence and the disclaimer are copied verbatim
// (04:10.4, 04:10.5, .kiro/steering/legal.md), and the loader fails the build if either differs
// from its source; no entry holds a placeholder.
export interface ReportWords {
  readonly control: string;              // the card control of revision 8, no longer drawn (task 16.7)
  readonly show: string;                 // the card control that opens the report panel (04:10.1)
  readonly hide: string;                 // the same control while the panel is open (04:10.13)
  readonly panelIntro: string;           // the panel's first sentence (04:10.13)
  readonly copy: string;                 // the panel's copy control (04:10.13)
  readonly sampleMarker: string;         // the first line of every report (04:10.7)
  readonly legalSentence: string;        // the one legal sentence (04:10.4)
  readonly disclaimer: string;           // the short disclaimer of legal.md (04:10.5)
  readonly copied: string;               // the clipboard write succeeded (04:10.8)
  readonly fallback: string;             // above the read-only text area (04:10.9)
  readonly noReportRecordsMatch: string; // in place of the control for RECORDS_MATCH (04:10.11)
  readonly noReportUnknown: string;      // in place of the control for UNKNOWN (04:10.12)
}

// content/haunted-directory/guide.json: the Ghost_Guide lines of 04:7.5, one entry per page
// state of 04:8.1 (a GHOST card with a tombstone uses `ghost`). Named by task 5.1; task 5.2 adds
// the file. `playful` is the ghost's line; `plain` is the plain line as content holds it; `next`
// is the next step sentence added after a plain line that comes from elsewhere (04:5.4, 04:6.5,
// 04:6.6, 04:6.10, 04:8.6) or that names no action (checks queued).
export interface GuideWords {
  readonly engineLoading: { readonly playful: string; readonly plain: string };
  readonly notChecked: { readonly playful: string; readonly plain: string };
  readonly checksQueued: { readonly playful: string; readonly plain: string; readonly next: string }; // plain: "{loaded}", "{total}"
  readonly checking: { readonly playful: string; readonly plain: string };
  readonly ghost: { readonly playful: string; readonly plain: string };
  readonly likelyGhost: { readonly playful: string; readonly plain: string };
  readonly recordsMatch: { readonly playful: string; readonly plain: string };
  readonly unknownCandidates: { readonly playful: string; readonly plain: string };
  readonly unknownUnrecorded: { readonly playful: string; readonly next: string };
  readonly invalidPaste: { readonly playful: string; readonly plain: string };
  readonly pasteRefused: { readonly playful: string; readonly next: string };
  readonly engineFailed: { readonly playful: string; readonly next: string };
}

export interface SiteContent {
  readonly ui: UiContent;
  readonly page: PageContent;
  readonly candidates: CandidateWords;
  readonly paste: PasteWords;
  readonly states: StateWords;
  // report.json (task 4.2).
  readonly report: ReportWords;
  // guide.json (task 5.2).
  readonly guide: GuideWords;
  // build-panel.json (task 8.3).
  readonly buildPanel: BuildPanelWords;
  // content/glossary.json (task 15.2): the Info_Button name template and each entry's term and tip.
  readonly dots: DotWords;
  // real-listing.json (task 16.1, requirement 24). Optional for the tests that build a SiteContent
  // by hand; the build loader requires it.
  readonly realListing?: RealListingWords;
  // Spec 08 (08:6.5): the words of "Check a real NPI".
  readonly realNpi?: NpiBoxWords;
  // Spec 09 (requirement 4): the letter's words, and its template from services/letters/templates/.
  readonly letter?: { readonly words: Omit<LetterWords, "labels">; readonly template: string };
}

// Fills each {name} placeholder of a template; an unknown placeholder stays as written.
export function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-z]+)\}/g, (whole, name: string) => values[name] ?? whole);
}
