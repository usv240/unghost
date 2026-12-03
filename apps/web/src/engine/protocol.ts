// The worker message protocol and the read-only result shape (spec 04, design "Data models").
// Types only. The page reads these fields to display them and never recomputes them (04:2.3).

export type Status = "fired" | "clear" | "not_checked" | "not_applicable";
export interface RecordRef {
  readonly key: string;
  readonly sha256: string;
  readonly locator: string | null;
}
export interface Reason {
  readonly signal: string;
  readonly kind: "hard" | "soft";
  readonly status: Status;
  readonly points: number;
  // The six values of design revision 4 ("Data models"): "state-licence" (licence_expired) and
  // "directory" (many_addresses) are not_checked in every demo result.
  readonly source: "nppes-api" | "nppes-deactivation" | "nucc-taxonomy" | "listing" | "state-licence" | "directory";
  readonly source_record_ref: readonly RecordRef[];
  readonly detail: string;
  readonly deactivated_on?: string;
}
export interface CheckResult {
  readonly check_id: string;
  readonly checked_at: string;
  readonly listing: Readonly<Record<string, unknown>>;
  readonly npi: string | null;
  readonly npi_source: "listed" | "resolved" | "none";
  readonly resolution: {
    readonly status: string;
    readonly total: number;
    readonly candidates: readonly { readonly npi: string; readonly name: string }[];
    readonly queries: readonly string[];
  } | null;
  readonly score: number;
  readonly label: "GHOST" | "LIKELY_GHOST" | "RECORDS_MATCH" | "UNKNOWN";
  readonly reasons: readonly Reason[];
  readonly source_versions: readonly { readonly url: string; readonly fetched_at: string; readonly sha256: string; readonly bytes: number }[];
  readonly versions: Readonly<Record<string, string>>;
  readonly notes: readonly string[];
  readonly replay?: { readonly recorded: boolean; readonly manifest_sha256: string; readonly as_of: string };
}

// Main thread to worker.
export type ToWorker =
  | { type: "init" }
  | { type: "check"; id: string; listing: unknown; deactivation: boolean }
  // Spec 08 (08:6.7): a live check of one NPI from the reply the NPI forwarder returned.
  | { type: "checkLive"; id: "live"; npi: string; reply: string; listing: Readonly<Record<string, string>> };

// The steps the worker names in a "failed" message. Codes, not sentences: the page takes the
// words for each from content/.
export type FailedStep =
  | "loadPyodide"
  | "loadPackage"
  | "installWheels"
  | "shims"
  | "replayHashes"
  | "placeReplay"
  | "sha256Gate"
  | "demoManifest";

// Error classes the worker itself names in a "checkError" message, besides the Python
// exception class names the engine reports.
export type WorkerErrorClass =
  | "EngineNotReady"
  | "UnknownListingId"
  | "DeactivationMismatch"
  | "ResultNotJson";

// Worker to main thread.
export type FromWorker =
  | { type: "progress"; loadedBytes: number; totalBytes: number }
  | { type: "ready" }
  | { type: "failed"; step: FailedStep; file: string | null }
  | { type: "result"; id: string; result: CheckResult; evidenceLines: string[] }
  | { type: "checkError"; id: string; exitCode: number | null; errorClass: string | null };
