// Generators for the spec 04 render properties (P4.1, P4.2, P4.3, P4.11; task 2.9).
//
// Spec 02 results from the result schema (design.md "Data models", the CheckResult of
// apps/web/src/engine/protocol.ts, and the signal table of services/pipeline/src/unghost/check/
// signals.py): every label, every status, 0 to 10 candidates, 0 to 3 notes, reasons with 0 to 3
// record references of every classifyRef case (replay set file, stored listing, built file,
// unnamed), and text with markup characters, non-ASCII letters and up to 2,000 characters.
// Identifiers (NPI, check_id, SHA-256) are strings of digits or hex, leading zeros kept.
//
// The page copy is generated too (contentArb), so a test asserts the words of the content object
// it passed in and never holds the English that content/ owns (04:2.11, 04:7.11).
import fc from "fast-check";
import type { CheckResult, Reason, RecordRef, Status } from "../../apps/web/src/engine/protocol.ts";
import type { ReplayHashes } from "../../apps/web/src/evidence/classify-ref.ts";
import type { Label, Source, UiContent, UiMonths } from "../../apps/web/src/ui/content.ts";

// ---------------------------------------------------------------------------------------------
// The spec 02 value sets.

// services/pipeline/src/unghost/check/signals.py SIGNALS, in the signal table's order.
export const SIGNALS: readonly (readonly [string, "hard" | "soft"])[] = [
  ["npi_deactivated", "hard"],
  ["no_such_provider", "hard"],
  ["specialty_mismatch", "hard"],
  ["licence_expired", "hard"],
  ["address_mismatch", "soft"],
  ["phone_mismatch", "soft"],
  ["listing_stale", "soft"],
  ["many_addresses", "soft"],
  ["accepting_old_record", "soft"],
  ["name_mismatch", "soft"],
];
export const LABELS: readonly Label[] = ["GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"];
export const STATUSES: readonly Status[] = ["fired", "clear", "not_checked", "not_applicable"];
export const SOURCES: readonly Source[] = ["nppes-api", "nppes-deactivation", "nucc-taxonomy", "listing"];
// Spec 02 design, "the resolution reasons, one per resolution status", plus a resolved listing.
export const RESOLUTION_STATUSES: readonly string[] = ["resolved", "none", "ambiguous", "too_broad", "failed", "no_name"];

// ---------------------------------------------------------------------------------------------
// Identifiers.

const HEX_LOWER = "0123456789abcdef";
export const hexString = (length: number): fc.Arbitrary<string> =>
  fc.string({ unit: fc.constantFrom(...HEX_LOWER), minLength: length, maxLength: length });
export const sha = hexString(64);
const upperSha = sha.map((s) => (/[a-f]/.test(s) ? s.toUpperCase() : "A" + s.slice(1).toUpperCase()));
const wrongLengthHex = fc.oneof(hexString(63), hexString(65));
// Ten digits, leading zeros kept; synthetic NPIs start with 3.
export const npiString = fc.oneof(fc.stringMatching(/^3[0-9]{9}$/), fc.stringMatching(/^0[0-9]{9}$/));
// The eight listing fields of spec 02 in their order (unghost.check.listing.FIELDS), the card's order.
export const LISTING_FIELDS = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"] as const;
export type ListingField = (typeof LISTING_FIELDS)[number];
type FieldCase = "keep" | "absent" | "null" | "empty" | "number";

// ---------------------------------------------------------------------------------------------
// Dates, across time zones and DST transitions. A date-time's calendar date is the one written
// in the string, in its own offset.

function isLeap(y: number): boolean {
  return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}
function daysIn(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 31;
}
const pad = (n: number, width: number): string => String(n).padStart(width, "0");

// ISO 8601 calendar dates YYYY-MM-DD, years 0000 to 9999, proleptic Gregorian.
export const isoDate: fc.Arbitrary<string> = fc
  .tuple(fc.integer({ min: 0, max: 9999 }), fc.integer({ min: 1, max: 12 }))
  .chain(([y, m]) => fc.integer({ min: 1, max: daysIn(y, m) }).map((d) => `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`));

