// Test helper of the copy-source test (e2e/copy-source.spec.ts, 04:7.11; spec 04 task 5.1).
// Stub: written when the test is made to pass.
//
// Contract:
//   - loadContentIndex reads every file under content/ (every string value of a JSON file at any
//     depth, every paragraph of a Markdown file), except
//     content/haunted-directory/forbidden-words.json, which is never shown on the page. A string with {name} placeholders is kept as a template.
//   - textSource tells where one visitor text came from, after whitespace is collapsed and trimmed:
//       "content" when it equals a content entry, with each placeholder filled by a value of the
//         sources (or a number), or equals a literal part of a template between placeholders, so
//         that a sentence split across elements around a filled value still counts;
//       "result" when it equals a value of a tapped result (every string at any depth, the
//         listing as shown included, numbers as text, and the UI date form of an ISO date), or the
//         exit code or error class of 04:8.7;
//       "build" when it equals a value of build-info.json, build-evidence.json or
//         replay-hashes.json (keys of replay-hashes.json included, being file names);
//       null otherwise.
export type TextOrigin = "content" | "result" | "build";

export interface ContentIndex {
  readonly files: readonly string[]; // paths relative to the repository root
}

export interface TextSources {
  readonly results: readonly unknown[];          // the result messages tapped from the worker
  readonly checkErrors: readonly { exitCode: number | null; errorClass: string | null }[];
  readonly buildFiles: readonly unknown[];       // build-info.json, build-evidence.json, replay-hashes.json as served
}

export function loadContentIndex(repoRoot: string): ContentIndex {
  void repoRoot;
  throw new Error("NotImplemented");
}

export function textSource(text: string, index: ContentIndex, sources: TextSources): TextOrigin | null {
  void text;
  void index;
  void sources;
  throw new Error("NotImplemented");
}
