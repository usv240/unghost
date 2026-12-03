// P4.13: the origin of an evidence hash comes from the structured result only.
// Model based: an independent model in this file applies the three ordered cases of
// design.md "Where an evidence hash comes from" (04:2.13), first match wins, otherwise
// unnamed (04:2.14), and the property compares classifyRef with it. A change to any
// `detail` or `locator` never changes the answer.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { expect, test } from "vitest";
import { classifyRef } from "../../apps/web/src/evidence/classify-ref.ts";
import type { RefOrigin, ReplayHashes } from "../../apps/web/src/evidence/classify-ref.ts";
import type { CheckResult, Reason, RecordRef } from "../../apps/web/src/engine/protocol.ts";
import { fcParams, profile } from "./fc-settings.ts";

// ---------------------------------------------------------------------------------------------
// The real replay set and the real ghost-deactivated references (design.md, table under
// "Where an evidence hash comes from"; result of the demo command run with --json, Nov 26, 2026).
// Refreshed Dec 2, 2026 (spec 04 task 7.7) to the demo set the spec 02 change regenerated: two
// more replies, a new replay manifest and search reply, and a Deactivation File with new zip save
// times, so a new version= segment and built index hash. Each reference keeps its case of the table.

const REAL_REPLAY_HASHES: ReplayHashes = {
  "deactivation-synthetic.zip": "b198fd15ea290e5900009325131d037e845803f2a96cfddd3fb0a864cdda0650",
  "replay-synthetic.json": "c20a6f61d503efbe00854180160cbda3c84ad0590c2a86e2dc01847fd7048012",
  "replies/reply-3000000034-synthetic.json": "580843818297566a90337c52c040c3544e16aabdfb2914a361f2b86acae58bdd",
  "replies/reply-3000000042-synthetic.json": "2273e2e90d239962e7f7d532b324d7961027af56c3a9dfa3259081d6153085d9",
  "replies/reply-3000000059-synthetic.json": "d06758bdb9e785304c7164b3c335f253eea821c8ed8a5ad662b3c969f29022e1",
  "replies/reply-3000000067-synthetic.json": "7edce5d2058168e937ff938bec45639aff5321475d96eaeaa0769f4022c5a02e",
  "replies/reply-3000000075-synthetic.json": "0d37dc6bf86601013de85954326487bcbefb06ef5a39ec369c762d3689487dc9",
  "replies/reply-empty-synthetic.json": "e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804",
  "replies/reply-search-jordan-synthetic.json": "9114f8d22eeba2b6e2598dafeb62dfcc31c25f6a043b238c538400001b4c4c75",
  "taxonomy-classes-synthetic.csv": "48c9ba2d3db2e6c296da2ad93666e9bfa4a1da87003cdfb4ec1a9d688cea7773",
};

const REAL_CHECK_ID = "6695e6a0b6877af2";

const REAL_DEACTIVATION_REF: RecordRef = {
  key: "sources/nppes/deactivation/version=b198fd15ea290e5900009325131d037e845803f2a96cfddd3fb0a864cdda0650/index.json",
  sha256: "5e28b02c733f564b9a759a1675fbcdf6a67db1760c81dc85d2b59b1d6fa36002",
  locator: "row 3",
};
const REAL_API_REF: RecordRef = {
  key: "raw/nppes/api/3769ea69507ec6230f8f6457eab684b4a3ecb630514a47fb8a8d00c530d732b0/e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804.json",
  sha256: "e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804",
  locator: null,
};
const REAL_LISTING_REF: RecordRef = {
  key: "checks/6695e6a0b6877af2/listing.json",
  sha256: "f66b9e6431863008cfbb042254bd3751b27c11c19c4ff81d0f8a5fce8c6dae9f",
  locator: null,
};

const REAL_SOURCE_VERSIONS: CheckResult["source_versions"] = [
  {
    url: "https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000018",
    fetched_at: "2026-11-20T12:00:00Z",
    sha256: "e37d0c9306deca4d4e711795a5fe3d2ec9e9801ad1ecb4baf6d029facb463804",
    bytes: 41,
  },
  {
    url: "file:deactivation-synthetic.zip",
    fetched_at: "2026-11-20T12:00:00Z",
    sha256: "b198fd15ea290e5900009325131d037e845803f2a96cfddd3fb0a864cdda0650",
    bytes: 4512,
  },
];

