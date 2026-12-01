// Example tests of spec 04 task 6.5 (design revision 9, "Design review fixes"): the order of a card.
// Validates: 04:2.1, 04:4.1, 04:4.3, 04:4.9, 04:14.8.
//
// DOM contract fixed here:
// - A verdict card's first element child, after the decorative `.ghost-shape` of a GHOST card
//   (aria-hidden="true", only on the ghost state), is `.verdict`: [data-field="label"] (the plain
//   label, then `.label-code` with the exact value), [data-field="score"] and, for a ghost or a
//   tombstone, the [data-figure] glyph. A tombstone's [data-field="epitaph"] block comes right
//   after `.verdict`, as a child of the card.
// - Then `.listing`: the [data-listing-field="name"] heading and exactly two `.listing-line`
//   elements, the first holding specialty, address, phone and state in that order, the second
//   NPI, last update and accepting status. The state element carries
//   data-listing-redundant="true" when the address holds the state as a word, so the Simple view
//   can leave it out (04:4.1, requirements revision 6).
// - Then `.card-actions`, holding the reason toggle and then the [data-report-slot]; the reason
//   panel comes right after `.card-actions`.
// - A pending card starts with its [data-field="status"] line, then the same `.listing`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { CheckResult, Reason } from "../src/engine/protocol.ts";
import { renderCard, renderPendingCard, type CardReport } from "../src/ui/card.ts";
import type { SiteContent } from "../src/ui/content.ts";
// @ts-expect-error plain ES module of the build, no type declarations
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const demoDir = join(repoRoot, "fixtures", "check-demo");
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

let site: SiteContent;
let window: Window;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
  window = new JSDOM("<!doctype html><html><body></body></html>").window as unknown as Window;
});
afterAll(() => window.close());

const doc = (): Document => window.document.implementation.createHTMLDocument("");
const demo = readJson<{ listings: { id: string; listing: string }[] }>(join(demoDir, "demo-synthetic.json"));
const listingOf = (id: string): Record<string, unknown> => readJson(join(repoRoot, demo.listings.find((l) => l.id === id)!.listing));

function result(label: CheckResult["label"], listing: Record<string, unknown>, deactivated = false): CheckResult {
  const reasons: Reason[] = Object.keys(site.ui.signals).map((signal) => ({
    signal,
    kind: "hard",
    status: (signal === "npi_deactivated" && deactivated) || (signal === "no_such_provider" && label !== "RECORDS_MATCH" && !deactivated) ? "fired" : "clear",
    points: 0,
    source: "listing",
    source_record_ref: [],
    detail: "Synthetic detail.",
  }));
  return {
    check_id: "0123456789abcdef", checked_at: "2026-11-20T12:00:00Z", listing, npi: "3000000018", npi_source: "listed",
    resolution: null, score: label === "RECORDS_MATCH" ? 0 : 90, label, reasons, source_versions: [], versions: {}, notes: [],
  };
}

const report = (): CardReport => ({ words: site.report, env: { clipboard: null } });
const kids = (el: Element): Element[] => [...el.children];
const fields = (el: Element | null | undefined): string[] => [...(el?.querySelectorAll("[data-listing-field]") ?? [])].map((e) => e.getAttribute("data-listing-field")!);

