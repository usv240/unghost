// Test helper of the copy-source test (e2e/copy-source.spec.ts, 04:7.11; spec 04 tasks 5.1, 5.4).
//
// Contract:
//   - loadContentIndex reads every file under content/ (every string value of a JSON file at any
//     depth, every paragraph of a Markdown file), except
//     content/haunted-directory/forbidden-words.json, which is never shown on the page. A string with
//     {name} placeholders is kept as a template. It also reads the month words of
//     content/haunted-directory/dates.json (the UI date form) and the demo listings named in
//     fixtures/check-demo/demo-synthetic.json, which are the listings as shown before any result
//     is tapped.
//   - The parts of an entry also count as the entry: each sentence of it, and each piece of it cut
//     after a glossary term of content/glossary.json, where the page places an InfoDot (04:9.8),
//     so that a text node ending at an InfoDot is still the entry's text. A piece with a
//     placeholder is a template.
//   - textSource tells where one visitor text came from, after whitespace is collapsed and trimmed:
//       "content" when it equals a content entry, with each placeholder filled by a value of the
//         sources, a content entry or a number, or equals a literal part of a template between
//         placeholders, so that a sentence split across elements around a filled value still
//         counts;
//       "result" when it equals a value of a tapped result (every string at any depth, every key,
//         the listing as shown included, numbers and true or false as text, the UI date form of an
//         ISO date, a file reference without its "file:" or fixtures/check-demo/ prefix, and an
//         object as JSON), or of a demo listing, or the exit code or error class of 04:8.7, or the
//         file of the worker's "failed" message of 04:8.6;
//       "build" when it equals a value of build-info.json, build-evidence.json or
//         replay-hashes.json (keys of replay-hashes.json included, being file names), or one of the
//         two parts of such a value split at its first full stop, question mark, exclamation mark or
//         colon followed by a space, as the Build_Panel shows a long evidence row (04:19.5, task 13.3);
//       "content" also when it is a run of such texts with nothing between them but spaces, as
//         the textContent of a live region (read whole by the test) is;
//       null otherwise.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export type TextOrigin = "content" | "result" | "build";

export interface ContentIndex {
  readonly files: readonly string[]; // paths relative to the repository root
  readonly literals: ReadonlySet<string>; // entries and parts with no placeholder, collapsed
  readonly templates: readonly (readonly string[])[]; // literal pieces around each placeholder
  readonly months: readonly string[] | null; // the UI month words, January first
  readonly listings: readonly unknown[]; // the demo listings as shown
}

export interface TextSources {
  readonly results: readonly unknown[];          // the result messages tapped from the worker
  readonly checkErrors: readonly { exitCode: number | null; errorClass: string | null }[];
  // The file a worker "failed" message names (04:8.6; task 8.4 names a failed runtime file).
  readonly failedFiles?: readonly string[];
  readonly buildFiles: readonly unknown[];       // build-info.json, build-evidence.json, replay-hashes.json as served
}

const NOT_SHOWN = new Set(["content/haunted-directory/forbidden-words.json"]);
const GLOSSARY_FILE = "content/glossary.json";
const DATES_FILE = "content/haunted-directory/dates.json";
const DEMO_DIR = "fixtures/check-demo/";
const DEMO_MANIFEST = "fixtures/check-demo/demo-synthetic.json";
// The listing keys in the order the paste box example shows them (src/ui/paste-box.ts).
const LISTING_KEYS = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"];
const PLACEHOLDER = /\{[a-zA-Z]+\}/;
const NUMBER = String.raw`\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?`;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/;

const collapse = (s: string): string => s.replace(/\s+/g, " ").trim();
const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function readText(repoRoot: string, rel: string): string {
  return readFileSync(join(repoRoot, rel), "utf8");
}

function readJson(repoRoot: string, rel: string): unknown {
  try {
    return JSON.parse(readText(repoRoot, rel)) as unknown;
  } catch (e) {
    throw new Error(`${rel}: not valid JSON (${(e as Error).message})`);
  }
}

function walkFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walkFiles(full) : [full];
  });
}

function strings(value: unknown, out: string[]): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) strings(v, out);
  else if (typeof value === "object" && value !== null) for (const v of Object.values(value)) strings(v, out);
  return out;
}

// The end of every whole-word appearance of a glossary term, as the build places InfoDots.
function termEnds(text: string, terms: readonly RegExp[]): number[] {
  const ends = new Set<number>();
  for (const t of terms) for (const m of text.matchAll(t)) ends.add((m.index ?? 0) + m[0].length);
  return [...ends].sort((a, b) => a - b);
}

