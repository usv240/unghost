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

export function readPaste(text: string): PasteOutcome {
  void text;
  throw new Error("NotImplemented");
}
