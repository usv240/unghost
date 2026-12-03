// Shared by the report property tests (report.test.ts: P4.6, P4.7, P4.9) and the report examples
// (apps/web/test/report.test.ts), spec 04 task 4.1. Nothing here holds page copy:
//   - the legal sentence is read from requirements.md 04:10.4 and its citation is matched to the
//     verified row of .kiro/steering/legal.md; the short disclaimer is read from legal.md
//     ("Disclaimer text (use verbatim)", "Short form") and must equal the quote of 04:10.5;
//   - the other report sentences are read from the quotes of requirements.md requirement 10;
//   - the word lists are content/haunted-directory/forbidden-words.json.
// A word list match counts only when the matched text is the page's own: a match that lies
// inside an occurrence of a value taken from the result (a listing field, a detail, a key) is
// the result speaking, not the page, and is not counted.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import type { CheckResult, Reason } from "../../apps/web/src/engine/protocol.ts";
import { classifyRef, type ReplayHashes } from "../../apps/web/src/evidence/classify-ref.ts";
import type { ReportContent } from "../../apps/web/src/report/builder.ts";
import { fill, type ReportWords, type SiteContent, type UiContent, type UiMonths } from "../../apps/web/src/ui/content.ts";

// ---------------------------------------------------------------------------------------------
// Requirement quotes.

const REQUIREMENTS = join(".kiro", "specs", "04-haunted-directory", "requirements.md");

// Every "..." quote on the line of criterion <req>.<criterion> of requirements.md.
export function requirementQuotes(repoRoot: string, req: number, criterion: number): string[] {
  const lines = readFileSync(join(repoRoot, REQUIREMENTS), "utf8").split(/\r?\n/);
  const head = lines.findIndex((l) => l.startsWith(`### Requirement ${req}:`));
  if (head < 0) throw new Error(`${REQUIREMENTS}: no requirement ${req}`);
  const line = lines.slice(head + 1).find((l) => l.startsWith(`${criterion}. `) || l.startsWith("### "));
  if (line === undefined || line.startsWith("### ")) throw new Error(`${REQUIREMENTS}: no criterion 04:${req}.${criterion}`);
  const quotes = [...line.matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? "");
  if (quotes.length === 0) throw new Error(`${REQUIREMENTS}: criterion 04:${req}.${criterion} quotes nothing`);
  return quotes;
}

export function requirementQuote(repoRoot: string, req: number, criterion: number): string {
  const quotes = requirementQuotes(repoRoot, req, criterion);
  if (quotes.length !== 1) throw new Error(`${REQUIREMENTS}: criterion 04:${req}.${criterion} has ${quotes.length} quotes, expected 1`);
  return quotes[0]!;
}

// ---------------------------------------------------------------------------------------------
// The legal texts.

const LEGAL = join(".kiro", "steering", "legal.md");

export interface LegalTexts {
  readonly sentence: string;   // 04:10.4
  readonly citation: string;   // the verified legal.md citation the sentence ends with
  readonly disclaimer: string; // 04:10.5, the short form of legal.md
}

export function readLegalTexts(repoRoot: string): LegalTexts {
  const lines = readFileSync(join(repoRoot, LEGAL), "utf8").split(/\r?\n/);

  const short = lines.findIndex((l) => l.startsWith("Short form"));
  const quote = short < 0 ? undefined : lines.slice(short + 1).find((l) => l.startsWith("> "));
  if (quote === undefined) throw new Error(`${LEGAL}: no short form disclaimer under "Short form"`);
  const disclaimer = quote.slice(2).trim();
  const required = requirementQuote(repoRoot, 10, 5);
  if (disclaimer !== required) throw new Error(`${LEGAL}: the short disclaimer differs from the quote of 04:10.5`);

  const sentence = requirementQuote(repoRoot, 10, 4);
  // Rows of the statutes table: | citation (PHS Act ...) | plain words | used in | status |
  const verified = lines
    .filter((l) => /^\|\s*\d+ U\.S\.C\. /.test(l))
    .map((l) => l.split("|").map((c) => c.trim()))
    .filter((cells) => (cells[4] ?? "").startsWith("verified"))
    .map((cells) => (cells[1] ?? "").replace(/\s*\(PHS Act[^)]*\)\s*$/, ""));
  const cited = verified.filter((c) => sentence.endsWith(`(${c}).`));
  if (cited.length !== 1) throw new Error(`${LEGAL}: the sentence of 04:10.4 must end with exactly one verified citation, found ${cited.length}`);
  return { sentence, citation: cited[0]!, disclaimer };
}

// ---------------------------------------------------------------------------------------------
// The word lists.

const FORBIDDEN = join("content", "haunted-directory", "forbidden-words.json");

export interface ForbiddenWords {
  readonly recordsMatchConfirmation: readonly string[];
  readonly clinicalRoles: readonly string[];
  readonly personNouns: readonly string[];
  readonly subjectDeterminers: readonly string[];
  readonly pronouns: readonly string[];
  readonly intent: readonly string[];
  readonly personError: readonly string[];
  readonly remedy: readonly string[];
  readonly legalClaims: readonly string[];
}

const LISTS: readonly (keyof ForbiddenWords)[] = [
  "recordsMatchConfirmation", "clinicalRoles", "personNouns", "subjectDeterminers", "pronouns",
  "intent", "personError", "remedy", "legalClaims",
];

export function readForbiddenWords(repoRoot: string): ForbiddenWords {
  const data = JSON.parse(readFileSync(join(repoRoot, FORBIDDEN), "utf8")) as Record<string, unknown>;
  const out: Record<string, readonly string[]> = {};
  for (const name of LISTS) {
    const list = data[name];
    if (!Array.isArray(list) || list.length === 0 || !list.every((w) => typeof w === "string" && w.trim() !== "")) {
      throw new Error(`${FORBIDDEN}: "${name}" must be a non-empty list of words`);
    }
    out[name] = list as string[];
  }
  return out as unknown as ForbiddenWords;
}

