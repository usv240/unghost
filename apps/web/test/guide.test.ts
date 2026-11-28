// Example tests of spec 04 task 5.1: the Ghost_Guide lines of src/ui/guide.ts against
// content/haunted-directory/guide.json (04:7.5) and the no-joke word list check (04:7.4).
// The words come from the content files; the guide words are read through readGuideWords, which
// fails naming guide.json until task 5.2 adds it. The meaning of each line against 04:7.5 is
// reviewed by a person when guide.json changes; these tests check that the page shows exactly
// the content lines, with the placeholders filled and the passed-in sentences in place.
// Validates: 04:7.4, 04:7.5.
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, test } from "vitest";
import { readForbiddenWords, ownWords } from "../../../properties/04-haunted-directory/report-words.ts";
import { GUIDE_FIELDS, readGuideWords } from "../../../properties/04-haunted-directory/guide-words.ts";
import { guideFor, type GuideLines, type GuideSituation } from "../src/ui/guide.ts";
import { fill, type GuideWords, type SiteContent } from "../src/ui/content.ts";
// A plain ES module of the build, with no type declarations (tsconfig covers src/ only).
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

// Topics a joke must not touch beyond the people of forbidden-words.json (04:7.4).
const JOKE_TOPICS = ["health", "healthy", "illness", "sick", "insurance", "insurer", "insurers", "insured", "premium", "premiums"];

let site: SiteContent;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
});

// guideFor first, so the stub fails with NotImplemented before guide.json is read.
function lines(situation: GuideSituation): { got: GuideLines; gw: GuideWords } {
  const got = guideFor(situation, readGuideWordsUnchecked());
  return { got, gw: readGuideWords(repoRoot) };
}
// The file as it is, or an empty object while it is missing, so the stub is reached first.
function readGuideWordsUnchecked(): GuideWords {
  try {
    return readGuideWords(repoRoot);
  } catch {
    return {} as GuideWords;
  }
}
const shown = (l: GuideLines): string => l.plain.join(" ");

describe("each state's two lines equal guide.json (04:7.5)", () => {
  const contentOnly = ["engineLoading", "notChecked", "checking", "ghost", "likelyGhost", "recordsMatch", "unknownCandidates"] as const;
  for (const state of contentOnly) {
    test(`${state}: the playful line and the plain line from content`, () => {
      const { got, gw } = lines({ state });
      expect(got.playful).toBe(gw[state].playful);
      expect(shown(got)).toBe(gw[state].plain);
    });
  }

  test("a GHOST card with a tombstone shows the GHOST lines", () => {
    const { got, gw } = lines({ state: "ghostTombstone" });
    expect(got.playful).toBe(gw.ghost.playful);
    expect(shown(got)).toBe(gw.ghost.plain);
  });

  test("checks queued: {loaded} and {total} filled, then the next step", () => {
    const { got, gw } = lines({ state: "checksQueued", loaded: "3.7", total: "7.4" });
    expect(gw.checksQueued.plain).toContain("{loaded}");
    expect(gw.checksQueued.plain).toContain("{total}");
    expect(got.playful).toBe(gw.checksQueued.playful);
    expect(shown(got)).toBe(`${fill(gw.checksQueued.plain, { loaded: "3.7", total: "7.4" })} ${gw.checksQueued.next}`);
    expect(got.plain[got.next]).toBe(gw.checksQueued.next);
  });

  test("invalid paste: the plain line, then the location of 04:6.3", () => {
    const location = fill(site.paste.invalidJson, { line: "1", column: "2" });
    const { got, gw } = lines({ state: "invalidPaste", location });
    expect(got.playful).toBe(gw.invalidPaste.playful);
    expect(shown(got)).toBe(`${gw.invalidPaste.plain} ${location}`);
  });

  const unrecorded: [string, () => string][] = [
    ["a pick with no recorded lookup (04:5.4)", () => fill(site.candidates.notRecorded, { npi: "3000000067" })],
    ["a pasted NPI with no recorded reply (04:6.5)", () => fill(site.paste.npiNotRecorded, { npi: "3000000091" })],
    ["a pasted name with no recorded search (04:6.6)", () => site.paste.nameNotRecorded],
  ];
  for (const [name, sentence] of unrecorded) {
    test(`UNKNOWN for an unrecorded request, ${name}: the sentence, then the next step`, () => {
      const s = sentence();
      const { got, gw } = lines({ state: "unknownUnrecorded", sentence: s });
      expect(got.playful).toBe(gw.unknownUnrecorded.playful);
      expect(shown(got)).toBe(`${s} ${gw.unknownUnrecorded.next}`);
      expect(got.plain[got.next]).toBe(gw.unknownUnrecorded.next);
    });
  }

  test("paste refused: the sentence of 04:6.10, then the next step", () => {
    const { got, gw } = lines({ state: "pasteRefused", sentence: site.paste.npiRefused });
    expect(got.playful).toBe(gw.pasteRefused.playful);
    expect(shown(got)).toBe(`${site.paste.npiRefused} ${gw.pasteRefused.next}`);
    expect(got.plain[got.next]).toBe(gw.pasteRefused.next);
  });

  test("engine failed: the lines of 04:8.6 in order, then the next step", () => {
    const s = site.states;
    const message = [s.status.engineFailed, fill(s.failedStep, { step: s.steps.loadPyodide }), fill(s.failedFile, { file: "pyodide/pyodide.asm.wasm" }), s.stillDemo];
    const { got, gw } = lines({ state: "engineFailed", message });
    expect(got.playful).toBe(gw.engineFailed.playful);
    expect(shown(got)).toBe(`${message.join(" ")} ${gw.engineFailed.next}`);
    expect(got.plain[got.next]).toBe(gw.engineFailed.next);
  });
});

describe("no joke about a person, health or insurance (04:7.4)", () => {
  test("no playful line names a clinician, provider, patient, health or insurance, and no guide line names a clinical role", () => {
    // The guide first, so the stub fails with NotImplemented before guide.json is read.
    guideFor({ state: "notChecked" }, readGuideWordsUnchecked());
    const gw = readGuideWords(repoRoot);
    const fw = readForbiddenWords(repoRoot);
    for (const [state, fields] of Object.entries(GUIDE_FIELDS)) {
      const e = gw[state as keyof GuideWords] as unknown as Record<string, string>;
      const playful = e.playful ?? "";
      expect(ownWords(playful, [...fw.clinicalRoles, ...fw.personNouns, ...JOKE_TOPICS], []), `${state}.playful`).toEqual([]);
      for (const field of fields) expect(ownWords(e[field] ?? "", fw.clinicalRoles, []), `${state}.${field}`).toEqual([]);
    }
  });
});
