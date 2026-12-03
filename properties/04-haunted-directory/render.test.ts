// P4.1 (basic form), P4.2, P4.3 and P4.11: the card and reason panel rendered into a jsdom
// document from generated spec 02 results, replay set hashes and page copy (strategies.ts).
// The words asserted come from the generated content object, never from English held here
// (04:2.11, 04:7.11). The DOM attributes asserted are the contract of apps/web/e2e/parity.spec.ts,
// so these properties and the parity test agree.
//
// "Accessible text" here is the text of every text node not inside an element that is hidden
// (the hidden attribute, aria-hidden="true", inert) or not rendered (script, style, template).
// The full accessibility tree and the live region of 04:14.3 are checked in task 9.1.
//
// Each run renders into a new jsdom document made here, under Vitest's node environment: the
// render functions take the document as a parameter, so they use no global document. (Vitest's
// jsdom environment loads a test file outside apps/web through /@fs/ and failed to find it.)
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { CheckResult, Reason } from "../../apps/web/src/engine/protocol.ts";
import { classifyRef } from "../../apps/web/src/evidence/classify-ref.ts";
import type { ReplayHashes } from "../../apps/web/src/evidence/classify-ref.ts";
import { announcement, renderLiveRegion } from "../../apps/web/src/ui/announce.ts";
import { renderCard } from "../../apps/web/src/ui/card.ts";
import type { CardStateName } from "../../apps/web/src/ui/card.ts";
import type { UiContent, UiMonths } from "../../apps/web/src/ui/content.ts";
import { formatUiDate } from "../../apps/web/src/ui/date.ts";
import { fcParams, profile } from "./fc-settings.ts";
import {
  DST_DATE_TIMES, contentArb, digitFreeText, isoAny, markupText, renderWorldArb, type RenderWorld,
} from "./strategies.ts";

const RUNS = `(${profile} profile, ${fcParams.numRuns} runs)`;
// Each property renders up to 200 jsdom cards at the ci profile; that took 3.4 to 4.4 seconds on a quiet
// machine, close to Vitest's 5,000 ms default, and timed out under load. An explicit limit, as
// report.test.ts has: the runs, examples and assertions are unchanged (task 10.5).
const TIMEOUT_MS = 60_000;

// ---------------------------------------------------------------------------------------------
// Models and helpers.

function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-z]+)\}/g, (whole, name: string) => values[name] ?? whole);
}

// The UI date form of copy.md: month abbreviation, the day without a leading zero, a comma and
// the four-digit year, all from the calendar date written in the string (no time zone applied).
function expectedUiDate(iso: string, months: UiMonths): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (m === null) throw new Error(`not an ISO 8601 date: ${iso}`);
  const [, year, month, day] = m;
  return `${months[Number(month) - 1]} ${Number(day)}, ${year}`;
}

function integersIn(text: string): string[] {
  return text.match(/-?\d+/g) ?? [];
}

const NOT_RENDERED = new Set(["SCRIPT", "STYLE", "TEMPLATE"]);

function isHiddenElement(el: Element): boolean {
  return el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true" || el.hasAttribute("inert") || NOT_RENDERED.has(el.tagName);
}

function isHidden(el: Element): boolean {
  for (let e: Element | null = el; e !== null; e = e.parentElement) if (isHiddenElement(e)) return true;
  return false;
}

function accessibleText(node: Node): string {
  if (node.nodeType === 3) return node.nodeValue ?? "";
  if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) return "";
  if (node.nodeType === 1 && isHiddenElement(node as Element)) return "";
  let out = "";
  node.childNodes.forEach((child) => { out += accessibleText(child); });
  return out;
}

function expectedState(result: CheckResult): CardStateName {
  switch (result.label) {
    case "GHOST":
      return result.reasons.some((r) => r.signal === "npi_deactivated" && r.status === "fired") ? "tombstone" : "ghost";
    case "LIKELY_GHOST":
      return "likely-ghost";
    case "RECORDS_MATCH":
      return "records-match";
    case "UNKNOWN":
      return "unknown";
  }
}

