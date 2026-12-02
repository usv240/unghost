// The Build_Panel, "How this was built" (spec 04 task 8.3, design "Build panel"). It shows the
// counts and the last ten evidence rows of build-evidence.json, which scripts/web/build_evidence.py
// wrote at build time from HEAD; it computes no count (04:19.8). Every value enters as text
// (04:6.7), and every sentence is an evidence row or a label from content/ (04:19.9).
import { fill, type UiMonths } from "./content.js";
import { formatUiDate } from "./date.js";

export interface BuildEvidence {
  readonly commit: string;
  readonly pbtFailures: { readonly count: number; readonly sources: readonly string[] };
  readonly specRevisions: { readonly count: number; readonly perFile: readonly { readonly path: string; readonly count: number }[] };
  readonly lastRows: readonly { readonly timestamp: string; readonly kind: string; readonly ref: string; readonly sentence: string }[];
}

// content/haunted-directory/build-panel.json.
export interface BuildPanelWords {
  readonly heading: string;
  readonly intro: string;
  readonly pbtLabel: string;       // 04:19.3
  readonly revisionsLabel: string; // 04:19.4
  readonly revisionFile: string;   // "{count}", "{path}"
  readonly sourcesLabel: string;
  readonly commit: string;         // "{commit}"
  readonly rowsHeading: string;
  readonly rowWhen: string;        // "{date}", "{time}"
  readonly linksHeading: string;
  readonly noRepository: string;   // 04:19.14
  readonly repositoryPaths: readonly string[]; // the three paths of 04:19.13
}

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, text?: string): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  if (text !== undefined) e.textContent = text;
  return e;
}

function field<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, name: string, text: string): HTMLElementTagNameMap[K] {
  const e = el(doc, tag, text);
  e.setAttribute("data-field", name);
  return e;
}

// "{date}, {time} UTC": the calendar date in the UI form and HH:MM of an ISO 8601 UTC timestamp.
function when(timestamp: string, words: BuildPanelWords, months: UiMonths): string {
  const time = /T(\d{2}:\d{2})/.exec(timestamp)?.[1];
  try {
    return time ? fill(words.rowWhen, { date: formatUiDate(timestamp, months), time }) : timestamp;
  } catch {
    return timestamp;
  }
}

export function renderBuildPanel(evidence: BuildEvidence, words: BuildPanelWords, repositoryUrl: string | null, months: UiMonths, doc: Document): HTMLElement {
  const section = el(doc, "section");
  section.className = "build-panel";
  section.setAttribute("data-section", "build-panel");
  section.setAttribute("aria-labelledby", "build-panel-heading");
  const heading = el(doc, "h2", words.heading);
  heading.id = "build-panel-heading";
  section.append(heading, el(doc, "p", words.intro));

  const counts = el(doc, "dl");
  counts.className = "build-counts";
  const pbt = el(doc, "div");
  pbt.append(el(doc, "dt", words.pbtLabel), Object.assign(el(doc, "dd"), { className: "build-count" }));
  pbt.lastElementChild!.append(field(doc, "span", "pbt-count", String(evidence.pbtFailures.count)));
  const revisions = el(doc, "div");
  const revisionsValue = Object.assign(el(doc, "dd"), { className: "build-count" });
  revisionsValue.append(field(doc, "span", "revision-count", String(evidence.specRevisions.count)));
  revisions.append(el(doc, "dt", words.revisionsLabel), revisionsValue);
  counts.append(pbt, revisions);

  const perFile = el(doc, "ul");
  perFile.className = "build-files";
  for (const f of evidence.specRevisions.perFile) {
    const li = el(doc, "li", fill(words.revisionFile, { count: String(f.count), path: f.path }));
    li.setAttribute("data-revision-file", f.path);
    perFile.append(li);
  }

  const sources = el(doc, "div");
  sources.setAttribute("data-field", "sources");
  const list = el(doc, "ul");
  list.className = "build-files";
  for (const path of [...evidence.pbtFailures.sources, ...evidence.specRevisions.perFile.map((f) => f.path)]) list.append(el(doc, "li", path));
  sources.append(el(doc, "p", words.sourcesLabel), list);

  const commit = field(doc, "p", "commit", fill(words.commit, { commit: evidence.commit }));
  commit.className = "commit";

  const rowsHeading = el(doc, "h3", words.rowsHeading);
  const rows = el(doc, "ol");
  rows.className = "evidence-rows";
  for (const r of evidence.lastRows) {
    const li = el(doc, "li");
    li.setAttribute("data-evidence-row", "");
    li.append(
      field(doc, "span", "row-when", when(r.timestamp, words, months)), " ",
      field(doc, "span", "row-kind", r.kind), " ",
      field(doc, "code", "row-ref", r.ref), " ",
      field(doc, "span", "row-sentence", r.sentence),
    );
    rows.append(li);
  }

  const links = el(doc, "div");
  links.setAttribute("data-field", "repository-links");
  const linkList = el(doc, "ul");
  linkList.className = "build-files";
  for (const path of words.repositoryPaths) {
    const li = el(doc, "li");
    if (repositoryUrl) {
      const a = el(doc, "a", path);
      a.href = `${repositoryUrl.replace(/\/+$/, "")}/tree/${evidence.commit}/${path}`;
      li.append(a);
    } else {
      li.append(el(doc, "code", path));
    }
    linkList.append(li);
  }
  links.append(el(doc, "h3", words.linksHeading), linkList);
  if (!repositoryUrl) links.append(el(doc, "p", words.noRepository));

  section.append(counts, perFile, sources, commit, rowsHeading, rows, links);
  return section;
}
