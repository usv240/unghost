// The legend under "The demo directory" (spec 04 task 16.5, 04:4.18, design revision 12): the four
// labels by their plain names, each with one sentence, in the order Ghost, Likely ghost, Records
// match, Unknown, then one sentence on the Ghost Score's range and spec 02's two thresholds.
// DOM: div.legend[data-field="legend"] holding a dl with a dt and a dd per label, then
// p.legend-score (a dl may hold only dt, dd and their div groups, so the sentence follows it). Every word
// comes from content/ (page.json legend, labels.json); this file holds none.
import type { Label, LegendWords } from "./content.js";

const ORDER: readonly Label[] = ["GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"];

export function renderLegend(words: LegendWords, labels: Readonly<Record<Label, string>>, doc: Document): HTMLElement {
  const block = doc.createElement("div");
  block.className = "legend";
  block.setAttribute("data-field", "legend");
  const list = doc.createElement("dl");
  for (const label of ORDER) {
    const term = doc.createElement("dt");
    term.textContent = labels[label];
    const meaning = doc.createElement("dd");
    meaning.textContent = words[label];
    list.append(term, meaning);
  }
  const score = doc.createElement("p");
  score.className = "legend-score";
  score.textContent = words.score;
  block.append(list, score);
  return block;
}
