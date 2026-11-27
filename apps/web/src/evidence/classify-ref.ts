// Where an evidence hash comes from (spec 04, design "Where an evidence hash comes from").
// A pure function of the reference's key and sha256, the result's check_id and source_versions,
// and replay-hashes.json. It reads no detail, no locator and no file (04:2.13, 04:2.14).
// Stub for the red phase of task 2.7; task 2.8 implements it.
import type { CheckResult, RecordRef } from "../engine/protocol.js";

// Path relative to fixtures/check-demo/ (for example "replies/reply-empty-synthetic.json") to SHA-256.
export type ReplayHashes = Readonly<Record<string, string>>;

export type RefOrigin =
  | { readonly case: "replayFile"; readonly file: string }
  | { readonly case: "storedListing" }
  | { readonly case: "built"; readonly sourceFile: string; readonly sourceSha256: string }
  | { readonly case: "unnamed" };

export function classifyRef(ref: RecordRef, result: CheckResult, replayHashes: ReplayHashes): RefOrigin {
  void ref;
  void result;
  void replayHashes;
  throw new Error("NotImplemented");
}
