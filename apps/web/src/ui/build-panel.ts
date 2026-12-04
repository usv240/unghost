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
  readonly pbtSentence: string;       // 04:19.17 (task 13.3)
  readonly revisionsSentence: string; // 04:19.17
  readonly detailsSummary: string;    // the summary of the closed details of 04:19.17
  readonly rowMore: string;           // the summary of a cut row's details (04:19.5)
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

// Task 13.3 (04:19.5, P4.15): a long evidence sentence split at its first sentence end, so the row
// shows that part and keeps the rest, unchanged, in a closed details element.
export const CUT_AFTER = 160;
// Spec 09 (09:5.2, the judge's round 2 fix 2): an evidence row as shown, without the build plan's own notes:
// a trailing parenthetical that schedules a task ("(Needed for Dec 4)", "(After Dec 4 if time runs out)") and an
// empty "with counterexample Counterexample:" tail. The evidence log itself is unchanged.
export function shownSentence(sentence: string): string {
  return sentence
    .replace(/\s*\((?:Needed for [^)]*|After [^)]*|[^)]*if time runs out[^)]*)\)/g, "")
    .replace(/\s*with counterexample Counterexample:\s*(?=[.;]?\s*(?:issue|$))/g, "")
    .replace(/\s*Counterexample:\s*$/, "");
}

export function cutRow(sentence: string): { readonly first: string; readonly rest: string } {
  if (sentence.length > CUT_AFTER) {
    const m = /[.?!:](?=\s)/.exec(sentence);
    if (m !== null) {
      const end = m.index + 1;
      const rest = sentence.slice(end);
      if (rest.trim() !== "") return { first: sentence.slice(0, end), rest };
    }
  }
  return { first: sentence, rest: "" };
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

  // Task 13.3 (04:19.17): each count a figure at the display size, with its label and one sentence.
  const figure = (count: number, countField: string, label: string, sentence: string, sentenceField: string): HTMLElement => {
    const f = el(doc, "div");
    f.className = "build-figure";
    const value = el(doc, "p");
    value.className = "build-count";
    value.append(field(doc, "span", countField, String(count)));
    const name = el(doc, "p", label);
    name.className = "build-figure-label";
    f.append(value, name, field(doc, "p", sentenceField, sentence));
    return f;
  };
  const counts = el(doc, "div");
  counts.className = "build-counts";
  counts.append(
    figure(evidence.pbtFailures.count, "pbt-count", words.pbtLabel, words.pbtSentence, "pbt-sentence"),
    figure(evidence.specRevisions.count, "revision-count", words.revisionsLabel, words.revisionsSentence, "revisions-sentence"),
  );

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

  // Closed on load: the breakdown is there for whoever wants to check the counts.
  const details = el(doc, "details");
  details.setAttribute("data-field", "count-details");
  details.append(el(doc, "summary", words.detailsSummary), perFile, sources, commit);

  const rowsHeading = el(doc, "h3", words.rowsHeading);
  const rows = el(doc, "ol");
  rows.className = "evidence-rows";
  for (const r of evidence.lastRows) {
    const li = el(doc, "li");
    li.setAttribute("data-evidence-row", "");
    const head = el(doc, "p");
    head.className = "row-head";
    const kind = field(doc, "span", "row-kind", r.kind);
    kind.className = "kind-label";
    head.append(field(doc, "span", "row-when", when(r.timestamp, words, months)), " ", kind);
    const { first, rest } = cutRow(shownSentence(r.sentence));
    li.append(head, field(doc, "p", "row-sentence", first));
    if (rest !== "") {
      const more = el(doc, "details");
      more.append(el(doc, "summary", words.rowMore), field(doc, "p", "row-rest", rest));
      li.append(more);
    }
    // The reference shows in the Technical view only (04:19.5, as the raw label code).
    const ref = field(doc, "code", "row-ref", r.ref);
    ref.setAttribute("data-technical-only", "");
    li.append(ref);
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

  section.append(counts, details, rowsHeading, rows, links);
  return section;
}