describe("the card order (design revision 9)", () => {
  for (const [state, label, deactivated] of [["ghost", "GHOST", false], ["tombstone", "GHOST", true], ["records-match", "RECORDS_MATCH", false]] as const) {
    test(`${state}: the verdict row first, then the listing in two lines, then the actions row and the panel`, () => {
      const listing = listingOf("ghost-deactivated");
      const card = renderCard("ghost-deactivated", result(label, listing, deactivated), listing, site.ui, {}, doc(), "simple", report());
      expect(card.getAttribute("data-card-state")).toBe(state);
      const children = kids(card);
      const shapes = children.filter((c) => c.classList.contains("ghost-shape"));
      expect(shapes, "the large ghost shape, on the ghost state only").toHaveLength(state === "ghost" ? 1 : 0);
      for (const s of shapes) expect(s.getAttribute("aria-hidden")).toBe("true");
      const content = children.filter((c) => !c.classList.contains("ghost-shape"));

      const verdict = content[0]!;
      expect(verdict.classList.contains("verdict"), "the verdict row comes first").toBe(true);
      expect(verdict.querySelector('[data-field="label"]')).not.toBeNull();
      expect(verdict.querySelector('[data-field="label"] .label-code')?.textContent).toBe(label);
      expect(verdict.querySelector('[data-field="score"]')).not.toBeNull();
      expect(verdict.querySelectorAll("[data-figure]")).toHaveLength(state === "records-match" ? 0 : 1);

      let i = 1;
      if (state === "tombstone") {
        expect(content[1]!.getAttribute("data-field"), "the epitaph block right after the verdict row").toBe("epitaph");
        i = 2;
      }
      const block = content[i]!;
      expect(block.classList.contains("listing")).toBe(true);
      expect(block.querySelector('[data-listing-field="name"]')?.textContent).toBe(listing.name);
      const lines = block.querySelectorAll(".listing-line");
      expect(lines).toHaveLength(2);
      expect(fields(lines[0])).toEqual(["specialty", "address", "phone", "state"]);
      expect(fields(lines[1])).toEqual(["npi", "last_updated_on"]);

      const actions = content.find((c) => c.classList.contains("card-actions"))!;
      expect(actions, ".card-actions").toBeDefined();
      const actionKids = kids(actions);
      expect(actionKids[0]!.getAttribute("data-action")).toBe("toggle-reasons");
      expect(actionKids[1]!.hasAttribute("data-report-slot")).toBe(true);
      expect(actions.nextElementSibling?.classList.contains("reason-panel"), "the panel right after the actions row").toBe(true);
    });
  }

  test("the state is marked redundant when the address holds it as a word, and only then (04:4.1)", () => {
    const listing = listingOf("records-match");
    const holds = renderCard("records-match", result("RECORDS_MATCH", listing), listing, site.ui, {}, doc());
    expect(holds.querySelector('[data-listing-field="state"]')?.getAttribute("data-listing-redundant")).toBe("true");
    const apart = { ...listing, address: "505 Synthetic St, Portland 97205" };
    const shown = renderCard("records-match", result("RECORDS_MATCH", apart), apart, site.ui, {}, doc());
    expect(shown.querySelector('[data-listing-field="state"]')?.hasAttribute("data-listing-redundant")).toBe(false);
    const partOfWord = { ...listing, state: "OR", address: "1 Orchard Rd, Salem 97301" };
    const word = renderCard("records-match", result("RECORDS_MATCH", partOfWord), partOfWord, site.ui, {}, doc());
    expect(word.querySelector('[data-listing-field="state"]')?.hasAttribute("data-listing-redundant")).toBe(false);
  });

  test("the accepting status sits on the second line", () => {
    const listing = listingOf("records-match");
    expect(listing.accepting).toBeDefined();
    const card = renderCard("records-match", result("RECORDS_MATCH", listing), listing, site.ui, {}, doc());
    expect(fields(card.querySelectorAll(".listing-line")[1])).toEqual(["npi", "last_updated_on", "accepting"]);
  });

  test("a pending card starts with its status, then the same listing block", () => {
    const listing = listingOf("ghost-deactivated");
    const card = renderPendingCard("ghost-deactivated", listing, site.ui, site.page.notChecked, "unchecked", doc());
    const content = kids(card);
    expect(content[0]!.getAttribute("data-field")).toBe("status");
    expect(content[1]!.classList.contains("listing")).toBe(true);
    expect(content[1]!.querySelectorAll(".listing-line")).toHaveLength(2);
  });
});
