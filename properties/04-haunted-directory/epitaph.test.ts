// P4.4: the epitaph is fixed words plus the date only (spec 04 task 6.2).
// Validates: 04:4.12, 04:4.13, 04:4.14, 04:14.8.
//
// The function under test is epitaph() of apps/web/src/ui/epitaph.ts, and the tombstone card that
// renderCard draws with it. The words come from a generated content object, as in render.test.ts,
// so this file holds the English of 04:4.12 and 04:4.13 only in the example that checks
// content/haunted-directory/page.json against the requirements.
//
// Contract fixed here for task 6.4:
// - epitaph(reason, words, months) returns words.undated when the reason carries no
//   `deactivated_on`, or one that is not an ISO 8601 date, and otherwise words.dated with {date}
//   filled with formatUiDate(deactivated_on, months). It reads no other field of the reason.
// - A tombstone card (GHOST with npi_deactivated fired) holds one [data-field="epitaph"] element
//   whose text is the epitaph of its first fired npi_deactivated reason, and one element
//   [data-figure="tombstone"] with role="img" whose aria-label is
//   "<plain label of GHOST>. <epitaph>". A ghost card holds one [data-figure="ghost"] with
//   role="img" and aria-label "<plain label of GHOST>". Inside each figure, the drawing is
//   aria-hidden="true" (decorative, 04:14.8). No other card state holds a figure or an epitaph.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";
import type { CheckResult, Reason, Status } from "../../apps/web/src/engine/protocol.ts";
import { renderCard } from "../../apps/web/src/ui/card.ts";
import type { UiMonths } from "../../apps/web/src/ui/content.ts";
import { epitaph, type EpitaphWords } from "../../apps/web/src/ui/epitaph.ts";
import { fcParams, profile } from "./fc-settings.ts";
import { contentArb, isoDate, richText, renderWorldArb, sha, type RenderWorld } from "./strategies.ts";

const RUNS = `(${profile} profile, ${fcParams.numRuns} runs)`;
// One document for every run: a new JSDOM window per run (and per shrink step) is never freed.
const doc = new JSDOM("<!doctype html><html><body></body></html>").window.document;
const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