const zone = fc.constantFrom("Z", "+00:00", "-00:00", "-08:00", "-07:00", "-05:00", "+01:00", "+02:00", "+05:30", "+05:45", "+09:00", "+13:00", "+14:00", "-12:00", "-09:30");

// Date-times near DST changes and the date line, where a conversion to another zone moves the day.
export const DST_DATE_TIMES: readonly string[] = [
  "2026-03-08T02:30:00-08:00", "2026-03-08T03:30:00-07:00", "2026-11-01T01:30:00-07:00", "2026-11-01T01:30:00-08:00",
  "2026-03-29T02:30:00+01:00", "2026-10-25T02:30:00+02:00", "2026-12-31T23:59:59-12:00", "2027-01-01T00:00:00+14:00",
  "2026-11-20T23:30:00-05:00", "2026-11-20T00:15:00+13:00", "2024-02-29T23:59:59.999Z", "2025-03-14T00:00:00Z",
];

export const isoDateTime: fc.Arbitrary<string> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc
      .tuple(isoDate, fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 }), fc.integer({ min: 0, max: 59 }),
        fc.option(fc.integer({ min: 0, max: 999 }), { nil: null }), zone)
      .map(([d, h, mi, s, ms, z]) => `${d}T${pad(h, 2)}:${pad(mi, 2)}:${pad(s, 2)}${ms === null ? "" : "." + pad(ms, 3)}${z}`),
  },
  { weight: 1, arbitrary: fc.constantFrom(...DST_DATE_TIMES) },
);

// A date or a date-time, as the result's date fields carry them.
export const isoAny: fc.Arbitrary<string> = fc.oneof(isoDate, isoDateTime);

// ---------------------------------------------------------------------------------------------
// Text. Markup characters, non-ASCII letters (with a combining mark and right-to-left letters),
// CRLF, and up to 2,000 characters.

export const NON_ASCII: readonly string[] = ["é", "ß", "ø", "Å", "ñ", "ü", "ç", "Ω", "Ж", "щ", "中", "日", "ע", "ش", "e\u0301", "\u00a0"];
// The character sets are built from code point ranges, in the order a to z, A to Z, 0 to 9, then
// the listed extras, so no long literal alphabet sits in the source.
function charRange(first: string, last: string): string {
  const from = first.charCodeAt(0);
  const to = last.charCodeAt(0);
  return String.fromCharCode(...Array.from({ length: to - from + 1 }, (_, i) => from + i));
}
const LOWER = charRange("a", "z");
const UPPER = charRange("A", "Z");
const DIGITS = charRange("0", "9");
const PLAIN = `${LOWER}${UPPER}${DIGITS} .,;:-()/?`;
const MARKUP_CHARS: readonly string[] = ["<", ">", "&", "\"", "'", "`", "=", "/"];

// Each payload would create an element, an attribute or a style if it were parsed as HTML. The
// x-inj tag and the data-inj attribute let P4.2 find any that was created.
export const MARKUP_PAYLOADS: readonly string[] = [
  "<x-inj data-inj=\"1\" style=\"color:red\" onclick=\"alert(1)\">",
  "</x-inj>",
  "\"><x-inj data-inj>",
  "' data-inj='1",
  "\" data-inj=\"1\" onmouseover=\"alert(1)",
  "<script>alert(1)</script>",
  "<style>*{color:red}</style>",
  "<iframe src=\"javascript:alert(1)\"></iframe>",
  "<object data=\"x\"></object><embed src=\"x\">",
  "&lt;x-inj data-inj&gt;",
  "&amp;lt;",
  "&#60;x-inj&#62;",
  "<!-- x-inj -->",
  "<![CDATA[x-inj]]>",
  "javascript:alert(1)",
];