const REAL_REASONS: readonly Reason[] = [
  {
    signal: "npi_deactivated", kind: "hard", status: "fired", points: 0, source: "nppes-deactivation",
    source_record_ref: [REAL_DEACTIVATION_REF, REAL_API_REF],
    detail: "NPPES returns no record, and the Deactivation File lists this NPI as deactivated on 2025-03-14.",
  },
  {
    signal: "no_such_provider", kind: "hard", status: "clear", points: 0, source: "nppes-deactivation",
    source_record_ref: [REAL_DEACTIVATION_REF],
    detail: "The NPI was issued and later deactivated.",
  },
  {
    signal: "listing_stale", kind: "soft", status: "clear", points: 0, source: "listing",
    source_record_ref: [REAL_LISTING_REF],
    detail: "The listing was updated 50 days before this check.",
  },
];

// What the design's table says each real reference is. Used to check the model itself.
const REAL_TABLE: readonly (readonly [RecordRef, RefOrigin])[] = [
  [REAL_DEACTIVATION_REF, {
    case: "built",
    sourceFile: "deactivation-synthetic.zip",
    sourceSha256: "b198fd15ea290e5900009325131d037e845803f2a96cfddd3fb0a864cdda0650",
  }],
  [REAL_API_REF, { case: "replayFile", file: "replies/reply-empty-synthetic.json" }],
  [REAL_LISTING_REF, { case: "storedListing" }],
];

// ---------------------------------------------------------------------------------------------
// The independent model of the three ordered cases (04:2.13), first match wins, else unnamed.
// Written with plain string tests and loops, not the implementation's approach.

const HEX_LOWER = "0123456789abcdef";
const BUILT_PREFIX = "sources/nppes/deactivation/version=";
const BUILT_SUFFIX = "/index.json";

function isLowerHex64(s: string): boolean {
  if (s.length !== 64) return false;
  for (const ch of s) if (!HEX_LOWER.includes(ch)) return false;
  return true;
}

function modelOrigin(
  ref: { key: string; sha256: string },
  checkId: string,
  sourceVersions: CheckResult["source_versions"],
  replayHashes: ReplayHashes,
): RefOrigin {
  const files = Object.keys(replayHashes);
  // Case 1: a replay set file whose recorded SHA-256 equals the reference's sha256.
  for (const file of files) {
    if (replayHashes[file] === ref.sha256) return { case: "replayFile", file };
  }
  // Case 2: the stored listing of this result.
  if (ref.key === "checks/" + checkId + "/listing.json") return { case: "storedListing" };
  // Case 3: a built file, every condition required.
  if (ref.key.startsWith(BUILT_PREFIX) && ref.key.endsWith(BUILT_SUFFIX)) {
    const segment = ref.key.slice(BUILT_PREFIX.length, ref.key.length - BUILT_SUFFIX.length);
    if (isLowerHex64(segment)) {
      for (const sv of sourceVersions) {
        if (sv.sha256 !== segment || !sv.url.startsWith("file:")) continue;
        const file = sv.url.slice("file:".length);
        if (files.includes(file) && replayHashes[file] === segment) {
          return { case: "built", sourceFile: file, sourceSha256: segment };
        }
      }
    }
  }
  return { case: "unnamed" };
}

// ---------------------------------------------------------------------------------------------
// Generators, from the real shapes: lowercase 64 hex SHA-256 values, 16 hex check ids, replay
// set paths relative to fixtures/check-demo/, `file:` names as unghost.cli.main writes them.

const hexString = (length: number) =>
  fc.string({ unit: fc.constantFrom(...HEX_LOWER), minLength: length, maxLength: length });
const sha = hexString(64);
const upperSha = sha.map((s) => {
  const up = s.toUpperCase();
  return /[A-F]/.test(up) ? up : "A" + up.slice(1);
});
const wrongLengthHex = fc.oneof(hexString(63), hexString(65));

