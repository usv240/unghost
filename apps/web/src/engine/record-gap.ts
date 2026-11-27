// Whether a pasted listing's result shows the 04:6.5 or the 04:6.6 sentence (spec 04, design
// "Paste reader", revision 4). Pure: it reads only fields of the engine's own result and the
// parsed replay manifest. It reads no detail sentence and holds no copy of spec 02's name rules;
// the engine has already applied them, and the result records what it did.
//
//   - 04:6.5: the result's npi came from the listing (npi_source "listed", npi set) and its lookup
//     by number is not recorded (isRecordedLookup, which builds the URL as spec 02's lookup_url
//     does from that npi). Gives { kind: "npi", npi }.
//   - 04:6.6: otherwise, the result's resolution.queries[0] (the first name search the engine
//     sent) exists and is not, as an exact string, the url of any requests[] entry of the
//     manifest. Gives { kind: "name" }.
//   - otherwise null: no sentence.
// The comparison is exact, with no case, order or encoding normalization, as
// ReplayTransport.fetch looks a request up.
import type { CheckResult } from "./protocol.js";
import { isRecordedLookup, type ReplayManifest } from "./recorded-lookup.js";

export type RecordGap = { readonly kind: "npi"; readonly npi: string } | { readonly kind: "name" } | null;

function isRecordedUrl(url: string, manifest: ReplayManifest): boolean {
  const requests = Array.isArray(manifest.requests) ? manifest.requests : [];
  return requests.some((r) => r !== null && typeof r === "object" && typeof r.url === "string" && r.url === url);
}

export function recordGap(result: CheckResult, manifest: ReplayManifest): RecordGap {
  if (result.npi_source === "listed" && typeof result.npi === "string" && result.npi !== "") {
    return isRecordedLookup(result.npi, manifest) ? null : { kind: "npi", npi: result.npi };
  }
  const queries = result.resolution?.queries;
  const first = Array.isArray(queries) ? queries[0] : undefined;
  if (typeof first === "string" && !isRecordedUrl(first, manifest)) return { kind: "name" };
  return null;
}
