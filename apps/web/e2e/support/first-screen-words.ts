// Test helper of the first-screen tests (spec 04 task 5.4): test/first-screen.test.ts (Vitest,
// over the built HTML) and e2e/first-screen.spec.ts (Playwright).
// Every word the tests expect is read here from the file that owns it, and every reader fails
// with the file (and the entry) named, so a missing file reads as missing content, not as a
// broken harness:
//   - content/haunted-directory/first-screen.json and stitched.json (task 5.4 adds them),
//     content/haunted-directory/page.json (h1, checkDirectory), content/glossary.json;
//   - the quoted words of 04:9.4, 04:9.5, 04:9.9 and 04:11.1, from requirements.md;
//   - the study URL, from docs/sources/senate-finance-2023-secret-shopper.md;
//   - the Pyodide version and the unghost commit, from apps/web/dist/build-info.json.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("../../../..", import.meta.url));

export const FIRST_SCREEN_FILE = "content/haunted-directory/first-screen.json";
export const STITCHED_FILE = "content/haunted-directory/stitched.json";
export const PAGE_FILE = "content/haunted-directory/page.json";
export const GLOSSARY_FILE = "content/glossary.json";
export const REQUIREMENTS_FILE = ".kiro/specs/04-haunted-directory/requirements.md";
export const SENATE_SOURCE_FILE = "docs/sources/senate-finance-2023-secret-shopper.md";
export const BUILD_INFO_FILE = "apps/web/dist/build-info.json";
export const INDEX_FILE = "apps/web/dist/index.html";

// The landing terms of 04:9.8 and the glossary id each InfoDot carries.
export const INFODOT_IDS = ["ghost-network", "npi", "nppes", "in-network"] as const;

// The items of 04:11.1, in its order, with the kind each must declare (04:11.2).
export const STITCHED_ITEMS = [
  { id: "deactivation-file", kind: "synthetic" },
  { id: "registry-api", kind: "synthetic" },
  { id: "taxonomy", kind: "synthetic" },
  { id: "pyodide", kind: "real" },
] as const;

export function readText(rel: string): string {
  const path = join(repoRoot, rel);
  if (!existsSync(path)) throw new Error(`${rel}: file not found`);
  return readFileSync(path, "utf8");
}

export function readJson(rel: string): unknown {
  const text = readText(rel);
  try {
    return JSON.parse(text) as unknown;
  } catch (e) {
    throw new Error(`${rel}: not valid JSON (${(e as Error).message})`);
  }
}

type Obj = Record<string, unknown>;

