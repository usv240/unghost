// The close (spec 04 task 16.10, 04:25.1, design revision 12): after the page's main content, the
// name at the display size, one sentence, a link to "Check a real listing" and a link to the
// repository, filled from build-info.json as the Build_Panel's links are (04:19.13, 04:19.16), or
// the noRepository sentence of 04:19.14 while the URL is unset. DOM: footer.page-close with
// p.page-close-name, p.page-close-line and p.page-close-links. Every word comes from content/.
import { el } from "./reason-panel.js";

export interface CloseWords {
  readonly name: string;
  readonly line: string;
  readonly realLink: string;
  readonly codeLink: string;
}

export function renderClose(words: CloseWords, repositoryUrl: string | null, noRepository: string, doc: Document): HTMLElement {
  const footer = el(doc, "footer");
  footer.className = "page-close";
  const name = el(doc, "p", words.name);
  name.className = "page-close-name";
  const line = el(doc, "p", words.line);
  line.className = "page-close-line";
  const links = el(doc, "p");
  links.className = "page-close-links";
  const real = el(doc, "a", words.realLink);
  real.setAttribute("href", "#real-listing-heading");
  links.append(real);
  if (repositoryUrl === null) {
    const missing = el(doc, "span", noRepository);
    missing.setAttribute("data-field", "no-repository");
    links.append(" ", missing);
  } else {
    const code = el(doc, "a", words.codeLink);
    code.setAttribute("href", repositoryUrl);
    code.setAttribute("rel", "noreferrer");
    links.append(" ", code);
  }
  footer.append(name, line, links);
  return footer;
}