const fragment = fc.oneof(
  { weight: 6, arbitrary: fc.string({ unit: fc.constantFrom(...PLAIN), maxLength: 24 }) },
  { weight: 2, arbitrary: fc.constantFrom(...NON_ASCII) },
  { weight: 2, arbitrary: fc.constantFrom(...MARKUP_CHARS) },
  { weight: 2, arbitrary: fc.constantFrom(...MARKUP_PAYLOADS) },
  { weight: 1, arbitrary: fc.constantFrom("\r\n", "\n", "\t", "  ") },
);
const longText = fc
  .string({ unit: fc.constantFrom(...PLAIN, ...NON_ASCII, ...MARKUP_CHARS), minLength: 1500, maxLength: 2000 })
  .map((s) => s.slice(0, 2000));

// Any text field of a result: mostly short, sometimes up to 2,000 characters.
export const richText: fc.Arbitrary<string> = fc.oneof(
  { weight: 8, arbitrary: fc.array(fragment, { maxLength: 12 }).map((parts) => parts.join("").slice(0, 2000)) },
  { weight: 1, arbitrary: longText },
);

// Text that holds at least one markup payload (P4.2).
export const markupText: fc.Arbitrary<string> = fc
  .tuple(richText, fc.constantFrom(...MARKUP_PAYLOADS), richText)
  .map(([a, p, b]) => (a + p + b).slice(0, 2000))
  .filter((s) => MARKUP_PAYLOADS.some((p) => s.includes(p)));

// Text with no ASCII digit, so a rendered ISO date can only come from a date field (P4.11).
export const digitFreeText: fc.Arbitrary<string> = richText.map((s) => s.replace(/[0-9]/g, ""));

// ---------------------------------------------------------------------------------------------
// Page copy. Distinct words of letters (some non-ASCII) and spaces, with no digit, brace or
// markup character, none a substring of another, so each one found in the output is that word.

const WORD_CHARS = `${LOWER}${UPPER}éßøñüçΩЖ`;
const word = fc
  .array(fc.string({ unit: fc.constantFrom(...WORD_CHARS), minLength: 5, maxLength: 9 }), { minLength: 1, maxLength: 3 })
  .map((parts) => parts.join(" "));

// Labels, signals, statuses, sources, months, then the 14 card and panel entries, the two
// epitaph entries (task 6.2), the two announcement entries (task 9.1) and the hard rule (task 17.2).
const WORDS_NEEDED = LABELS.length + SIGNALS.length + STATUSES.length + SOURCES.length + 12 + 14 + 2 + 2 + 1;

function template(words: string[], placeholder: string, i: number): string {
  // Even i: "<word> {p}"; odd i: "{p} <word>".
  const w = words[i] ?? "";
  return i % 2 === 0 ? `${w} {${placeholder}}` : `{${placeholder}} ${w}`;
}

export const contentArb: fc.Arbitrary<UiContent> = fc
  .uniqueArray(word, { minLength: WORDS_NEEDED, maxLength: WORDS_NEEDED })
  .filter((ws) => ws.every((a, i) => ws.every((b, j) => i === j || !b.toLowerCase().includes(a.toLowerCase()))))
  .map((ws) => {
    let n = 0;
    const next = (): string => ws[n++] ?? "";
    const labels = Object.fromEntries(LABELS.map((l) => [l, next()])) as Record<Label, string>;
    const signals = Object.fromEntries(SIGNALS.map(([s]) => [s, next()]));
    const statuses = Object.fromEntries(STATUSES.map((s) => [s, next()])) as Record<Status, string>;
    const sources = Object.fromEntries(SOURCES.map((s) => [s, next()])) as Record<Source, string>;
    const months = Array.from({ length: 12 }, () => next()) as unknown as UiMonths;
    const t = ws.slice(n);
    return {
      labels, signals, statuses, sources, months,
      card: {
        score: template(t, "score", 0),
        firedCount: { one: template(t, "count", 1), other: template(t, "count", 2) },
        showReasons: t[3] ?? "",
        hideReasons: t[4] ?? "",
        noNpi: t[5] ?? "",
        epitaph: { undated: t[14] ?? "", dated: template(t, "date", 15) },
        // "{name} <w> {label} <w> {score} <w> {count}", and the same without the name.
        announce: `{name} ${t[16] ?? ""} {label} ${t[17] ?? ""} {score} ${t[16] ?? ""} {count}`,
        announceNoName: `${t[17] ?? ""} {label} ${t[16] ?? ""} {score} ${t[17] ?? ""} {count}`,
      },
      panel: {
        points: template(t, "points", 7),
        sourceDate: template(t, "date", 6),
        noRecord: t[8] ?? "",
        hardRule: template(t, "score", 18),
        origin: {
          replayFile: template(t, "file", 9),
          storedListing: t[10] ?? "",
          built: template(t, "file", 12),
          builtSourceSha256: template(t, "sha", 11),
          unnamed: t[13] ?? "",
        },
      },
    };
  });