// The source versions a reason cites: an entry whose sha256 equals a reference's sha256, or, for a
// built file, the file: entry whose sha256 is the key's version= segment (design "Where an evidence
// hash comes from"). Their fetched_at dates are the dates the panel shows for the reason (04:2.7).
function citedDates(reason: Reason, result: CheckResult, replayHashes: ReplayHashes): string[] {
  const dates: string[] = [];
  for (const ref of reason.source_record_ref) {
    const origin = classifyRef(ref, result, replayHashes);
    for (const sv of result.source_versions) {
      const built = origin.case === "built" && sv.sha256 === origin.sourceSha256 && sv.url === `file:${origin.sourceFile}`;
      if (sv.sha256 === ref.sha256 || built) dates.push(sv.fetched_at);
    }
  }
  return dates;
}

// One jsdom window per test, closed at its end; each run gets a new empty document from it, so
// shrinking many runs keeps memory low.
let currentWindow: Window | null = null;
beforeEach(() => {
  currentWindow = new JSDOM("<!doctype html><html><head></head><body></body></html>").window as unknown as Window;
});
afterEach(() => {
  currentWindow?.close();
  currentWindow = null;
});

function mount(w: RenderWorld): { doc: Document; card: HTMLElement } {
  if (currentWindow === null) throw new Error("mount outside a test");
  const doc = currentWindow.document.implementation.createHTMLDocument("");
  const card = renderCard(w.listingId, w.result, w.listing, w.content, w.replayHashes, doc);
  doc.body.append(card);
  return { doc, card };
}

// Opens the reason panel through its toggle, as a visitor does, and returns the panel.
function openPanel(doc: Document, card: HTMLElement): HTMLElement {
  const toggles = card.querySelectorAll<HTMLElement>('[data-action="toggle-reasons"]');
  expect(toggles.length, "one reason toggle").toBe(1);
  const toggle = toggles[0]!;
  toggle.click();
  expect(toggle.getAttribute("aria-expanded"), "aria-expanded after opening").toBe("true");
  const id = toggle.getAttribute("aria-controls");
  expect(id, "aria-controls names the panel").toBeTruthy();
  const panel = doc.getElementById(id!);
  expect(panel, `the panel #${id}`).not.toBeNull();
  expect(isHidden(panel!), "the open panel is not hidden").toBe(false);
  return panel!;
}

function cardAndPanelText(card: HTMLElement, panel: HTMLElement): string {
  return accessibleText(card) + (card.contains(panel) ? "" : accessibleText(panel));
}

function firedCountText(result: CheckResult, content: UiContent): string {
  const n = result.reasons.filter((r) => r.status === "fired").length;
  return fill(n === 1 ? content.card.firedCount.one : content.card.firedCount.other, { count: String(n) });
}

// The exact spec 02 label as a word (as in the parity test).
function labelWord(label: string): RegExp {
  return new RegExp(`(^|[^A-Z_])${label}([^A-Z_]|$)`);
}

// ---------------------------------------------------------------------------------------------
// P4.1

