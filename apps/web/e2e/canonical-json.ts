// RFC 8785 (JSON Canonicalization Scheme) for the parity test (spec 04 task 2.6). Test only.
//
// Exact for JSON values parsed by JSON.parse: RFC 8785 serializes strings and numbers as
// ECMAScript JSON.stringify does, and sorts object keys by UTF-16 code units, which is the
// default Array.prototype.sort order for strings. The parity globalSetup checks this function
// against the Python rfc8785 package on every oracle file before any test runs.
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`RFC 8785 has no form for the number ${value}`);
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`).join(",")}}`;
  }
  throw new Error(`RFC 8785 has no form for a value of type ${typeof value}`);
}

export function canonicalBytes(value: unknown): Buffer {
  return Buffer.from(canonicalJson(value), "utf8");
}
