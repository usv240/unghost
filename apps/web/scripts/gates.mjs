// Build gates (spec 04 task 2.3), run at the end of `npm run build` by build.mjs, and on their own
// with `node scripts/gates.mjs`. Any finding fails the build with the file named.
// Validates: 04:12.2, 04:12.7, 04:13.5, 04:17.8, 04:17.9, 04:19.16.
//
// What is scanned:
// - Built files: every file under dist/, read as text when it is UTF-8 with no NUL byte, opened when it
//   is a zip (wheels, the Deactivation File and the workbook inside it), up to three levels deep.
//   A file is skipped only when it is one of the pinned third-party payload files: its path is
//   pyodide/<file> or wheels/<file> of an engine-lock.json entry and its SHA-256 equals the pinned
//   value. Those bytes are fixed by the lock and checked by the build. The unghost wheel is ours and is
//   opened and scanned in full.
// - The repository URL gate (04:19.16) scans every file under apps/web/ except node_modules/ and
//   vendor/ (gitignored third-party downloads), with the same pinned payload files skipped.
//
// The gates:
// - inline-script (04:13.5), on each .html or .htm file: a <script> element with any non-space
//   content; any attribute whose name starts with "on"; any attribute value that starts with
//   "javascript:" once entities are decoded and spaces and control characters removed.
// - noindex (04:12.7), on each .html or .htm file: a <meta name="robots"> element whose content
//   holds the token noindex must be present.
// - nucc (04:17.8): a path segment (in dist/ or inside a zip) containing "nucc" in any case, or a
//   NUCC-format taxonomy code in any scanned text: 3 digits, 6 digits or capital letters, then "X",
//   with no letter or digit on either side. The synthetic codes start "SYN" and never match.
// - npi (04:17.9, 04:12.2): NPI fields found by field name, never by a 10-digit pattern. In JSON:
//   the value of every key named npi or ending in _npi (any case), of every key named number (the
//   NPPES result field), and the number and npi query parameters of every URL string. In CSV: the
//   column whose header is NPI. In a workbook: the cells below a header cell NPI. A value that starts
//   with 1 or 2 fails. A JSON file that does not parse fails, because its fields cannot be checked.
// - repository-url (04:19.16): a forge URL of the form host/<owner>/<repo> on github.com,
//   gitlab.com, bitbucket.org or codeberg.org (with https, http, git+https, git or ssh prefixes, or
//   git@host:owner/repo). Allowed only in build.config.json, in the value of a "url" key of
//   engine-lock.json (pinned third-party downloads, such as the Pyodide release tarball), and in the
//   third-party package entries of package-lock.json (packages["node_modules/..."], written by npm:
//   funding and repository pages of dependencies). When build.config.json sets repositoryUrl, its
//   owner and repository may appear nowhere else, those allowed places included, except as the
//   "repositoryUrl" value of dist/build-info.json, which the build copies from the config, and the
//   string cells of the shipped evidence rows in dist/build-evidence.json (lastRows), which quote
//   .kiro/EVIDENCE.md as written (04:19.5).
// - font (04:17.4, task 6.1): dist/fonts/<font.file> and dist/fonts/OFL.txt exist and their SHA-256
//   equal font.sha256 and font.oflSha256 of engine-lock.json. Both are pinned third-party files, so
//   when they match they are skipped by the other gates, like the Pyodide payload.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateRawSync } from "node:zlib";

const MAX_ZIP_DEPTH = 3;
const MAX_ENTRY_BYTES = 64 * 1024 * 1024;
const SKIP_TOP = new Set(["node_modules", "vendor"]);

const NUCC_CODE = /(?<![0-9A-Za-z])[0-9]{3}[0-9A-Z]{6}X(?![0-9A-Za-z])/g;
const FORGE_URL =
  /(?:(?:git\+)?https?:\/\/|git:\/\/|ssh:\/\/(?:git@)?|git@)?(?:www\.)?(github\.com|gitlab\.com|bitbucket\.org|codeberg\.org)[/:]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/gi;

const posix = (p) => p.split(sep).join("/");

// ---------------------------------------------------------------- reading

const utf8 = new TextDecoder("utf-8", { fatal: true });

function asText(bytes) {
  if (bytes.includes(0)) return null;
  try {
    return utf8.decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    return null;
  }
}

function isZip(bytes) {
  return bytes.length >= 22 && bytes.readUInt32LE(0) === 0x04034b50;
}

