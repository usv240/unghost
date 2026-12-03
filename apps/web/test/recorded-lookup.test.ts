// Example tests of isRecordedLookup (spec 04 task 2.11, design "Picking a candidate").
// Validates: 04:5.3, 04:5.4, 04:5.7.
// The lookup URL must be the string spec 02 builds (unghost.check.nppes.lookup_url), taken here
// from the engine's own Python function, and the match against requests[].url of the committed
// replay manifest is an exact string comparison, as ReplayTransport.fetch looks it up.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, test } from "vitest";
import { isRecordedLookup, lookupUrl, type ReplayManifest } from "../src/engine/recorded-lookup.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const manifest = JSON.parse(readFileSync(join(repoRoot, "fixtures", "check-demo", "replay-synthetic.json"), "utf8")) as ReplayManifest;

const DEMO_NPIS = ["3000000018", "3000000026", "3000000034", "3000000042", "3000000059"];
const CANDIDATES = ["3000000067", "3000000075"];
// A leading zero is kept: identifiers are strings.
const ALL = [...DEMO_NPIS, ...CANDIDATES, "0000000018"];

let pythonUrls: Record<string, string>;
beforeAll(() => {
  const code = "import json,sys; from unghost.check.nppes import lookup_url; print(json.dumps({n: lookup_url(n) for n in sys.argv[1:]}))";
  const proc = spawnSync("uv", ["run", "python", "-c", code, ...ALL], { cwd: repoRoot, encoding: "utf8" });
  if (proc.status !== 0) throw new Error(`lookup_url could not run: ${proc.stderr}`);
  pythonUrls = JSON.parse(proc.stdout.trim()) as Record<string, string>;
}, 60_000);

describe("isRecordedLookup (design, Picking a candidate)", () => {
  test("lookupUrl gives the exact string of spec 02 lookup_url", () => {
    for (const npi of ALL) expect(lookupUrl(npi), npi).toBe(pythonUrls[npi]);
  });

  test("the five demo lookups by number are recorded", () => {
    for (const npi of DEMO_NPIS) expect(isRecordedLookup(npi, manifest), npi).toBe(true);
  });

  test("both candidates' lookups are recorded after the spec 02 change (02:13.24, 04:5.3, 04:5.8)", () => {
    for (const npi of CANDIDATES) expect(isRecordedLookup(npi, manifest), npi).toBe(true);
  });

  test("the comparison is exact: no case, padding or encoding is normalized", () => {
    const url = lookupUrl("3000000067");
    expect(isRecordedLookup("3000000067", { requests: [{ url }] })).toBe(true);
    expect(isRecordedLookup("3000000067", { requests: [{ url: url.toUpperCase() }] })).toBe(false);
    expect(isRecordedLookup("3000000067", { requests: [{ url: `${url} ` }] })).toBe(false);
    expect(isRecordedLookup("3000000067", { requests: [{ url: `${url}&limit=200` }] })).toBe(false);
    expect(isRecordedLookup("0000000018", manifest)).toBe(false);
    expect(isRecordedLookup("300000001", manifest)).toBe(false);
  });

  test("a manifest with no requests, or a url that is not a string, records nothing", () => {
    expect(isRecordedLookup("3000000018", {})).toBe(false);
    expect(isRecordedLookup("3000000018", { requests: [] })).toBe(false);
    expect(isRecordedLookup("3000000018", { requests: [{ url: 3000000018 }, {}] })).toBe(false);
  });
});