test(`P4.1 | Validates: 04:2.4, 04:2.5, 04:2.6, 04:2.7, 04:2.8, 04:2.14, 04:2.15, 04:14.3, 04:14.4, 04:15.2 | Every reason, its source and the origin of each hash appear in the accessible text ${RUNS}`, () => {
  // The live region of 04:14.3 is the next property (task 9.1). Design revision 9: the exact label
  // is in the DOM in both views and shown by CSS in the Technical view only.
  fc.assert(
    fc.property(renderWorldArb(), (w) => {
      const { result, content: c, replayHashes } = w;
      const { doc, card } = mount(w);
      const panel = openPanel(doc, card);
      const all = cardAndPanelText(card, panel);

      expect(all, "plain label").toContain(c.labels[result.label]);
      expect(all, "exact label").toMatch(labelWord(result.label));
      expect(all, "score").toContain(fill(c.card.score, { score: String(result.score) }));
      expect(all, "fired count").toContain(firedCountText(result, c));

      const shown = panel.querySelectorAll("[data-reason-signal]");
      expect(shown.length, "every reason (04:2.4)").toBe(result.reasons.length);
      result.reasons.forEach((reason, i) => {
        const el = shown[i]!;
        const where = `reason ${i} (${reason.signal})`;
        expect(el.getAttribute("data-reason-signal"), where).toBe(reason.signal);
        const text = accessibleText(el);
        expect(text, `${where}: plain name`).toContain(c.signals[reason.signal]);
        expect(text, `${where}: status word`).toContain(c.statuses[reason.status]);
        expect(text, `${where}: source name`).toContain(c.sources[reason.source]);

        // 04:2.15 (task 17.2): a fired hard reason carries the scoring rule with the result's
        // score; no other reason carries it.
        const rule = el.querySelectorAll('[data-field="hard-rule"]');
        if (reason.kind === "hard" && reason.status === "fired") {
          expect(rule.length, `${where}: one scoring rule sentence`).toBe(1);
          expect(rule[0]!.textContent, `${where}: the rule with the score`).toBe(fill(c.panel.hardRule, { score: String(result.score) }));
        } else {
          expect(rule.length, `${where}: no scoring rule sentence`).toBe(0);
        }

        if (reason.source_record_ref.length === 0) {
          // 04:2.7: no record was used, and why, from detail.
          expect(text, `${where}: no record sentence`).toContain(c.panel.noRecord);
          expect(text, `${where}: the reason from detail`).toContain(reason.detail);
        }
        for (const date of citedDates(reason, result, replayHashes)) {
          expect(text, `${where}: date of the cited source version ${date}`).toContain(fill(c.panel.sourceDate, { date: expectedUiDate(date, c.months) }));
        }

        const hashes = el.querySelectorAll("[data-evidence-hash]");
        expect(hashes.length, `${where}: one hash per reference`).toBe(reason.source_record_ref.length);
        reason.source_record_ref.forEach((ref, j) => {
          const h = hashes[j]!;
          const at = `${where} ref ${j}`;
          expect(h.getAttribute("data-evidence-hash"), at).toBe(ref.sha256);
          const ht = accessibleText(h);
          const idx = ht.indexOf(ref.sha256);
          expect(idx, `${at}: the full hash in the text`).toBeGreaterThanOrEqual(0);
          const after = ht.slice(idx + ref.sha256.length);
          const origin = classifyRef(ref, result, replayHashes);
          expect(h.getAttribute("data-evidence-origin"), at).toBe(origin.case);
          switch (origin.case) {
            case "replayFile":
              expect(after, `${at}: replay set file name`).toContain(fill(c.panel.origin.replayFile, { file: origin.file }));
              expect(h.getAttribute("data-evidence-file"), at).toBe(origin.file);
              break;
            case "storedListing":
              expect(after, `${at}: the listing as shown`).toContain(c.panel.origin.storedListing);
              break;
            case "built":
              expect(after, `${at}: built from the source file`).toContain(fill(c.panel.origin.built, { file: origin.sourceFile }));
              expect(after, `${at}: the source file SHA-256`).toContain(fill(c.panel.origin.builtSourceSha256, { sha: origin.sourceSha256 }));
              expect(h.getAttribute("data-evidence-source-file"), at).toBe(origin.sourceFile);
              expect(h.getAttribute("data-evidence-source-sha256"), at).toBe(origin.sourceSha256);
              break;
            case "unnamed":
              // 04:2.14: the sentence, and no file named.
              expect(after, `${at}: the unnamed sentence`).toContain(c.panel.origin.unnamed);
              expect(h.hasAttribute("data-evidence-file"), at).toBe(false);
              expect(h.hasAttribute("data-evidence-source-file"), at).toBe(false);
              for (const file of Object.keys(replayHashes)) expect(ht, `${at}: names no file`).not.toContain(file);
              break;
          }
        });
      });
    }),
    fcParams,
  );
}, TIMEOUT_MS);

// P4.1, the live region (task 9.1, 04:14.3). Contract: announcement(result, listing, content) is
// the content.card.announce template with {name} the listing's name, {label} the plain label,
// {score} the score and {count} the fired count sentence; announceNoName when the listing has no
// name. renderLiveRegion(doc) returns one element with role="status", aria-live="polite" and
// aria-atomic="true", visually hidden but in the accessibility tree.
test(`P4.1 | Validates: 04:14.3 | A polite live region announces the name, plain label, score and fired count ${RUNS}`, () => {
  fc.assert(
    fc.property(renderWorldArb(), (w) => {
      const { result, listing, content: c } = w;
      const said = announcement(result, listing, c);
      const name = typeof listing.name === "string" && listing.name.trim() !== "" ? listing.name : null;
      const expected = fill(name === null ? c.card.announceNoName! : c.card.announce!, {
        name: name ?? "", label: c.labels[result.label], score: fill(c.card.score, { score: String(result.score) }), count: firedCountText(result, c),
      });
      expect(said).toBe(expected);
      expect(said).not.toMatch(/\{(name|label|score|count)\}/);
      if (currentWindow === null) throw new Error("outside a test");
      const region = renderLiveRegion(currentWindow.document.implementation.createHTMLDocument(""));
      expect([region.getAttribute("role"), region.getAttribute("aria-live"), region.getAttribute("aria-atomic")]).toEqual(["status", "polite", "true"]);
      expect(isHiddenElement(region), "in the accessibility tree").toBe(false);
    }),
    fcParams,
  );
}, TIMEOUT_MS);

