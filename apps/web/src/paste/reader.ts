// The paste reader (spec 04, design "Paste reader"). A pure function of the pasted text: it
// validates the text before the engine sees it and returns an outcome made of codes and data
// only. The sentences the page shows for each outcome come from content/ (task 3.2), never
// from this module (04:7.11).
//
// Rules, in this order, the first failing rule wins (04:6.2, 04:6.3, 04:6.10):
//   1. bytes:   at most 16,384 bytes in UTF-8, counted on the text exactly as pasted, a leading
//               byte order mark included (3 bytes). A lone surrogate counts 3 bytes, as
//               TextEncoder writes it.
//   then one leading U+FEFF (byte order mark) is removed; only one, and only at index 0.
//   2. json:    the rest is valid JSON (RFC 8259: whitespace is space, tab, LF and CR only).
//               The location is the first code unit at which the text stops being the start of
//               any valid JSON text, or the end of the text when it is a valid start but ends
//               too early. Line and column are 1-based and counted on the text after the byte
//               order mark is removed. CRLF, LF and a lone CR each end one line (CRLF counts
//               once); U+2028 and U+2029 do not end a line. The column counts code points since
//               the last line end, so a surrogate pair is one column and a lone surrogate is one.
//   3. object:  the value is one object; else `found` says what it is.
//   4. keys:    every key, decoded, is one of the allowed keys; else the first unknown key in
//               the order the text writes it. Duplicate keys are not a failure.
//   5. scalars: every member's value is a string, number, boolean or null; else the key of the
//               first member, in text order, whose value is an object or an array.
//   6. npi:     no `npi` member has a value that starts with the digit 1 or 2. For a string, the
//               first character after leading whitespace, where whitespace is what Python's
//               str.isspace() accepts (the engine strips exactly that before reading an NPI).
//               For a number, the first character of the number as written in the text, so
//               -1 and 0.2e1 are not refused and 2 and 1e9 are. Booleans and null are never
//               refused. Every `npi` member counts when the key is repeated.
// An accepted text gives the listing as JSON.parse reads the text after the byte order mark;
// the page checks exactly the accepted ones (04:6.4).

export const PASTE_LIMIT_BYTES = 16384;

// Rule 6's whitespace: the code points for which Python's str.isspace() is true (CPython 3.12,
// Unicode 15.0), 29 in all. P4.5 (04:6.10) defines "starts with" over exactly this set.
const PY_SPACE: ReadonlySet<number> = new Set([
  0x9, 0xa, 0xb, 0xc, 0xd, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x85, 0xa0, 0x1680,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a,
  0x2028, 0x2029, 0x202f, 0x205f, 0x3000,
]);

function isPySpace(ch: string): boolean {
  return PY_SPACE.has(ch.codePointAt(0) ?? -1);
}

export type PasteKey =
  | "name"
  | "specialty"
  | "address"
  | "phone"
  | "state"
  | "npi"
  | "last_updated_on"
  | "accepting";

export type PastedValue = string | number | boolean | null;

export type PastedListing = { readonly [K in PasteKey]?: PastedValue };

export type PasteOutcome =
  | { readonly code: "accepted"; readonly listing: PastedListing }
  | { readonly code: "tooLarge"; readonly bytes: number; readonly limit: number }
  | { readonly code: "invalidJson"; readonly line: number; readonly column: number }
  | { readonly code: "notObject"; readonly found: "array" | "string" | "number" | "boolean" | "null" }
  | { readonly code: "unknownKey"; readonly key: string }
  | { readonly code: "nestedValue"; readonly key: string; readonly found: "object" | "array" }
  | { readonly code: "npiRefused"; readonly firstDigit: "1" | "2" };

const ALLOWED_KEYS: ReadonlySet<string> = new Set<PasteKey>([
  "name",
  "specialty",
  "address",
  "phone",
  "state",
  "npi",
  "last_updated_on",
  "accepting",
]);
const BYTE_ORDER_MARK = 0xfeff;