// Central directory names and a reader for each entry (stored or deflated). Also used by build.mjs
// to take the font out of its pinned release asset.
export function zipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("no end of central directory");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad central directory");
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    entries.push({
      name,
      read() {
        if (size > MAX_ENTRY_BYTES) throw new Error(`entry ${name} is over ${MAX_ENTRY_BYTES} bytes`);
        const start = localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
        const data = buf.subarray(start, start + compSize);
        if (method === 0) return Buffer.from(data);
        if (method === 8) return inflateRawSync(data, { maxOutputLength: MAX_ENTRY_BYTES });
        throw new Error(`entry ${name} uses zip method ${method}`);
      },
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function walk(dir, root, skipTop) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = posix(relative(root, full));
    if (skipTop && SKIP_TOP.has(rel.split("/")[0])) continue;
    if (entry.isDirectory()) out.push(...(await walk(full, root, skipTop)));
    else if (entry.isFile()) out.push(full);
  }
  return out.sort();
}

// Pinned payload: dist-relative path to SHA-256, from engine-lock.json.
function pinnedPayload(lock) {
  const pinned = new Map();
  for (const f of lock.pyodide?.files ?? []) pinned.set(`pyodide/${f.file}`, f.sha256);
  for (const w of lock.wheels ?? []) pinned.set(`wheels/${w.file}`, w.sha256);
  for (const [file, sha256] of lockedFontFiles(lock)) pinned.set(`fonts/${file}`, sha256);
  return pinned;
}

// The font and its licence file, dist/fonts/-relative name to locked SHA-256 (task 6.1, 04:17.4).
function lockedFontFiles(lock) {
  const font = lock.font;
  if (!font?.file) return [];
  return [[font.file, font.sha256], ["OFL.txt", font.oflSha256]];
}

// font (04:17.4): dist/fonts/ holds the locked font and OFL.txt, each with its locked SHA-256.
async function fontFindings(lock, distDir, distRel) {
  const out = [];
  for (const [file, sha256] of lockedFontFiles(lock)) {
    const rel = `${distRel}/fonts/${file}`;
    const path = join(distDir, "fonts", file);
    if (!existsSync(path)) {
      out.push({ gate: "font", file: rel, detail: `${rel} is missing; engine-lock.json locks it (04:17.4)` });
      continue;
    }
    const measured = createHash("sha256").update(await readFile(path)).digest("hex");
    if (measured !== sha256) {
      out.push({ gate: "font", file: rel, detail: `${rel} has SHA-256 ${measured}; engine-lock.json locks ${sha256} (04:17.4)` });
    }
  }
  return out;
}

// Each scanned unit: { name (shown in findings), path (segments checked by the nucc gate), text }.
// Zips are opened; binary files that are not zips give no text.
function* units(name, inner, bytes, depth, problems) {
  if (isZip(bytes)) {
    if (depth >= MAX_ZIP_DEPTH) {
      problems.push({ name, detail: `${name} nests zips deeper than ${MAX_ZIP_DEPTH} levels and cannot be checked` });
      return;
    }
    let entries;
    try {
      entries = zipEntries(bytes);
    } catch (error) {
      problems.push({ name, detail: `${name} could not be opened as a zip (${error.message})` });
      return;
    }
    for (const e of entries) {
      if (e.name.endsWith("/")) continue;
      const entryName = `${name}!${e.name}`;
      let data;
      try {
        data = e.read();
      } catch (error) {
        problems.push({ name: entryName, detail: `${entryName} could not be read (${error.message})` });
        continue;
      }
      yield { name: entryName, inner: [...inner, e.name], kind: "entry", bytes: data };
      yield* units(entryName, [...inner, e.name], data, depth + 1, problems);
    }
    return;
  }
  const text = asText(bytes);
  if (text !== null) yield { name, inner, kind: "text", text };
}

// ---------------------------------------------------------------- html gates

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", colon: ":", tab: "\t", newline: "\n" };

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);?/gi, (m, body) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[body.toLowerCase()] ?? m;
  });
}