// ---------------------------------------------------------------------------------------------
// P4.2

const INJECTED = "x-inj, script, style, iframe, object, embed";

test(`P4.2 | Validates: 04:6.7, 04:15.3 | Generated text renders as text, never as markup ${RUNS}`, () => {
  fc.assert(
    fc.property(renderWorldArb(markupText), (w) => {
      const { result, listing } = w;
      const { doc, card } = mount(w);
      const panel = openPanel(doc, card);

      // No element, attribute, style or comment created from a string.
      expect(doc.body.querySelectorAll(INJECTED).length, "no injected element").toBe(0);
      for (const el of [doc.body, ...doc.body.querySelectorAll("*")]) {
        for (const attr of el.getAttributeNames()) {
          expect(attr.startsWith("on"), `no event handler attribute ${attr}`).toBe(false);
          expect(attr.startsWith("data-inj"), `no injected attribute ${attr}`).toBe(false);
          if (attr === "style") expect(el.getAttribute("style"), "no injected style").not.toContain("color:red");
        }
      }
      const walker = doc.createTreeWalker(doc.body, 128 /* NodeFilter.SHOW_COMMENT */);
      expect(walker.nextNode(), "no comment node").toBeNull();

      // Each string appears as text, unchanged.
      const shown = panel.querySelectorAll("[data-reason-signal]");
      expect(shown.length).toBe(result.reasons.length);
      result.reasons.forEach((reason, i) => {
        const detail = shown[i]!.querySelectorAll('[data-field="detail"]');
        expect(detail.length, `reason ${i}: one detail`).toBe(1);
        expect(detail[0]!.textContent, `reason ${i}: detail as text`).toBe(reason.detail);
      });
      const notes = panel.querySelectorAll("[data-note]");
      expect(notes.length, "every note").toBe(result.notes.length);
      result.notes.forEach((note, k) => expect(notes[k]!.textContent, `note ${k} as text`).toBe(note));
      const text = (card.textContent ?? "") + (card.contains(panel) ? "" : panel.textContent ?? "");
      for (const field of ["name", "specialty", "address", "phone", "state"]) {
        expect(text, `listing ${field} as text`).toContain(String(listing[field]));
      }
    }),
    fcParams,
  );
}, TIMEOUT_MS);

// ---------------------------------------------------------------------------------------------
// P4.3

test(`P4.3 | Validates: 04:2.1, 04:2.2, 04:2.3, 04:4.2, 04:4.4, 04:4.5, 04:4.6, 04:4.16 | The page shows the engine's label, score and reasons unchanged ${RUNS}`, () => {
  fc.assert(
    fc.property(renderWorldArb(), (w) => {
      const { result, content: c } = w;
      const { doc, card } = mount(w);

      // The card state follows the label (04:4.2, 04:4.4, 04:4.5, 04:4.6, 04:4.16).
      expect(card.getAttribute("data-listing-id")).toBe(w.listingId);
      expect(card.getAttribute("data-card-state"), `state for ${result.label}`).toBe(expectedState(result));

      // Label and score as the result gives them (04:2.1, 04:2.2).
      const label = card.querySelectorAll('[data-field="label"]');
      expect(label.length, "one label").toBe(1);
      const labelText = label[0]!.textContent ?? "";
      expect(labelText, "plain label").toContain(c.labels[result.label]);
      expect(labelText, "exact label").toMatch(labelWord(result.label));
      const score = card.querySelectorAll('[data-field="score"]');
      expect(score.length, "one score").toBe(1);
      const scoreText = score[0]!.textContent ?? "";
      expect(integersIn(scoreText), "the score is the only integer").toEqual([String(result.score)]);
      expect(scoreText, "score template").toContain(fill(c.card.score, { score: String(result.score) }));

      // A ghost or likely ghost card shows its fired reasons before the panel opens (04:4.2, 04:4.4).
      if (result.label === "GHOST" || result.label === "LIKELY_GHOST") {
        const closed = accessibleText(card);
        for (const r of result.reasons.filter((x) => x.status === "fired")) {
          expect(closed, `fired reason ${r.signal} on the card`).toContain(c.signals[r.signal]);
        }
      }

      // Every reason as the result gives it, in order (04:2.3).
      const panel = openPanel(doc, card);
      const shown = panel.querySelectorAll("[data-reason-signal]");
      expect(shown.length, "every reason").toBe(result.reasons.length);
      let refs = 0;
      result.reasons.forEach((reason, i) => {
        const el = shown[i]!;
        const where = `reason ${i} (${reason.signal})`;
        expect(el.getAttribute("data-reason-signal"), where).toBe(reason.signal);
        expect(el.getAttribute("data-reason-status"), where).toBe(reason.status);
        expect(el.getAttribute("data-reason-source"), where).toBe(reason.source);
        const points = el.querySelectorAll('[data-field="points"]');
        expect(points.length, `${where}: one points`).toBe(1);
        expect(integersIn(points[0]!.textContent ?? ""), `${where}: points`).toEqual([String(reason.points)]);
        const detail = el.querySelectorAll('[data-field="detail"]');
        expect(detail.length, `${where}: one detail`).toBe(1);
        expect(detail[0]!.textContent, `${where}: detail`).toBe(reason.detail);
        const hashes = [...el.querySelectorAll("[data-evidence-hash]")].map((h) => h.getAttribute("data-evidence-hash"));
        expect(hashes, `${where}: hashes in order`).toEqual(reason.source_record_ref.map((r) => r.sha256));
        refs += reason.source_record_ref.length;
      });
      const everyHash = new Set([...card.querySelectorAll("[data-evidence-hash]"), ...panel.querySelectorAll("[data-evidence-hash]")]);
      expect(everyHash.size, "no evidence hash beyond the result's references").toBe(refs);
    }),
    fcParams,
  );
}, TIMEOUT_MS);

