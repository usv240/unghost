// A live check from one forwarded NPPES reply (spec 08, component 4, P8.13).
// The worker runs unghost.cli.main.main in live mode (no --replay) with a transport that answers
// exactly one URL, the lookup the check sends for this NPI, with the reply's exact text. Any other
// URL the check asks for gets NOT_RECORDED, which the checker reports as not checked. The listing
// holds the NPI and the fields the visitor typed, trimmed; empty fields are left out.
// Validates: 08:6.7.
import { lookupUrl } from "./recorded-lookup.js";

export interface LiveRun {
  readonly argv: readonly string[];
  readonly listing: Readonly<Record<string, string>>;
  readonly replies: readonly (readonly [string, string])[];
}

const FIELDS = ["name", "address", "phone"] as const;

export function liveRun(npi: string, reply: string, listing: Readonly<Record<string, string>>, out: string, listingFile: string): LiveRun {
  const shown: Record<string, string> = { npi };
  for (const key of FIELDS) {
    const value = listing[key];
    if (typeof value === "string" && value.trim() !== "") shown[key] = value.trim();
  }
  return {
    argv: ["check", "--listing", listingFile, "--out", out, "--json"],
    listing: shown,
    replies: [[lookupUrl(npi), reply]],
  };
}
