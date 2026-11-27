// Where an evidence hash comes from (spec 04, design "Where an evidence hash comes from").
// A pure function of the reference's key and sha256, the result's check_id and source_versions,
// and replay-hashes.json. It reads no detail, no locator and no file (04:2.13, 04:2.14).
import type { CheckResult, RecordRef } from "../engine/protocol.js";

// Path relative to fixtures/check-demo/ (for example "replies/reply-empty-synthetic.json") to SHA-256.
export type ReplayHashes = Readonly<Record<string, string>>;

export type RefOrigin =
  | { readonly case: "replayFile"; readonly file: string }
  | { readonly case: "storedListing" }
  | { readonly case: "built"; readonly sourceFile: string; readonly sourceSha256: string }
  | { readonly case: "unnamed" };

const BUILT_KEY = /^sources\/nppes\/deactivation\/version=([0-9a-f]{64})\/index\.json$/;
const FILE_SCHEME = "file:";

// Own properties only: names such as "toString" or "__proto__" are in the set only when the
// build wrote them into replay-hashes.json.
function recordedHash(replayHashes: ReplayHashes, file: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(replayHashes, file) ? replayHashes[file] : undefined;
}

export function classifyRef(ref: RecordRef, result: CheckResult, replayHashes: ReplayHashes): RefOrigin {
  // Case 1: a replay set file whose recorded SHA-256 equals the reference's sha256.
  for (const file of Object.keys(replayHashes)) {
    if (recordedHash(replayHashes, file) === ref.sha256) return { case: "replayFile", file };
  }

  // Case 2: the stored listing of this result.
  if (ref.key === `checks/${result.check_id}/listing.json`) return { case: "storedListing" };

  // Case 3: a file built in the browser from a replay set file. Every condition is required:
  // the version= segment, a source_versions entry with that sha256 and a file: url, and the
  // replay set's recorded hash of that file equal to the segment.
  const match = BUILT_KEY.exec(ref.key);
  const segment = match?.[1];
  if (segment !== undefined) {
    for (const sv of result.source_versions) {
      if (sv.sha256 !== segment || !sv.url.startsWith(FILE_SCHEME)) continue;
      const file = sv.url.slice(FILE_SCHEME.length);
      if (recordedHash(replayHashes, file) === segment) {
        return { case: "built", sourceFile: file, sourceSha256: segment };
      }
    }
  }

  return { case: "unnamed" };
}