const TAG = /<([a-zA-Z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const ATTR = /([^\s"'>/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;

function htmlFindings(name, html) {
  const findings = [];
  const body = html.replace(/<!--[\s\S]*?-->/g, "");
  const inline = (why) => findings.push({ gate: "inline-script", detail: `${name}: ${why} (04:13.5)` });

  for (const m of body.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    if (m[1].trim() !== "") inline("a <script> element has inline content");
  }
  let robots = false;
  for (const tag of body.matchAll(TAG)) {
    const tagName = tag[1].toLowerCase();
    const attrs = {};
    for (const a of tag[2].matchAll(ATTR)) {
      const attr = a[1].toLowerCase();
      const raw = a[2] ?? "";
      const value = decodeEntities(raw.replace(/^["']|["']$/g, ""));
      attrs[attr] = value;
      if (attr.startsWith("on")) inline(`<${tagName}> has the event handler attribute ${attr}`);
      // eslint-disable-next-line no-control-regex
      if (/^javascript:/i.test(value.replace(/[\u0000-\u0020\u007f]+/g, ""))) {
        inline(`<${tagName} ${attr}> holds a javascript: URL`);
      }
    }
    if (tagName === "meta" && (attrs.name ?? "").toLowerCase() === "robots"
      && (attrs.content ?? "").toLowerCase().split(/[\s,]+/).includes("noindex")) robots = true;
  }
  if (!robots) findings.push({ gate: "noindex", detail: `${name}: no <meta name="robots" content="noindex"> element (04:12.7)` });
  return findings;
}

// ---------------------------------------------------------------- npi gate

function isNpiKey(key) {
  const k = key.toLowerCase();
  return k === "npi" || k.endsWith("_npi") || k === "number";
}

function badNpi(value) {
  if (value === null || value === undefined) return false;
  if (typeof value !== "string" && typeof value !== "number") return false;
  return /^[12]/.test(String(value).trim());
}

function urlNpiValues(text) {
  if (!/^[a-z][a-z0-9+.-]*:\/\/|^\//i.test(text) || !text.includes("?")) return [];
  try {
    const u = new URL(text, "https://placeholder.invalid/");
    return [...u.searchParams].filter(([k]) => ["number", "npi"].includes(k.toLowerCase())).map(([, v]) => v);
  } catch {
    return [];
  }
}

function jsonNpiFindings(name, value) {
  const bad = [];
  const visit = (node, path) => {
    if (Array.isArray(node)) return node.forEach((v, i) => visit(v, `${path}[${i}]`));
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        const p = path ? `${path}.${k}` : k;
        if (isNpiKey(k) && badNpi(v)) bad.push(p);
        visit(v, p);
      }
      return;
    }
    if (typeof node === "string" && urlNpiValues(node).some(badNpi)) bad.push(`${path} (URL query)`);
  };
  visit(value, "");
  return bad.map((p) => ({ gate: "npi", detail: `${name}: the NPI field ${p} starts with 1 or 2 (04:17.9)` }));
}

function csvRows(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// Rows of cells; any cell equal to "NPI" makes its column an NPI column for the rows below it.
function npiColumnFindings(name, rows, where) {
  const findings = [];
  const columns = new Set();
  rows.forEach((row, r) => {
    for (const c of columns) {
      if (badNpi(row[c])) findings.push({ gate: "npi", detail: `${name}: the NPI ${where} at row ${r + 1} starts with 1 or 2 (04:17.9)` });
    }
    row.forEach((cell, c) => { if (String(cell ?? "").trim().toLowerCase() === "npi") columns.add(c); });
  });
  return findings;
}

function unescapeXml(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

function columnIndex(ref) {
  let n = 0;
  for (const ch of ref.replace(/[0-9]/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

// A workbook opened from a zip: its shared strings and sheet cells, as rows.
function workbookRows(entries) {
  const shared = [];
  const sst = entries.get("xl/sharedStrings.xml");
  if (sst) {
    for (const si of sst.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      shared.push(unescapeXml([...si[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")));
    }
  }
  const sheets = [];
  for (const [entry, xml] of entries) {
    if (!/^xl\/worksheets\/[^/]+\.xml$/.test(entry)) continue;
    const rows = [];
    for (const rowMatch of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const row = [];
      for (const c of rowMatch[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+)[0-9]+"/.exec(c[1])?.[1];
        const type = /\bt="([^"]+)"/.exec(c[1])?.[1];
        const inner = c[2] ?? "";
        let value = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
        if (type === "s" && value !== undefined) value = shared[Number(value)];
        else if (type === "inlineStr") value = [...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("");
        if (value !== undefined) row[ref ? columnIndex(ref) : row.length] = unescapeXml(value);
      }
      rows.push(row);
    }
    sheets.push({ entry, rows });
  }
  return sheets;
}

// ---------------------------------------------------------------- repository url gate

function forgeUrls(text) {
  return [...text.matchAll(FORGE_URL)].map((m) => ({
    url: m[0],
    slug: `${m[1].toLowerCase()}/${m[2].toLowerCase()}/${m[3].toLowerCase().replace(/\.git$/, "")}`,
  }));
}

function ownSlug(repositoryUrl) {
  if (typeof repositoryUrl !== "string") return null;
  return forgeUrls(repositoryUrl)[0]?.slug ?? null;
}

// URLs at allowed places of the two lock files: [path, value] pairs of string values.
function jsonStrings(value) {
  const out = [];
  const visit = (node, path) => {
    if (Array.isArray(node)) return node.forEach((v, i) => visit(v, [...path, String(i)]));
    if (node && typeof node === "object") return Object.entries(node).forEach(([k, v]) => visit(v, [...path, k]));
    if (typeof node === "string") out.push([path, node]);
  };
  visit(value, []);
  return out;
}

function allowedPlace(rel, path) {
  if (rel === "engine-lock.json") return path[path.length - 1] === "url";
  if (rel === "package-lock.json") return path[0] === "packages" && (path[1] ?? "").startsWith("node_modules/");
  return false;
}

function repositoryFindings(rel, name, text, own) {
  const urls = forgeUrls(text);
  if (urls.length === 0) return [];
  const finding = (u, why) => ({ gate: "repository-url", detail: `${name}: ${why} ${u.url} (04:19.16)` });
  // dist/build-info.json carries the repository URL of build.config.json under "repositoryUrl", as
  // the design's data model requires; that one value, equal to the config, is allowed (Dec 2, 2026).
  if (rel === "dist/build-info.json" && own) {
    let info;
    try {
      info = JSON.parse(text);
    } catch {
      return urls.map((u) => finding(u, "holds a repository URL and does not parse as JSON:"));
    }
    const rest = JSON.stringify({ ...info, repositoryUrl: null });
    if (ownSlug(info.repositoryUrl) === own && forgeUrls(rest).length === 0) return [];
    return urls.map((u) => finding(u, "holds a repository URL outside its repositoryUrl value:"));
  }
  // dist/build-evidence.json ships the last ten rows of .kiro/EVIDENCE.md as written (04:19.5,
  // 04:19.9, 04:19.10). A row may quote a URL, such as the issue the pbt-failure-to-evidence hook
  // opened; a quoted record is not a second repository URL value. URLs are allowed only in the string
  // cells of lastRows; anywhere else in the file they fail (CI run 46930103802, Dec 2, 2026).
  if (rel === "dist/build-evidence.json") {
    let strings;
    try {
      strings = jsonStrings(JSON.parse(text));
    } catch {
      return urls.map((u) => finding(u, "holds a repository URL and does not parse as JSON:"));
    }
    const ROW_CELLS = new Set(["timestamp", "kind", "ref", "sentence"]);
    const inRow = (path) => path.length === 3 && path[0] === "lastRows" && /^\d+$/.test(path[1]) && ROW_CELLS.has(path[2]);
    const out = [];
    for (const [path, s] of strings) {
      if (inRow(path)) continue;
      for (const u of forgeUrls(s)) out.push(finding(u, `holds a repository URL at ${path.join(".")}, outside a shipped evidence row:`));
    }
    const inValues = strings.reduce((n, [, s]) => n + forgeUrls(s).length, 0);
    if (inValues < urls.length) out.push(finding(urls[0], "holds a repository URL outside a string value:"));
    return out;
  }
  if (rel === "engine-lock.json" || rel === "package-lock.json") {
    let strings;
    try {
      strings = jsonStrings(JSON.parse(text));
    } catch {
      return urls.map((u) => finding(u, "holds a repository URL and does not parse as JSON:"));
    }
    const out = [];
    for (const [path, s] of strings) {
      for (const u of forgeUrls(s)) {
        if (own && u.slug === own) out.push(finding(u, "holds the project repository URL, which belongs only in build.config.json:"));
        else if (!allowedPlace(rel, path)) out.push(finding(u, `holds a repository URL at ${path.join(".")}:`));
      }
    }
    // Keys can hold URLs too; count any URL text not found among the values.
    const inValues = strings.reduce((n, [, s]) => n + forgeUrls(s).length, 0);
    if (inValues < urls.length) out.push(finding(urls[0], "holds a repository URL outside a string value:"));
    return out;
  }
  return urls.map((u) => finding(u, own && u.slug === own
    ? "holds the project repository URL, which belongs only in build.config.json:"
    : "holds a repository URL; the only one under apps/web/ is repositoryUrl in build.config.json:"));
}

// ---------------------------------------------------------------- run

/**
 * Run every gate. Returns findings { gate, file, detail }; an empty list means the build passes.
 * `file` is the path relative to webRoot (for a zip entry, the zip's path).
 */
export async function runGates({ webRoot, distDir = join(webRoot, "dist") }) {
  const findings = [];
  const add = (gate, file, detail) => findings.push({ gate, file, detail });
  const lock = JSON.parse(await readFile(join(webRoot, "engine-lock.json"), "utf8"));
  const config = JSON.parse(await readFile(join(webRoot, "build.config.json"), "utf8"));
  const own = ownSlug(config.repositoryUrl);
  const pinned = pinnedPayload(lock);
  if (!existsSync(distDir)) {
    add("build", posix(relative(webRoot, distDir)), `${posix(relative(webRoot, distDir))} does not exist; run the build first`);
    return findings;
  }
  const distRel = posix(relative(webRoot, distDir));
  const inDist = (rel) => rel === distRel || rel.startsWith(`${distRel}/`);
  findings.push(...(await fontFindings(lock, distDir, distRel)));

  for (const path of await walk(webRoot, webRoot, true)) {
    const rel = posix(relative(webRoot, path));
    const bytes = await readFile(path);
    const distPath = inDist(rel) ? rel.slice(distRel.length + 1) : null;
    if (distPath !== null && pinned.has(distPath)
      && createHash("sha256").update(bytes).digest("hex") === pinned.get(distPath)) continue;

    const problems = [];
    if (distPath !== null && distPath.split("/").some((s) => s.toLowerCase().includes("nucc"))) {
      add("nucc", rel, `${rel}: the path names NUCC; no NUCC file ships (04:17.8)`);
    }
    for (const u of units(rel, [], bytes, 0, problems)) {
      if (u.kind === "entry") {
        if (distPath !== null && u.inner.some((p) => p.split("/").some((s) => s.toLowerCase().includes("nucc")))) {
          add("nucc", rel, `${u.name}: the path names NUCC; no NUCC file ships (04:17.8)`);
        }
        continue;
      }
      if (rel !== "build.config.json") {
        for (const f of repositoryFindings(u.inner.length ? "" : rel, u.name, u.text, own)) add(f.gate, rel, f.detail);
      }
      if (distPath === null) continue;

      const leaf = (u.inner.length ? u.inner[u.inner.length - 1] : distPath).toLowerCase();
      if (/\.html?$/.test(leaf)) for (const f of htmlFindings(u.name, u.text)) add(f.gate, rel, f.detail);
      for (const m of u.text.matchAll(NUCC_CODE)) {
        add("nucc", rel, `${u.name}: holds the NUCC-format taxonomy code ${m[0]}; no NUCC code ships (04:17.8)`);
      }
      if (leaf.endsWith(".json")) {
        let value;
        try {
          value = JSON.parse(u.text);
        } catch (error) {
          add("npi", rel, `${u.name}: does not parse as JSON, so its NPI fields cannot be checked (${error.message})`);
          continue;
        }
        for (const f of jsonNpiFindings(u.name, value)) add(f.gate, rel, f.detail);
      } else if (leaf.endsWith(".csv")) {
        for (const f of npiColumnFindings(u.name, csvRows(u.text), "column")) add(f.gate, rel, f.detail);
      }
    }
    // Workbooks: gather their XML parts, then read the NPI column.
    if (distPath !== null && isZip(bytes)) {
      for (const f of workbookFindings(rel, bytes)) add(f.gate, rel, f.detail);
    }
    // A zip that cannot be opened cannot be checked by any gate, so it fails on its own.
    for (const p of problems) add("unreadable", rel, p.detail);
  }
  return findings;
}

function workbookFindings(name, bytes, depth = 0) {
  const out = [];
  if (depth >= MAX_ZIP_DEPTH) return out;
  let entries;
  try {
    entries = zipEntries(bytes);
  } catch {
    return out;
  }
  const xml = new Map();
  for (const e of entries) {
    if (e.name.startsWith("xl/") && e.name.endsWith(".xml")) xml.set(e.name, asText(e.read()) ?? "");
  }
  if (xml.size) {
    for (const sheet of workbookRows(xml)) {
      out.push(...npiColumnFindings(`${name}!${sheet.entry}`, sheet.rows, "cell"));
    }
  }
  for (const e of entries) {
    if (e.name.endsWith("/") || e.name.startsWith("xl/")) continue;
    let data;
    try { data = e.read(); } catch { continue; }
    if (isZip(data)) out.push(...workbookFindings(`${name}!${e.name}`, data, depth + 1));
  }
  return out;
}

export function formatFindings(findings) {
  return findings.map((f) => `  [${f.gate}] ${f.detail}`).join("\n");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const webRoot = fileURLToPath(new URL("..", import.meta.url));
  runGates({ webRoot }).then((findings) => {
    if (findings.length) {
      console.error(`Build gates failed with ${findings.length} findings:\n${formatFindings(findings)}`);
      process.exit(1);
    }
    console.log("Build gates passed: inline-script, noindex, nucc, npi, repository-url, font");
  }).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
