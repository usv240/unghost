// The first screen (requirement 9) and "What is stitched together" (requirement 11), written into
// dist/index.html as built (spec 04 task 5.4). The DOM contract is the header of
// apps/web/test/first-screen.test.ts:
//   - section[data-section="first-screen"]: the only h1, then (task 16.3) p[data-field="story-open"],
//     ul[data-field="story-calls"] of three li, p[data-field="story-close"] and
//     p[data-field="answer-lead"], then [data-field="statement"] (one span per
//     sentence, joined by one space), [data-field="synthetic"], the one
//     button[data-action="check-directory"], two [data-number] items with
//     [data-field="number-value"] and [data-field="number-meaning"], then [data-field="citation"]
//     and a[data-field="citation-link"];
//   - an InfoDot right after the first appearance of each glossary term on the first screen:
//     button[data-infodot="<id>"] named by the term, with aria-describedby naming its
//     span[role="tooltip"] (the glossary plain and why), hidden until src/ui/infodot.ts opens it;
//   - section[data-section="stitched"]: an h2 and one li[data-stitched-item][data-stitched-kind]
//     per item in content order, the pyodide item holding [data-field="pyodide-version"] and
//     [data-field="unghost-commit"], then [data-field="nucc"]. Task 13.2 adds, per item, an h3 name,
//     [data-field="stitched-what"], [data-field="stitched-adds"], [data-field="stitched-kind"] and
//     [data-field="stitched-note"], a span.stitches opening items 2 to 4, and [data-field="stitched-closing"].
// Every word comes from content/ through scripts/content.mjs; the Pyodide version and the commit
// are the values build-info.json gets. Every value is escaped.

