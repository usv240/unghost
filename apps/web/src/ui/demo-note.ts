// The demo note under "The demo directory" (spec 04 task 16.6, 04:8.15, design revision 12): one
// sentence pair saying the listings are made up and why every name ends in Synthetic, opened by
// the "Synthetic stand-in" badge the stitched strip uses, so the page has one mark for synthetic
// material. DOM: p.demo-note[data-field="demo-note"] > span.stitched-kind[data-kind="synthetic"].
// Every word comes from content/; this file holds none.
export function renderDemoNote(note: string, badge: string, doc: Document): HTMLElement {
  const p = doc.createElement("p");
  p.className = "demo-note";
  p.setAttribute("data-field", "demo-note");
  const mark = doc.createElement("span");
  mark.className = "stitched-kind";
  mark.setAttribute("data-kind", "synthetic");
  mark.textContent = badge;
  p.append(mark, " ", note);
  return p;
}
