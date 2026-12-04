// The page copy loader (spec 04 task 2.10; 04:2.11, 04:7.6, 04:7.11). It reads the files under
// content/haunted-directory/, checks that each holds one entry per value spec 02 defines, and
// returns the SiteContent object of src/ui/content.ts. The build defines it for main.ts, so a
// missing entry fails the build and the page never shows a raw code in place of words.
// Task 3.4 added states.json, the words of the page states, returned as `states`.
// Task 3.5 added technical.json, the words of the Simple and Technical view, returned as
// `ui.technical`.
// Task 4.2 added report.json, the words of the report of requirement 10, returned as `report`.
// Task 5.2 added guide.json, the Ghost_Guide lines of 04:7.5, returned as `guide`.
//
// The spec 02 value sets are read from the engine's own source, so a new signal, status, source
// or label in spec 02 fails this build until content/ has words for it:
//   - signals: the SIGNALS table of services/pipeline/src/unghost/check/signals.py;
//   - statuses and sources: the second and third arguments of every reason(...) call there;
//   - labels: LABELS in services/pipeline/src/unghost/check/score.py.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function spec02Values(repoRoot) {
  const checkDir = join(repoRoot, "services", "pipeline", "src", "unghost", "check");
  const signalsPy = await readFile(join(checkDir, "signals.py"), "utf8");
  const scorePy = await readFile(join(checkDir, "score.py"), "utf8");

  const table = /^SIGNALS = \(([\s\S]*?)^\)/m.exec(signalsPy);
  const signals = table ? [...table[1].matchAll(/\(\s*"([a-z_]+)",\s*"(?:hard|soft)",\s*\d+\s*\)/g)].map((m) => m[1]) : [];
  const statuses = new Set();
  const sources = new Set();
  for (const m of signalsPy.matchAll(/\breason\(\s*(?:"[a-z_]+"|[a-z_]+),\s*"([a-z_]+)",\s*"([a-z-]+)"/g)) {
    statuses.add(m[1]);
    sources.add(m[2]);
  }
  const labelsTuple = /^LABELS = \(([^)]*)\)/m.exec(scorePy);
  const labels = labelsTuple ? [...labelsTuple[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]) : [];

  const values = { signals, statuses: [...statuses].sort(), sources: [...sources].sort(), labels };
  for (const [name, list] of Object.entries(values)) {
    if (list.length === 0) throw new Error(`content loader: found no spec 02 ${name} in services/pipeline/src/unghost/check/`);
  }
  return values;
}

async function readObject(dir, file) {
  const path = join(dir, file);
  let data;
  try {
    data = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`content/haunted-directory/${file}: ${error instanceof Error ? error.message : error}`);
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(`content/haunted-directory/${file}: must hold one JSON object`);
  }
  return data;
}

function nonEmpty(value) {
  return typeof value === "string" && value.trim() !== "";
}

// One entry per value, each a non-empty string, and no entry for a value spec 02 does not define.
function exactEntries(file, data, values) {
  const problems = [];
  for (const v of values) {
    if (!Object.prototype.hasOwnProperty.call(data, v)) problems.push(`no entry for "${v}"`);
    else if (!nonEmpty(data[v])) problems.push(`the entry for "${v}" must be a non-empty string`);
  }
  for (const k of Object.keys(data)) if (!values.includes(k)) problems.push(`"${k}" is not a value spec 02 defines`);
  if (problems.length) throw new Error(`content/haunted-directory/${file}: ${problems.join("; ")}`);
  return Object.fromEntries(values.map((v) => [v, data[v]]));
}

// The string at a dotted path of page.json, required non-empty.
function pick(data, path) {
  let v = data;
  for (const part of path.split(".")) v = v !== null && typeof v === "object" ? v[part] : undefined;
  if (!nonEmpty(v)) throw new Error(`content/haunted-directory/page.json: no entry for "${path}"`);
  return v;
}

const PLACEHOLDERS = {
  progress: ["n", "total"],
  "payoff.headline": ["count", "total"],
  "payoff.part": ["label", "count"],
  "payoff.announce": ["verdict", "headline", "parts"],
  "listing.npi": ["npi"],
  "listing.lastUpdated": ["date"],
  "listing.accepting": ["accepting"],
  "card.score": ["score"],
  "card.reportScore": ["score"],
  "card.firedCount.one": ["count"],
  "card.firedCount.other": ["count"],
  "card.epitaph.dated": ["date"],
  "card.announce": ["name", "label", "score", "count"],
  "card.announceNoName": ["label", "score", "count"],
  "panel.points": ["points"],
  "panel.sourceDate": ["date"],
  "panel.hardRule": ["score"],
  "panel.origin.replayFile": ["file"],
  "panel.origin.built": ["file"],
  "panel.origin.builtSourceSha256": ["sha"],
  "candidates.prompt": ["total"],
  "candidates.picked": ["npi"],
  "candidates.notRecorded": ["npi"],
  "paste.tooLarge": ["bytes", "limit"],
  "paste.invalidJson": ["line", "column"],
  "paste.notObject": ["found"],
  "paste.unknownKey": ["key"],
  "paste.nestedValue": ["key", "found"],
  "paste.npiNotRecorded": ["npi"],
};

