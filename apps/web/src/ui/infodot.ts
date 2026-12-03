// The Info_Button (spec 04 requirement 21, design revision 11, "The Info_Button"), on the
// toggletip pattern. One component for the whole page: `infoDot` builds one at run time, and
// scripts/landing.mjs writes the same markup into index.html at build time (04:21.8):
//   span.infodot-wrap
//     button.infodot[type=button][data-infodot=<glossary id>][aria-label="About <term>"]
//       [aria-expanded=false][aria-controls=<tip id>][aria-describedby=<tip id>] > svg
//     span.infodot-tip#<tip id>[hidden], empty while closed
// `bindInfoDots` binds once, by delegation on the document, so buttons drawn later work too.
// This file holds no visitor text: the name template and the tips come from content/glossary.json.
export const OPEN_DELAY_MS = 400;

// Timers, injected so the behaviour can be driven without a real clock.
export interface DotTimers {
  set(run: () => void, ms: number): number;
  clear(handle: number): void;
}

// The glossary words the component needs: the name template ("About {term}") and, per id, the
// term and its tip.
export interface DotWords {
  readonly button: string;
  readonly entries: Readonly<Record<string, { readonly term: string; readonly tip: string }>>;
}

export function infoDot(_doc: Document, _id: string, _words: DotWords): HTMLSpanElement {
  throw new Error("NotImplemented");
}

// Returns the function that removes every listener it added.
export function bindInfoDots(_doc: Document, _words: DotWords, _timers: DotTimers): () => void {
  throw new Error("NotImplemented");
}