// 04:13.6 (design revision 15): the light theme's --ground and --ink, from the first :root block of
// src/styles/tokens.css, so the icon is drawn in the page's own colours. The build fails when
// either is missing or not a hex colour.
export function lightTokens(tokensCss) {
  const root = /:root\s*\{([^}]*)\}/.exec(tokensCss);
  const read = (name) => {
    const m = root ? new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6});`).exec(root[1]) : null;
    if (!m) throw new Error(`src/styles/tokens.css: no light --${name} hex colour (04:13.6)`);
    return m[1];
  };
  return { ground: read("ground"), ink: read("ink") };
}

// 04:13.6: the page's icon, a ghost in --ink on a square of --ground (square corners, as
// --radius is 0), with two eyes cut in --ground. It is a data: URI in the link itself, so the
// browser draws it from the page's own bytes and never requests /favicon.ico.
export function faviconLink({ ground, ink }) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
    `<rect width="32" height="32" fill="${ground}"/>` +
    `<path d="M7 28V14a9 9 0 0 1 18 0v14l-3-3-3 3-3-3-3 3-3-3-3 3z" fill="${ink}"/>` +
    `<circle cx="12.5" cy="14.5" r="2" fill="${ground}"/><circle cx="19.5" cy="14.5" r="2" fill="${ground}"/>` +
    "</svg>";
  return `<link rel="icon" type="image/svg+xml" href="${escapeHtml(`data:image/svg+xml,${encodeURIComponent(svg)}`)}">`;
}

export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A glossary term as a whole word, in any case: no letter, digit or hyphen on either side, as the
// test of 04:9.8 finds it.
const termPattern = (term) => new RegExp(`(?<![A-Za-z0-9-])${escapeRegExp(term)}(?![A-Za-z0-9-])`, "i");

// The 16 px circled "i" of design-system.md ("InfoDot"), drawn as shapes so the glyph is no page
// copy and no box needs a radius (task 6.3). Decorative: the button's aria-label names the term.
const INFODOT_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
  '<circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
  '<rect x="7.1" y="7" width="1.8" height="5" fill="currentColor"/>' +
  '<rect x="7.1" y="4" width="1.8" height="1.8" fill="currentColor"/>' +
  "</svg>";

// Design revision 11 (04:21.8): the markup of src/ui/infodot.ts `infoDot`, attribute for
// attribute, with build-time tip ids `tip-b<n>`. The popover is empty and hidden: main.js fills it
// with the entry's tip when it opens.
let tipCount = 0;
function infoDotHtml(id, term, button) {
  const tip = `tip-b${tipCount++}`;
  return (
    `<span class="infodot-wrap">` +
    `<button type="button" class="infodot" data-infodot="${escapeHtml(id)}" aria-label="${escapeHtml(fill(button, { term }))}" aria-expanded="false" aria-controls="${tip}" aria-describedby="${tip}">${INFODOT_SVG}</button>` +
    `<span class="infodot-tip" id="${tip}" hidden></span>` +
    `</span>`
  );
}
// The escaped text with an InfoDot after the first appearance of each term not placed yet. The
// texts are given in document order, so each dot lands on the term's first appearance.
function withDots(text, dots, placed, button) {
  let out = "";
  let rest = text;
  for (;;) {
    let best = null;
    for (const dot of dots) {
      if (placed.has(dot.id)) continue;
      const m = termPattern(dot.term).exec(rest);
      if (m && (best === null || m.index < best.index)) best = { index: m.index, end: m.index + m[0].length, dot };
    }
    if (best === null) return out + escapeHtml(rest);
    placed.add(best.dot.id);
    out += escapeHtml(rest.slice(0, best.end)) + infoDotHtml(best.dot.id, best.dot.term, button);
    rest = rest.slice(best.end);
  }
}

export function firstScreenHtml({ page, firstScreen, infoDots, citationUrl, glossaryButton }) {
  tipCount = 0;
  const button = glossaryButton;
  const textDots = infoDots.textTerms;
  for (const dot of textDots) {
    if (termPattern(dot.term).test(page.h1)) throw new Error(`content/haunted-directory/page.json: the h1 holds the glossary term "${dot.term}", whose InfoDot cannot sit in the h1`);
  }
  const placed = new Set();
  const d = (text) => withDots(text, textDots, placed, button);
  const nc = firstScreen.newcomer;
  const html = [
    '<section data-section="first-screen" class="first-screen" aria-labelledby="first-screen-heading">',
    // Spec 09 (09:2.1, 09:2.2): the page opens with the strongest official figure on the harm, at display
    // size, its citation, and one sentence on who it hurts and what this page lets them do.
    '<div class="lead" data-field="lead">',
    // Spec 09 revision 3 (09:8.1): the personal line first, then the figure, the scale and the action.
    `<p class="personal" data-field="personal">${escapeHtml(firstScreen.personal)}</p>`,
    `<p class="lead-figure"><span class="lead-value" data-field="lead-value">${escapeHtml(firstScreen.lead.value)}</span> <span class="lead-meaning" data-field="lead-meaning">${d(firstScreen.lead.meaning)}</span></p>`,
    `<p class="citation"><span data-field="citation">${d(firstScreen.citation)}</span> <a data-field="citation-link" href="${escapeHtml(citationUrl)}" rel="noopener noreferrer">${escapeHtml(firstScreen.citationLink)}</a></p>`,
    `<p class="lead-who" data-field="lead-who">${d(firstScreen.lead.who)}</p>`,
    '</div>',
    `<h1 id="first-screen-heading">${escapeHtml(page.h1)}</h1>`,
    `<p class="action-row"><button type="button" class="primary" data-action="check-directory">${escapeHtml(page.checkDirectory)}</button>${infoDotHtml("check-directory", infoDots.terms["check-directory"], button)}</p>`,
    // Spec 09 (09:5.3, the judge's fix 5): the "New here?" strip directly under the button.
    '<section class="newcomer" data-newcomer aria-labelledby="newcomer-heading">',
    `<div class="newcomer-head"><h2 id="newcomer-heading">${escapeHtml(nc.heading)}</h2>` +
      `<p class="newcomer-actions"><button type="button" data-action="newcomer-close">${escapeHtml(nc.close)}</button><button type="button" data-action="newcomer-show" hidden>${escapeHtml(nc.show)}</button></p></div>`,
    `<ol class="newcomer-steps">${nc.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>`,
    "</section>",
    // Spec 09 revision 3 (09:8.2): the story follows the action, so the personal line, the figure and the
    // button share the first viewport at 390 px on every platform's fonts.
    `<p class="story-open" data-field="story-open">${escapeHtml(firstScreen.story.open)}</p>`,
    `<ul class="story-calls" data-field="story-calls">${firstScreen.story.calls.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>`,
    `<p class="story-close" data-field="story-close">${escapeHtml(firstScreen.story.close)}</p>`,
    // Spec 09 (09:2.2): the answer lead and the statement follow the action, since the lead sentence
    // above already says what the page does.
    `<p class="answer-lead" data-field="answer-lead">${escapeHtml(firstScreen.answerLead)}</p>`,
    `<p data-field="statement" class="statement">${firstScreen.statement.map((s) => `<span>${d(s)}</span>`).join(" ")}</p>`,
    // 04:9.12: directly under the button, the check runs in the browser; then the synthetic
    // sentence and the line before the numbers.
    `<p class="privacy" data-field="privacy">${escapeHtml(firstScreen.privacy)}</p>`,
    `<p data-field="synthetic">${d(firstScreen.synthetic)}</p>`,
    `<p class="numbers-lead" data-field="numbers-lead">${escapeHtml(firstScreen.numbersLead)}</p>`,
    '<ul class="numbers">',
    ...firstScreen.numbers.map(
      (n) => `<li data-number><span data-field="number-value" class="number-value">${escapeHtml(n.value)}</span> <span data-field="number-meaning">${d(n.meaning)}</span> <a class="number-source" data-field="number-source" href="${escapeHtml(n.url)}" rel="noopener noreferrer">${escapeHtml(n.source)}</a></li>`,
    ),
    "</ul>",
    "</section>",
  ];
  const missing = textDots.filter((dot) => !placed.has(dot.id)).map((dot) => dot.term);
  if (missing.length) throw new Error(`content/haunted-directory/first-screen.json: the first screen never says ${missing.map((t) => `"${t}"`).join(", ")}, so its InfoDot has no place (04:9.8)`);
  return html.join("\n");
}

const fill = (template, values) => template.replace(/\{([a-zA-Z]+)\}/g, (m, name) => (name in values ? values[name] : m));

// Task 16.12 (04:16.11, decision 0004): the directory's section and heading in the top row, which
// later.js fills; the heading takes focus from "Check the directory" (04:9.6).
export function directoryHtml(page) {
  return `<section class="directory" aria-labelledby="directory-heading"><h2 id="directory-heading" tabindex="-1">${escapeHtml(page.cardsHeading)}</h2></section>`;
}

// Task 16.12: the placeholder of one later section in index.html, holding its heading, so anchors,
// the skip link and screen readers find it before later.js replaces it with the full section.
export function laterSlotHtml({ name, className, headingId, heading, tag = "section" }) {
  return `<${tag} class="${escapeHtml(className)}" data-later="${escapeHtml(name)}" aria-labelledby="${escapeHtml(headingId)}"><h2 id="${escapeHtml(headingId)}">${escapeHtml(heading)}</h2></${tag}>`;
}

// Task 16.12: later.html, a whole document of the page's own origin with the static later sections
// in its body. later.js reads it with DOMParser, so nothing in it runs; it carries the robots
// noindex element and the page's CSP in case someone opens it.
export function laterHtml({ title, csp, icon, sections }) {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}">`,
    '<meta charset="utf-8">',
    '<meta name="robots" content="noindex">',
    `<title>${escapeHtml(title)}</title>`,
    icon,
    "</head>",
    "<body>",
    ...sections,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

// Task 13.2 (04:11.1, 04:11.2, 04:11.6, 04:11.7, design revision 10): four panels, each opened
// (from the second on) by a span.stitches of five cross stitches drawn by styles.css in the seam
// before it, aria-hidden because they carry no information.
const STITCHES = `<span class="stitches" aria-hidden="true">${"<i></i>".repeat(5)}</span>`;

export function stitchedHtml({ stitched, pyodideVersion, commit, infoDots, glossaryButton }) {
  // Design revision 11 (04:21.1): an Info_Button in the heading and after each synthetic badge.
  const dot = (id) => (infoDots ? infoDotHtml(id, infoDots.terms[id], glossaryButton) : "");
  return [
    '<section data-section="stitched" data-later="stitched" class="stitched" aria-labelledby="stitched-heading">',
    `<h2 id="stitched-heading">${escapeHtml(stitched.heading)}${dot("stitched")}</h2>`,
    '<ul class="stitched-items">',
    ...stitched.items.map((it, i) => {
      const extra =
        it.id === "pyodide"
          ? `<p class="stitched-build"><span data-field="pyodide-version">${escapeHtml(fill(stitched.pyodideVersion, { version: pyodideVersion }))}</span>` +
            ` <span data-field="unghost-commit" class="commit">${escapeHtml(fill(stitched.unghostCommit, { commit }))}</span></p>`
          : "";
      return (
        `<li data-stitched-item="${escapeHtml(it.id)}" data-stitched-kind="${escapeHtml(it.kind)}">` +
        (i > 0 ? STITCHES : "") +
        `<h3 class="stitched-name">${escapeHtml(it.name)}</h3>` +
        `<p data-field="stitched-what">${escapeHtml(it.what)}</p>` +
        `<p data-field="stitched-adds">${escapeHtml(it.adds)}</p>` +
        `<p class="stitched-source"><span class="stitched-kind" data-field="stitched-kind" data-kind="${escapeHtml(it.kind)}">${escapeHtml(stitched.kinds[it.kind])}</span>${it.kind === "synthetic" ? dot("synthetic-stand-in") : ""} ` +
        `<span class="stitched-note" data-field="stitched-note">${escapeHtml(it.note)}</span></p>${extra}</li>`
      );
    }),
    "</ul>",
    `<p data-field="stitched-closing" class="stitched-closing">${escapeHtml(stitched.closing)}</p>`,
    `<p data-field="nucc">${escapeHtml(stitched.nucc)}</p>`,
    "</section>",
  ].join("\n");
}
// Spec 09 (09:1.7, 09:2.3, 09:5.4): "Measured on real records", in the left column beside the directory.
// Every number is read from the field study's own summaries (docs/field-study/directory.json and
// controls.json), so the page can show no count the run did not write. The build fails when a summary
// is missing or does not hold a count the words need.
export function measuredValues(directory, controls) {
  const c = directory.counts;
  const labels = c.labels ?? {};
  const n = (v) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);
  const listings = n(c.listings);
  const fired = (signal) => n(c.signals?.[signal]?.fired ?? 0);
  const values = {
    date: directory.started_at?.slice(0, 10),
    listings,
    issuers: n(directory.sample?.issuer_outcomes?.sampled),
    state: directory.sample?.state,
    hard: n(labels.GHOST ?? 0),
    likely: n(labels.LIKELY_GHOST ?? 0),
    match: n(labels.RECORDS_MATCH ?? 0),
    unknown: n((labels.UNKNOWN ?? 0) + (c.checks_failed ?? 0)),
    deactivated: fired("npi_deactivated"),
    addressOff: fired("address_mismatch"),
    phoneOff: fired("phone_mismatch"),
    positive: n(controls.counts?.positive?.listings),
    positiveGhost: n(controls.counts?.positive?.labels?.GHOST ?? 0),
    negative: n(controls.counts?.negative?.listings),
    negativeGhost: n((controls.counts?.negative?.labels?.GHOST ?? 0) + (controls.counts?.negative?.labels?.LIKELY_GHOST ?? 0)),
    negativeUnknown: n(controls.counts?.negative?.labels?.UNKNOWN ?? 0),
  };
  for (const [k, v] of Object.entries(values)) if (v === null || v === undefined) throw new Error(`docs/field-study: no value for "${k}"`);
  values.unknownShare = String(Math.round((100 * values.unknown) / values.listings));
  return values;
}

export function measuredHtml({ words, values, months }) {
  const [y, m, d] = values.date.split("-").map(Number);
  const shown = { ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])), date: `${months[m - 1]} ${d}, ${y}` };
  return [
    '<section class="measured" id="measured" data-section="measured" aria-labelledby="measured-heading">',
    `<h2 id="measured-heading">${escapeHtml(words.heading)}</h2>`,
    `<p data-field="measured-intro">${escapeHtml(fill(words.intro, shown))}</p>`,
    '<ul class="measured-rows">',
    ...words.rows.map((r) => `<li data-measured="${escapeHtml(r.key)}"><span class="measured-value">${escapeHtml(fill(r.value, shown))}</span> <span>${escapeHtml(fill(r.meaning, shown))}</span></li>`),
    "</ul>",
    `<p data-field="measured-controls">${escapeHtml(fill(words.controls, shown))}</p>`,
    `<p class="measured-note" data-field="measured-at-least">${escapeHtml(words.atLeast)}</p>`,
    `<p class="measured-note" data-field="measured-rerun">${escapeHtml(words.rerun)}</p>`,
    "</section>",
  ].join("\n");
}
