// The Ghost_Guide (spec 04, design "Ghost guide", 04:7.1 to 04:7.5). Stub of task 5.1; task 5.2
// implements it. Every line comes from content/haunted-directory/guide.json (GuideWords) or is a
// sentence the page already shows, passed in by the caller; this file holds no visitor-facing text.
//
// Contract, fixed by properties/04-haunted-directory/guide.test.ts (P4.10) and
// apps/web/test/guide.test.ts:
//   - guideFor returns at most one playful line and one plain line. `plain` holds the plain line's
//     parts in order; the plain line as shown is plain.join(" "). `next` is the index in `plain`
//     of the one next step, which is exactly one sentence (04:7.1).
//   - The plain line for each situation, joined:
//       content-only states: fill(words[state].plain)
//       checksQueued:        fill(plain, { loaded, total }), then next
//       invalidPaste:        plain, then the location sentence of 04:6.3
//       unknownUnrecorded:   the sentence of 04:5.4, 04:6.5 or 04:6.6, then next
//       pasteRefused:        the sentence of 04:6.10, then next
//       engineFailed:        the lines of 04:8.6 in order, then next
//     ghostTombstone uses the ghost entry. Where an entry has `next`, plain[next] is that entry.
//   - Error and empty states (notChecked, invalidPaste, pasteRefused, engineFailed) always have a
//     playful line (04:7.2); a playful line never comes without the plain line (04:7.3).
//   - renderGuide returns one element `[data-guide]` holding `[data-guide-line="playful"]` (only
//     when there is a playful line) and `[data-guide-line="plain"]`, neither hidden; the plain line
//     holds exactly one `[data-guide-next]`, whose text is plain[next]. Text is set with
//     textContent only.
import type { GuideWords } from "./content.js";

export type GuideSituation =
  | { readonly state: "engineLoading" }
  | { readonly state: "notChecked" }
  | { readonly state: "checksQueued"; readonly loaded: string; readonly total: string } // MB, one decimal
  | { readonly state: "checking" }
  | { readonly state: "ghost" }
  | { readonly state: "ghostTombstone" }
  | { readonly state: "likelyGhost" }
  | { readonly state: "recordsMatch" }
  | { readonly state: "unknownCandidates" }
  | { readonly state: "unknownUnrecorded"; readonly sentence: string } // 04:5.4, 04:6.5 or 04:6.6, filled
  | { readonly state: "invalidPaste"; readonly location: string }      // the 04:6.3 sentence, filled
  | { readonly state: "pasteRefused"; readonly sentence: string }      // 04:6.10
  | { readonly state: "engineFailed"; readonly message: readonly string[] }; // 04:8.6, as visibleStatus gives it

export type GuideStateName = GuideSituation["state"];

export interface GuideLines {
  readonly playful: string | null;
  readonly plain: readonly string[];
  readonly next: number;
}

export function guideFor(situation: GuideSituation, words: GuideWords): GuideLines {
  void situation;
  void words;
  throw new Error("NotImplemented");
}

export function renderGuide(lines: GuideLines, doc: Document): HTMLElement {
  void lines;
  void doc;
  throw new Error("NotImplemented");
}
