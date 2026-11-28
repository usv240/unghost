// Shared by the ghost guide property test (guide.test.ts, P4.10) and the guide examples
// (apps/web/test/guide.test.ts), spec 04 task 5.1. Reads content/haunted-directory/guide.json,
// which task 5.2 adds, and fails naming the file and the entry until it holds every entry.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { GuideWords } from "../../apps/web/src/ui/content.ts";

export const GUIDE_FILE = join("content", "haunted-directory", "guide.json");

// The fields each entry must hold, from the GuideWords type of src/ui/content.ts.
export const GUIDE_FIELDS: Readonly<Record<keyof GuideWords, readonly ("playful" | "plain" | "next")[]>> = {
  engineLoading: ["playful", "plain"],
  notChecked: ["playful", "plain"],
  checksQueued: ["playful", "plain", "next"],
  checking: ["playful", "plain"],
  ghost: ["playful", "plain"],
  likelyGhost: ["playful", "plain"],
  recordsMatch: ["playful", "plain"],
  unknownCandidates: ["playful", "plain"],
  unknownUnrecorded: ["playful", "next"],
  invalidPaste: ["playful", "plain"],
  pasteRefused: ["playful", "next"],
  engineFailed: ["playful", "next"],
};

export function readGuideWords(repoRoot: string): GuideWords {
  let text: string;
  try {
    text = readFileSync(join(repoRoot, GUIDE_FILE), "utf8");
  } catch {
    throw new Error(`${GUIDE_FILE} is missing (task 5.2 adds it)`);
  }
  const data = JSON.parse(text) as Record<string, Record<string, unknown> | undefined>;
  for (const [state, fields] of Object.entries(GUIDE_FIELDS)) {
    for (const field of fields) {
      const value = data[state]?.[field];
      if (typeof value !== "string" || value.trim() === "") throw new Error(`${GUIDE_FILE}: "${state}.${field}" must be a non-empty string`);
    }
  }
  return data as unknown as GuideWords;
}

// Exactly one sentence: non-empty, ends with a full stop or question mark, and has no sentence
// end inside it (a full stop or question mark followed by a space).
export function isOneSentence(s: string): boolean {
  const t = s.trim();
  return t !== "" && t === s && /[.?]$/.test(t) && !/[.?]\s/.test(t);
}