// states.json (task 3.4): the words of the page states of requirement 8, each required non-empty
// with its placeholders. The step keys are the worker's FailedStep codes plus "timeout".
const STATE_PATHS = {
  "status.engineLoading": [],
  "status.notChecked": [],
  "status.checksQueued": ["count"],
  "status.engineFailed": [],
  loadingProgress: ["loaded", "total"],
  failedStep: ["step"],
  failedFile: ["file"],
  "steps.loadPyodide": [],
  "steps.loadPackage": [],
  "steps.installWheels": [],
  "steps.shims": [],
  "steps.replayHashes": [],
  "steps.placeReplay": [],
  "steps.sha256Gate": [],
  "steps.demoManifest": [],
  "steps.timeout": [],
  stillDemo: [],
  retryLoad: [],
  checkErrorExitCode: ["code"],
  checkErrorClass: ["name"],
  retryCheck: [],
  unavailableLoading: [],
  unavailableFailed: [],
};

function loadStates(data) {
  const at = (path) => {
    let v = data;
    for (const part of path.split(".")) v = v !== null && typeof v === "object" ? v[part] : undefined;
    if (!nonEmpty(v)) throw new Error(`content/haunted-directory/states.json: no entry for "${path}"`);
    for (const name of STATE_PATHS[path]) {
      if (!v.includes(`{${name}}`)) throw new Error(`content/haunted-directory/states.json: "${path}" must hold the placeholder {${name}}`);
    }
    return v;
  };
  const values = Object.fromEntries(Object.keys(STATE_PATHS).map((path) => [path, at(path)]));
  const group = (prefix) =>
    Object.fromEntries(Object.keys(STATE_PATHS).filter((p) => p.startsWith(`${prefix}.`)).map((p) => [p.slice(prefix.length + 1), values[p]]));
  return {
    status: group("status"),
    loadingProgress: values.loadingProgress,
    failedStep: values.failedStep,
    failedFile: values.failedFile,
    steps: group("steps"),
    stillDemo: values.stillDemo,
    retryLoad: values.retryLoad,
    checkErrorExitCode: values.checkErrorExitCode,
    checkErrorClass: values.checkErrorClass,
    retryCheck: values.retryCheck,
    unavailableLoading: values.unavailableLoading,
    unavailableFailed: values.unavailableFailed,
  };
}

// build-panel.json (task 8.3): the words of the Build_Panel, the BuildPanelWords of
// src/ui/build-panel.ts. Every key required non-empty with its placeholders, no other key; the
// 04:19.3 label and the 04:19.14 sentence exact; no label calls a logged failure a bug (04:19.9).
const BUILD_PANEL_KEYS = {
  heading: [], intro: [], pbtLabel: [], revisionsLabel: [], revisionFile: ["count", "path"], sourcesLabel: [],
  commit: ["commit"], rowsHeading: [], rowWhen: ["date", "time"], linksHeading: [], noRepository: [],
  // Task 13.3 (04:19.5, 04:19.17).
  pbtSentence: [], revisionsSentence: [], detailsSummary: [], rowMore: [],
};

function loadBuildPanel(data) {
  const problems = [];
  for (const [k, names] of Object.entries(BUILD_PANEL_KEYS)) {
    if (!nonEmpty(data[k])) problems.push(`no entry for "${k}"`);
    else for (const n of names) if (!data[k].includes(`{${n}}`)) problems.push(`"${k}" must hold the placeholder {${n}}`);
  }
  const paths = data.repositoryPaths;
  if (!Array.isArray(paths) || JSON.stringify(paths) !== JSON.stringify([".kiro/specs/", ".kiro/hooks/", ".kiro/steering/"])) problems.push('"repositoryPaths" must be the three paths of 04:19.13');
  for (const k of Object.keys(data)) if (!(k in BUILD_PANEL_KEYS) && k !== "repositoryPaths") problems.push(`"${k}" is not a Build_Panel entry`);
  if (data.pbtLabel !== "Property test failures logged by the pbt-failure-to-evidence hook") problems.push('"pbtLabel" must be the label of 04:19.3');
  if (data.noRepository !== "Links to the repository appear here once it is published.") problems.push('"noRepository" must be the sentence of 04:19.14');
  for (const [k, v] of Object.entries(data)) if (typeof v === "string" && /\bbugs?\b/i.test(v)) problems.push(`"${k}" calls a logged failure a bug (04:19.9)`);
  if (problems.length) throw new Error(`content/haunted-directory/build-panel.json: ${problems.join("; ")}`);
  return { ...Object.fromEntries(Object.keys(BUILD_PANEL_KEYS).map((k) => [k, data[k]])), repositoryPaths: [...paths] };
}

// real-listing.json (task 16.1, 04:24.1 to 04:24.4): the words of "Check a real listing". Every
// text required non-empty; `{repositoryUrl}` only in a step's code and in `moreUrl`, which must end
// with the README section's anchor; every link to an https URL; no 10-digit number (04:24.4).
const REAL_KEYS = ["heading", "why", "where", "privacy", "steps", "more", "moreUrl"];
const STEP_KEYS = ["text", "code", "linkText", "linkUrl"];