const REAL_NAMES = Object.keys(REAL_REPLAY_HASHES);
const replayName = fc.oneof(
  fc.constantFrom(...REAL_NAMES),
  fc.stringMatching(/^replies\/reply-[0-9]{10}-synthetic\.json$/),
  fc.stringMatching(/^[a-z][a-z0-9-]{0,12}-synthetic\.(zip|csv|json)$/),
);
// Names that look like replay set files but must not count as in the set when absent.
const lookalikeName = fc.oneof(
  fc.constantFrom(
    "toString", "constructor", "__proto__", "hasOwnProperty", "",
    "deactivation-synthetic.ZIP", "./deactivation-synthetic.zip", "fixtures/check-demo/deactivation-synthetic.zip",
    "/replay/deactivation-synthetic.zip", "deactivation-synthetic.zip ", "replies/../deactivation-synthetic.zip",
  ),
  replayName,
);

// A replay set: unique names and distinct hashes, as the build writes replay-hashes.json for
// content-addressed files (the real set has 10 distinct hashes).
const replaySet = fc
  .uniqueArray(fc.tuple(replayName, sha), { selector: ([name]) => name, minLength: 0, maxLength: 10 })
  .map((pairs) => {
    const seen = new Set<string>();
    const kept = pairs.filter(([, h]) => (seen.has(h) ? false : (seen.add(h), true)));
    return Object.fromEntries(kept) as ReplayHashes;
  });

const checkIdArb = fc.oneof(hexString(16), fc.constant(REAL_CHECK_ID), fc.stringMatching(/^0[0-9]{15}$/));

const fetchedAt = fc
  .date({ min: new Date("2020-01-01T00:00:00Z"), max: new Date("2030-12-31T23:59:59Z"), noInvalidDate: true })
  .map((d) => d.toISOString().replace(/\.\d{3}Z$/, "Z"));

const freeText = fc.string({ unit: "grapheme", maxLength: 80 });

interface World {
  readonly replayHashes: ReplayHashes;
  readonly checkId: string;
  readonly sourceVersions: CheckResult["source_versions"];
  readonly ref: RecordRef;
  readonly otherReasons: readonly Reason[];
  readonly details: readonly string[];
  readonly editedDetails: readonly string[];
  readonly editedLocator: string | null;
}