// ---------------------------------------------------------------------------------------------
// P4.11

// Date formatting APIs. Only src/ui/date.ts may turn a date into text; the card, panel, epitaph
// and report call formatUiDate (04:2.7, 04:4.13).
const DATE_FORMATTING = /\b(toLocaleDateString|toLocaleString|toLocaleTimeString|toDateString|toUTCString|toGMTString|toISOString|DateTimeFormat|getMonth|getUTCMonth|getDate|getUTCDate|getDay|getUTCDay|getFullYear|getUTCFullYear)\b/;
const srcDir = fileURLToPath(new URL("../../apps/web/src/", import.meta.url));

function tsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? tsFiles(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : []);
}

const monthsArb = contentArb.map((c) => c.months);

test(`P4.11 | Validates: 04:2.7, 04:4.13 | A date renders in the UI date form ${RUNS}`, () => {
  // Only date.ts formats dates; the card and panel exist, so the scan is not empty.
  const files = tsFiles(srcDir).map((f) => relative(srcDir, f).split("\\").join("/"));
  expect(files).toContain("ui/card.ts");
  expect(files).toContain("ui/reason-panel.ts");
  for (const file of files) {
    if (file === "ui/date.ts") continue;
    expect(DATE_FORMATTING.exec(readFileSync(join(srcDir, file), "utf8"))?.[0], `${file} formats no date itself`).toBeUndefined();
  }

  // Any ISO 8601 date or date-time renders as month abbreviation, day without a leading zero, a
  // comma and the year, from the date as written.
  fc.assert(
    fc.property(fc.oneof(isoAny, fc.constantFrom(...DST_DATE_TIMES, "2025-03-14", "0000-01-01", "9999-12-31", "2024-02-29", "2026-11-07")), monthsArb, (iso, months) => {
      expect(formatUiDate(iso, months), iso).toBe(expectedUiDate(iso, months));
    }),
    fcParams,
  );

  // The card and panel show dates only in that form: with text fields free of digits, no ISO date
  // or time appears, and each cited source version's date appears in the UI form.
  fc.assert(
    fc.property(renderWorldArb(digitFreeText), (w) => {
      const { result, content: c, replayHashes } = w;
      const { doc, card } = mount(w);
      const panel = openPanel(doc, card);
      const all = cardAndPanelText(card, panel);
      expect(all, "no ISO date").not.toMatch(/\d{4}-\d{2}-\d{2}/);
      expect(all, "no ISO time").not.toMatch(/T\d{2}:\d{2}/);
      for (const reason of result.reasons) {
        for (const date of citedDates(reason, result, replayHashes)) expect(all).toContain(expectedUiDate(date, c.months));
      }
    }),
    fcParams,
  );
}, TIMEOUT_MS);