function loadRealListing(data) {
  const file = "content/haunted-directory/real-listing.json";
  const problems = [];
  const text = (path, v, allowUrl = false) => {
    if (!nonEmpty(v)) { problems.push(`no entry for "${path}"`); return ""; }
    const names = placeholderNames(v);
    if (names.some((n) => !allowUrl || n !== "repositoryUrl")) problems.push(`"${path}" must hold ${allowUrl ? "no placeholder but {repositoryUrl}" : "no placeholder"}`);
    if (/(?<!\d)\d{10}(?!\d)/.test(v)) problems.push(`"${path}" holds a 10-digit number (04:24.4)`);
    return v;
  };
  for (const k of Object.keys(data)) if (!REAL_KEYS.includes(k)) problems.push(`"${k}" is not an entry of the section`);
  const steps = Array.isArray(data.steps) ? data.steps.map((s, i) => {
    for (const k of Object.keys(s ?? {})) if (!STEP_KEYS.includes(k)) problems.push(`"steps[${i}].${k}" is not a step field`);
    const step = { text: text(`steps[${i}].text`, s?.text) };
    if (s?.code !== undefined) step.code = text(`steps[${i}].code`, s.code, true);
    if ((s?.linkText === undefined) !== (s?.linkUrl === undefined)) problems.push(`"steps[${i}]" needs both linkText and linkUrl, or neither`);
    if (s?.linkText !== undefined) {
      step.linkText = text(`steps[${i}].linkText`, s.linkText);
      step.linkUrl = text(`steps[${i}].linkUrl`, s.linkUrl);
      if (!/^https:\/\//.test(step.linkUrl)) problems.push(`"steps[${i}].linkUrl" must be an https URL`);
    }
    return step;
  }) : [];
  if (steps.length === 0) problems.push('"steps" must be a list of steps (04:24.3)');
  const words = {
    heading: text("heading", data.heading),
    why: text("why", data.why),
    where: text("where", data.where),
    privacy: text("privacy", data.privacy),
    steps,
    more: text("more", data.more),
    moreUrl: text("moreUrl", data.moreUrl, true),
  };
  if (words.moreUrl && words.moreUrl !== "{repositoryUrl}#check-a-real-listing") problems.push('"moreUrl" must be {repositoryUrl}#check-a-real-listing, the README section');
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
  return words;
}

// real-npi.json (spec 08, 08:6.5 to 08:6.7): the words of "Check a real NPI". Every key required
// non-empty, no other key; only "limited" holds a placeholder, {seconds}; no 10-digit number.
const REAL_NPI_KEYS = ["heading", "intro", "privacy", "npiLabel", "nameLabel", "addressLabel", "phoneLabel", "button", "invalid",
  "needEngine", "asking", "checking", "limited", "upstream", "unreachable", "checkFailed", "done", "limits",
  // spec 09 (decision 0007): the Deactivation File answer
  "deactListed", "deactNone", "deactUnavailable"];

// Spec 09 (09:4.1 to 09:4.4): the letter's template, from services/letters/templates/ (legal.md), with its
// front matter removed; every citation the front matter lists must appear in the body, and the short
// disclaimer of legal.md verbatim.
const LETTER_TEMPLATE = "services/letters/templates/directory-reliance.md";
const SHORT_DISCLAIMER = "This is a template, not legal advice. Unghost is not a law firm. Check the facts and the plan documents before you send it.";
async function loadLetter(repoRoot, data) {
  const file = "content/haunted-directory/letter.json";
  const keys = ["heading", "intro", "disclaimerLong", "planLabel", "reliedOnLabel", "signatureLabel", "write", "copy", "copied",
    "download", "fileName", "missing", "recordHeading", "recordChecked", "recordListing", "recordResult", "recordSources", "recordHash"];
  const problems = [];
  for (const k of Object.keys(data)) if (!keys.includes(k)) problems.push(`"${k}" is not an entry of the letter`);
  for (const k of keys) if (!nonEmpty(data[k])) problems.push(`no entry for "${k}"`);
  const raw = (await readFile(join(repoRoot, LETTER_TEMPLATE), "utf8")).replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) problems.push(`${LETTER_TEMPLATE}: no front matter`);
  const body = m ? m[2] : "";
  const cites = m ? [...m[1].matchAll(/^\s*- cite: (.+)$/gm)].map((c) => c[1].trim()) : [];
  for (const c of cites) {
    const first = c.split(" and ")[0];
    if (!body.includes(first)) problems.push(`${LETTER_TEMPLATE}: the body never cites ${first}`);
  }
  if (!body.includes(SHORT_DISCLAIMER)) problems.push(`${LETTER_TEMPLATE}: the short disclaimer of legal.md is missing`);
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
  return { words: Object.fromEntries(keys.map((k) => [k, data[k]])), template: body };
}
function loadRealNpi(data) {
  const file = "content/haunted-directory/real-npi.json";
  const problems = [];
  for (const k of Object.keys(data)) if (!REAL_NPI_KEYS.includes(k)) problems.push(`"${k}" is not an entry of the box`);
  const words = {};
  for (const k of REAL_NPI_KEYS) {
    const v = data[k];
    if (!nonEmpty(v)) { problems.push(`no entry for "${k}"`); continue; }
    const names = placeholderNames(v);
    const allowed = k === "limited" ? ["seconds"] : k === "deactListed" ? ["file", "date"] : k === "deactNone" ? ["file"] : [];
    if (names.some((n) => !allowed.includes(n)) || (k === "limited" && !names.includes("seconds"))) problems.push(`"${k}" holds the wrong placeholders`);
    if (/(?<!\d)\d{10}(?!\d)/.test(v)) problems.push(`"${k}" holds a 10-digit number`);
    words[k] = v;
  }
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
  return words;
}

// technical.json (task 3.5): the words of the Simple and Technical view, the TechnicalWords of
// src/ui/content.ts. Every key required non-empty, no other key; no entry holds a placeholder.
// The SafeTransport sentence must say the class is present in the wheel and never constructed on
// the page (04:17.10).
const TECHNICAL_KEYS = ["toggle", "reasonHeading", "signal", "status", "source", "refKey", "versions", "sourceVersions", "safeTransport"];

