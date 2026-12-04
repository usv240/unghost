// The first screen and the stitched strip in the built page (spec 04 task 5.4).
// Validates: 04:9.1 to 04:9.9, 04:11.1 to 04:11.4. Reads apps/web/dist/index.html (with the
// sections of dist/later.html in place, task 16.12) and
// dist/build-info.json, so run `npm run build` first.
// Words come from content/haunted-directory/first-screen.json, stitched.json, page.json and
// content/glossary.json through e2e/support/first-screen-words.ts, which fails naming the file.
// Quoted words of the criteria are read from requirements.md, the study URL from
// docs/sources/senate-finance-2023-secret-shopper.md.
//
// DOM contract for the implementing step, fixed here. Both sections are in dist/index.html as
// built, not drawn by main.js:
//   - section[data-section="first-screen"] holds the only h1, [data-field="statement"] (the
//     statement sentences joined by one space), [data-field="synthetic"], two [data-number]
//     elements each with [data-field="number-value"] and [data-field="number-meaning"], then
//     [data-field="citation"] and a[data-field="citation-link"], and the one
//     button[data-action="check-directory"];
//   - each InfoDot is a button[data-infodot="<glossary id>"] with aria-describedby naming its
//     [role="tooltip"] element, placed right after the first appearance of the glossary term;
//   - section[data-section="stitched"] holds an h2 and li[data-stitched-item="<id>"]
//     [data-stitched-kind="real|synthetic"] in the order of 04:11.1; the pyodide item holds
//     [data-field="pyodide-version"] and [data-field="unghost-commit"]; [data-field="nucc"].
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  INDEX_FILE,
  INFODOT_IDS,
  SENATE_SOURCE_FILE,
  STITCHED_ITEMS,
  buildInfo,
  citationQuote,
  collapse,
  escapeRegExp,
  fill,
  firstScreenWords,
  glossaryEntry,
  isOneSentence,
  openingLineQuote,
  readText,
  repoRoot,
  senateSourceUrl,
  stitchedHeadingQuote,
  stitchedWords,
  worldNumberQuotes,
} from "../e2e/support/first-screen-words.ts";
import { builtPage, readDist } from "../e2e/support/built-page.ts";

const LEGAL_FILE = ".kiro/steering/legal.md";
const NPPES_SOURCE_FILE = "docs/sources/nppes-verified.md";

// 04:9.7: the world numbers content/ may hold, each with the record that sources it. `evidence`
// is text the test finds in that record; `legalRow` names the legal.md row, which must be
// marked verified.
const WORLD_NUMBERS: { phrases: string[]; source: string; evidence: string[]; legalRow?: string }[] = [
  { phrases: ["18 percent"], source: SENATE_SOURCE_FILE, evidence: ["18%"] },
  { phrases: ["33 percent"], source: SENATE_SOURCE_FILE, evidence: ["33%"] },
  { phrases: ["12 Medicare Advantage plans"], source: SENATE_SOURCE_FILE, evidence: ["12 Medicare Advantage insurance plans"] },
  { phrases: ["6 states"], source: SENATE_SOURCE_FILE, evidence: ["12 plans in 6 states"] },
  { phrases: ["120 calls"], source: SENATE_SOURCE_FILE, evidence: ["120 calls"] },
  { phrases: ["May 3, 2023"], source: SENATE_SOURCE_FILE, evidence: ["May 3, 2023"] },
  { phrases: ["S.Hrg. 118-574"], source: SENATE_SOURCE_FILE, evidence: ["S.Hrg. 118-574"] },
  // Spec 09 (09:2.1, 09:2.3): the lead figure, the scale figure and the 2026 plan year.
  { phrases: ["More than 8 in 10"], source: SENATE_SOURCE_FILE, evidence: ["More than 80% of the listed, in-network, mental health providers"] },
  { phrases: ["23.1 million"], source: "docs/sources/cms-2026-open-enrollment.md", evidence: ["23.1 million consumers selected"] },
  { phrases: ["for 2026", "Mar 27, 2026"], source: "docs/sources/cms-2026-open-enrollment.md", evidence: ["2026 Open Enrollment Period", "Mar 27, 2026"] },
  { phrases: ["10 digits", "10-digit"], source: NPPES_SOURCE_FILE, evidence: ["exactly 10 digits"] },
  { phrases: ["42 U.S.C. 300gg-115(a)(2)(A)"], source: LEGAL_FILE, evidence: ["42 U.S.C. 300gg-115(a)(2)(A)"], legalRow: "42 U.S.C. 300gg-115(a)(2)(A)" },
  { phrases: ["90 days"], source: LEGAL_FILE, evidence: ["90 days"], legalRow: "42 U.S.C. 300gg-115(a)(2)(A)" },
];

