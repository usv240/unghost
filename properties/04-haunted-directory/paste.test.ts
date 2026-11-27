// P4.5: paste validation accepts exactly the valid listings (design.md, "Paste reader").
// Model based: `modelRead` in this file applies the design's rules in order (bytes, JSON, one
// object, allowed keys, scalar values, then the 1/2 NPI refusal) with its own JSON scanner, and
// the property compares readPaste with it. The counting rules (bytes, byte order mark, line and
// column, npi "starts with") are the ones written at the top of apps/web/src/paste/reader.ts.
import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { readPaste } from "../../apps/web/src/paste/reader.ts";
import type { PasteOutcome } from "../../apps/web/src/paste/reader.ts";
import { fcParams, profile } from "./fc-settings.ts";

// ---------------------------------------------------------------------------------------------
// Character sets, built from code point ranges (no long literal alphabets).

function charRange(first: string, last: string): string {
  let out = "";
  for (let c = first.charCodeAt(0); c <= last.charCodeAt(0); c++) out += String.fromCharCode(c);
  return out;
}
const LOWER = charRange("a", "z");
const UPPER = charRange("A", "Z");
const DIGITS = charRange("0", "9");
const HEX = `${DIGITS}${charRange("a", "f")}${charRange("A", "F")}`;
const cp = (n: number): string => String.fromCodePoint(n);
const BOM = cp(0xfeff);
// 2, 3 and 4 byte characters in UTF-8; none is an emoji.
const MULTIBYTE = [cp(0xe9), cp(0x3b1), cp(0x416), cp(0x20ac), cp(0x4e2d), cp(0x5d0), cp(0x20000), cp(0x1d11e)];
const LONE_SURROGATES = [String.fromCharCode(0xd800), String.fromCharCode(0xdfff)];
const MARKUP = ["<", ">", "&", "'", "=", "`"];
// Python's str.isspace() code points (checked against CPython 3.12, Nov 26, 2026).
const PY_SPACE_POINTS = [
  ...[0x9, 0xa, 0xb, 0xc, 0xd, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x85, 0xa0, 0x1680],
  ...Array.from({ length: 11 }, (_, k) => 0x2000 + k),
  ...[0x2028, 0x2029, 0x202f, 0x205f, 0x3000],
];
const PY_SPACE = new Set(PY_SPACE_POINTS.map(cp));

// ---------------------------------------------------------------------------------------------
// The model.

const LIMIT = 16384;
const ALLOWED = new Set(["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"]);

