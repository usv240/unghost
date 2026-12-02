// Pinned downloads of the build (spec 04 task 2.2; moved out of build.mjs Dec 2, 2026, so a test can
// drive it). Each download is checked by its decoded bytes: their count and their SHA-256 must equal
// the pin. No header is trusted for that: a host may send the body gzip-encoded, and then its
// Content-Length is the compressed size (raw.githubusercontent.com does, for the font licence).
// fetch decodes the body before it is counted. Every redirect hop is checked against private,
// loopback, link-local, multicast and reserved addresses (security.md); tests replace that check.
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { dirname } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const USER_AGENT = "Unghost/0.1.0 (build of apps/web; pinned downloads verified by SHA-256)";
const MAX_REDIRECTS = 5;
const DOWNLOAD_ATTEMPTS = 3;
export async function sha256File(path) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}

export async function fileMatches(path, sha256, bytes) {
  if (!existsSync(path)) return false;
  if ((await stat(path)).size !== bytes) return false;
  return (await sha256File(path)) === sha256;
}

// Private, loopback, link-local, multicast and reserved ranges (security.md, untrusted URLs).
const BLOCKED = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) BLOCKED.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [
  // No ::ffff:0:0/96 rule: Node's BlockList maps IPv4 onto it, so it would block every IPv4
  // address. IPv4-mapped IPv6 addresses are checked against the IPv4 rules above instead.
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["100::", 64], ["2001:db8::", 32],
  ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
]) BLOCKED.addSubnet(net, prefix, "ipv6");

export async function checkHop(url) {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error(`refused ${url}: only https is allowed for pinned downloads`);
  if (u.port !== "" && u.port !== "443") throw new Error(`refused ${url}: only port 443 is allowed`);
  if (u.username || u.password) throw new Error(`refused ${url}: credentials in the URL`);
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true });
  for (const a of addresses) {
    if (BLOCKED.check(a.address, a.family === 6 ? "ipv6" : "ipv4")) {
      throw new Error(`refused ${url}: ${u.hostname} resolves to a blocked address`);
    }
  }
}

async function fetchOnce(url, dest, expected, hopCheck) {
  let current = url;
  for (let hop = 0; ; hop++) {
    await hopCheck(current);
    const res = await fetch(current, {
      redirect: "manual",
      credentials: "omit",
      headers: { "User-Agent": USER_AGENT, Accept: "application/octet-stream" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      if (hop >= MAX_REDIRECTS) throw new Error(`more than ${MAX_REDIRECTS} redirects from ${url}`);
      current = new URL(res.headers.get("location"), current).toString();
      await res.body?.cancel();
      continue;
    }
    if (!res.ok || !res.body) {
      const error = new Error(`${url} answered HTTP ${res.status}`);
      error.retryAfter = Number(res.headers.get("retry-after")) || 0;
      error.transient = res.status === 429 || res.status >= 500;
      await res.body?.cancel();
      throw error;
    }
    // No Content-Length check: with a Content-Encoding it is the encoded size. The decoded bytes
    // are counted and hashed below.
    const hash = createHash("sha256");
    let seen = 0;
    const meter = new Transform({
      transform(chunk, _enc, done) {
        seen += chunk.length;
        if (seen > expected.bytes) return done(new Error(`${url} sent more than the pinned ${expected.bytes} bytes`));
        hash.update(chunk);
        done(null, chunk);
      },
    });
    const part = `${dest}.part`;
    try {
      await pipeline(Readable.fromWeb(res.body), meter, createWriteStream(part));
    } catch (error) {
      await rm(part, { force: true });
      throw error;
    }
    const sha = hash.digest("hex");
    if (seen !== expected.bytes || sha !== expected.sha256) {
      await rm(part, { force: true });
      throw new Error(`${url}: got ${seen} bytes with SHA-256 ${sha}; engine-lock.json pins ${expected.bytes} bytes, ${expected.sha256}`);
    }
    await rename(part, dest);
    return;
  }
}

// Fetch a pinned file into the cache unless the cached copy already matches engine-lock.json.
// options: checkHop (the address check of each hop), attempts, log; the defaults are the build's.
export async function ensurePinned(url, dest, expected, options = {}) {
  const hopCheck = options.checkHop ?? checkHop;
  const attempts = options.attempts ?? DOWNLOAD_ATTEMPTS;
  const log = options.log ?? console.log;
  if (await fileMatches(dest, expected.sha256, expected.bytes)) return "cached";
  await mkdir(dirname(dest), { recursive: true });
  await rm(dest, { force: true });
  for (let attempt = 1; ; attempt++) {
    try {
      log(`Downloading ${url}`);
      await fetchOnce(url, dest, expected, hopCheck);
      return "downloaded";
    } catch (error) {
      const transient = error.transient ?? !/refused|pins|more than/.test(String(error.message));
      if (!transient || attempt >= attempts) throw error;
      const backoff = Math.min(30_000, 1000 * 2 ** attempt + Math.floor(Math.random() * 500));
      const wait = Math.min(60_000, Math.max(backoff, (error.retryAfter || 0) * 1000));
      log(`${error.message}; attempt ${attempt} of ${attempts}, retrying in ${wait} ms`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