// The entry, each sentence, and every run of it between two InfoDot cuts.
function parts(entry: string, terms: readonly RegExp[]): string[] {
  const out = new Set<string>();
  const whole = collapse(entry);
  const units = [whole, ...whole.split(/(?<=[.?])\s+(?=\S)/)];
  for (const unit of units) {
    const cuts = [0, ...termEnds(unit, terms).filter((e) => e > 0 && e < unit.length), unit.length];
    for (let i = 0; i < cuts.length; i++) {
      for (let j = i + 1; j < cuts.length; j++) {
        const piece = unit.slice(cuts[i], cuts[j]).trim();
        if (piece !== "") out.add(piece);
      }
    }
  }
  return [...out];
}

export function loadContentIndex(repoRoot: string): ContentIndex {
  const contentDir = join(repoRoot, "content");
  const files = walkFiles(contentDir)
    .map((full) => relative(repoRoot, full).split(sep).join("/"))
    .filter((f) => !NOT_SHOWN.has(f) && (f.endsWith(".json") || f.endsWith(".md")))
    .sort();

  const entries: string[] = [];
  for (const file of files) {
    if (file.endsWith(".md")) entries.push(...readText(repoRoot, file).split(/\r?\n\s*\r?\n/));
    else strings(readJson(repoRoot, file), entries);
  }

  const glossary = existsSync(join(repoRoot, GLOSSARY_FILE)) ? readJson(repoRoot, GLOSSARY_FILE) : [];
  const glossaryEntries = Array.isArray(glossary) ? glossary : ((glossary as { entries?: unknown }).entries ?? []);
  const terms = (Array.isArray(glossaryEntries) ? glossaryEntries : [])
    .map((e) => (e as { term?: unknown }).term)
    .filter((t): t is string => typeof t === "string" && t.trim() !== "")
    .map((t) => new RegExp(`(?<![A-Za-z0-9-])${escapeRegExp(t)}(?![A-Za-z0-9-])`, "gi"));

  const literals = new Set<string>();
  const templates: string[][] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    for (const piece of parts(entry, terms)) {
      if (!PLACEHOLDER.test(piece)) {
        literals.add(piece);
        continue;
      }
      if (seen.has(piece)) continue;
      seen.add(piece);
      const pieces = piece.split(PLACEHOLDER);
      templates.push(pieces);
      for (const p of pieces) if (p.trim() !== "") literals.add(collapse(p));
    }
  }

  const dates = readJson(repoRoot, DATES_FILE) as { months?: unknown };
  const months = Array.isArray(dates.months) && dates.months.length === 12 ? (dates.months as string[]) : null;

  const manifest = readJson(repoRoot, DEMO_MANIFEST) as { listings?: { listing?: unknown }[] };
  const listings = (manifest.listings ?? [])
    .map((l) => l.listing)
    .filter((p): p is string => typeof p === "string" && p.startsWith(DEMO_DIR) && !p.includes(".."))
    .map((p) => readJson(repoRoot, p));

  return { files, literals, templates, months, listings };
}