function utf8Bytes(text: string): number {
  let n = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

type Kind = "object" | "array" | "string" | "number" | "boolean" | "null";
interface Member { readonly keyRaw: string; readonly kind: Kind; readonly valueRaw: string }
type Scan = { readonly ok: false; readonly offset: number } | { readonly ok: true; readonly kind: Kind; readonly members: readonly Member[] };

class Fail {
  constructor(readonly offset: number) {}
}

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= "0" && c <= "9";
const isHex = (c: string | undefined): boolean => c !== undefined && c.length === 1 && HEX.includes(c);

// An LL(1) recognizer for RFC 8259. Its failure offset is the first code unit at which the
// text stops being the start of any valid JSON text, or the length when the text ends early.
function scanJson(s: string): Scan {
  let i = 0;
  const fail = (): never => {
    throw new Fail(i);
  };
  const ws = (): void => {
    while (s[i] === " " || s[i] === "\t" || s[i] === "\n" || s[i] === "\r") i++;
  };
  const expectChar = (c: string): void => {
    if (s[i] !== c) fail();
    i++;
  };
  const str = (): void => {
    expectChar('"');
    for (;;) {
      if (i >= s.length) fail();
      const c = s.charCodeAt(i);
      if (c === 0x22) {
        i++;
        return;
      }
      if (c < 0x20) fail();
      if (c === 0x5c) {
        i++;
        const e = s[i];
        if (e === "u") {
          i++;
          for (let k = 0; k < 4; k++) {
            if (!isHex(s[i])) fail();
            i++;
          }
        } else if (e !== undefined && e.length === 1 && '"\\/bfnrt'.includes(e)) i++;
        else fail();
      } else i++;
    }
  };
  const num = (): void => {
    if (s[i] === "-") i++;
    if (s[i] === "0") i++;
    else if (isDigit(s[i])) while (isDigit(s[i])) i++;
    else fail();
    if (s[i] === ".") {
      i++;
      if (!isDigit(s[i])) fail();
      while (isDigit(s[i])) i++;
    }
    if (s[i] === "e" || s[i] === "E") {
      i++;
      if (s[i] === "+" || s[i] === "-") i++;
      if (!isDigit(s[i])) fail();
      while (isDigit(s[i])) i++;
    }
  };
  const lit = (word: string): void => {
    for (const ch of word) expectChar(ch);
  };
  const obj = (members: Member[] | null): void => {
    expectChar("{");
    ws();
    if (s[i] === "}") {
      i++;
      return;
    }
    for (;;) {
      const k0 = i;
      str();
      const keyRaw = s.slice(k0, i);
      ws();
      expectChar(":");
      ws();
      const v0 = i;
      const kind = value();
      members?.push({ keyRaw, kind, valueRaw: s.slice(v0, i) });
      ws();
      if (s[i] === ",") {
        i++;
        ws();
        continue;
      }
      if (s[i] === "}") {
        i++;
        return;
      }
      fail();
    }
  };
  const arr = (): void => {
    expectChar("[");
    ws();
    if (s[i] === "]") {
      i++;
      return;
    }
    for (;;) {
      value();
      ws();
      if (s[i] === ",") {
        i++;
        ws();
        continue;
      }
      if (s[i] === "]") {
        i++;
        return;
      }
      fail();
    }
  };
  function value(): Kind {
    const c = s[i];
    if (c === "{") return obj(null), "object";
    if (c === "[") return arr(), "array";
    if (c === '"') return str(), "string";
    if (c === "-" || isDigit(c)) return num(), "number";
    if (c === "t") return lit("true"), "boolean";
    if (c === "f") return lit("false"), "boolean";
    if (c === "n") return lit("null"), "null";
    return fail();
  }
  try {
    ws();
    const members: Member[] = [];
    let kind: Kind;
    if (s[i] === "{") {
      obj(members);
      kind = "object";
    } else kind = value();
    ws();
    if (i !== s.length) fail();
    return { ok: true, kind, members };
  } catch (e) {
    if (e instanceof Fail) return { ok: false, offset: e.offset };
    throw e;
  }
}

// 1-based line and column of a code unit offset: CRLF, LF and a lone CR end one line each;
// the column counts code points since the last line end.
function lineColumn(s: string, offset: number): { line: number; column: number } {
  let line = 1;
  let column = 1;
  let i = 0;
  while (i < offset) {
    const c = s.codePointAt(i) ?? 0;
    const width = c > 0xffff ? 2 : 1;
    if (s[i] === "\n" || (s[i] === "\r" && s[i + 1] !== "\n")) {
      line++;
      column = 1;
    } else if (s[i] !== "\r") column++;
    i += width;
  }
  return { line, column };
}

function npiFirstDigit(member: Member): "1" | "2" | null {
  let first: string | undefined;
  if (member.kind === "string") {
    const decoded = JSON.parse(member.valueRaw) as string;
    for (const ch of decoded) {
      if (!PY_SPACE.has(ch)) {
        first = ch;
        break;
      }
    }
  } else if (member.kind === "number") first = member.valueRaw[0];
  return first === "1" || first === "2" ? first : null;
}

function modelRead(text: string): PasteOutcome {
  const bytes = utf8Bytes(text);
  if (bytes > LIMIT) return { code: "tooLarge", bytes, limit: LIMIT };
  const body = text.startsWith(BOM) ? text.slice(1) : text;
  const scan = scanJson(body);
  if (!scan.ok) return { code: "invalidJson", ...lineColumn(body, scan.offset) };
  if (scan.kind !== "object") return { code: "notObject", found: scan.kind };
  const keyed = scan.members.map((m) => ({ ...m, key: JSON.parse(m.keyRaw) as string }));
  const unknown = keyed.find((m) => !ALLOWED.has(m.key));
  if (unknown !== undefined) return { code: "unknownKey", key: unknown.key };
  const nested = keyed.find((m) => m.kind === "object" || m.kind === "array");
  if (nested !== undefined) return { code: "nestedValue", key: nested.key, found: nested.kind as "object" | "array" };
  for (const m of keyed) {
    if (m.key !== "npi") continue;
    const digit = npiFirstDigit(m);
    if (digit !== null) return { code: "npiRefused", firstDigit: digit };
  }
  return { code: "accepted", listing: JSON.parse(body) as Record<string, string | number | boolean | null> };
}

function jsonParses(s: string): boolean {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// Generators. Texts are written token by token, so every number and key is exactly as typed.

const wsArb = fc.constantFrom("", "", " ", "  ", "\t", "\n", "\r\n", "\r", "\n  ");

const stringPieceArb = fc.oneof(
  { weight: 6, arbitrary: fc.constantFrom(...LOWER, ...UPPER, ...DIGITS, " ", ".", ",", "-") },
  { weight: 2, arbitrary: fc.constantFrom(...MULTIBYTE, ...MARKUP, BOM) },
  { weight: 1, arbitrary: fc.constantFrom(...LONE_SURROGATES) },
  {
    weight: 2,
    arbitrary: fc.constantFrom('\\"', "\\\\", "\\/", "\\n", "\\t", "\\r", "\\b", "\\f", "\\u0041", "\\u00e9", "\\ud840\\udc00", "\\u003c"),
  },
);
const stringTokenArb = fc.array(stringPieceArb, { maxLength: 12 }).map((p) => `"${p.join("")}"`);

const digitsArb = (min: number, max: number) => fc.string({ unit: fc.constantFrom(...DIGITS), minLength: min, maxLength: max });
const numberTokenArb = fc
  .tuple(
    fc.constantFrom("", "", "-"),
    fc.oneof(fc.constant("0"), fc.tuple(fc.constantFrom(...charRange("1", "9")), digitsArb(0, 9)).map(([a, b]) => a + b)),
    fc.option(digitsArb(1, 3).map((d) => `.${d}`), { nil: "" }),
    fc.option(fc.tuple(fc.constantFrom("e", "E"), fc.constantFrom("", "+", "-"), digitsArb(1, 2)).map((t) => t.join("")), { nil: "" }),
  )
  .map((t) => t.join(""));

const leadingSpaceArb = fc.constantFrom("", "", "", " ", "\\t", "\\n", "\\u00a0", "\\u2003", cp(0x3000), cp(0xa0), "\\u001f", BOM, "\\ufeff");
// Every first digit, with 1, 2 and the synthetic 3 drawn more often.
const firstDigitArb = fc.oneof(fc.constantFrom(...DIGITS), fc.constantFrom("1", "2", "3"));
const npiStringArb = fc.oneof(
  { weight: 5, arbitrary: fc.tuple(leadingSpaceArb, firstDigitArb, digitsArb(9, 9)).map(([w, d, r]) => `"${w}${d}${r}"`) },
  { weight: 2, arbitrary: digitsArb(8, 8).map((r) => `"00${r}"`) },
  { weight: 2, arbitrary: digitsArb(0, 12).map((r) => `"${r}"`) },
  { weight: 1, arbitrary: fc.tuple(fc.constantFrom("a", "-", "+", "x"), digitsArb(1, 10)).map(([p, r]) => `"${p}${r}"`) },
);
const npiNumberArb = fc.oneof(
  { weight: 4, arbitrary: fc.tuple(firstDigitArb.filter((d) => d !== "0"), digitsArb(9, 9)).map(([d, r]) => d + r) },
  { weight: 2, arbitrary: fc.constantFrom("0", "1", "2", "3", "-1", "-2000000000", "1e9", "2E3", "2.5", "0.2e1", "3e-2", "-0") },
  // Leading zeros are not JSON numbers; these make JSON errors at the second digit.
  { weight: 1, arbitrary: digitsArb(1, 9).map((r) => `0${r}`) },
  { weight: 1, arbitrary: numberTokenArb },
);
const npiValueArb = fc.oneof(
  { weight: 6, arbitrary: npiStringArb },
  { weight: 4, arbitrary: npiNumberArb },
  { weight: 2, arbitrary: fc.constantFrom("null", "true", "false") },
);

const scalarArb = fc.oneof(
  { weight: 5, arbitrary: stringTokenArb },
  { weight: 2, arbitrary: numberTokenArb },
  { weight: 1, arbitrary: fc.constantFrom("true", "false", "null") },
);
const nestedArb = fc.constantFrom("{}", "[]", '[1, "x"]', '{"name": "x"}', "[[]]", '{"a": [1, {"b": null}]}', '[\r\n  "3000000018"\r\n]');

const ALLOWED_LIST = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"] as const;
// Allowed keys as written: plain, or with one letter escaped, which still decodes to the key.
const allowedKeyRawArb = (key: string) =>
  fc.oneof(
    { weight: 5, arbitrary: fc.constant(`"${key}"`) },
    {
      weight: 1,
      arbitrary: fc.nat({ max: key.length - 1 }).map((k) => {
        const code = key.charCodeAt(k).toString(16).padStart(4, "0");
        return `"${key.slice(0, k)}\\u${code}${key.slice(k + 1)}"`;
      }),
    },
  );
const unknownKeyRawArb = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.constantFrom('"Name"', '"NPI"', '"npi "', '" npi"', '"zip"', '"__proto__"', '"constructor"', '"toString"', '""', '"nam\\u0065s"', '"<b>x</b>"', `"${cp(0x4e2d)}"`),
  },
  { weight: 1, arbitrary: fc.string({ unit: fc.constantFrom(...LOWER, "_"), minLength: 1, maxLength: 10 }).map((k) => `"${k}"`) },
);