function obj(file: string, value: unknown, path: string): Obj {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${file}: "${path}" is missing or not an object`);
  return value as Obj;
}

function str(file: string, parent: Obj, key: string, path: string): string {
  const v = parent[key];
  if (typeof v !== "string" || v.trim() === "") throw new Error(`${file}: "${path}" is missing or not a non-empty string`);
  return v;
}

function withPlaceholder(file: string, value: string, path: string, name: string): string {
  if (value.split(`{${name}}`).length !== 2) throw new Error(`${file}: "${path}" must hold {${name}} exactly once`);
  return value;
}

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (m, name: string) => {
    const v = values[name];
    if (v === undefined) throw new Error(`no value for placeholder ${m} in "${template}"`);
    return v;
  });
}

export const collapse = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();

export interface FirstScreenWords {
  // Spec 09 revision 3 (09:8.1).
  personal: string;
  h1: string;
  checkDirectory: string;
  statement: string[];
  synthetic: string;
  numbers: { value: string; meaning: string }[];
  citation: string;
  citationLink: string;
  // Task 16.3 (04:9.1, 04:9.2, 04:9.11, 04:9.12, requirements revision 9).
  story: { open: string; calls: string[]; close: string };
  answerLead: string;
  privacy: string;
  numbersLead: string;
}

export function firstScreenWords(): FirstScreenWords {
  const page = obj(PAGE_FILE, readJson(PAGE_FILE), "(root)");
  const fs = obj(FIRST_SCREEN_FILE, readJson(FIRST_SCREEN_FILE), "(root)");
  const statement = fs.statement;
  if (!Array.isArray(statement) || statement.length === 0 || statement.some((s) => typeof s !== "string" || s.trim() === "")) {
    throw new Error(`${FIRST_SCREEN_FILE}: "statement" must be a list of one or more sentences`);
  }
  const numbers = fs.numbers;
  if (!Array.isArray(numbers)) throw new Error(`${FIRST_SCREEN_FILE}: "numbers" is missing or not a list`);
  return {
    personal: str(FIRST_SCREEN_FILE, fs, "personal", "personal"),
    h1: str(PAGE_FILE, page, "h1", "h1"),
    checkDirectory: str(PAGE_FILE, page, "checkDirectory", "checkDirectory"),
    statement: statement as string[],
    synthetic: str(FIRST_SCREEN_FILE, fs, "synthetic", "synthetic"),
    numbers: numbers.map((n, i) => {
      const o = obj(FIRST_SCREEN_FILE, n, `numbers[${i}]`);
      return { value: str(FIRST_SCREEN_FILE, o, "value", `numbers[${i}].value`), meaning: str(FIRST_SCREEN_FILE, o, "meaning", `numbers[${i}].meaning`) };
    }),
    citation: str(FIRST_SCREEN_FILE, fs, "citation", "citation"),
    citationLink: str(FIRST_SCREEN_FILE, fs, "citationLink", "citationLink"),
    story: (() => {
      const s = obj(FIRST_SCREEN_FILE, fs.story, "story");
      const calls = s.calls;
      if (!Array.isArray(calls)) throw new Error(`${FIRST_SCREEN_FILE}: "story.calls" is missing or not a list`);
      return {
        open: str(FIRST_SCREEN_FILE, s, "open", "story.open"),
        calls: calls.map((c, i) => str(FIRST_SCREEN_FILE, { c }, "c", `story.calls[${i}]`)),
        close: str(FIRST_SCREEN_FILE, s, "close", "story.close"),
      };
    })(),
    answerLead: str(FIRST_SCREEN_FILE, fs, "answerLead", "answerLead"),
    privacy: str(FIRST_SCREEN_FILE, fs, "privacy", "privacy"),
    numbersLead: str(FIRST_SCREEN_FILE, fs, "numbersLead", "numbersLead"),
  };
}

export interface StitchedWords {
  heading: string;
  items: { id: string; kind: string; name: string; note: string; what: string; adds: string }[]; // what and adds: 04:11.1 (revision 7)
  kinds: { real: string; synthetic: string };
  pyodideVersion: string; // template with {version}
  unghostCommit: string; // template with {commit}
  nucc: string;
  closing: string; // 04:11.7 (revision 7)
}

export function stitchedWords(): StitchedWords {
  const st = obj(STITCHED_FILE, readJson(STITCHED_FILE), "(root)");
  const items = st.items;
  if (!Array.isArray(items)) throw new Error(`${STITCHED_FILE}: "items" is missing or not a list`);
  const kinds = obj(STITCHED_FILE, st.kinds, "kinds");
  return {
    heading: str(STITCHED_FILE, st, "heading", "heading"),
    items: items.map((it, i) => {
      const o = obj(STITCHED_FILE, it, `items[${i}]`);
      return {
        id: str(STITCHED_FILE, o, "id", `items[${i}].id`),
        kind: str(STITCHED_FILE, o, "kind", `items[${i}].kind`),
        name: str(STITCHED_FILE, o, "name", `items[${i}].name`),
        note: str(STITCHED_FILE, o, "note", `items[${i}].note`),
        what: str(STITCHED_FILE, o, "what", `items[${i}].what`),
        adds: str(STITCHED_FILE, o, "adds", `items[${i}].adds`),
      };
    }),
    kinds: { real: str(STITCHED_FILE, kinds, "real", "kinds.real"), synthetic: str(STITCHED_FILE, kinds, "synthetic", "kinds.synthetic") },
    pyodideVersion: withPlaceholder(STITCHED_FILE, str(STITCHED_FILE, st, "pyodideVersion", "pyodideVersion"), "pyodideVersion", "version"),
    unghostCommit: withPlaceholder(STITCHED_FILE, str(STITCHED_FILE, st, "unghostCommit", "unghostCommit"), "unghostCommit", "commit"),
    nucc: str(STITCHED_FILE, st, "nucc", "nucc"),
    closing: str(STITCHED_FILE, st, "closing", "closing"),
  };
}

export interface GlossaryEntry {
  id: string;
  term: string;
  plain: string;
  why: string;
  tip: string;
  technical: string;
  sources: unknown[];
}

// content/glossary.json is a list of entries or { "entries": [...] }, as copy_lint.py reads it.
export function glossaryEntry(id: string): GlossaryEntry {
  const data = readJson(GLOSSARY_FILE);
  const entries = Array.isArray(data) ? data : obj(GLOSSARY_FILE, data, "(root)").entries;
  if (!Array.isArray(entries)) throw new Error(`${GLOSSARY_FILE}: no list of entries`);
  const found = entries.filter((e) => typeof e === "object" && e !== null && (e as Obj).id === id);
  if (found.length !== 1) throw new Error(`${GLOSSARY_FILE}: ${found.length} entries with id "${id}", expected 1`);
  const e = found[0] as Obj;
  const sources = e.sources;
  if (!Array.isArray(sources) || sources.length === 0) throw new Error(`${GLOSSARY_FILE}: entry "${id}" has no sources`);
  return {
    id,
    term: str(GLOSSARY_FILE, e, "term", `${id}.term`),
    plain: str(GLOSSARY_FILE, e, "plain", `${id}.plain`),
    why: str(GLOSSARY_FILE, e, "why", `${id}.why`),
    tip: str(GLOSSARY_FILE, e, "tip", `${id}.tip`),
    technical: str(GLOSSARY_FILE, e, "technical", `${id}.technical`),
    sources,
  };
}

// The text of criterion `04:<req>.<crit>` in requirements.md.
export function criterionText(req: number, crit: number): string {
  const text = readText(REQUIREMENTS_FILE);
  const start = text.indexOf(`### Requirement ${req}:`);
  if (start < 0) throw new Error(`${REQUIREMENTS_FILE}: no "Requirement ${req}"`);
  const next = text.indexOf("\n### ", start + 1);
  const section = text.slice(start, next < 0 ? undefined : next);
  const line = section.split(/\r?\n/).find((l) => l.startsWith(`${crit}. `));
  if (!line) throw new Error(`${REQUIREMENTS_FILE}: no criterion 04:${req}.${crit}`);
  return line;
}