function loadTechnical(data) {
  const problems = [];
  for (const k of TECHNICAL_KEYS) {
    if (!nonEmpty(data[k])) problems.push(`no entry for "${k}"`);
    else if (/\{[a-z]+\}/.test(data[k])) problems.push(`"${k}" must hold no placeholder`);
  }
  for (const k of Object.keys(data)) if (!TECHNICAL_KEYS.includes(k)) problems.push(`"${k}" is not a Technical view entry`);
  const safe = data.safeTransport;
  if (nonEmpty(safe) && !(safe.includes("SafeTransport") && /present in the .*wheel/.test(safe) && /never constructed on (this|the) page/.test(safe))) {
    problems.push('"safeTransport" must say that SafeTransport is present in the wheel and never constructed on the page (04:17.10)');
  }
  if (problems.length) throw new Error(`content/haunted-directory/technical.json: ${problems.join("; ")}`);
  return Object.fromEntries(TECHNICAL_KEYS.map((k) => [k, data[k]]));
}

// report.json (task 4.2): the words of requirement 10, the ReportWords of src/ui/content.ts.
// Every key required non-empty, no other key, no placeholder. The legal sentence must equal the
// quote of 04:10.4 in the spec 04 requirements and end with the citation of a row of
// .kiro/steering/legal.md marked verified; the disclaimer must equal the short form of legal.md,
// which must equal the quote of 04:10.5. These are the sources properties/04-haunted-directory/
// report-words.ts reads, so a drift in either place fails the build.
// Task 16.7 (04:10.1, 04:10.13): show, hide, panelIntro and copy, the words of the report panel;
// `control` keeps its words and is no longer drawn.
const REPORT_KEYS = ["control", "show", "hide", "panelIntro", "copy", "sampleMarker", "legalSentence", "disclaimer", "copied", "fallback", "noReportRecordsMatch", "noReportUnknown"];

// Every "..." quote on the line of criterion <req>.<criterion> of the spec 04 requirements.
function requirementQuotes(text, req, criterion) {
  const lines = text.split(/\r?\n/);
  const head = lines.findIndex((l) => l.startsWith(`### Requirement ${req}:`));
  const line = head < 0 ? undefined : lines.slice(head + 1).find((l) => l.startsWith(`${criterion}. `) || l.startsWith("### "));
  if (line === undefined || line.startsWith("### ")) return [];
  return [...line.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

async function legalSources(repoRoot) {
  const requirements = await readFile(join(repoRoot, ".kiro", "specs", "04-haunted-directory", "requirements.md"), "utf8");
  const legal = (await readFile(join(repoRoot, ".kiro", "steering", "legal.md"), "utf8")).split(/\r?\n/);
  const short = legal.findIndex((l) => l.startsWith("Short form"));
  const quote = short < 0 ? undefined : legal.slice(short + 1).find((l) => l.startsWith("> "));
  const verified = legal
    .filter((l) => /^\|\s*\d+ U\.S\.C\. /.test(l))
    .map((l) => l.split("|").map((c) => c.trim()))
    .filter((cells) => (cells[4] ?? "").startsWith("verified"))
    .map((cells) => (cells[1] ?? "").replace(/\s*\(PHS Act[^)]*\)\s*$/, ""));
  return {
    sentence: requirementQuotes(requirements, 10, 4),
    disclaimerRequired: requirementQuotes(requirements, 10, 5),
    disclaimer: quote === undefined ? null : quote.slice(2).trim(),
    verified,
  };
}

async function loadReport(repoRoot, data) {
  const file = "content/haunted-directory/report.json";
  const problems = [];
  for (const k of REPORT_KEYS) {
    if (!nonEmpty(data[k])) problems.push(`no entry for "${k}"`);
    else if (/\{[a-z]+\}/.test(data[k])) problems.push(`"${k}" must hold no placeholder`);
  }
  for (const k of Object.keys(data)) if (!REPORT_KEYS.includes(k)) problems.push(`"${k}" is not a report entry`);
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);

  const src = await legalSources(repoRoot);
  if (src.sentence.length !== 1 || data.legalSentence !== src.sentence[0]) {
    problems.push('"legalSentence" must equal the quote of 04:10.4 in .kiro/specs/04-haunted-directory/requirements.md');
  }
  if (src.verified.filter((c) => data.legalSentence.endsWith(`(${c}).`)).length !== 1) {
    problems.push('"legalSentence" must end with the citation of exactly one row of .kiro/steering/legal.md marked verified');
  }
  if (src.disclaimer === null || data.disclaimer !== src.disclaimer) {
    problems.push('"disclaimer" must equal the short form disclaimer of .kiro/steering/legal.md');
  }
  if (src.disclaimerRequired.length !== 1 || data.disclaimer !== src.disclaimerRequired[0]) {
    problems.push('"disclaimer" must equal the quote of 04:10.5 in .kiro/specs/04-haunted-directory/requirements.md');
  }
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
  return Object.fromEntries(REPORT_KEYS.map((k) => [k, data[k]]));
}