// ---------------------------------------------------------------------------------------------
// The replay set, source versions and record references of every classifyRef case.

const REAL_REPLAY_NAMES: readonly string[] = [
  "deactivation-synthetic.zip", "replay-synthetic.json", "replies/reply-3000000034-synthetic.json",
  "replies/reply-3000000042-synthetic.json", "replies/reply-3000000059-synthetic.json", "replies/reply-empty-synthetic.json",
  "replies/reply-search-jordan-synthetic.json", "taxonomy-classes-synthetic.csv",
];
const replayName = fc.oneof(
  fc.constantFrom(...REAL_REPLAY_NAMES),
  fc.stringMatching(/^replies\/reply-[0-9]{10}-synthetic\.json$/),
  fc.stringMatching(/^[a-z][a-z-]{0,12}-synthetic\.(zip|csv|json)$/),
);

// One to eight unique names with distinct hashes, as the build writes replay-hashes.json.
export const replaySetArb: fc.Arbitrary<ReplayHashes> = fc
  .uniqueArray(fc.tuple(replayName, sha), { selector: ([name]) => name, minLength: 1, maxLength: 8 })
  .map((pairs) => {
    const seen = new Set<string>();
    return Object.fromEntries(pairs.filter(([, h]) => (seen.has(h) ? false : (seen.add(h), true))));
  });

export type RefCase = "replayFile" | "storedListing" | "built" | "unnamed";

const BUILT_PREFIX = "sources/nppes/deactivation/version=";
const BUILT_SUFFIX = "/index.json";

export interface RenderWorld {
  readonly listingId: string;
  readonly result: CheckResult;
  readonly listing: Readonly<Record<string, unknown>>;
  readonly replayHashes: ReplayHashes;
  readonly content: UiContent;
}

const listingIdArb = fc.oneof(
  fc.constantFrom("ghost-deactivated", "ghost-no-such-provider", "ghost-specialty-mismatch", "likely-ghost", "records-match", "unknown-two-candidates", "pasted"),
  fc.stringMatching(/^[a-z][a-z0-9-]{0,30}$/),
);

