// The page copy, as scripts/content.mjs assembles it at build time from the files under
// content/haunted-directory/ (04:2.11, 04:7.6, 04:7.11) and the build defines it for main.ts.
// Types only: this file holds no visitor-facing text. A template holds its placeholders in
// braces, for example "{score}".
import type { CheckResult, Reason, Status } from "../engine/protocol.js";

export type Label = CheckResult["label"];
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
}

export interface UiContent {
  // labels.json: the plain label of each spec 02 label (04:2.1).
  readonly labels: Readonly<Record<Label, string>>;
  // signals.json: the plain name of each spec 02 signal (04:2.5).
  readonly signals: Readonly<Record<string, string>>;
  // statuses.json: the status in words (04:2.5).
  readonly statuses: Readonly<Record<Status, string>>;
  // sources.json: the public source in plain words, technical name second (04:2.6).
  readonly sources: Readonly<Partial<Record<Source, string>>>;
  // dates.json: the month abbreviations of the UI date form (copy.md, 04:2.7).
  readonly months: UiMonths;
  // page.json "listing".
  readonly listing?: ListingWords;
  // page.json "card".
  readonly card: {
    readonly score: string;                                         // "{score}"
    readonly firedCount: { readonly one: string; readonly other: string }; // "{count}"
    readonly showReasons: string;
    readonly hideReasons: string;
    readonly noNpi: string;
  };
  // page.json "panel".
  readonly panel: {
    readonly points: string;      // "{points}"
    readonly sourceDate: string;  // "{date}", the date of the source version a reason cites
    readonly noRecord: string;    // a reason that cites no record (04:2.7)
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
  readonly cardsHeading: string;
  readonly progress: string;      // "{n}", "{total}" (04:8.11)
  readonly notChecked: string;    // 04:8.3
  readonly checking: string;      // 04:8.5
  readonly checkFailed: string;   // 04:8.7, the first sentence; the full error state is task 3.4
  readonly checkerFailed: string; // the engine did not become ready; the full state is task 3.4
  readonly demoFailed: string;    // the demo files could not be read from the own origin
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

export interface SiteContent {
  readonly ui: UiContent;
  readonly page: PageContent;
  readonly candidates: CandidateWords;
  readonly paste: PasteWords;
}

// Fills each {name} placeholder of a template; an unknown placeholder stays as written.
export function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-z]+)\}/g, (whole, name: string) => values[name] ?? whole);
}