// guide.json (task 5.2): the Ghost_Guide lines of 04:7.5, the GuideWords of src/ui/content.ts.
// Every entry required with exactly its fields, each non-empty; checksQueued.plain holds {loaded}
// and {total}, and no other line holds a placeholder; each `next` is exactly one sentence
// (04:7.1), as is the last sentence of each content plain line, which the guide shows as the
// next step.
const GUIDE_FIELDS = {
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

const oneSentence = (s) => s.trim() === s && /[.?]$/.test(s) && !/[.?]\s/.test(s);

function loadGuide(data) {
  const problems = [];
  for (const [state, fields] of Object.entries(GUIDE_FIELDS)) {
    const entry = data[state];
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      problems.push(`no entry for "${state}"`);
      continue;
    }
    for (const field of fields) {
      const v = entry[field];
      const path = `${state}.${field}`;
      if (!nonEmpty(v)) {
        problems.push(`no entry for "${path}"`);
        continue;
      }
      const placeholders = [...v.matchAll(/\{([a-z]+)\}/g)].map((m) => m[1]).sort();
      const wanted = path === "checksQueued.plain" ? ["loaded", "total"] : [];
      if (placeholders.join(",") !== wanted.join(",")) {
        problems.push(wanted.length ? `"${path}" must hold the placeholders {loaded} and {total}, once each` : `"${path}" must hold no placeholder`);
      }
      if (field === "next" && !oneSentence(v)) problems.push(`"${path}" must be exactly one sentence`);
      if (field === "plain" && state !== "checksQueued" && !oneSentence(v.split(/(?<=[.?]) /).pop())) {
        problems.push(`the last sentence of "${path}" must be exactly one sentence`);
      }
    }
    for (const k of Object.keys(entry)) if (!fields.includes(k)) problems.push(`"${state}.${k}" is not a guide field`);
  }
  for (const k of Object.keys(data)) if (!Object.hasOwn(GUIDE_FIELDS, k)) problems.push(`"${k}" is not a guide entry`);
  if (problems.length) throw new Error(`content/haunted-directory/guide.json: ${problems.join("; ")}`);
  return Object.fromEntries(Object.entries(GUIDE_FIELDS).map(([state, fields]) => [state, Object.fromEntries(fields.map((f) => [f, data[state][f]]))]));
}

// first-screen.json, stitched.json and content/glossary.json (task 5.4): the words of the first
// screen (requirement 9) and of "What is stitched together" (requirement 11), which the build
// writes into index.html as built, and the glossary entries of the InfoDots (04:9.8). Not part of
// SiteContent: main.js never draws them.
const INFODOT_IDS = ["ghost-network", "npi", "nppes", "in-network"];
// Design revision 11 (04:21.1): every glossary id the build writes an Info_Button for in index.html:
// the four terms of 04:9.8, then the synthetic sentence, the citation, the primary action, the
// stitched heading and its synthetic badges.
export const BUILD_INFO_IDS = [...INFODOT_IDS, "synthetic-data", "secret-shopper", "check-directory", "stitched", "synthetic-stand-in"];
// The build-time ids placed after a term in running text, at its first appearance.
const TEXT_INFO_IDS = [...INFODOT_IDS, "synthetic-data", "secret-shopper"];
const STITCHED_IDS = [
  ["deactivation-file", "synthetic"],
  ["registry-api", "synthetic"],
  ["taxonomy", "synthetic"],
  ["pyodide", "real"],
];

function placeholderNames(v) {
  return [...v.matchAll(/\{([a-zA-Z]+)\}/g)].map((m) => m[1]);
}

function noPlaceholder(file, path, v, problems) {
  if (placeholderNames(v).length) problems.push(`"${path}" must hold no placeholder`);
}

function loadFirstScreen(data) {
  const file = "content/haunted-directory/first-screen.json";
  const problems = [];
  const text = (path, v) => {
    if (!nonEmpty(v)) {
      problems.push(`no entry for "${path}"`);
      return "";
    }
    noPlaceholder(file, path, v, problems);
    return v;
  };
  const statement = Array.isArray(data.statement) ? data.statement.map((s, i) => text(`statement[${i}]`, s)) : [];
  if (statement.length < 1 || statement.length > 2) problems.push('"statement" must be a list of one or two sentences (04:9.2)');
  for (const [i, s] of statement.entries()) if (s && !oneSentence(s.replace(/\.(?=\S)/g, ""))) problems.push(`"statement[${i}]" must be one sentence`);
  const numbers = Array.isArray(data.numbers)
    ? data.numbers.map((n, i) => ({ value: text(`numbers[${i}].value`, n?.value), meaning: text(`numbers[${i}].meaning`, n?.meaning),
      // Spec 09 (09:2.3): each number names its source and links to it.
      source: text(`numbers[${i}].source`, n?.source), url: text(`numbers[${i}].url`, n?.url) }))
    : [];
  if (numbers.length !== 2) problems.push('"numbers" must hold exactly two numbers (04:9.4)');
  const words = {
    // Spec 09 revision 3 (09:8.1): the personal line opens the page, the owner's line from personal-lines.md.
    personal: text("personal", data.personal),
    // Spec 09 (09:2.1, 09:2.2): the lead figure, its meaning and the sentence on who it hurts.
    lead: { value: text("lead.value", data.lead?.value), meaning: text("lead.meaning", data.lead?.meaning), who: text("lead.who", data.lead?.who) },
    // Task 16.3 (04:9.1, 04:9.2, 04:9.12, requirements revision 9): the story, the answer lead, the
    // browser sentence and the line before the numbers. One sentence each, no number.
    story: {
      open: text("story.open", data.story?.open),
      calls: Array.isArray(data.story?.calls) ? data.story.calls.map((s, i) => text(`story.calls[${i}]`, s)) : [],
      close: text("story.close", data.story?.close),
    },
    answerLead: text("answerLead", data.answerLead),
    privacy: text("privacy", data.privacy),
    numbersLead: text("numbersLead", data.numbersLead),
    statement,
    synthetic: text("synthetic", data.synthetic),
    numbers,
    citation: text("citation", data.citation),
    citationLink: text("citationLink", data.citationLink),
    // Design revision 11 (04:22.1): the "New here?" strip, a heading, three steps and two buttons.
    newcomer: {
      heading: text("newcomer.heading", data.newcomer?.heading),
      steps: Array.isArray(data.newcomer?.steps) ? data.newcomer.steps.map((s, i) => text(`newcomer.steps[${i}]`, s)) : [],
      close: text("newcomer.close", data.newcomer?.close),
      show: text("newcomer.show", data.newcomer?.show),
    },
  };
  if (words.newcomer.steps.length !== 3) problems.push('"newcomer.steps" must hold exactly three steps (04:22.1)');
  if (words.story.calls.length !== 3) problems.push('"story.calls" must hold exactly three calls (04:9.2)');
  for (const [path, s] of [["story.open", words.story.open], ...words.story.calls.map((c, i) => [`story.calls[${i}]`, c]), ["story.close", words.story.close], ["answerLead", words.answerLead], ["privacy", words.privacy], ["numbersLead", words.numbersLead]]) {
    if (s && !oneSentence(s)) problems.push(`"${path}" must be one sentence`);
    if (/\d/.test(s)) problems.push(`"${path}" must hold no number (04:9.2)`);
  }
  if (words.answerLead && !words.answerLead.includes("Unghost")) problems.push('"answerLead" must name Unghost (04:9.2)');
  for (const [i, s] of words.newcomer.steps.entries()) if (s && s.split(/\s+/).filter(Boolean).length >= 30) problems.push(`"newcomer.steps[${i}]" must be under 30 words`);
  const known = ["personal", "lead", "story", "answerLead", "statement", "privacy", "synthetic", "numbersLead", "numbers", "citation", "citationLink", "newcomer"];
  for (const k of Object.keys(data)) if (!known.includes(k)) problems.push(`"${k}" is not a first screen entry`);
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
  return words;
}

