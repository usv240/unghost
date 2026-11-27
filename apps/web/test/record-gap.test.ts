// Example tests of spec 04 task 3.2: recordGap, which decides the 04:6.5 and 04:6.6 sentences of a
// pasted listing from the engine's structured result and the replay manifest, never from a detail
// sentence and never from a copy of spec 02's name rules.
// Validates: 04:6.5, 04:6.6.
//
// The results are the command line's own (test/fixtures/README.md). The recorded cases are built
// in the test from those synthetic results, with one field changed to a value the replay manifest
// records (NPI 3000000059, the jordan name search), so they stay synthetic.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import type { CheckResult } from "../src/engine/protocol.ts";
import { recordGap } from "../src/engine/record-gap.ts";
import type { ReplayManifest } from "../src/engine/recorded-lookup.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

const manifest = readJson<ReplayManifest & { requests: { url: string }[] }>(join(repoRoot, "fixtures", "check-demo", "replay-synthetic.json"));
const npiListing = readJson<Record<string, unknown>>(join(fixtures, "pasted-unrecorded-npi-listing-synthetic.json"));
const nameListing = readJson<Record<string, unknown>>(join(fixtures, "pasted-unrecorded-name-listing-synthetic.json"));
const npiResult = readJson<CheckResult>(join(fixtures, "pasted-unrecorded-npi-result-synthetic.json"));
const nameResult = readJson<CheckResult>(join(fixtures, "pasted-unrecorded-name-result-synthetic.json"));

const RECORDED_NPI = "3000000059";
const RECORDED_NPI_URL = `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=${RECORDED_NPI}`;
const JORDAN_URL = "https://npiregistry.cms.hhs.gov/api/?version=2.1&first_name=jordan&last_name=synthetic&state=OR&limit=200&skip=0";

// A copy of the manifest with one recorded URL written in another case.
function withUrl(from: string, to: string): ReplayManifest {
  return { ...manifest, requests: manifest.requests.map((r) => (r.url === from ? { ...r, url: to } : r)) };
}

const recordedNpiResult: CheckResult = { ...npiResult, npi: RECORDED_NPI };
const recordedNameResult: CheckResult = { ...nameResult, resolution: { ...nameResult.resolution!, queries: [JORDAN_URL] } };

describe("the fixtures are what the cases say", () => {
  test("the listings and results are the synthetic pasted pair, and the manifest records the two URLs", () => {
    expect(npiListing.npi).toBe("3000000091");
    expect(nameListing.npi).toBeUndefined();
    expect(npiResult.npi).toBe("3000000091");
    expect(npiResult.npi_source).toBe("listed");
    expect(npiResult.resolution).toBeNull();
    expect(nameResult.npi).toBeNull();
    expect(nameResult.npi_source).toBe("none");
    expect(nameResult.resolution?.queries[0]).toBe("https://npiregistry.cms.hhs.gov/api/?version=2.1&first_name=casey&last_name=synthetic&state=OR&limit=200&skip=0");
    const urls = manifest.requests.map((r) => r.url);
    expect(urls).toContain(RECORDED_NPI_URL);
    expect(urls).toContain(JORDAN_URL);
    expect(urls).not.toContain(nameResult.resolution?.queries[0]);
  });
});

describe("recordGap (04:6.5, 04:6.6)", () => {
  test("a listed NPI whose lookup is not recorded gives npi (04:6.5)", () => {
    expect(recordGap(npiResult, manifest)).toEqual({ kind: "npi", npi: "3000000091" });
  });

  test("no NPI and a first name search that is not recorded gives name (04:6.6)", () => {
    expect(recordGap(nameResult, manifest)).toEqual({ kind: "name" });
  });

  test("a first query that is the recorded jordan search gives null", () => {
    expect(recordGap(recordedNameResult, manifest)).toBeNull();
  });

  test("a listed NPI 3000000059, whose lookup is recorded, gives null", () => {
    expect(recordGap(recordedNpiResult, manifest)).toBeNull();
  });

  test("a result with null resolution and no NPI gives null", () => {
    expect(recordGap({ ...nameResult, resolution: null }, manifest)).toBeNull();
  });

  test("the comparison is an exact string comparison: a case change in the manifest URL makes it unrecorded", () => {
    expect(recordGap(recordedNameResult, withUrl(JORDAN_URL, JORDAN_URL.replace("state=OR", "state=or")))).toEqual({ kind: "name" });
    expect(recordGap(recordedNpiResult, withUrl(RECORDED_NPI_URL, RECORDED_NPI_URL.replace("npiregistry", "NPIRegistry")))).toEqual({ kind: "npi", npi: RECORDED_NPI });
  });

  test("no detail sentence is read: the recorded NPI result still carries the NOT_RECORDED details", () => {
    expect(recordedNpiResult.reasons.some((r) => r.detail.includes("NOT_RECORDED"))).toBe(true);
    expect(recordGap(recordedNpiResult, manifest)).toBeNull();
  });
});