// The quoted words of a criterion, found by a pattern with one group.
export function criterionQuote(req: number, crit: number, pattern: RegExp): string[] {
  const m = pattern.exec(criterionText(req, crit));
  if (!m) throw new Error(`${REQUIREMENTS_FILE}: 04:${req}.${crit} does not match ${pattern}`);
  return m.slice(1).map((g) => g ?? "");
}

export const citationQuote = (): string => criterionQuote(9, 5, /the source as "([^"]+)"/)[0]!;
export const worldNumberQuotes = (): string[] => criterionQuote(9, 4, /exactly two world numbers, "([^"]+)" and "([^"]+)"/);
export const openingLineQuote = (): string => criterionQuote(9, 9, /leave the line "([^"]+)"/)[0]!;
export const stitchedHeadingQuote = (): string => criterionQuote(11, 1, /a section "([^"]+)"/)[0]!;

// The URL row of the source record's "Source" table.
export function senateSourceUrl(): string {
  const m = /^\| URL \| (https:\/\/\S+) \|$/m.exec(readText(SENATE_SOURCE_FILE));
  if (!m) throw new Error(`${SENATE_SOURCE_FILE}: no "| URL | https://... |" row`);
  return m[1]!;
}

export function buildInfo(): { pyodideVersion: string; commit: string } {
  const info = obj(BUILD_INFO_FILE, readJson(BUILD_INFO_FILE), "(root)");
  return { pyodideVersion: str(BUILD_INFO_FILE, info, "pyodideVersion", "pyodideVersion"), commit: str(BUILD_INFO_FILE, info, "commit", "commit") };
}

// One sentence: ends with a full stop or a question mark, and holds no sentence end before that.
export function isOneSentence(s: string): boolean {
  const t = s.trim();
  return /[.?]$/.test(t) && !/[.?]\s+[A-Z]/.test(t.slice(0, -1));
}

export const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