function loadStitched(data) {
  const file = "content/haunted-directory/stitched.json";
  const problems = [];
  const text = (path, v, wanted = []) => {
    if (!nonEmpty(v)) {
      problems.push(`no entry for "${path}"`);
      return "";
    }
    const names = placeholderNames(v);
    if (names.slice().sort().join(",") !== wanted.slice().sort().join(",")) {
      problems.push(wanted.length ? `"${path}" must hold ${wanted.map((w) => `{${w}}`).join(" and ")} once each and no other placeholder` : `"${path}" must hold no placeholder`);
    }
    return v;
  };
  const items = Array.isArray(data.items)
    ? data.items.map((it, i) => ({
        id: it?.id,
        kind: it?.kind,
        name: text(`items[${i}].name`, it?.name),
        note: text(`items[${i}].note`, it?.note),
        // 04:11.1, requirements revision 7 (task 13.2).
        what: text(`items[${i}].what`, it?.what),
        adds: text(`items[${i}].adds`, it?.adds),
      }))
    : [];
  if (items.map((it) => `${it.id}:${it.kind}`).join(",") !== STITCHED_IDS.map(([id, kind]) => `${id}:${kind}`).join(",")) {
    problems.push(`"items" must be, in order, ${STITCHED_IDS.map(([id, kind]) => `${id} (${kind})`).join(", ")} (04:11.1, 04:11.2)`);
  }
  const words = {
    heading: text("heading", data.heading),
    items,
    kinds: { real: text("kinds.real", data.kinds?.real), synthetic: text("kinds.synthetic", data.kinds?.synthetic) },
    pyodideVersion: text("pyodideVersion", data.pyodideVersion, ["version"]),
    unghostCommit: text("unghostCommit", data.unghostCommit, ["commit"]),
    closing: text("closing", data.closing), // 04:11.7 (task 13.2)
    nucc: text("nucc", data.nucc),
  };
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
  return words;
}

const GLOSSARY_FIELDS = ["id", "term", "plain", "why", "technical"];

function loadGlossary(data) {
  const file = "content/glossary.json";
  const entries = Array.isArray(data) ? data : data?.entries;
  if (!Array.isArray(entries)) throw new Error(`${file}: no list of entries`);
  const problems = [];
  const byId = new Map();
  for (const [i, e] of entries.entries()) {
    const missing = GLOSSARY_FIELDS.filter((f) => !nonEmpty(e?.[f]));
    if (missing.length) problems.push(`entry ${e?.id ?? i} is missing ${missing.join(", ")}`);
    if (!Array.isArray(e?.sources) || e.sources.length === 0) problems.push(`entry ${e?.id ?? i} has no sources`);
    if (byId.has(e?.id)) problems.push(`duplicate id "${e.id}"`);
    byId.set(e?.id, e);
  }
  for (const id of BUILD_INFO_IDS) if (!byId.has(id)) problems.push(`no entry "${id}" for the Info_Button of 04:21.1`);
  // Design revision 11 (04:21.7): one or two sentences under 30 words, and the name template.
  for (const e of entries) {
    const tip = e?.tip;
    if (!nonEmpty(tip)) { problems.push(`entry ${e?.id} has no tip`); continue; }
    if (tip.split(/\s+/).filter(Boolean).length >= 30) problems.push(`entry ${e.id}: the tip must be under 30 words`);
    if (tip.split(/(?<=[.?!])\s+/).filter((s) => s.trim() !== "").length > 2) problems.push(`entry ${e.id}: the tip must be one or two sentences`);
  }
  if (typeof data?.button !== "string" || !data.button.includes("{term}")) problems.push('"button" must be the name template, holding {term}');
  if (problems.length) throw new Error(`${file}: ${problems.join("; ")}`);
  return {
    // The words main.js needs to name every Info_Button and fill its popover: term and tip only.
    // A build-time id needs no term in main.js: landing.mjs names its button.
    dots: { button: data.button, entries: Object.fromEntries(entries.map((e) => [e.id, BUILD_INFO_IDS.includes(e.id) ? { tip: e.tip } : { term: e.term, tip: e.tip }])) },
    // The build-time places: the terms whose first appearance in a text gets a button, and the
    // fixed places of the first screen and the stitched strip.
    textTerms: TEXT_INFO_IDS.map((id) => ({ id, term: byId.get(id).term })),
    terms: Object.fromEntries(BUILD_INFO_IDS.map((id) => [id, byId.get(id).term])),
  };
}