// Numbers in content/ that are not world numbers: rules of this page or of the checker. Each
// names the file that defines it and the text found there.
const NOT_WORLD_NUMBERS: { phrases: string[]; why: string; source: string; evidence: string[] }[] = [
  // Spec 09 revision 3 (09:8.1): the field study's own measurement in the lead block.
  { phrases: ["54 of 300", "Dec 4, 2026"], why: "this project's field study (spec 09)", source: "docs/field-study.md", evidence: ["54 GHOST", "300 behavioral health listings", "Run on Dec 4, 2026"] },
  { phrases: ["3 years"], why: "the checker's rule for an old registry record (02:7.6)", source: ".kiro/specs/02-ghost-check/requirements.md", evidence: ["more than 3 years before the check time"] },
  { phrases: ["60 seconds"], why: "the page's engine load timeout", source: ".kiro/specs/04-haunted-directory/design.md", evidence: ["60 seconds (60,000 ms)"] },
  { phrases: ["starts with 3"], why: "the synthetic NPI rule", source: ".kiro/steering/testing.md", evidence: ["NPIs starting with 3"] },
  { phrases: ["2.1"], why: "the version name of the registry API", source: NPPES_SOURCE_FILE, evidence: ["API v2.1"] },
  { phrases: ["SHA-256"], why: "the name of the hash algorithm", source: ".kiro/steering/data-rules.md", evidence: ["SHA-256"] },
  { phrases: ["0 to 100"], why: "the range of the Ghost Score (task 15.2, its Info_Button)", source: ".kiro/specs/02-ghost-check/requirements.md", evidence: ["Ghost Score from 0 to 100"] },
  { phrases: ["50 points"], why: "the checker's LIKELY_GHOST threshold (task 15.2, its Info_Button)", source: ".kiro/specs/02-ghost-check/requirements.md", evidence: ["label `LIKELY_GHOST` when that sum is at least 50"] },
  // Task 16.5 (04:4.18, 04:4.19): the legend's range and thresholds, and the score's top.
  { phrases: ["of 100"], why: "the top of the Ghost Score (04:4.19)", source: ".kiro/specs/02-ghost-check/requirements.md", evidence: ["capped at 100"] },
  { phrases: ["90 or more"], why: "the checker's GHOST floor for a hard signal (02:8.2)", source: ".kiro/specs/02-ghost-check/requirements.md", evidence: ["`max(90, soft sum)`"] },
  { phrases: ["50 or more"], why: "the checker's LIKELY_GHOST threshold (02:8.3)", source: ".kiro/specs/02-ghost-check/requirements.md", evidence: ["when that sum is at least 50"] },
  // Task 17.2 (04:2.15): the scoring rule on a fired hard reason.
  { phrases: ["scores 90", "more than 90", "up to 100"], why: "the checker's GHOST score for a hard signal, max(90, soft sum) capped at 100 (02:8.2)", source: ".kiro/specs/02-ghost-check/requirements.md", evidence: ["`max(90, soft sum)`, capped at 100"] },
  // Task 16.1 (04:24.3): the README's own words for the tool's needs and the CMS file name.
  { phrases: ["Python 3.12"], why: "the Python version the command line needs", source: "README.md", evidence: ["Python 3.12"] },
  { phrases: ["Version 2"], why: "the version of the CMS Deactivation File", source: "README.md", evidence: ["Version 2"] },
  { phrases: ["NPPES_Deactivated_NPI_Report_110926_V2.zip"], why: "the example file name the CMS page gives", source: "README.md", evidence: ["NPPES_Deactivated_NPI_Report_110926_V2.zip"] },
  // Task 16.8 (04:6.11): the paste form's labels.
  { phrases: ["start with 3"], why: "the synthetic NPI rule", source: ".kiro/steering/testing.md", evidence: ["NPIs starting with 3"] },
  { phrases: ["2026-05-01"], why: "an example date in the date form, a demo listing's last update", source: "fixtures/check-demo/listings/likely-ghost-synthetic.json", evidence: ["2026-05-01"] },
];