// A result world: the replay set, the result, the listing as shown and the page copy. `text`
// fills every free text field (detail, notes, listing values, candidate names, queries, locator).
export function renderWorldArb(text: fc.Arbitrary<string> = richText): fc.Arbitrary<RenderWorld> {
  return fc.tuple(replaySetArb, hexString(16), contentArb, listingIdArb).chain(([replayHashes, checkId, content, listingId]) => {
    const names = Object.keys(replayHashes);
    const hashes = Object.values(replayHashes);
    const inSet = fc.constantFrom(...names);
    const recordedSha = fc.constantFrom(...hashes);

    // A file: entry of the replay set with its recorded hash (a built file can cite it); an
    // https entry whose sha256 is a recorded reply hash (a replay set file reference cites it);
    // and entries no reference cites.
    const fileEntry = inSet.map((n) => ({ url: `file:${n}`, sha256: replayHashes[n] ?? "" }));
    const replyEntry = recordedSha.map((h) => ({ url: "https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000018", sha256: h }));
    const otherEntry = fc.record({
      url: fc.oneof(fc.constant("https://download.cms.gov/nppes/NPPES_Deactivated_NPI_Report.zip"), inSet.map((n) => `file:${n}`)),
      sha256: fc.oneof(sha, upperSha),
    });
    const sourceVersion = fc
      .tuple(fc.oneof({ weight: 2, arbitrary: fileEntry }, { weight: 2, arbitrary: replyEntry }, { weight: 1, arbitrary: otherEntry }), isoAny, fc.nat({ max: 50_000_000 }))
      .map(([e, fetched_at, bytes]) => ({ url: e.url, fetched_at, sha256: e.sha256, bytes }));

    return fc.array(sourceVersion, { maxLength: 4 }).chain((sourceVersions) => {
      const builtEntries = sourceVersions.filter((sv) => sv.url.startsWith("file:") && replayHashes[sv.url.slice(5)] === sv.sha256
        && Object.prototype.hasOwnProperty.call(replayHashes, sv.url.slice(5)));
      const locator = fc.option(fc.oneof(fc.constantFrom("row 3", "row 1"), text), { nil: null });

      const refOf: Record<RefCase, fc.Arbitrary<RecordRef>> = {
        replayFile: fc.record({ key: fc.tuple(sha, recordedSha).map(([a, b]) => `raw/nppes/api/${a}/${b}.json`), sha256: recordedSha, locator }),
        storedListing: fc.record({ key: fc.constant(`checks/${checkId}/listing.json`), sha256: sha, locator }),
        built: builtEntries.length > 0
          ? fc.record({ key: fc.constantFrom(...builtEntries).map((sv) => `${BUILT_PREFIX}${sv.sha256}${BUILT_SUFFIX}`), sha256: sha, locator })
          : fc.record({ key: sha.map((s) => `${BUILT_PREFIX}${s}${BUILT_SUFFIX}`), sha256: sha, locator }),
        unnamed: fc.record({
          key: fc.oneof(
            sha.map((s) => `${BUILT_PREFIX}${s}${BUILT_SUFFIX}`),
            hexString(16).filter((c) => c !== checkId).map((c) => `checks/${c}/listing.json`),
            upperSha.map((s) => `${BUILT_PREFIX}${s}${BUILT_SUFFIX}`),
            text,
          ),
          sha256: fc.oneof(sha, upperSha, wrongLengthHex),
          locator,
        }),
      };
      const ref = fc.oneof(refOf.replayFile, refOf.storedListing, refOf.built, refOf.unnamed);

      const reasonFor = (signal: string, kind: "hard" | "soft"): fc.Arbitrary<Reason> =>
        fc.record(
          {
            signal: fc.constant(signal),
            kind: fc.constant(kind),
            // npi_deactivated fires more often, so GHOST with it fired (the tombstone) is common.
            status: signal === "npi_deactivated"
              ? fc.oneof({ weight: 3, arbitrary: fc.constant("fired" as const) }, { weight: 3, arbitrary: fc.constantFrom(...STATUSES) })
              : fc.constantFrom(...STATUSES),
            points: fc.integer({ min: 0, max: 100 }),
            source: fc.constantFrom(...SOURCES),
            source_record_ref: fc.array(ref, { maxLength: 3 }),
            detail: text,
            deactivated_on: isoDate,
          },
          { requiredKeys: ["signal", "kind", "status", "points", "source", "source_record_ref", "detail"] },
        ).map((r) => {
          if (signal === "npi_deactivated" || r.deactivated_on === undefined) return r as Reason;
          const { deactivated_on: _drop, ...rest } = r;
          return rest as Reason;
        });
      const allTen = fc.tuple(...SIGNALS.map(([s, k]) => reasonFor(s, k)));
      // Mostly the ten in the signal table's order (04:2.4); sometimes a shuffled subset, so an
      // implementation that sorts or drops reasons is seen.
      const reasons = fc.oneof(
        { weight: 3, arbitrary: allTen.map((rs) => [...rs]) },
        { weight: 1, arbitrary: fc.shuffledSubarray(SIGNALS.slice(), { minLength: 0, maxLength: 10 }).chain((picked) => fc.tuple(...picked.map(([s, k]) => reasonFor(s, k))).map((rs) => [...rs])) },
      );

      const resolution = fc.option(
        fc.record({
          status: fc.constantFrom(...RESOLUTION_STATUSES),
          total: fc.integer({ min: 0, max: 50 }),
          candidates: fc.array(fc.record({ npi: npiString, name: text }), { maxLength: 10 }),
          queries: fc.array(text, { maxLength: 3 }),
        }),
        { nil: null },
      );

      const listing = fc.record({
        name: text,
        specialty: text,
        address: text,
        phone: text,
        state: text,
        npi: fc.option(npiString, { nil: null }),
        last_updated_on: fc.option(isoDate, { nil: null }),
        accepting: fc.option(fc.boolean(), { nil: null }),
      });

      // Task 17.1: the result's listing in the spec 02 shape (unghost.check.listing): each of the
      // eight fields a {raw, reason, value} object, plus the two derived keys. Each field keeps the
      // listing's raw value, or is left out, null, empty text or a number, as a listing may give it.
      const fieldOf = (raw: unknown, how: FieldCase): unknown => {
        switch (how) {
          case "absent": return undefined;
          case "null": return { raw: null, reason: "MISSING", value: null };
          case "empty": return { raw: " ", reason: "MISSING", value: null };
          case "number": return { raw: 42, reason: "NOT_TEXT", value: null };
          default:
            if (raw === null) return { raw: null, reason: "MISSING", value: null };
            if (typeof raw !== "string") return { raw, reason: "NOT_TEXT", value: null };
            return raw.trim() === "" ? { raw, reason: "MISSING", value: null } : { raw, reason: null, value: raw.trim() };
        }
      };
      const fieldCase = fc.constantFrom<FieldCase>("keep", "keep", "keep", "absent", "null", "empty", "number");
      const normalizedOf = (l: Record<string, unknown>): fc.Arbitrary<Record<string, unknown>> =>
        fc.record({
          cases: fc.tuple(...LISTING_FIELDS.map(() => fieldCase)),
          addressKey: fc.option(text, { nil: null }),
          phoneDigits: fc.option(fc.stringMatching(/^[0-9]{10}$/), { nil: null }),
          order: fc.shuffledSubarray([...LISTING_FIELDS, "address_key", "phone_digits"], { minLength: 10, maxLength: 10 }),
        }).map(({ cases, addressKey, phoneDigits, order }) => {
          const out: Record<string, unknown> = {};
          for (const key of order) {
            if (key === "address_key") out[key] = addressKey;
            else if (key === "phone_digits") out[key] = phoneDigits;
            else {
              const made = fieldOf(l[key] ?? null, cases[LISTING_FIELDS.indexOf(key as ListingField)]!);
              if (made !== undefined) out[key] = made;
            }
          }
          return out;
        });
      const listingPair = listing.chain((l) => normalizedOf(l).map((normalized) => ({ l, normalized })));

      return fc.record({
        listingId: fc.constant(listingId),
        replayHashes: fc.constant(replayHashes),
        content: fc.constant(content),
        pair: listingPair,
        rest: fc.record(
          {
            checked_at: isoDateTime,
            npi: fc.option(npiString, { nil: null }),
            npi_source: fc.constantFrom("listed" as const, "resolved" as const, "none" as const),
            resolution,
            score: fc.integer({ min: 0, max: 100 }),
            label: fc.constantFrom(...LABELS),
            reasons,
            notes: fc.array(text, { maxLength: 3 }),
            replay: fc.record({ recorded: fc.boolean(), manifest_sha256: sha, as_of: isoDateTime }),
          },
          { requiredKeys: ["checked_at", "npi", "npi_source", "resolution", "score", "label", "reasons", "notes"] },
        ),
      }).map(({ listingId: id, replayHashes: rh, content: c, pair: { l, normalized }, rest }) => ({
        listingId: id,
        replayHashes: rh,
        content: c,
        listing: l,
        result: {
          check_id: checkId,
          listing: normalized,
          source_versions: sourceVersions,
          versions: { scorer: "ghost-score-1" },
          ...rest,
        } as CheckResult,
      }));
    });
  });
}
