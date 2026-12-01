// The Ghost_Guide (spec 04, design "Ghost guide", 04:7.1 to 04:7.5). Task 5.1 wrote the contract
// and the tests; task 5.2 implements it. Every line comes from content/haunted-directory/guide.json
// (GuideWords) or is a sentence the page already shows, passed in by the caller; this file holds
// no visitor-facing text.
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
//
// Where a content plain line holds more than one sentence, it is split at each sentence end (a
// full stop or question mark and one space), so the join gives the line back exactly, and its
// last sentence is the next step. Empty parts passed in by the caller are dropped.
import { fill, type GuideWords } from "./content.js";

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

// A content line split into its sentences; join(" ") gives it back.
function sentences(line: string): string[] {
  return line.split(/(?<=[.?]) /);
}

const present = (parts: readonly string[]): string[] => parts.filter((p) => p !== "");

// The plain line is `before`, then the next step, then `after`.
function withNext(playful: string, before: readonly string[], next: string, after: readonly string[] = []): GuideLines {
  const head = present(before);
  return { playful, plain: [...head, next, ...present(after)], next: head.length };
}

// A content-only plain line: its last sentence is the next step.
function fromContent(entry: { readonly playful: string; readonly plain: string }, after: readonly string[] = []): GuideLines {
  const parts = sentences(entry.plain);
  const next = parts.pop() ?? entry.plain;
  return withNext(entry.playful, parts, next, after);
}

export function guideFor(situation: GuideSituation, words: GuideWords): GuideLines {
  switch (situation.state) {
    case "engineLoading":
    case "notChecked":
    case "checking":
    case "ghost":
    case "likelyGhost":
    case "recordsMatch":
    case "unknownCandidates":
      return fromContent(words[situation.state]);
    case "ghostTombstone":
      return fromContent(words.ghost);
    case "checksQueued": {
      const entry = words.checksQueued;
      return withNext(entry.playful, [fill(entry.plain, { loaded: situation.loaded, total: situation.total })], entry.next);
    }
    case "invalidPaste":
      return fromContent(words.invalidPaste, [situation.location]);
    case "unknownUnrecorded":
      return withNext(words.unknownUnrecorded.playful, [situation.sentence], words.unknownUnrecorded.next);
    case "pasteRefused":
      return withNext(words.pasteRefused.playful, [situation.sentence], words.pasteRefused.next);
    case "engineFailed":
      return withNext(words.engineFailed.playful, situation.message, words.engineFailed.next);
  }
}

// The small ghost mark beside the guide's words (design revision 9), decorative.
const SVG_NS = "http://www.w3.org/2000/svg";
const MARK_PATH = "M4 46V20a16 16 0 0 1 32 0v26l-5-4-5 4-5-4-5 4-5-4-5 4zM14 18h4v6h-4zM22 18h4v6h-4z";

export function renderGuide(lines: GuideLines, doc: Document): HTMLElement {
  const root = doc.createElement("div");
  root.className = "guide";
  root.setAttribute("data-guide", "");
  const mark = doc.createElementNS(SVG_NS, "svg");
  mark.setAttribute("class", "guide-mark");
  mark.setAttribute("viewBox", "0 0 40 48");
  mark.setAttribute("aria-hidden", "true");
  mark.setAttribute("focusable", "false");
  const path = doc.createElementNS(SVG_NS, "path");
  path.setAttribute("d", MARK_PATH);
  path.setAttribute("fill-rule", "evenodd");
  mark.append(path);
  root.append(mark);
  if (lines.playful !== null) {
    const playful = doc.createElement("p");
    playful.className = "guide-playful";
    playful.setAttribute("data-guide-line", "playful");
    playful.textContent = lines.playful;
    root.append(playful);
  }
  const plain = doc.createElement("p");
  plain.className = "guide-plain";
  plain.setAttribute("data-guide-line", "plain");
  lines.plain.forEach((part, i) => {
    if (i > 0) plain.append(doc.createTextNode(" "));
    if (i === lines.next) {
      const next = doc.createElement("span");
      next.className = "guide-next";
      next.setAttribute("data-guide-next", "");
      next.textContent = part;
      plain.append(next);
    } else {
      plain.append(doc.createTextNode(part));
    }
  });
  root.append(plain);
  return root;
}