interface RawMember { readonly key: string; readonly value: string }

const listingMembersArb: fc.Arbitrary<RawMember[]> = fc
  .subarray([...ALLOWED_LIST], { minLength: 0 })
  .chain((keys) =>
    fc.tuple(
      fc.shuffledSubarray(keys, { minLength: keys.length, maxLength: keys.length }),
      fc.boolean(),
    ).chain(([order, duplicate]) => {
      const members = order.map((k) =>
        fc.tuple(allowedKeyRawArb(k), k === "npi" ? npiValueArb : scalarArb).map(([key, value]) => ({ key, value })),
      );
      const extra = duplicate && order.length > 0
        ? [fc.constantFrom(...order).chain((k) => fc.tuple(allowedKeyRawArb(k), k === "npi" ? npiValueArb : scalarArb).map(([key, value]) => ({ key, value })))]
        : [];
      return fc.tuple(...members, ...extra);
    }),
  )
  .map((m) => [...m]);

function insertAt<T>(base: readonly T[], items: readonly { at: number; item: T }[]): T[] {
  const out = [...base];
  for (const { at, item } of items) out.splice(at % (out.length + 1), 0, item);
  return out;
}

const unknownMemberArb = fc.tuple(unknownKeyRawArb, fc.oneof(scalarArb, nestedArb)).map(([key, value]) => ({ key, value }));
const nestedMemberArb = fc
  .tuple(fc.oneof({ weight: 4, arbitrary: fc.constantFrom(...ALLOWED_LIST).chain(allowedKeyRawArb) }, { weight: 1, arbitrary: unknownKeyRawArb }), nestedArb)
  .map(([key, value]) => ({ key, value }));