// The glossary words for main.js, the same entries the landing loader checks.
export async function loadDots(repoRoot) {
  const glossary = JSON.parse(await readFile(join(repoRoot, "content", "glossary.json"), "utf8"));
  return loadGlossary(glossary).dots;
}

// The URL row of the Senate Finance source record, the link of 04:9.5.
async function senateSourceUrl(repoRoot) {
  const file = "docs/sources/senate-finance-2023-secret-shopper.md";
  const m = /^\| URL \| (https:\/\/\S+) \|$/m.exec(await readFile(join(repoRoot, ...file.split("/")), "utf8"));
  if (!m) throw new Error(`${file}: no "| URL | https://... |" row (04:9.5)`);
  return m[1];
}

export async function loadLanding(repoRoot, contentDir = join(repoRoot, "content", "haunted-directory")) {
  let glossary;
  try {
    glossary = JSON.parse(await readFile(join(repoRoot, "content", "glossary.json"), "utf8"));
  } catch (error) {
    throw new Error(`content/glossary.json: ${error instanceof Error ? error.message : error}`);
  }
  // Spec 09: the field study's summaries, read at build time; the measured section and the first screen's
  // second number are filled from them.
  const study = async (name) => {
    try {
      return JSON.parse(await readFile(join(repoRoot, "docs", "field-study", name), "utf8"));
    } catch (error) {
      throw new Error(`docs/field-study/${name}: ${error instanceof Error ? error.message : error}`);
    }
  };
  const { measuredValues } = await import("./landing.mjs");
  const measuredWords = await readObject(contentDir, "measured.json");
  const values = measuredValues(await study("directory.json"), await study("controls.json"));
  values.state = measuredWords.states?.[values.state] ?? values.state;
  const months = (await readObject(contentDir, "dates.json")).months;
  const [y, mo, d] = values.date.split("-").map(Number);
  const shown = { ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])), date: `${months[mo - 1]} ${d}, ${y}` };
  const fillStudy = (s) => s.replace(/\{([a-zA-Z]+)\}/g, (m, k) => (k in shown ? shown[k] : m));
  const rawFirst = await readObject(contentDir, "first-screen.json");
  if (Array.isArray(rawFirst.numbers)) {
    rawFirst.numbers = rawFirst.numbers.map((n) => (n && typeof n === "object"
      ? Object.fromEntries(Object.entries(n).map(([k, v]) => [k, typeof v === "string" ? fillStudy(v) : v])) : n));
  }
  const firstScreen = loadFirstScreen(rawFirst);
  return {
    measured: measuredWords,
    measuredValues: values,
    firstScreen,
    stitched: loadStitched(await readObject(contentDir, "stitched.json")),
    infoDots: loadGlossary(glossary),
    glossaryButton: glossary.button,
    citationUrl: await senateSourceUrl(repoRoot),
  };
}

