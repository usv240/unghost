// Whether the demo replay set records the lookup by number for an NPI (spec 04, design "Picking
// a candidate"; 04:5.3, 04:5.4, 04:5.7, 04:6.5). Pure: it reads only the NPI and the parsed
// replay manifest (fixtures/check-demo/replay-synthetic.json, vendored as replay/ in the site).
// The page parses no detail sentence to tell a recorded lookup from an unrecorded one.
// Validates: 04:5.3, 04:5.4, 04:5.7.

// The parsed replay manifest, as far as this function reads it.
export interface ReplayManifest {
  readonly requests?: readonly { readonly url?: unknown }[];
}

// unghost.check.nppes.API. An engine constant, not visitor-facing text (04:7.11).
const NPPES_API = "https://npiregistry.cms.hhs.gov/api/?version=2.1";

// The lookup URL spec 02 builds, unghost.check.nppes.lookup_url: f"{API}&number={npi}", with the
// NPI inserted as the string it is, unencoded and unpadded.
export function lookupUrl(npi: string): string {
  return `${NPPES_API}&number=${npi}`;
}

// True exactly when the lookup URL equals the url of a requests[] entry, compared as exact
// strings (no case, order or encoding normalization), as ReplayTransport.fetch looks it up.
export function isRecordedLookup(npi: string, manifest: ReplayManifest): boolean {
  const url = lookupUrl(npi);
  const requests = Array.isArray(manifest.requests) ? manifest.requests : [];
  return requests.some((r) => r !== null && typeof r === "object" && typeof r.url === "string" && r.url === url);
}