const insertsArb = (item: fc.Arbitrary<RawMember>) => fc.array(fc.record({ at: fc.nat(20), item }), { minLength: 1, maxLength: 3 });

// A listing that always carries an npi member, so the 1/2 refusal is reached often.
const npiListingArb: fc.Arbitrary<RawMember[]> = fc
  .tuple(listingMembersArb, allowedKeyRawArb("npi"), npiValueArb, fc.nat(20))
  .map(([b, key, value, at]) => insertAt(b, [{ at, item: { key, value } }]));

const objectMembersArb: fc.Arbitrary<RawMember[]> = fc.oneof(
  { weight: 3, arbitrary: listingMembersArb },
  { weight: 6, arbitrary: npiListingArb },
  { weight: 2, arbitrary: fc.tuple(listingMembersArb, insertsArb(unknownMemberArb)).map(([b, i]) => insertAt(b, i)) },
  { weight: 4, arbitrary: fc.tuple(listingMembersArb, insertsArb(nestedMemberArb)).map(([b, i]) => insertAt(b, i)) },
  {
    weight: 1,
    arbitrary: fc.tuple(listingMembersArb, insertsArb(nestedMemberArb), insertsArb(unknownMemberArb)).map(([b, n, u]) => insertAt(insertAt(b, n), u)),
  },
);