// ---------------------------------------------------------------------------------------------
// Matching.

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function phrase(words: string): string {
  return words.trim().split(/\s+/).map(escape).join("\\s+");
}
// A whole word or phrase, any case: no letter, digit or underscore on either side.
function wholeWords(alternatives: readonly string[]): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alternatives.join("|")})(?![\\p{L}\\p{N}_])`, "giu");
}

// The spans [start, end) of every occurrence of every excluded value in text.
function spans(text: string, excluded: readonly string[]): [number, number][] {
  const out: [number, number][] = [];
  for (const v of new Set(excluded)) {
    if (v === "") continue;
    for (let i = text.indexOf(v); i >= 0; i = text.indexOf(v, i + 1)) out.push([i, i + v.length]);
  }
  return out;
}

// The matches of `re` in text that the page itself wrote: not inside an excluded value.
function ownMatches(text: string, re: RegExp, excluded: readonly string[]): string[] {
  const covered = spans(text, excluded);
  const found: string[] = [];
  for (const m of text.matchAll(re)) {
    const s = m.index ?? 0;
    const e = s + m[0].length;
    if (!covered.some(([a, b]) => a <= s && e <= b)) found.push(m[0]);
  }
  return found;
}

export function ownWords(text: string, words: readonly string[], excluded: readonly string[]): string[] {
  return ownMatches(text, wholeWords(words.map(phrase)), excluded);
}

// A person as the subject: a determiner followed by a person noun or a clinical role ("the
// provider", "this therapist"), or a personal pronoun. "No provider has this NPI" is about the
// registry and has no determiner of the list before the noun.
export function ownPersonSubjects(text: string, fw: ForbiddenWords, excluded: readonly string[]): string[] {
  const nouns = [...fw.personNouns, ...fw.clinicalRoles].map(phrase).join("|");
  const dets = fw.subjectDeterminers.map(phrase).join("|");
  return [
    ...ownMatches(text, wholeWords([`(?:${dets})\\s+(?:${nouns})`]), excluded),
    ...ownWords(text, fw.pronouns, excluded),
  ];
}

// ---------------------------------------------------------------------------------------------
// Values taken from the result.

// The UI date form of copy.md from the calendar date written in the string (no zone applied).
export function expectedUiDate(iso: string, months: UiMonths): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (m === null) return null;
  const [, year, month, day] = m;
  return `${months[Number(month) - 1]} ${Number(day)}, ${year}`;
}

// Every string of the result, and the UI date form of every one that starts with an ISO date.
export function resultValues(result: CheckResult, months: UiMonths): string[] {
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") {
      out.push(v);
      const d = expectedUiDate(v, months);
      if (d !== null) out.push(d);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(result);
  return out;
}

// A listing field as shown: a string as written, the last update date in the UI date form,
// any other value as JSON text.
export function shownListingValue(field: string, value: unknown, months: UiMonths): string {
  if (typeof value === "string") {
    if (field === "last_updated_on") return expectedUiDate(value, months) ?? value;
    return value;
  }
  return JSON.stringify(value);
}

// Task 17.1 (04:10.14): the listing block of the report, modelled from the requirement: one line
// per listing field in the card's order, from the field object's raw value (or a plain value),
// the missing ones in their not-listed words. The derived keys are never printed.
export function expectedListingLines(listing: Readonly<Record<string, unknown>>, ui: UiContent): string[] {
  const words = ui.listing!;
  const fieldsOrder = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"] as const;
  return fieldsOrder.map((name) => {
    const v = listing[name];
    const isField = v !== null && typeof v === "object" && !Array.isArray(v) && "raw" in v && "reason" in v;
    const raw = isField ? (v as { raw: unknown }).raw : v;
    const missing = raw === null || raw === undefined || (isField && (v as { reason: unknown }).reason === "MISSING");
    const text = missing ? null : shownListingValue(name, raw, ui.months);
    switch (name) {
      case "npi": return text === null ? ui.card.noNpi : fill(words.npi, { npi: text });
      case "last_updated_on": return fill(words.lastUpdated, { date: text ?? words.notListed });
      case "accepting": return fill(words.accepting, { accepting: text ?? words.notListed });
      default: return text ?? words.missing[name];
    }
  });
}

// The fetched_at dates of the source versions a reason cites (design "Reason panel", 04:2.7),
// as render.test.ts computes them.
export function citedDates(reason: Reason, result: CheckResult, replayHashes: ReplayHashes): string[] {
  const dates: string[] = [];
  for (const ref of reason.source_record_ref) {
    const origin = classifyRef(ref, result, replayHashes);
    for (const sv of result.source_versions) {
      const built = origin.case === "built" && sv.sha256 === origin.sourceSha256 && sv.url === `file:${origin.sourceFile}`;
      if (sv.sha256 === ref.sha256 || built) dates.push(sv.fetched_at);
    }
  }
  return dates;
}

// ---------------------------------------------------------------------------------------------
// Content.

// The report words. Until task 4.2 the loader returns no `report`, and this fails naming the file.
export function reportWords(site: SiteContent): ReportWords {
  expect(site.report, "content/haunted-directory/report.json, returned by loadSiteContent as `report` (task 4.2)").toBeDefined();
  return site.report!;
}

// The content argument of the builder, unchecked, so that a stub fails with NotImplemented before
// any test reads the report words.
export function reportContent(site: SiteContent): ReportContent {
  return { ui: site.ui, report: site.report as ReportWords };
}
