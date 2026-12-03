// The later sections of the page split at the first screen (spec 04 task 16.12, decision 0004,
// design revision 13, 04:16.11). index.html holds one [data-later="<name>"] placeholder per later
// section, with its heading; later.html holds the full sections, each with the same data-later
// value. fillLater moves each full section into its placeholder's place, so it lands under the
// same heading at the same point of the page. later.html is read with DOMParser, so nothing in it
// runs; this file holds no visitor text.
export function fillLater(page: Document, later: Document): void {
  for (const full of Array.from(later.querySelectorAll("[data-later]"))) {
    const name = full.getAttribute("data-later") ?? "";
    const slot = Array.from(page.querySelectorAll("[data-later]")).find((el) => el.getAttribute("data-later") === name);
    if (slot) slot.replaceWith(page.importNode(full, true));
  }
}

// The placeholder of one later section, which code draws (the paste box, the build panel): the
// drawn section takes its place, keeping the data-later value. A section that cannot be drawn
// leaves the placeholder, which holds only its heading, out of the page.
export function placeLater(page: Document, name: string, section: Element | null): void {
  const slot = Array.from(page.querySelectorAll("[data-later]")).find((el) => el.getAttribute("data-later") === name);
  if (!slot) return;
  if (section === null) {
    slot.remove();
    return;
  }
  section.setAttribute("data-later", name);
  slot.replaceWith(section);
}