function writeObject(members: readonly RawMember[], spaces: readonly string[]): string {
  let k = 0;
  const w = (): string => spaces[k++ % spaces.length] ?? "";
  if (members.length === 0) return `{${w()}}`;
  const parts = members.map((m) => `${w()}${m.key}${w()}:${w()}${m.value}${w()}`);
  return `{${parts.join(",")}}`;
}

const spacesArb = fc.array(wsArb, { minLength: 1, maxLength: 12 });
const objectTextArb = fc.tuple(objectMembersArb, spacesArb, wsArb, wsArb).map(([m, s, a, b]) => `${a}${writeObject(m, s)}${b}`);

const topLevelArb = fc.oneof(
  fc.tuple(fc.array(objectTextArb, { maxLength: 2 }), wsArb).map(([items, w]) => `${w}[${items.join(",")}]`),
  stringTokenArb,
  numberTokenArb,
  fc.constantFrom("true", "false", "null", " null\r\n", "[]", "[1, 2]"),
);

const BAD_FRAGMENTS = [",", "}", "{", "]", ":", "'", "//", "/*", "NaN", "Infinity", "undefined", String.fromCharCode(0), "\u0007", BOM, "x", '"', "\\", "01", "-", ".5", "+1", cp(0xa0), cp(0x2028)];
const validishArb = fc.oneof({ weight: 4, arbitrary: objectTextArb }, { weight: 1, arbitrary: topLevelArb });
const truncatedArb = validishArb.chain((t) => fc.nat({ max: Math.max(0, t.length - 1) }).map((n) => t.slice(0, n)));
const corruptedArb = fc
  .tuple(validishArb, fc.nat(), fc.constantFrom(...BAD_FRAGMENTS))
  .map(([t, at, bad]) => {
    const k = at % (t.length + 1);
    return t.slice(0, k) + bad + t.slice(k);
  });

// Texts around 16,384 UTF-8 bytes: the name value is padded so the whole text, byte order mark
// included, lands within a few bytes of the limit, with multibyte characters at the end of the
// padding, so the limit falls inside or right next to a character.
const sizedArb = fc
  .record({
    members: listingMembersArb,
    spaces: spacesArb,
    bom: fc.boolean(),
    target: fc.oneof({ weight: 6, arbitrary: fc.integer({ min: LIMIT - 6, max: LIMIT + 6 }) }, { weight: 1, arbitrary: fc.constantFrom(LIMIT - 1000, LIMIT + 1000, 3 * LIMIT) }),
    tail: fc.array(fc.constantFrom(...MULTIBYTE), { maxLength: 3 }),
    padChar: fc.constantFrom("a", " ", cp(0xe9), cp(0x4e2d)),
    cutEnd: fc.nat(5),
  })
  .map(({ members, spaces, bom, target, tail, padChar, cutEnd }) => {
    const marker = "\u0001PAD\u0001";
    const withName = [{ key: '"name"', value: `"${marker}"` }, ...members.filter((m) => !m.key.startsWith('"n') || m.key === '"npi"')];
    const shell = `${bom ? BOM : ""}${writeObject(withName, spaces)}`;
    const tailText = tail.join("");
    const room = target - utf8Bytes(shell.replace(marker, "")) - utf8Bytes(tailText);
    const unit = utf8Bytes(padChar);
    const pad = room > 0 ? padChar.repeat(Math.floor(room / unit)) + "a".repeat(room % unit) : "";
    const text = shell.replace(marker, pad + tailText);
    // Sometimes drop the closing characters, so a near-limit text is also a JSON error.
    return cutEnd === 0 ? text.slice(0, Math.max(0, text.length - 1)) : text;
  });