function uiDate(iso: string, months: readonly string[] | null): string | null {
  const m = months ? ISO_DATE.exec(iso) : null;
  if (!m || !months) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${months[month - 1]} ${day}, ${m[1]}`;
}

const has = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);

// Every value of a result or listing as the page can show it: `out` gets the values a placeholder
// may take, `json` each object as JSON (the paste box example shows a listing so).
function addValues(value: unknown, out: Set<string>, json: Set<string>, months: readonly string[] | null): void {
  if (typeof value === "string") {
    const s = collapse(value);
    if (s === "") return;
    out.add(s);
    const date = uiDate(s, months);
    if (date !== null) out.add(date);
    let file = s.startsWith("file:") ? s.slice("file:".length) : s;
    if (file !== s) out.add(file);
    if (file.startsWith(DEMO_DIR)) {
      file = file.slice(DEMO_DIR.length);
      out.add(file);
    }
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    out.add(String(value));
    return;
  }
  if (Array.isArray(value)) {
    json.add(collapse(JSON.stringify(value)));
    for (const v of value) addValues(v, out, json, months);
    return;
  }
  if (typeof value === "object" && value !== null) {
    const obj = value as Record<string, unknown>;
    json.add(collapse(JSON.stringify(obj)));
    json.add(collapse(JSON.stringify(obj, null, 2)));
    if (LISTING_KEYS.some((k) => has(obj, k))) {
      const ordered: Record<string, unknown> = {};
      for (const k of LISTING_KEYS) if (has(obj, k)) ordered[k] = obj[k];
      json.add(collapse(JSON.stringify(ordered, null, 2)));
    }
    for (const [k, v] of Object.entries(obj)) {
      out.add(k);
      addValues(v, out, json, months);
    }
  }
}

interface Prepared {
  readonly result: ReadonlySet<string>;
  readonly build: ReadonlySet<string>;
  readonly fillSource: string; // one placeholder value, as a regular expression
}

const prepared = new WeakMap<TextSources, WeakMap<ContentIndex, Prepared>>();

function prepare(index: ContentIndex, sources: TextSources): Prepared {
  let byIndex = prepared.get(sources);
  if (!byIndex) {
    byIndex = new WeakMap();
    prepared.set(sources, byIndex);
  }
  const hit = byIndex.get(index);
  if (hit) return hit;

  const fills = new Set<string>();
  const resultJson = new Set<string>();
  for (const r of sources.results) addValues(r, fills, resultJson, index.months);
  for (const l of index.listings) addValues(l, fills, resultJson, index.months);
  for (const file of sources.failedFiles ?? []) fills.add(collapse(file));
  for (const e of sources.checkErrors) {
    if (e.exitCode !== null) fills.add(String(e.exitCode));
    if (e.errorClass !== null) fills.add(collapse(e.errorClass));
  }
  const result = new Set([...fills, ...resultJson]);
  const buildFills = new Set<string>();
  const buildJson = new Set<string>();
  for (const b of sources.buildFiles) addValues(b, buildFills, buildJson, index.months);
  for (const s of [...buildFills]) {
    const m = /[.?!:](?=\s)/.exec(s);
    if (m === null) continue;
    for (const part of [s.slice(0, m.index + 1), s.slice(m.index + 1)].map(collapse)) if (part !== "") buildFills.add(part);
  }
  const build = new Set([...buildFills, ...buildJson]);

  // A placeholder takes a value of the sources, a content entry with no placeholder, or a number.
  const values = [...new Set([...fills, ...buildFills, ...index.literals])].filter((v) => v !== "").sort((a, b) => b.length - a.length);
  const fillSource = `(?:${[...values.map(escapeRegExp), NUMBER].join("|")})`;
  const p: Prepared = { result, build, fillSource };
  byIndex.set(index, p);
  return p;
}

// Each template as a whole-text pattern and as a sticky pattern that matches at one position.
const compiled = new WeakMap<Prepared, Map<readonly string[], { whole: RegExp; at: RegExp }>>();

function templateRes(pieces: readonly string[], p: Prepared): { whole: RegExp; at: RegExp } {
  let cache = compiled.get(p);
  if (!cache) {
    cache = new Map();
    compiled.set(p, cache);
  }
  let res = cache.get(pieces);
  if (!res) {
    // Whitespace at a piece edge next to a placeholder stays optional once collapsed.
    let pattern = "";
    pieces.forEach((piece, i) => {
      const lead = i > 0 && /^\s/.test(piece) ? String.raw`\s?` : "";
      const trail = i < pieces.length - 1 && /\s$/.test(piece) ? String.raw`\s?` : "";
      pattern += lead + escapeRegExp(collapse(piece)) + trail;
      if (i < pieces.length - 1) pattern += p.fillSource;
    });
    res = { whole: new RegExp(`^${pattern}$`), at: new RegExp(pattern, "y") };
    cache.set(pieces, res);
  }
  return res;
}

function single(t: string, index: ContentIndex, p: Prepared): TextOrigin | null {
  if (index.literals.has(t)) return "content";
  if (p.result.has(t)) return "result";
  if (p.build.has(t)) return "build";
  for (const pieces of index.templates) {
    // Cheap guard: every literal piece must occur in the text.
    if (!pieces.every((piece) => t.includes(collapse(piece)))) continue;
    if (templateRes(pieces, p).whole.test(t)) return "content";
  }
  return null;
}

const knownLists = new WeakMap<Prepared, string[]>();

// A live region is read as a whole (its textContent), so its text is the texts of its elements
// run together. It counts when it splits, from the start, into texts that each have a source.
function isRun(t: string, index: ContentIndex, p: Prepared): boolean {
  let known = knownLists.get(p);
  if (!known) {
    known = [...new Set([...index.literals, ...p.result, ...p.build])].filter((s) => s !== "").sort((a, b) => b.length - a.length);
    knownLists.set(p, known);
  }
  const reached = new Set<number>([0]);
  for (let i = 0; i <= t.length; i++) {
    if (!reached.has(i)) continue;
    let at = i;
    while (at < t.length && t[at] === " ") at++;
    if (at === t.length) return true;
    for (const s of known) if (t.startsWith(s, at)) reached.add(at + s.length);
    for (const pieces of index.templates) {
      const re = templateRes(pieces, p).at;
      re.lastIndex = at;
      const m = re.exec(t);
      if (m && m[0].length > 0) reached.add(at + m[0].length);
    }
  }
  return false;
}

export function textSource(text: string, index: ContentIndex, sources: TextSources): TextOrigin | null {
  const t = collapse(text);
  if (t === "") return "content";
  const p = prepare(index, sources);
  const origin = single(t, index, p);
  if (origin !== null) return origin;
  return isRun(t, index, p) ? "content" : null;
}