// Never shown on the page (its own "about" says so).
const NOT_SHOWN = new Set(["content/haunted-directory/forbidden-words.json"]);
// Keys whose values are identifiers or links, not copy (as copy_lint.py skips them).
const SKIP_KEYS = new Set(["id", "url", "href", "sources", "source", "src", "slug"]);

let doc: Document;
let close: () => void;

beforeAll(() => {
  // Task 16.12 (04:16.11): the page with the later sections in place, as later.js fills it.
  const dom = builtPage();
  doc = dom.window.document;
  close = () => dom.window.close();
});
afterAll(() => close());

function section(name: string): Element {
  const el = doc.querySelector(`[data-section="${name}"]`);
  if (!el) throw new Error(`${INDEX_FILE} has no [data-section="${name}"] element`);
  return el;
}

function one(root: Element, selector: string): Element {
  const found = root.querySelectorAll(selector);
  if (found.length !== 1) throw new Error(`${found.length} elements match ${selector}, expected 1`);
  return found[0]!;
}

// Visible text of an element, InfoDots and their tooltips left out.
function textOf(el: Element): string {
  const clone = el.cloneNode(true) as Element;
  for (const x of Array.from(clone.querySelectorAll('[data-infodot], [role="tooltip"]'))) x.remove();
  return collapse(clone.textContent);
}