const pasteTextArb: fc.Arbitrary<string> = fc
  .tuple(
    fc.oneof(
      { weight: 5, arbitrary: objectTextArb },
      { weight: 2, arbitrary: topLevelArb },
      { weight: 2, arbitrary: truncatedArb },
      { weight: 2, arbitrary: corruptedArb },
      { weight: 3, arbitrary: sizedArb },
    ),
    fc.constantFrom("none", "none", "bom", "bom2", "crlf", "bomcrlf"),
  )
  .map(([t, wrap]) => {
    const crlf = wrap === "crlf" || wrap === "bomcrlf" ? t.replace(/\r?\n/g, "\r\n") : t;
    if (wrap === "bom" || wrap === "bomcrlf") return BOM + crlf;
    if (wrap === "bom2") return BOM + BOM + crlf;
    return crlf;
  });

// ---------------------------------------------------------------------------------------------
// The property.

test(`P4.5 | Validates: 04:6.2, 04:6.3, 04:6.4, 04:6.10 | The paste reader accepts exactly the valid listings and otherwise reports the first failing rule with its location (${profile} profile, ${fcParams.numRuns} runs)`, () => {
  fc.assert(
    fc.property(pasteTextArb, (text) => {
      const expected = modelRead(text);
      // The model checks itself: its JSON rule agrees with JSON.parse on the text after the mark.
      if (expected.code !== "tooLarge") {
        const body = text.startsWith(BOM) ? text.slice(1) : text;
        expect(expected.code !== "invalidJson").toBe(jsonParses(body));
      }
      expect(readPaste(text)).toStrictEqual(expected);
    }),
    { ...fcParams },
  );
});

// ---------------------------------------------------------------------------------------------
// Fixed examples for the edges. Each is first checked against the model, then the reader.

const DEMO_NPI = "3000000018";

function padded(bytes: number, tail = "", prefix = ""): string {
  const head = `${prefix}{"npi":"${DEMO_NPI}","name":"`;
  const end = `${tail}"}`;
  const room = bytes - utf8Bytes(head) - utf8Bytes(end);
  return head + "a".repeat(room) + end;
}