// The UI date form of copy.md from the calendar date written in the string.
function expectedUiDate(iso: string, months: UiMonths): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m === null) throw new Error(`not an ISO 8601 date: ${iso}`);
  return `${months[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

function expectedEpitaph(reason: Reason, words: EpitaphWords, months: UiMonths): string {
  const on = reason.deactivated_on;
  if (on === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(on)) return words.undated;
  return words.dated.replace("{date}", expectedUiDate(on, months));
}

// Strings in the deactivated_on field that are not ISO 8601 dates.
const notADate = fc.oneof(
  fc.constantFrom("", "Mar 14, 2025", "2025-13-01", "2025-00-10", "2025-03-32", "14/03/2025", "20250314", "2025-3-14"),
  richText.filter((s) => !/^\d{4}-\d{2}-\d{2}/.test(s)),
);

const deactivatedReason = (on: fc.Arbitrary<string | undefined>): fc.Arbitrary<Reason> =>
  fc.record({
    status: fc.constantFrom<Status>("fired", "clear", "not_checked", "not_applicable"),
    points: fc.integer({ min: 0, max: 100 }),
    detail: richText,
    key: richText,
    hash: sha,
    on,
  }).map(({ status, points, detail, key, hash, on: d }) => {
    const reason: Reason = {
      signal: "npi_deactivated",
      kind: "hard",
      status,
      points,
      source: "nppes-deactivation",
      source_record_ref: [{ key, sha256: hash, locator: "row 3" }],
      detail,
      ...(d === undefined ? {} : { deactivated_on: d }),
    };
    return reason;
  });

const wordsArb = contentArb.map((c) => ({ words: c.card.epitaph!, months: c.months }));

describe("P4.4 | Validates: 04:4.12, 04:4.13, 04:4.14, 04:14.8 | the epitaph is fixed words plus the date only", () => {
  test(`P4.4 | Validates: 04:4.12, 04:4.14 | with no deactivated_on the epitaph is the undated words ${RUNS}`, () => {
    fc.assert(
      fc.property(deactivatedReason(fc.constant(undefined)), wordsArb, (reason, { words, months }) => {
        expect(epitaph(reason, words, months)).toBe(words.undated);
      }),
      fcParams,
    );
  });

  test(`P4.4 | Validates: 04:4.13, 04:4.14 | with a deactivated_on date the epitaph is the dated words with the UI date ${RUNS}`, () => {
    fc.assert(
      fc.property(deactivatedReason(isoDate), wordsArb, (reason, { words, months }) => {
        const out = epitaph(reason, words, months);
        expect(out).toBe(expectedEpitaph(reason, words, months));
        expect(out).not.toContain("{date}");
      }),
      { ...fcParams, examples: [[{ ...SAMPLE, deactivated_on: "2025-03-14" }, { words: { undated: "u", dated: "d {date} e" }, months: MONTHS }]] },
    );
  });

  test(`P4.4 | Validates: 04:4.14 | a deactivated_on that is not an ISO 8601 date gives the undated words ${RUNS}`, () => {
    fc.assert(
      fc.property(deactivatedReason(notADate), wordsArb, (reason, { words, months }) => {
        expect(epitaph(reason, words, months)).toBe(words.undated);
      }),
      fcParams,
    );
  });

  test(`P4.4 | Validates: 04:4.14 | the epitaph reads only deactivated_on: detail, status, points and references change nothing ${RUNS}`, () => {
    fc.assert(
      fc.property(deactivatedReason(fc.option(isoDate, { nil: undefined })), deactivatedReason(fc.constant(undefined)), wordsArb, (a, b, { words, months }) => {
        const mixed: Reason = { ...b, ...(a.deactivated_on === undefined ? {} : { deactivated_on: a.deactivated_on }) };
        expect(epitaph(mixed, words, months)).toBe(epitaph(a, words, months));
      }),
      fcParams,
    );
  });

  test(`P4.4 | Validates: 04:4.3, 04:4.12 to 04:4.14, 04:14.8 | the tombstone card shows the epitaph and a figure whose text alternative holds the verdict and the epitaph ${RUNS}`, () => {
    fc.assert(
      fc.property(renderWorldArb().map(asTombstone), (world) => {
        const card = renderCard(world.listingId, world.result, world.listing, world.content, world.replayHashes, doc);
        const reason = world.result.reasons.find((r) => r.signal === "npi_deactivated" && r.status === "fired")!;
        const expected = expectedEpitaph(reason, world.content.card.epitaph!, world.content.months);
        expect(card.getAttribute("data-card-state")).toBe("tombstone");
        const lines = card.querySelectorAll('[data-field="epitaph"]');
        expect(lines).toHaveLength(1);
        expect(lines[0]!.textContent).toBe(expected);
        const figures = card.querySelectorAll("[data-figure]");
        expect(figures).toHaveLength(1);
        const figure = figures[0]!;
        expect(figure.getAttribute("data-figure")).toBe("tombstone");
        expect(figure.getAttribute("role")).toBe("img");
        expect(figure.getAttribute("aria-label")).toBe(`${world.content.labels.GHOST}. ${expected}`);
        for (const child of figure.children) expect(child.getAttribute("aria-hidden")).toBe("true");
        expect(figure.textContent ?? "").toBe("");
      }),
      fcParams,
    );
  });

  test(`P4.4 | Validates: 04:14.8 | a ghost card has a ghost figure labelled with the verdict, and no other state has a figure or an epitaph ${RUNS}`, () => {
    fc.assert(
      fc.property(renderWorldArb().filter((w) => !isTombstone(w.result)), (world) => {
        const card = renderCard(world.listingId, world.result, world.listing, world.content, world.replayHashes, doc);
        expect(card.querySelectorAll('[data-field="epitaph"]')).toHaveLength(0);
        const figures = card.querySelectorAll("[data-figure]");
        if (world.result.label === "GHOST") {
          expect(figures).toHaveLength(1);
          expect(figures[0]!.getAttribute("data-figure")).toBe("ghost");
          expect(figures[0]!.getAttribute("role")).toBe("img");
          expect(figures[0]!.getAttribute("aria-label")).toBe(world.content.labels.GHOST);
          for (const child of figures[0]!.children) expect(child.getAttribute("aria-hidden")).toBe("true");
        } else {
          expect(figures).toHaveLength(0);
        }
      }),
      fcParams,
    );
  });
});

describe("the epitaph words in content/ are the sentences of the requirements (04:4.12, 04:4.13, 04:4.14)", () => {
  const page = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as {
    card: { epitaph?: { undated?: unknown; dated?: unknown } };
  };
  const dates = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "dates.json"), "utf8")) as { months: UiMonths };
  const forbidden = JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "forbidden-words.json"), "utf8")) as Record<string, string[]>;

  test("page.json card.epitaph holds the exact 04:4.12 and 04:4.13 sentences", () => {
    expect(page.card.epitaph).toEqual({
      undated: "Deactivated, per the CMS Deactivation File. Still listed.",
      dated: "Deactivated {date}, per the CMS Deactivation File. Still listed.",
    });
  });

  test("with the real words, the ghost-deactivated date of the spec 02 change reads as 04:4.13 says", () => {
    const words = page.card.epitaph as EpitaphWords;
    expect(epitaph({ ...SAMPLE, deactivated_on: "2025-03-14" }, words, dates.months))
      .toBe("Deactivated Mar 14, 2025, per the CMS Deactivation File. Still listed.");
  });

  test("the epitaph words name no person and no clinical role (04:4.14)", () => {
    const words = page.card.epitaph as EpitaphWords;
    const text = `${words.undated} ${words.dated}`.toLowerCase();
    for (const w of [...forbidden.personNouns!, ...forbidden.pronouns!, ...forbidden.clinicalRoles!]) {
      expect(new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text), w).toBe(false);
    }
  });
});

// ---------------------------------------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as unknown as UiMonths;

const SAMPLE: Reason = {
  signal: "npi_deactivated",
  kind: "hard",
  status: "fired",
  points: 0,
  source: "nppes-deactivation",
  source_record_ref: [],
  detail: "",
};

function isTombstone(result: CheckResult): boolean {
  return result.label === "GHOST" && result.reasons.some((r) => r.signal === "npi_deactivated" && r.status === "fired");
}

// Any world made into a tombstone: label GHOST and an npi_deactivated reason that fired.
function asTombstone(world: RenderWorld): RenderWorld {
  const reasons = world.result.reasons.some((r) => r.signal === "npi_deactivated")
    ? world.result.reasons.map((r) => (r.signal === "npi_deactivated" ? { ...r, status: "fired" as const } : r))
    : [{ ...SAMPLE }, ...world.result.reasons];
  return { ...world, result: { ...world.result, label: "GHOST", reasons } };
}