// Rule 1: UTF-8 bytes as TextEncoder writes them (a lone surrogate becomes U+FFFD, 3 bytes).
function utf8Length(text: string): number {
  let n = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

type Kind = "object" | "array" | "string" | "number" | "boolean" | "null";

// One top-level member as the text writes it: the raw key token, the kind of the value and the
// raw value token, in text order.
interface Member {
  readonly keyRaw: string;
  readonly kind: Kind;
  readonly valueRaw: string;
}

type Scanned =
  | { readonly ok: false; readonly offset: number }
  | { readonly ok: true; readonly kind: Kind; readonly members: readonly Member[] };

class ScanStop {
  constructor(readonly offset: number) {}
}

const isDigit = (c: number): boolean => c >= 0x30 && c <= 0x39;
const isHexDigit = (c: number): boolean => isDigit(c) || (c >= 0x41 && c <= 0x46) || (c >= 0x61 && c <= 0x66);

// Rule 2: a recognizer for RFC 8259 that reads one character ahead. It stops at the first code
// unit at which the text can no longer be the start of a JSON text, or at the end of the text
// when the text ends early. For the top-level object it keeps every member in text order.
function scan(s: string): Scanned {
  let i = 0;
  const at = (k: number): number => (k < s.length ? s.charCodeAt(k) : -1);
  const stop = (): never => {
    throw new ScanStop(i);
  };
  const skipSpace = (): void => {
    for (let c = at(i); c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d; c = at(i)) i++;
  };
  const expect = (c: number): void => {
    if (at(i) !== c) stop();
    i++;
  };

  const string = (): void => {
    expect(0x22);
    for (;;) {
      const c = at(i);
      if (c === -1 || c < 0x20) stop();
      i++;
      if (c === 0x22) return;
      if (c !== 0x5c) continue;
      const e = at(i);
      if (e === 0x75) {
        i++;
        for (let k = 0; k < 4; k++) {
          if (!isHexDigit(at(i))) stop();
          i++;
        }
      } else if (e === 0x22 || e === 0x5c || e === 0x2f || e === 0x62 || e === 0x66 || e === 0x6e || e === 0x72 || e === 0x74) {
        i++;
      } else stop();
    }
  };

  const digits = (): void => {
    if (!isDigit(at(i))) stop();
    while (isDigit(at(i))) i++;
  };
  const number = (): void => {
    if (at(i) === 0x2d) i++;
    if (at(i) === 0x30) i++;
    else digits();
    if (at(i) === 0x2e) {
      i++;
      digits();
    }
    if (at(i) === 0x65 || at(i) === 0x45) {
      i++;
      if (at(i) === 0x2b || at(i) === 0x2d) i++;
      digits();
    }
  };

  const literal = (word: string): void => {
    for (let k = 0; k < word.length; k++) expect(word.charCodeAt(k));
  };

  // A comma separated sequence between open and close; item reads one element.
  const sequence = (open: number, close: number, item: () => void): void => {
    expect(open);
    skipSpace();
    if (at(i) === close) {
      i++;
      return;
    }
    for (;;) {
      item();
      skipSpace();
      if (at(i) === 0x2c) {
        i++;
        skipSpace();
        continue;
      }
      if (at(i) === close) {
        i++;
        return;
      }
      stop();
    }
  };

  const object = (members: Member[] | null): void => {
    sequence(0x7b, 0x7d, () => {
      const keyStart = i;
      string();
      const keyRaw = s.slice(keyStart, i);
      skipSpace();
      expect(0x3a);
      skipSpace();
      const valueStart = i;
      const kind = value();
      members?.push({ keyRaw, kind, valueRaw: s.slice(valueStart, i) });
    });
  };

  function value(): Kind {
    const c = at(i);
    if (c === 0x7b) {
      object(null);
      return "object";
    }
    if (c === 0x5b) {
      sequence(0x5b, 0x5d, () => void value());
      return "array";
    }
    if (c === 0x22) {
      string();
      return "string";
    }
    if (c === 0x2d || isDigit(c)) {
      number();
      return "number";
    }
    if (c === 0x74) {
      literal("true");
      return "boolean";
    }
    if (c === 0x66) {
      literal("false");
      return "boolean";
    }
    if (c === 0x6e) {
      literal("null");
      return "null";
    }
    return stop();
  }

  try {
    skipSpace();
    const members: Member[] = [];
    let kind: Kind;
    if (at(i) === 0x7b) {
      object(members);
      kind = "object";
    } else kind = value();
    skipSpace();
    if (i !== s.length) stop();
    return { ok: true, kind, members };
  } catch (error) {
    if (error instanceof ScanStop) return { ok: false, offset: error.offset };
    throw error;
  }
}

// The 1-based line and column of a code unit offset. CRLF, LF and a lone CR each end one line;
// the column counts code points since the last line end.
function location(s: string, offset: number): { line: number; column: number } {
  let line = 1;
  let column = 1;
  let i = 0;
  while (i < offset) {
    const c = s.charCodeAt(i);
    if (c === 0x0a || (c === 0x0d && s.charCodeAt(i + 1) !== 0x0a)) {
      line++;
      column = 1;
    } else if (c !== 0x0d) column++;
    i += (s.codePointAt(i) ?? 0) > 0xffff ? 2 : 1;
  }
  return { line, column };
}

// Rule 6: the first digit of an npi value, when it is 1 or 2.
function refusedDigit(member: Member): "1" | "2" | null {
  let first: string | undefined;
  if (member.kind === "string") {
    const decoded = JSON.parse(member.valueRaw) as string;
    for (const ch of decoded) {
      if (!isPySpace(ch)) {
        first = ch;
        break;
      }
    }
  } else if (member.kind === "number") {
    first = member.valueRaw[0];
  }
  return first === "1" || first === "2" ? first : null;
}

export function readPaste(text: string): PasteOutcome {
  const bytes = utf8Length(text);
  if (bytes > PASTE_LIMIT_BYTES) return { code: "tooLarge", bytes, limit: PASTE_LIMIT_BYTES };

  const body = text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text;
  const scanned = scan(body);
  if (!scanned.ok) return { code: "invalidJson", ...location(body, scanned.offset) };
  if (scanned.kind !== "object") return { code: "notObject", found: scanned.kind };

  // Each key token is a valid JSON string, so JSON.parse decodes it exactly.
  const members = scanned.members.map((m) => ({ ...m, key: JSON.parse(m.keyRaw) as string }));
  for (const m of members) {
    if (!ALLOWED_KEYS.has(m.key)) return { code: "unknownKey", key: m.key };
  }
  for (const m of members) {
    if (m.kind === "object" || m.kind === "array") return { code: "nestedValue", key: m.key, found: m.kind };
  }
  for (const m of members) {
    if (m.key !== "npi") continue;
    const digit = refusedDigit(m);
    if (digit !== null) return { code: "npiRefused", firstDigit: digit };
  }
  return { code: "accepted", listing: JSON.parse(body) as PastedListing };
}