function worldArb(): fc.Arbitrary<World> {
  return fc.tuple(replaySet, checkIdArb).chain(([replayHashes, checkId]) => {
    const names = Object.keys(replayHashes);
    const hashes = Object.values(replayHashes);
    const inSet = names.length > 0 ? fc.constantFrom(...names) : fc.constant("deactivation-synthetic.zip");
    const notInSet = lookalikeName.filter((n) => !Object.prototype.hasOwnProperty.call(replayHashes, n));
    const recordedSha = hashes.length > 0 ? fc.constantFrom(...hashes) : sha;
    const shaPool = fc.oneof(recordedSha, sha);

    // A matching entry: a file: name of the replay set with that file's recorded hash.
    const matchingEntry = fc.record({
      url: inSet.map((n) => `file:${n}`),
      fetched_at: fetchedAt,
      sha256: fc.constant(""),
      bytes: fc.nat({ max: 50_000_000 }),
    }).map((sv) => ({ ...sv, sha256: replayHashes[sv.url.slice(5)] ?? "" }));
    const otherEntry = fc.record({
      url: fc.oneof(
        // A file: name of the replay set (its sha256 is set below, recorded or different).
        inSet.map((n) => `file:${n}`),
        // A url that is not a file: name of the replay set.
        fc.constantFrom(
          "https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000018",
          "https://download.cms.gov/nppes/NPPES_Deactivated_NPI_Report.zip",
        ),
        inSet.map((n) => `File:${n}`),
        inSet.map((n) => `file://${n}`),
        inSet,
        // A file: name not in the replay set.
        notInSet.map((n) => `file:${n}`),
      ),
      fetched_at: fetchedAt,
      sha256: fc.oneof(recordedSha, sha, upperSha),
      bytes: fc.nat({ max: 50_000_000 }),
    }).chain((sv) => {
      // For a file: name in the set, often give it the recorded hash (a matching entry), and
      // otherwise a different hash (the recorded hash then differs from the entry and segment).
      if (!sv.url.startsWith("file:")) return fc.constant(sv);
      const file = sv.url.slice(5);
      const recorded = Object.prototype.hasOwnProperty.call(replayHashes, file) ? replayHashes[file] : undefined;
      if (recorded === undefined) return fc.constant(sv);
      return fc.oneof(fc.constant({ ...sv, sha256: recorded }), fc.constant(sv));
    });
    const sourceVersion = names.length > 0
      ? fc.oneof({ arbitrary: matchingEntry, weight: 2 }, { arbitrary: otherEntry, weight: 3 })
      : otherEntry;

    return fc.array(sourceVersion, { maxLength: 4 }).chain((sourceVersions) => {
      const svShas = sourceVersions.map((sv) => sv.sha256);
      const segment = fc.oneof(
        { arbitrary: svShas.length > 0 ? fc.constantFrom(...svShas) : shaPool, weight: 3 },
        shaPool,
        upperSha,
        wrongLengthHex,
      );
      const otherCheckId = fc.oneof(hexString(16), checkIdArb, fc.constant(checkId.toUpperCase()), fc.constant(checkId + "0"))
        .filter((c) => c !== checkId);
      const key = fc.oneof(
        fc.constant(`checks/${checkId}/listing.json`),
        otherCheckId.map((c) => `checks/${c}/listing.json`),
        { arbitrary: segment.map((s) => `${BUILT_PREFIX}${s}${BUILT_SUFFIX}`), weight: 4 },
        segment.map((s) => `${BUILT_PREFIX}${s}${BUILT_SUFFIX}.bak`),
        segment.map((s) => `/${BUILT_PREFIX}${s}${BUILT_SUFFIX}`),
        segment.map((s) => `sources/nppes/deactivation/version=${s}/rows.json`),
        fc.tuple(sha, shaPool).map(([a, b]) => `raw/nppes/api/${a}/${b}.json`),
        freeText,
      );
      const refSha = fc.oneof(recordedSha, recordedSha.map((h) => h.toUpperCase()), sha, upperSha, wrongLengthHex);
      const locator = fc.option(fc.oneof(fc.constantFrom("row 3", "row 1"), freeText), { nil: null });
      // detail sentences that name replay set files, to tempt a parser of detail text.
      const detail = fc.oneof(
        freeText,
        fc.tuple(inSet, recordedSha).map(([n, h]) => `The record in ${n} with SHA-256 ${h} shows this NPI as deactivated.`),
        inSet.map((n) => `built in your browser from ${n}`),
        notInSet.map((n) => `This came from ${n}.`),
        fc.constant("NPPES returns no record, and the Deactivation File lists this NPI as deactivated on 2025-03-14."),
      );
      const otherRef = fc.record({ key, sha256: refSha, locator });
      const otherReason = fc.record({
        signal: fc.constantFrom("npi_deactivated", "no_such_provider", "specialty_mismatch", "listing_stale"),
        kind: fc.constantFrom("hard" as const, "soft" as const),
        status: fc.constantFrom("fired" as const, "clear" as const, "not_checked" as const, "not_applicable" as const),
        points: fc.integer({ min: 0, max: 100 }),
        source: fc.constantFrom("nppes-api" as const, "nppes-deactivation" as const, "nucc-taxonomy" as const, "listing" as const),
        source_record_ref: fc.array(otherRef, { maxLength: 3 }),
        detail,
      });
      return fc.record({
        replayHashes: fc.constant(replayHashes),
        checkId: fc.constant(checkId),
        sourceVersions: fc.constant(sourceVersions),
        ref: otherRef,
        otherReasons: fc.array(otherReason, { maxLength: 3 }),
        details: fc.array(detail, { minLength: 4, maxLength: 4 }),
        editedDetails: fc.array(detail, { minLength: 4, maxLength: 4 }),
        editedLocator: locator,
      });
    });
  });
}

