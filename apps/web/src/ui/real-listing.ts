// "Check a real listing" (spec 04 task 16.1, requirement 24, design revision 12 and 13). The page
// checks made-up listings only (the registry sends no CORS header, and the taxonomy code set's
// licence keeps it off the page), so this section gives the honest path: the README's steps for
// the command line on the visitor's own computer.
//
// DOM: section.real-listing[data-section="real-listing"][aria-labelledby="real-listing-heading"]
// with h2#real-listing-heading, p.real-why, p.real-where, p.real-privacy, ol.real-steps (one li per
// step: a p with the step, its command in pre > code, its link), then a.real-more to the README
// section. `{repositoryUrl}` is filled from build-info.json, which the build copies from
// build.config.json, as the Build_Panel does (04:19.13, 04:19.16); with no URL, the clone line and
// the README link are left out and the noRepository sentence of 04:19.14 stands in their place.
// Text and links only (04:24.4). Every word comes from content/; every value enters as text.
import { el } from "./reason-panel.js";

export interface RealListingStep {
  readonly text: string;
  readonly code?: string;
  readonly linkText?: string;
  readonly linkUrl?: string;
}

export interface RealListingWords {
  readonly heading: string;
  readonly why: string;
  readonly where: string;
  readonly privacy: string;
  readonly steps: readonly RealListingStep[];
  readonly more: string;
  readonly moreUrl: string;
}

const PLACE = "{repositoryUrl}";

export function renderRealListing(words: RealListingWords, repositoryUrl: string | null, noRepository: string, doc: Document): HTMLElement {
  const section = el(doc, "section");
  section.className = "real-listing";
  section.setAttribute("data-section", "real-listing");
  section.setAttribute("aria-labelledby", "real-listing-heading");
  const heading = el(doc, "h2", words.heading);
  heading.id = "real-listing-heading";
  const para = (className: string, text: string): HTMLElement => {
    const p = el(doc, "p", text);
    p.className = className;
    return p;
  };
  const missing = (): HTMLElement => {
    const p = el(doc, "p", noRepository);
    p.setAttribute("data-field", "no-repository");
    return p;
  };
  section.append(heading, para("real-why", words.why), para("real-where", words.where), para("real-privacy", words.privacy));

  const list = el(doc, "ol");
  list.className = "real-steps";
  for (const step of words.steps) {
    const item = el(doc, "li");
    item.append(el(doc, "p", step.text));
    if (step.code !== undefined) {
      const lines = step.code.split("\n");
      const shown = repositoryUrl === null ? lines.filter((l) => !l.includes(PLACE)) : lines.map((l) => l.split(PLACE).join(repositoryUrl));
      const pre = el(doc, "pre");
      pre.append(el(doc, "code", shown.join("\n")));
      item.append(pre);
      if (repositoryUrl === null && shown.length !== lines.length) item.append(missing());
    }
    if (step.linkUrl !== undefined && step.linkText !== undefined) {
      const p = el(doc, "p");
      const a = el(doc, "a", step.linkText);
      a.setAttribute("href", step.linkUrl);
      a.setAttribute("rel", "noopener noreferrer");
      p.append(a);
      item.append(p);
    }
    list.append(item);
  }
  section.append(list);

  if (repositoryUrl === null) {
    section.append(missing());
  } else {
    const p = el(doc, "p");
    const a = el(doc, "a", words.more);
    a.className = "real-more";
    a.setAttribute("href", words.moreUrl.split(PLACE).join(repositoryUrl));
    a.setAttribute("rel", "noopener noreferrer");
    p.append(a);
    section.append(p);
  }
  return section;
}
