// Pinned downloads of the build (scripts/download.mjs), after the ci web job failed on Dec 2, 2026:
// raw.githubusercontent.com sent the font licence gzip-compressed, with a Content-Length of the
// compressed bytes (2043) against the pinned decoded size (4579). The download is checked by its
// decoded bytes, length and SHA-256, never by a header. Validates: 04:1.11, 04:17.4.
//
// A local HTTP server stands in for the host; the address check (which refuses loopback) and the
// https rule are the parameter `checkHop`, replaced here, so the test needs no network.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
// @ts-expect-error plain ES module of the build, no type declarations
import { ensurePinned } from "../scripts/download.mjs";

const BODY = Buffer.from("The SIL Open Font License, a licence text of some length.\n".repeat(80), "utf8");
const pin = { bytes: BODY.length, sha256: createHash("sha256").update(BODY).digest("hex") };

let server: Server;
let base = "";
let dir = "";
beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url === "/gzip") {
      const zipped = gzipSync(BODY);
      res.writeHead(200, { "Content-Encoding": "gzip", "Content-Length": String(zipped.length), "Content-Type": "text/plain" });
      res.end(zipped);
    } else if (req.url === "/plain") {
      res.writeHead(200, { "Content-Length": String(BODY.length) });
      res.end(BODY);
    } else if (req.url === "/changed") {
      const other = Buffer.from(BODY);
      other[10] ^= 1;
      res.writeHead(200, { "Content-Encoding": "gzip" });
      res.end(gzipSync(other));
    } else if (req.url === "/longer") {
      res.writeHead(200);
      res.end(Buffer.concat([BODY, Buffer.from("x")]));
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  const address = server.address() as { port: number };
  base = `http://127.0.0.1:${address.port}`;
  dir = mkdtempSync(join(tmpdir(), "unghost-download-"));
});
afterAll(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  rmSync(dir, { recursive: true, force: true });
});

const options = { checkHop: async () => {}, attempts: 1, log: () => {} };

describe("pinned downloads are checked after decoding, never by a header", () => {
  test("a gzip-encoded response whose Content-Length is the compressed size is accepted by its decoded bytes", async () => {
    const dest = join(dir, "gzip.txt");
    expect(await ensurePinned(`${base}/gzip`, dest, pin, options)).toBe("downloaded");
    expect(readFileSync(dest).equals(BODY)).toBe(true);
    expect(await ensurePinned(`${base}/gzip`, dest, pin, options), "the cached copy matches").toBe("cached");
  });

  test("a plain response is accepted the same way", async () => {
    const dest = join(dir, "plain.txt");
    expect(await ensurePinned(`${base}/plain`, dest, pin, options)).toBe("downloaded");
    expect(readFileSync(dest).equals(BODY)).toBe(true);
  });

  test("decoded bytes with another SHA-256 are refused, and nothing is kept", async () => {
    const dest = join(dir, "changed.txt");
    await expect(ensurePinned(`${base}/changed`, dest, pin, options)).rejects.toThrow(/SHA-256/);
    expect(existsSync(dest)).toBe(false);
    expect(existsSync(`${dest}.part`)).toBe(false);
  });

  test("more decoded bytes than pinned are refused, and nothing is kept", async () => {
    const dest = join(dir, "longer.txt");
    await expect(ensurePinned(`${base}/longer`, dest, pin, options)).rejects.toThrow(/pinned/);
    expect(existsSync(dest)).toBe(false);
  });
});