// ---------------------------------------------------------------------------------------------
// Building the result the function receives. The reference sits in the first reason; the other
// reasons carry their own references. Fields the function must not read are filled from the
// real shape.

function buildResult(w: World, details: readonly string[], locator: string | null | undefined): {
  ref: RecordRef;
  result: CheckResult;
} {
  const ref: RecordRef = locator === undefined ? w.ref : { ...w.ref, locator };
  const withLocator = (r: RecordRef): RecordRef => (locator === undefined ? r : { ...r, locator });
  const first: Reason = {
    signal: "npi_deactivated", kind: "hard", status: "fired", points: 90, source: "nppes-deactivation",
    source_record_ref: [ref], detail: details[0] ?? "",
  };
  const reasons: Reason[] = [first, ...w.otherReasons.map((r, i) => ({
    ...r,
    source_record_ref: r.source_record_ref.map(withLocator),
    detail: details[(i + 1) % details.length] ?? r.detail,
  }))];
  const result: CheckResult = {
    check_id: w.checkId,
    checked_at: "2026-11-20T12:00:00Z",
    listing: { npi: "3000000018", name: "Synthetic Provider" },
    npi: "3000000018",
    npi_source: "listed",
    resolution: null,
    score: 90,
    label: "GHOST",
    reasons,
    source_versions: w.sourceVersions,
    versions: { scorer: "1" },
    notes: [],
  };
  return { ref, result };
}

// The three real references as fixed examples, each with the real result and replay set.
function realExample(ref: RecordRef, editedDetail: string, editedLocator: string | null): [World] {
  // buildResult gives the first reason details[0] and other reason i details[i + 1], so the
  // real reasons keep their real detail sentences.
  const real = REAL_REASONS.map((r) => r.detail);
  return [{
    replayHashes: REAL_REPLAY_HASHES,
    checkId: REAL_CHECK_ID,
    sourceVersions: REAL_SOURCE_VERSIONS,
    ref,
    otherReasons: REAL_REASONS,
    details: [real[0] ?? "", ...real],
    editedDetails: [editedDetail, editedDetail, editedDetail, editedDetail],
    editedLocator,
  }];
}

const EXAMPLES: [World][] = [
  realExample(REAL_DEACTIVATION_REF, "The record in replies/reply-empty-synthetic.json shows nothing.", "row 4"),
  realExample(REAL_API_REF, "built in your browser from deactivation-synthetic.zip", "row 3"),
  realExample(REAL_LISTING_REF, "This came from deactivation-synthetic.zip.", "row 1"),
];

test(`P4.13 | Validates: 04:2.13, 04:2.14 | The origin of a hash comes from the structured result only (${profile} profile, ${fcParams.numRuns} runs)`, () => {
  // The embedded replay hashes are the committed fixture files' SHA-256 values.
  const fixtures = fileURLToPath(new URL("../../fixtures/check-demo/", import.meta.url));
  for (const [file, hash] of Object.entries(REAL_REPLAY_HASHES)) {
    expect(createHash("sha256").update(readFileSync(fixtures + file)).digest("hex"), file).toBe(hash);
  }
  // The model gives the design's table answer for each real reference.
  for (const [ref, origin] of REAL_TABLE) {
    expect(modelOrigin(ref, REAL_CHECK_ID, REAL_SOURCE_VERSIONS, REAL_REPLAY_HASHES)).toStrictEqual(origin);
  }

  fc.assert(
    fc.property(worldArb(), (w) => {
      const { ref, result } = buildResult(w, w.details, undefined);
      const expected = modelOrigin(ref, result.check_id, result.source_versions, w.replayHashes);
      const actual = classifyRef(ref, result, w.replayHashes);
      expect(actual).toStrictEqual(expected);
      // A change to any detail or locator never changes the answer.
      const edited = buildResult(w, w.editedDetails, w.editedLocator);
      expect(classifyRef(edited.ref, edited.result, w.replayHashes)).toStrictEqual(actual);
    }),
    { ...fcParams, examples: EXAMPLES },
  );
});