// Every string a content file holds, with its file and key path.
function contentStrings(): { file: string; path: string; text: string }[] {
  const out: { file: string; path: string; text: string }[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      const file = relative(repoRoot, full).split(sep).join("/");
      if (file.endsWith(".md")) {
        readText(file)
          .split(/\r?\n\s*\r?\n/)
          .forEach((p, i) => out.push({ file, path: `paragraph ${i + 1}`, text: p }));
      } else if (file.endsWith(".json")) {
        const visit = (v: unknown, path: string): void => {
          if (typeof v === "string") out.push({ file, path, text: v });
          else if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${path}[${i}]`));
          else if (typeof v === "object" && v !== null) {
            for (const [k, x] of Object.entries(v)) if (!SKIP_KEYS.has(k)) visit(x, path ? `${path}.${k}` : k);
          }
        };
        visit(JSON.parse(readText(file)) as unknown, "");
      }
    }
  };
  walk(join(repoRoot, "content"));
  return out;
}

function legalRowVerified(row: string): string {
  const line = readText(LEGAL_FILE)
    .split(/\r?\n/)
    .find((l) => l.startsWith(`| ${row} `));
  if (!line) throw new Error(`${LEGAL_FILE}: no row for ${row}`);
  const cells = line.split("|").map((c) => c.trim()).filter((c) => c !== "");
  expect(cells[cells.length - 1], `${LEGAL_FILE}: the row for ${row} is marked verified`).toMatch(/^verified\b/);
  return line;
}

describe("the first screen in the built page (04:9)", () => {
  test("one h1 of at most 32 characters, inside the first screen (04:9.1)", () => {
    const words = firstScreenWords();
    expect([...words.h1].length, "page.json h1 length").toBeLessThanOrEqual(32);
    const h1s = doc.querySelectorAll("h1");
    expect(h1s.length, "h1 elements in the page").toBe(1);
    expect(collapse(h1s[0]!.textContent)).toBe(words.h1);
    expect(section("first-screen").contains(h1s[0]!), "the h1 is in the first screen").toBe(true);
  });

  test("the statement says, in at most two sentences, what the page checks and for whom (04:9.2)", () => {
    const { statement } = firstScreenWords();
    expect(statement.length).toBeGreaterThanOrEqual(1);
    expect(statement.length).toBeLessThanOrEqual(2);
    for (const s of statement) expect(isOneSentence(s), `one sentence: ${s}`).toBe(true);
    const joined = statement.join(" ").toLowerCase();
    for (const word of ["listing", "public", "federal", "record", "therapist", "insurer", "directory"]) {
      expect(joined, `the statement says "${word}"`).toContain(word);
    }
    expect(textOf(one(section("first-screen"), '[data-field="statement"]'))).toBe(statement.join(" "));
  });

  // Task 16.3 (requirements revision 9): the h1 opens the story, in the second person.
  test("the h1 opens the story in the second person, with no number and no glossary term (04:9.1)", () => {
    const { h1 } = firstScreenWords();
    expect(h1, "the h1 speaks to the visitor").toMatch(/\byou\b/i);
    expect(h1).not.toMatch(/\d/);
    for (const id of INFODOT_IDS) expect(h1.toLowerCase(), `the h1 holds no glossary term (${id})`).not.toContain(glossaryEntry(id).term.toLowerCase());
  });

  test("the story, then the answer lead naming Unghost, then the statement, the button and the browser sentence, in that order (04:9.2, 04:9.12)", () => {
    const words = firstScreenWords();
    const screen = section("first-screen");
    expect(words.story.calls).toHaveLength(3);
    for (const s of [words.story.open, ...words.story.calls, words.story.close, words.answerLead, words.privacy]) {
      expect(isOneSentence(s), `one sentence: ${s}`).toBe(true);
      expect(s, `no number in the story: ${s}`).not.toMatch(/\d/);
    }
    expect(words.story.open).toMatch(/\byou/i);
    expect(words.answerLead).toContain("Unghost");
    for (const w of ["browser", "no server"]) expect(words.privacy).toContain(w);
    expect(textOf(one(screen, '[data-field="story-open"]'))).toBe(words.story.open);
    const calls = Array.from(one(screen, 'ul[data-field="story-calls"]').querySelectorAll(":scope > li"));
    expect(calls.map(textOf)).toEqual(words.story.calls);
    expect(textOf(one(screen, '[data-field="story-close"]'))).toBe(words.story.close);
    expect(textOf(one(screen, '[data-field="answer-lead"]'))).toBe(words.answerLead);
    expect(textOf(one(screen, '[data-field="privacy"]'))).toBe(words.privacy);
    expect(textOf(one(screen, '[data-field="numbers-lead"]'))).toBe(words.numbersLead);
    // Spec 09 (09:2.1, 09:2.2, 09:5.3): the lead figure and its citation, the sentence on who it hurts, the
    // story, the button with New here? directly under it, then the answer lead, the statement and the rest.
    // Spec 09 revision 3 (09:8.1, 09:8.2): the personal line first; the story follows the button.
  const order = ['[data-field="personal"]', '[data-field="lead-value"]', '[data-field="citation"]', '[data-field="lead-who"]', "h1", '[data-action="check-directory"]', "[data-newcomer]", '[data-field="story-open"]', '[data-field="story-calls"]', '[data-field="story-close"]', '[data-field="answer-lead"]', '[data-field="statement"]', '[data-field="privacy"]', '[data-field="synthetic"]', '[data-field="numbers-lead"]', ".numbers"];
    const els = order.map((s) => one(screen, s));
    for (let i = 1; i < els.length; i++) {
      expect(els[i - 1]!.compareDocumentPosition(els[i]!) & 4, `${order[i - 1]} comes before ${order[i]}`).toBe(4);
    }
    expect(one(screen, ".action-row").nextElementSibling?.hasAttribute("data-newcomer"), "New here? directly under the button (09:5.3)").toBe(true);
  });

  test("the first screen says every listing and record is synthetic demonstration data (04:9.3)", () => {
    const { synthetic } = firstScreenWords();
    expect(isOneSentence(synthetic)).toBe(true);
    for (const word of ["synthetic", "listing", "record"]) expect(synthetic.toLowerCase()).toContain(word);
    expect(textOf(one(section("first-screen"), '[data-field="synthetic"]'))).toBe(synthetic);
  });

  test("two numbers under the lead: the people it reaches and the field study's count, each with its source (09:2.3)", () => {
    const words = firstScreenWords();
    const screen = section("first-screen");
    const items = Array.from(screen.querySelectorAll("[data-number]"));
    expect(items.length, "[data-number] elements").toBe(2);
    expect(textOf(one(items[0]!, '[data-field="number-value"]'))).toBe("23.1 million");
    expect(one(items[0]!, 'a[data-field="number-source"]').getAttribute("href")).toContain("cms.gov/newsroom/press-releases/");
    // The second number is the field study's hard count, filled from docs/field-study/directory.json.
    const study = JSON.parse(readText("docs/field-study/directory.json")) as { counts: { listings: number; labels: Record<string, number> } };
    expect(textOf(one(items[1]!, '[data-field="number-value"]'))).toBe(`${study.counts.labels.GHOST ?? 0} of ${study.counts.listings}`);
    expect(one(items[1]!, 'a[data-field="number-source"]').getAttribute("href")).toBe("#measured");
    expect(words.numbers).toHaveLength(2);
  });

  test("the lead figure opens the first screen at display size, cited and linked to its source record (09:2.1)", () => {
    const words = firstScreenWords();
    const screen = section("first-screen");
    const lead = one(screen, '[data-field="lead-value"]');
    expect(screen.firstElementChild?.nextElementSibling ?? screen.firstElementChild, "the lead comes first").toBeTruthy();
    expect(one(screen, '[data-field="lead"]').compareDocumentPosition(one(screen, "h1")) & 4, "the lead comes before the h1").toBe(4);
    expect(textOf(lead)).toBe("More than 8 in 10");
    expect(readText(SENATE_SOURCE_FILE)).toContain("More than 80% of the listed, in-network, mental health providers");
    const citation = one(screen, '[data-field="citation"]');
    expect(textOf(citation)).toBe(words.citation);
    for (const figure of words.citation.match(/\d+/g) ?? []) expect(readText(SENATE_SOURCE_FILE), `${SENATE_SOURCE_FILE} holds ${figure}`).toContain(figure);
    const link = one(screen, 'a[data-field="citation-link"]');
    expect(link.getAttribute("href")).toBe(senateSourceUrl());
    expect(textOf(link)).toBe(words.citationLink);
  });
  test("one primary action, Check the directory, on the first screen (04:9.6)", () => {
    const words = firstScreenWords();
    const screen = section("first-screen");
    const buttons = Array.from(screen.querySelectorAll("button:not([data-infodot])")).filter((b) => b.closest("[data-newcomer]") === null);
    expect(buttons.length, "buttons on the first screen other than Info_Buttons and the New here strip's two").toBe(1);
    expect(buttons[0]!.getAttribute("data-action")).toBe("check-directory");
    expect(textOf(buttons[0]!)).toBe(words.checkDirectory);
    expect(doc.querySelectorAll('[data-action="check-directory"]').length, "check-directory controls in the page").toBe(1);
  });

  test("no world number in content/ unless its source is under docs/sources/ or a verified legal.md row (04:9.7)", () => {
    for (const entry of WORLD_NUMBERS) {
      if (entry.legalRow !== undefined) {
        expect(entry.source).toBe(LEGAL_FILE);
        const row = legalRowVerified(entry.legalRow);
        for (const e of entry.evidence) expect(row, `${LEGAL_FILE} row holds ${e}`).toContain(e);
      } else {
        expect(entry.source.startsWith("docs/sources/"), `${entry.phrases[0]}: source ${entry.source} is under docs/sources/`).toBe(true);
        const text = readText(entry.source);
        for (const e of entry.evidence) expect(text, `${entry.source} holds ${e}`).toContain(e);
      }
    }
    for (const entry of NOT_WORLD_NUMBERS) {
      const text = readText(entry.source);
      for (const e of entry.evidence) expect(text, `${entry.source} holds ${e} (${entry.why})`).toContain(e);
    }
    const phrases = [...WORLD_NUMBERS, ...NOT_WORLD_NUMBERS].flatMap((e) => e.phrases).sort((a, b) => b.length - a.length);
    const unsourced: string[] = [];
    for (const { file, path, text } of contentStrings()) {
      if (NOT_SHOWN.has(file)) continue;
      let rest = text.replace(/\{[a-zA-Z]+\}/g, " ");
      for (const p of phrases) rest = rest.split(p).join(" ");
      if (/\d/.test(rest)) unsourced.push(`${file} ${path}: ${JSON.stringify(text)}`);
    }
    expect(unsourced, "content strings with a number that has no recorded source").toEqual([]);
  });

  test("an InfoDot with a glossary id on the first appearance of each landing term (04:9.8)", () => {
    const screen = section("first-screen");
    for (const id of INFODOT_IDS) {
      const entry = glossaryEntry(id);
      const dot = doc.querySelector(`[data-infodot="${id}"]`);
      if (!dot) throw new Error(`${INDEX_FILE} has no [data-infodot="${id}"]`);
      expect(dot.tagName, `InfoDot ${id} is a button`).toBe("BUTTON");
      expect(screen.contains(dot), `InfoDot ${id} is on the first screen`).toBe(true);
      expect(dot.getAttribute("aria-describedby"), `InfoDot ${id} has aria-describedby`).toBeTruthy();
      // The body text before the dot, other dots and tooltips left out.
      let before = "";
      const walker = doc.createTreeWalker(doc.body, 4 /* SHOW_TEXT */);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!(dot.compareDocumentPosition(n) & 2 /* PRECEDING */)) continue;
        if (n.parentElement?.closest('[data-infodot], [role="tooltip"]')) continue;
        before += n.textContent ?? "";
      }
      before = collapse(before);
      const term = new RegExp(`(?<![A-Za-z0-9-])${escapeRegExp(entry.term)}(?![A-Za-z0-9-])`, "gi");
      const hits = [...before.matchAll(term)];
      expect(hits.length, `"${entry.term}" appears once before its InfoDot`).toBe(1);
      const after = before.slice(hits[0]!.index! + hits[0]![0].length);
      expect(after, `InfoDot ${id} follows "${entry.term}" directly`).toMatch(/^[\s,.;:)]*$/);
    }
  });

  test("the opening line is in no content file and not in the built page (04:9.9)", () => {
    const line = openingLineQuote().toLowerCase();
    const found = contentStrings().filter((s) => collapse(s.text).toLowerCase().includes(line));
    expect(found.map((s) => `${s.file} ${s.path}`)).toEqual([]);
    expect(collapse(doc.body.textContent).toLowerCase()).not.toContain(line);
    expect(collapse(doc.title).toLowerCase()).not.toContain(line);
  });
});

describe("the stitched strip in the built page (04:11)", () => {
  test("What is stitched together holds exactly four items, each with a one-line note (04:11.1)", () => {
    const words = stitchedWords();
    expect(words.heading).toBe(stitchedHeadingQuote());
    expect(words.items.map((i) => i.id)).toEqual(STITCHED_ITEMS.map((i) => i.id));
    for (const item of words.items) {
      expect(isOneSentence(item.note), `${item.id} note is one sentence`).toBe(true);
      expect(item.note).not.toMatch(/\n/);
    }
    const said = (id: string): string => {
      const it = words.items.find((i) => i.id === id)!;
      return `${it.name} ${it.note}`;
    };
    expect(said("deactivation-file")).toContain("Deactivation File");
    expect(said("registry-api")).toContain("API");
    expect(said("registry-api")).toContain("2.1");
    expect(said("taxonomy")).toContain("SYN");
    expect(said("taxonomy")).toContain("NUCC");
    expect(said("pyodide")).toContain("Pyodide");
    expect(said("pyodide")).toContain("unghost.check");

    const strip = section("stitched");
    expect(textOf(one(strip, "h2"))).toBe(words.heading);
    const items = Array.from(strip.querySelectorAll("[data-stitched-item]"));
    expect(items.map((el) => el.getAttribute("data-stitched-item"))).toEqual(STITCHED_ITEMS.map((i) => i.id));
    items.forEach((el, i) => {
      expect(textOf(el)).toContain(words.items[i]!.name);
      expect(textOf(el)).toContain(words.items[i]!.note);
    });
  });

  test("each item says real or synthetic, and no stand-in is shown as real (04:11.2)", () => {
    const words = stitchedWords();
    expect(words.items.map((i) => i.kind)).toEqual(STITCHED_ITEMS.map((i) => i.kind));
    expect(words.kinds.synthetic.toLowerCase()).toContain("synthetic");
    const strip = section("stitched");
    for (const want of STITCHED_ITEMS) {
      const el = one(strip, `[data-stitched-item="${want.id}"]`);
      expect(el.getAttribute("data-stitched-kind")).toBe(want.kind);
      const text = textOf(el);
      if (want.kind === "synthetic") {
        expect(text).toContain(words.kinds.synthetic);
        expect(text, `${want.id} is not shown as real`).not.toContain(words.kinds.real);
        const item = words.items.find((i) => i.id === want.id)!;
        expect(`${item.name} ${item.note}`.toLowerCase(), `${want.id} says synthetic`).toContain("synthetic");
      } else {
        expect(text).toContain(words.kinds.real);
        expect(text).not.toContain(words.kinds.synthetic);
      }
    }
  });

  test("the strip shows the Pyodide version and the unghost commit of build-info.json (04:11.3)", () => {
    const words = stitchedWords();
    const info = buildInfo();
    expect(info.commit).toMatch(/^[0-9a-f]{40}$/);
    const item = one(section("stitched"), '[data-stitched-item="pyodide"]');
    expect(textOf(one(item, '[data-field="pyodide-version"]'))).toBe(fill(words.pyodideVersion, { version: info.pyodideVersion }));
    expect(textOf(one(item, '[data-field="unghost-commit"]'))).toBe(fill(words.unghostCommit, { commit: info.commit }));
  });

  test("the strip says the NUCC code set is not used or shipped, and the page holds no NUCC code (04:11.4)", () => {
    const words = stitchedWords();
    expect(words.nucc).toContain("NUCC");
    expect(words.nucc).toMatch(/\bnot\b/i);
    expect(textOf(one(section("stitched"), '[data-field="nucc"]'))).toBe(words.nucc);
    // A NUCC taxonomy code: ten characters, three digits, six digits or capitals, then X.
    for (const file of [readText(INDEX_FILE), readDist("later.html")]) expect(file).not.toMatch(/(?<![0-9A-Za-z])[0-9]{3}[0-9A-Z]{6}X(?![0-9A-Za-z])/);
  });
});

describe("the stitched panels in the built page (04:11.1, 04:11.2, 04:11.6, 04:11.7, requirements revision 7)", () => {
  test("each panel holds its name as a heading, what it is, what it adds to a verdict, and its badge beside the note", () => {
    const words = stitchedWords();
    expect(words.kinds).toEqual({ real: "Real", synthetic: "Synthetic stand-in" });
    const strip = section("stitched");
    for (const item of words.items) {
      expect(isOneSentence(item.what), `${item.id} what is one sentence`).toBe(true);
      expect(isOneSentence(item.adds), `${item.id} adds is one sentence`).toBe(true);
      const el = one(strip, `[data-stitched-item="${item.id}"]`);
      expect(textOf(one(el, "h3"))).toBe(item.name);
      expect(textOf(one(el, '[data-field="stitched-what"]'))).toBe(item.what);
      expect(textOf(one(el, '[data-field="stitched-adds"]'))).toBe(item.adds);
      expect(textOf(one(el, '[data-field="stitched-kind"]'))).toBe(words.kinds[item.kind as "real" | "synthetic"]);
      expect(textOf(one(el, '[data-field="stitched-note"]'))).toBe(item.note);
    }
  });

  test("the panels are joined by three stitches drawn in CSS, hidden from assistive technology (04:11.6)", () => {
    const strip = section("stitched");
    const stitches = Array.from(strip.querySelectorAll(".stitches"));
    expect(stitches).toHaveLength(3);
    const items = Array.from(strip.querySelectorAll("[data-stitched-item]"));
    stitches.forEach((s, k) => {
      expect(s.getAttribute("aria-hidden")).toBe("true");
      expect(s.parentElement, `stitch ${k + 1} opens panel ${k + 2}`).toBe(items[k + 1]);
      expect(s.parentElement!.firstElementChild).toBe(s);
      expect(s.querySelectorAll("i")).toHaveLength(5);
      expect((s.textContent ?? "").trim()).toBe("");
    });
    expect(items[0]!.querySelector(".stitches")).toBeNull();
  });

  test("one closing line says what the stitching makes possible (04:11.7)", () => {
    const words = stitchedWords();
    expect(words.closing).toContain("same Python check");
    expect(words.closing).toContain("command line");
    expect(words.closing).toContain("with no server");
    const strip = section("stitched");
    expect(textOf(one(strip, '[data-field="stitched-closing"]'))).toBe(words.closing);
    const list = one(strip, ".stitched-items");
    expect(list.compareDocumentPosition(one(strip, '[data-field="stitched-closing"]')) & 4, "the line comes after the panels").toBe(4);
  });
});