export async function loadSiteContent(repoRoot, contentDir = join(repoRoot, "content", "haunted-directory")) {
  const spec02 = await spec02Values(repoRoot);
  const labels = exactEntries("labels.json", await readObject(contentDir, "labels.json"), spec02.labels);
  const signals = exactEntries("signals.json", await readObject(contentDir, "signals.json"), spec02.signals);
  const statuses = exactEntries("statuses.json", await readObject(contentDir, "statuses.json"), spec02.statuses);
  // Spec 09 (09:5.1): each signal as the question its reason row answers.
  const questions = exactEntries("questions.json", await readObject(contentDir, "questions.json"), spec02.signals);
  const sources = exactEntries("sources.json", await readObject(contentDir, "sources.json"), spec02.sources);

  const dates = await readObject(contentDir, "dates.json");
  if (!Array.isArray(dates.months) || dates.months.length !== 12 || !dates.months.every(nonEmpty)) {
    throw new Error('content/haunted-directory/dates.json: "months" must hold the twelve month abbreviations, January first');
  }

  const page = await readObject(contentDir, "page.json");
  const states = loadStates(await readObject(contentDir, "states.json"));
  const technical = loadTechnical(await readObject(contentDir, "technical.json"));
  const report = await loadReport(repoRoot, await readObject(contentDir, "report.json"));
  const guide = loadGuide(await readObject(contentDir, "guide.json"));
  const buildPanel = loadBuildPanel(await readObject(contentDir, "build-panel.json"));
  const realListing = loadRealListing(await readObject(contentDir, "real-listing.json"));
  const realNpi = loadRealNpi(await readObject(contentDir, "real-npi.json"));
  const letter = await loadLetter(repoRoot, await readObject(contentDir, "letter.json"));
  if (!nonEmpty((await readObject(contentDir, "stitched.json")).kinds?.synthetic)) throw new Error('content/haunted-directory/stitched.json: no entry for "kinds.synthetic"');
  const s = (path) => {
    const v = pick(page, path);
    for (const name of PLACEHOLDERS[path] ?? []) {
      if (!v.includes(`{${name}}`)) throw new Error(`content/haunted-directory/page.json: "${path}" must hold the placeholder {${name}}`);
    }
    return v;
  };

  return {
    ui: {
      labels, signals, statuses, sources, questions,
      technical,
      months: [...dates.months],
      listing: {
        npi: s("listing.npi"),
        lastUpdated: s("listing.lastUpdated"),
        accepting: s("listing.accepting"),
        // Task 17.1 (04:10.14): the report's words for a field the listing does not give.
        notListed: s("listing.notListed"),
        missing: Object.fromEntries(["name", "specialty", "address", "phone", "state"].map((f) => [f, s(`listing.missing.${f}`)])),
      },
      card: {
        score: s("card.score"),
        // Task 16.5 (04:4.19, 04:4.20): the report keeps its own score words; the next step of a
        // ghost or likely ghost card.
        reportScore: s("card.reportScore"),
        nextStep: s("card.nextStep"),
        firedCount: { one: s("card.firedCount.one"), other: s("card.firedCount.other") },
        showReasons: s("card.showReasons"),
        hideReasons: s("card.hideReasons"),
        noNpi: s("card.noNpi"),
        // 04:14.3 (task 9.1).
        announce: s("card.announce"),
        announceNoName: s("card.announceNoName"),
        // 04:4.12 and 04:4.13 (task 6.4).
        epitaph: { undated: s("card.epitaph.undated"), dated: s("card.epitaph.dated") },
      },
      panel: {
        points: s("panel.points"),
        sourceDate: s("panel.sourceDate"),
        noRecord: s("panel.noRecord"),
        hardRule: s("panel.hardRule"),
        showHashes: s("panel.showHashes"),
        origin: {
          replayFile: s("panel.origin.replayFile"),
          storedListing: s("panel.origin.storedListing"),
          built: s("panel.origin.built"),
          builtSourceSha256: s("panel.origin.builtSourceSha256"),
          unnamed: s("panel.origin.unnamed"),
        },
      },
    },
    page: {
      title: s("title"),
      h1: s("h1"),
      checkDirectory: s("checkDirectory"),
      themeToggle: s("themeToggle"),
      skipToCards: s("skipToCards"),
      cardsHeading: s("cardsHeading"),
      // Task 16.6 (04:8.15): the demo note, opened by the "Synthetic stand-in" badge of stitched.json.
      demoNote: s("demoNote"),
      // Task 16.10 (04:25.1): the close.
      close: { name: s("close.name"), line: s("close.line"), realLink: s("close.realLink"), codeLink: s("close.codeLink") },
      syntheticBadge: (await readObject(contentDir, "stitched.json")).kinds?.synthetic,
      // Task 16.5 (04:4.18): one sentence per label, in the order of 04:2.1, and the score's range.
      legend: { GHOST: s("legend.GHOST"), LIKELY_GHOST: s("legend.LIKELY_GHOST"), RECORDS_MATCH: s("legend.RECORDS_MATCH"), UNKNOWN: s("legend.UNKNOWN"), score: s("legend.score") },
      progress: s("progress"),
      // 04:8.14 (task 13.1).
      payoff: { headline: s("payoff.headline"), part: s("payoff.part"), announce: s("payoff.announce") },
      notChecked: s("notChecked"),
      checking: s("checking"),
      checkFailed: s("checkFailed"),
      demoFailed: s("demoFailed"),
      engineWaits: s("engineWaits"),
    },
    states,
    report,
    guide,
    buildPanel,
    // Task 16.1 (requirement 24).
    realListing,
    realNpi,
    letter,
    // Design revision 11 (04:21.6): the Info_Button name template, and each entry's term and tip.
    dots: await loadDots(repoRoot),
    candidates: {
      prompt: s("candidates.prompt"),
      pick: s("candidates.pick"),
      skip: s("candidates.skip"),
      back: s("candidates.back"),
      picked: s("candidates.picked"),
      notRecorded: s("candidates.notRecorded"),
    },
    paste: {
      heading: s("paste.heading"),
      label: s("paste.label"),
      example: s("paste.example"),
      check: s("paste.check"),
      clear: s("paste.clear"),
      tooLarge: s("paste.tooLarge"),
      invalidJson: s("paste.invalidJson"),
      notObject: s("paste.notObject"),
      unknownKey: s("paste.unknownKey"),
      nestedValue: s("paste.nestedValue"),
      npiRefused: s("paste.npiRefused"),
      found: Object.fromEntries(["array", "object", "string", "number", "boolean", "null"].map((k) => [k, s(`paste.found.${k}`)])),
      npiNotRecorded: s("paste.npiNotRecorded"),
      nameNotRecorded: s("paste.nameNotRecorded"),
      // Task 16.8 (04:6.11): the form of the eight listing fields and the closed JSON box.
      intro: s("paste.intro"),
      fields: Object.fromEntries(["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"].map((k) => [k, s(`paste.fields.${k}`)])),
      acceptingOptions: { none: s("paste.acceptingOptions.none"), accepting: pick(page, "paste.acceptingOptions.accepting"), "not accepting": pick(page, "paste.acceptingOptions.not accepting"), "accepting in some locations": pick(page, "paste.acceptingOptions.accepting in some locations") },
      fillExample: s("paste.fillExample"),
      jsonSummary: s("paste.jsonSummary"),
      checkJson: s("paste.checkJson"),
    },
  };
}