const EXAMPLES: ReadonlyArray<{ readonly name: string; readonly text: string; readonly expected: PasteOutcome }> = [
  {
    name: "exactly 16,384 bytes is accepted",
    text: padded(LIMIT),
    expected: { code: "accepted", listing: { npi: DEMO_NPI, name: "a".repeat(LIMIT - 30) } },
  },
  { name: "16,385 bytes is refused with the byte count and the limit", text: padded(LIMIT + 1), expected: { code: "tooLarge", bytes: LIMIT + 1, limit: LIMIT } },
  {
    name: "a 4-byte character straddling the limit is counted whole",
    // The character takes bytes 16,383 to 16,386 (1-based); the text is 16,388 bytes.
    text: padded(LIMIT + 4, cp(0x20000)),
    expected: { code: "tooLarge", bytes: LIMIT + 4, limit: LIMIT },
  },
  {
    name: "a 3-byte character ending at the limit is accepted",
    text: padded(LIMIT, cp(0x4e2d)),
    expected: { code: "accepted", listing: { npi: DEMO_NPI, name: "a".repeat(LIMIT - 33) + cp(0x4e2d) } },
  },
  {
    name: "16,384 UTF-16 code units of 2-byte characters is over the limit in bytes",
    text: `{"name":"${cp(0xe9).repeat(LIMIT - 11)}"}`,
    expected: { code: "tooLarge", bytes: 2 * (LIMIT - 11) + 11, limit: LIMIT },
  },
  {
    name: "a byte order mark counts 3 bytes",
    text: padded(LIMIT + 1, "", BOM),
    expected: { code: "tooLarge", bytes: LIMIT + 1, limit: LIMIT },
  },
  {
    name: "a byte order mark is removed before the JSON rule and is not a column",
    text: `${BOM}{"npi":"${DEMO_NPI}"}`,
    expected: { code: "accepted", listing: { npi: DEMO_NPI } },
  },
  { name: "a JSON error after a byte order mark is located without it", text: `${BOM}{,}`, expected: { code: "invalidJson", line: 1, column: 2 } },
  { name: "a second byte order mark is a JSON error", text: `${BOM}${BOM}{}`, expected: { code: "invalidJson", line: 1, column: 1 } },
  { name: "truncated JSON is located at the end of the text", text: '{"name":"A', expected: { code: "invalidJson", line: 1, column: 11 } },
  { name: "CRLF counts as one line end", text: '{\r\n  "name": "A",\r\n}', expected: { code: "invalidJson", line: 3, column: 1 } },
  { name: "a lone CR ends a line", text: '{\r"name" "A"}', expected: { code: "invalidJson", line: 2, column: 8 } },
  { name: "a 4-byte character is one column", text: `{"name": "${cp(0x20000)}" x}`, expected: { code: "invalidJson", line: 1, column: 14 } },
  { name: "an empty text is a JSON error at line 1, column 1", text: "", expected: { code: "invalidJson", line: 1, column: 1 } },
  { name: "an array is not one object", text: `[{"npi":"${DEMO_NPI}"}]`, expected: { code: "notObject", found: "array" } },
  { name: "an unknown key comes before a nested value", text: '{"name":{},"zzz":1}', expected: { code: "unknownKey", key: "zzz" } },
  { name: "the first unknown key in text order", text: '{"name":"A","zeta":1,"5":2}', expected: { code: "unknownKey", key: "zeta" } },
  { name: "an array value names its key", text: '{"name":"A","address":["1 Main St"]}', expected: { code: "nestedValue", key: "address", found: "array" } },
  { name: 'npi "1..." is refused', text: `{"npi":"1${"0".repeat(9)}"}`, expected: { code: "npiRefused", firstDigit: "1" } },
  { name: 'npi "3..." is accepted', text: `{"npi":"${DEMO_NPI}"}`, expected: { code: "accepted", listing: { npi: DEMO_NPI } } },
  { name: "npi 2 as a number is refused", text: '{"npi":2}', expected: { code: "npiRefused", firstDigit: "2" } },
  { name: "npi null is accepted", text: '{"npi":null}', expected: { code: "accepted", listing: { npi: null } } },
  { name: "npi after leading whitespace is refused", text: `{"npi":" \\t2${"0".repeat(9)}"}`, expected: { code: "npiRefused", firstDigit: "2" } },
];

describe("Paste reader examples | 04:6.2, 04:6.3, 04:6.10", () => {
  test("the examples' texts have the sizes they say", () => {
    expect(new TextEncoder().encode(padded(LIMIT)).length).toBe(LIMIT);
    expect(new TextEncoder().encode(padded(LIMIT + 4, cp(0x20000))).length).toBe(LIMIT + 4);
    expect(new TextEncoder().encode(padded(LIMIT, cp(0x4e2d))).length).toBe(LIMIT);
    expect(`{"name":"${cp(0xe9).repeat(LIMIT - 11)}"}`.length).toBe(LIMIT);
  });
  for (const { name, text, expected } of EXAMPLES) {
    test(name, () => {
      expect(modelRead(text)).toStrictEqual(expected);
      expect(readPaste(text)).toStrictEqual(expected);
    });
  }
});
