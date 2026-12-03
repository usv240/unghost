// Build output test (spec 04 task 2.2).
// Validates: 04:1.1, 04:1.6, 04:1.7, 04:1.8, 04:1.11, 04:17.4, 04:17.7, 04:17.10.
// Reads apps/web/dist/ after `npm run build`. The wheel set follows design revision 3:
// openpyxl and et_xmlfile are vendored wheels, because Pyodide 0.27.8 has no such packages.
//
// Font contract (spec 04 task 6.1, 04:17.4), the examples at the end of this file:
// - engine-lock.json gains `font: { release, file, sha256, oflSha256 }`: the upstream Source Sans 3
//   release tag, the shipped .woff2 file name, its SHA-256, and the SHA-256 of OFL.txt from the
//   same release. Hashes are 64 lowercase hex characters.
// - dist/fonts/ holds exactly `font.file` and `OFL.txt`, with those hashes.
// - dist/build-info.json carries them in its existing keys `fontSha256` and `fontLicenceSha256`
//   (no new key, so the key set of the build-info example stays as it is).
// - dist/styles.css has one @font-face with font-family "Source Sans 3", every src url relative
//   and under fonts/ (no scheme, no //, no other host), resolving to dist/fonts/<font.file>, and
//   `font-display: swap`.
// - runGates of scripts/gates.mjs has a gate named "font": when dist/fonts/<font.file> or
//   dist/fonts/OFL.txt differs from the locked SHA-256, it returns a finding
//   { gate: "font", file: "dist/fonts/<name>" } whose detail names the file, so the build fails.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { afterEach, describe, expect, test } from "vitest";
// @ts-expect-error plain ESM build script, no type declarations
import { runGates } from "../scripts/gates.mjs";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const dist = join(webRoot, "dist");
const demoDir = join(repoRoot, "fixtures", "check-demo");

interface LockFile { file: string; kind: string; package?: string; sha256: string; bytes: number }
interface LockWheel { name: string; version: string; file: string; source: string; url: string; sha256: string; bytes: number }
interface EngineLock {
  pyodide: { version: string; python: string; tarball: { sha256: string }; files: LockFile[] };
  wheels: LockWheel[];
  font?: { release: string; file: string; sha256: string; oflSha256: string };
}

const lock = JSON.parse(readFileSync(join(webRoot, "engine-lock.json"), "utf8")) as EngineLock;
const buildConfig = JSON.parse(readFileSync(join(webRoot, "build.config.json"), "utf8")) as {
  repositoryUrl: string | null;
  npiForwarderUrl?: string;
  enginePayloadBudgetBytes: number;
};

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function listFilesRel(dir: string): string[] {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((name) => {
      const full = join(d, name);
      return statSync(full).isDirectory() ? walk(full) : [relative(dir, full).split(sep).join("/")];
    });
  return walk(dir).sort();
}

// The replay set, read from the committed files: the manifest, every reply it names, its
// classes file, and the Deactivation File the demo commands pass with --deactivation-file.
function replaySet(): string[] {
  const manifest = JSON.parse(readFileSync(join(demoDir, "replay-synthetic.json"), "utf8")) as {
    classes: { file: string };
    requests: { reply: string }[];
  };
  const demo = JSON.parse(readFileSync(join(demoDir, "demo-synthetic.json"), "utf8")) as {
    listings: { command: string }[];
  };
  const names = new Set<string>(["replay-synthetic.json", manifest.classes.file]);
  for (const r of manifest.requests) names.add(r.reply);
  for (const l of demo.listings) {
    const m = /--deactivation-file\s+fixtures\/check-demo\/(\S+)/.exec(l.command);
    if (m) names.add(m[1]);
  }
  return [...names].sort();
}

// Minimal zip reader: central directory names, and one entry's bytes (stored or deflated).
function zipEntries(buf: Buffer): Map<string, () => Buffer> {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map<string, () => Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad central directory");
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    entries.set(name, () => {
      const lNameLen = buf.readUInt16LE(localOffset + 26);
      const lExtraLen = buf.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + lNameLen + lExtraLen;
      const data = buf.subarray(start, start + compSize);
      if (method === 0) return Buffer.from(data);
      if (method === 8) return inflateRawSync(data);
      throw new Error(`zip method ${method} not supported`);
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function distributionName(wheelFile: string): string {
  return wheelFile.split("-")[0].toLowerCase().replace(/[-.]+/g, "_");
}

describe("build output: replay set", () => {
  test("dist/replay/ holds exactly the replay set, each file byte-equal to fixtures/check-demo/ (04:1.6)", () => {
    const expected = replaySet();
    // The replay manifest, the classes file, the Deactivation File and seven replies (task 7.6, 02:13.24).
    expect(expected.length).toBe(10);
    expect(expected.filter((name) => name.startsWith("replies/"))).toHaveLength(7);
    expect(listFilesRel(join(dist, "replay"))).toEqual(expected);
    for (const name of expected) {
      expect(readFileSync(join(dist, "replay", name)).equals(readFileSync(join(demoDir, name))), name).toBe(true);
    }
  });

  test("dist/replay-hashes.json maps each replay set path to its SHA-256 (04:1.6)", () => {
    const hashes = JSON.parse(readFileSync(join(dist, "replay-hashes.json"), "utf8")) as Record<string, string>;
    const expected = Object.fromEntries(replaySet().map((name) => [name, sha256(join(demoDir, name))]));
    expect(hashes).toEqual(expected);
  });

  test("dist/demo/ holds the demo manifest and its six listings unchanged", () => {
    const demo = JSON.parse(readFileSync(join(demoDir, "demo-synthetic.json"), "utf8")) as {
      listings: { listing: string }[];
    };
    const expected = [
      "demo-synthetic.json",
      ...demo.listings.map((l) => l.listing.replace(/^fixtures\/check-demo\//, "")),
    ].sort();
    expect(demo.listings).toHaveLength(6);
    expect(listFilesRel(join(dist, "demo"))).toEqual(expected);
    for (const name of expected) {
      expect(readFileSync(join(dist, "demo", name)).equals(readFileSync(join(demoDir, name))), name).toBe(true);
    }
  });
});

describe("build output: build-info.json", () => {
  test("has the design's fields with a 40-character commit (04:16.7)", () => {
    const info = JSON.parse(readFileSync(join(dist, "build-info.json"), "utf8")) as Record<string, unknown>;
    expect(Object.keys(info).sort()).toEqual(
      [
        "commit", "pyodideVersion", "unghostWheelSha256", "fontSha256", "fontLicenceSha256",
        "repositoryUrl", "enginePayloadBudgetBytes", "firstScreenBytes", "enginePayloadBytes",
        "timeToReadyMs", "slowestCheckMs", "fallback",
        // Spec 08 (08:6.5): the NPI forwarder URL, copied from build.config.json, or null.
        "npiForwarderUrl",
      ].sort(),
    );
    expect(info.npiForwarderUrl).toBe(buildConfig.npiForwarderUrl ?? null);
    expect(info.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(info.pyodideVersion).toBe(lock.pyodide.version);
    expect(info.unghostWheelSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(info.repositoryUrl).toBe(buildConfig.repositoryUrl);
    expect(info.enginePayloadBudgetBytes).toBe(buildConfig.enginePayloadBudgetBytes);
    // Null until task 6.1 vendored the font; now the locked hashes (04:17.4).
    expect(info.fontSha256).toBe(lock.font?.sha256);
    expect(info.fontLicenceSha256).toBe(lock.font?.oflSha256);
    expect(info.fallback).toBe(false);
  });
});

describe("build output: wheels", () => {
  test("the wheel set is exactly unghost, rfc8785, defusedxml, openpyxl, et_xmlfile (04:1.8)", () => {
    const wheels = readdirSync(join(dist, "wheels"));
    expect(wheels.every((w) => w.endsWith(".whl"))).toBe(true);
    expect(wheels.map(distributionName).sort()).toEqual(["defusedxml", "et_xmlfile", "openpyxl", "rfc8785", "unghost"]);
    const shipped = [...wheels, ...readdirSync(join(dist, "pyodide"))].map((f) => f.toLowerCase());
    for (const banned of ["boto3", "botocore", "pyarrow"]) {
      expect(shipped.filter((f) => f.startsWith(banned)), banned).toEqual([]);
    }
  });

  test("the unghost wheel holds unghost/common/http_safe.py with class SafeTransport (04:17.10)", () => {
    const file = readdirSync(join(dist, "wheels")).find((w) => distributionName(w) === "unghost");
    expect(file).toBeDefined();
    const bytes = readFileSync(join(dist, "wheels", file!));
    const info = JSON.parse(readFileSync(join(dist, "build-info.json"), "utf8")) as { unghostWheelSha256: string };
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(info.unghostWheelSha256);
    const entry = zipEntries(bytes).get("unghost/common/http_safe.py");
    expect(entry, "unghost/common/http_safe.py in the wheel").toBeDefined();
    expect(entry!().toString("utf8")).toMatch(/^class SafeTransport\b/m);
  });

  test("each pinned wheel's SHA-256 and size equal engine-lock.json (04:1.8, 04:17.4)", () => {
    expect(lock.wheels.map((w) => w.name).sort()).toEqual(["defusedxml", "et_xmlfile", "openpyxl", "rfc8785"]);
    for (const w of lock.wheels) {
      expect(w.source).toBe("uv.lock");
      for (const dir of [join(dist, "wheels"), join(webRoot, "vendor", "wheels")]) {
        const path = join(dir, w.file);
        expect(existsSync(path), path).toBe(true);
        expect(sha256(path), path).toBe(w.sha256);
        expect(statSync(path).size, path).toBe(w.bytes);
      }
    }
  });
});

describe("build output: Pyodide", () => {
  test("the vendored Pyodide is the pinned 0.27.x and ships Python 3.12 (04:1.7)", () => {
    expect(lock.pyodide.version).toMatch(/^0\.27\.\d+$/);
    const pl = JSON.parse(readFileSync(join(dist, "pyodide", "pyodide-lock.json"), "utf8")) as {
      info: { version: string; python: string };
    };
    expect(pl.info.version).toBe(lock.pyodide.version);
    expect(pl.info.python).toMatch(/^3\.12\./);
    expect(pl.info.python).toBe(lock.pyodide.python);
  });

  test("dist/pyodide/ and vendor/pyodide/ hold exactly the payload files, each equal to engine-lock.json (04:1.7, 04:1.11, 04:17.4)", () => {
    const expected = lock.pyodide.files.map((f) => f.file).sort();
    expect(expected).toHaveLength(10);
    for (const dir of [join(dist, "pyodide"), join(webRoot, "vendor", "pyodide")]) {
      expect(listFilesRel(dir), dir).toEqual(expected);
      for (const f of lock.pyodide.files) {
        const path = join(dir, f.file);
        expect(sha256(path), path).toBe(f.sha256);
        expect(statSync(path).size, path).toBe(f.bytes);
      }
    }
  });

  test("each Pyodide package file's SHA-256 equals its entry in the pinned pyodide-lock.json (04:1.8, 04:1.11)", () => {
    const pl = JSON.parse(readFileSync(join(dist, "pyodide", "pyodide-lock.json"), "utf8")) as {
      packages: Record<string, { file_name: string; sha256: string }>;
    };
    const packages = lock.pyodide.files.filter((f) => f.kind === "package");
    expect(packages.map((f) => f.package).sort()).toEqual(["micropip", "openssl", "packaging", "ssl", "urllib3"]);
    for (const f of packages) {
      const entry = pl.packages[f.package!];
      expect(entry, f.package).toBeDefined();
      expect(entry.file_name).toBe(f.file);
      expect(entry.sha256).toBe(f.sha256);
    }
  });
});

// ---------------------------------------------------------------- font (task 6.1, 04:17.4)

interface Finding { gate: string; file: string; detail: string }

const HEX64 = /^[0-9a-f]{64}$/;
const fontsDir = join(dist, "fonts");

function lockedFont(): NonNullable<EngineLock["font"]> {
  expect(lock.font, "engine-lock.json font entry").toBeDefined();
  const font = lock.font!;
  expect(font.release, "font.release").toMatch(/\S/);
  expect(font.file, "font.file").toMatch(/^[^/\\]+\.woff2$/);
  expect(font.sha256, "font.sha256").toMatch(HEX64);
  expect(font.oflSha256, "font.oflSha256").toMatch(HEX64);
  return font;
}

function fontFaces(css: string): string[] {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...body.matchAll(/@font-face\s*\{([^}]*)\}/gi)].map((m) => m[1]);
}

// A temporary copy of apps/web/ for the gate examples, as build-gates.test.ts makes it:
// dist/ included, node_modules/ and vendor/ left out.
let temps: string[] = [];
afterEach(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true });
  temps = [];
});

function copyWeb(): string {
  if (!existsSync(join(dist, "index.html"))) throw new Error("run npm run build first: apps/web/dist/ is missing");
  const root = mkdtempSync(join(tmpdir(), "unghost-font-"));
  temps.push(root);
  cpSync(webRoot, root, {
    recursive: true,
    filter: (src) => {
      const rel = relative(webRoot, src);
      return rel === "" || !["node_modules", "vendor"].includes(rel.split(sep)[0]);
    },
  });
  return root;
}

// Change one byte of a file in the copy, so its SHA-256 differs from the lock and its size does not.
function flipLastByte(path: string): void {
  const bytes = readFileSync(path);
  expect(bytes.length, path).toBeGreaterThan(0);
  bytes[bytes.length - 1] ^= 0xff;
  writeFileSync(path, bytes);
}

function expectOnly(findings: Finding[], gate: string, file: string): void {
  expect(findings.length, JSON.stringify(findings)).toBeGreaterThan(0);
  expect(findings.map((f) => [f.gate, f.file])).toEqual(findings.map(() => [gate, file]));
  for (const f of findings) expect(f.detail).toContain(file);
}

describe("build output: font", () => {
  test("04:17.4 | dist/fonts/ holds exactly one .woff2 and OFL.txt", () => {
    const font = lockedFont();
    const files = listFilesRel(fontsDir);
    expect(files.filter((f) => f.endsWith(".woff2"))).toEqual([font.file]);
    expect(files).toEqual([font.file, "OFL.txt"].sort());
  });

  test("04:17.4 | the font's and OFL.txt's SHA-256 equal engine-lock.json and build-info.json", () => {
    const font = lockedFont();
    const info = JSON.parse(readFileSync(join(dist, "build-info.json"), "utf8")) as {
      fontSha256: string | null;
      fontLicenceSha256: string | null;
    };
    expect(sha256(join(fontsDir, font.file)), font.file).toBe(font.sha256);
    expect(sha256(join(fontsDir, "OFL.txt")), "OFL.txt").toBe(font.oflSha256);
    expect(info.fontSha256).toBe(font.sha256);
    expect(info.fontLicenceSha256).toBe(font.oflSha256);
  });

  test("04:17.4 | the stylesheet has an @font-face for Source Sans 3 from the own origin with font-display: swap", () => {
    const font = lockedFont();
    const faces = fontFaces(readFileSync(join(dist, "styles.css"), "utf8"))
      .filter((f) => /font-family\s*:\s*(["']?)Source Sans 3\1\s*(;|$)/i.test(f));
    expect(faces, "one @font-face for Source Sans 3").toHaveLength(1);
    const face = faces[0];
    expect(face).toMatch(/font-display\s*:\s*swap\s*(;|$)/i);
    const urls = [...face.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi)].map((m) => m[2].trim());
    expect(urls.length, "src urls").toBeGreaterThan(0);
    for (const u of urls) {
      expect(u, "no scheme").not.toMatch(/^[a-z][a-z0-9+.-]*:/i);
      expect(u, "no other host").not.toMatch(/^\/\//);
      expect(u, "under fonts/").toMatch(/^(\.\/)?fonts\/[^/]+$/);
      expect(u.replace(/^\.\//, ""), "the locked file").toBe(`fonts/${font.file}`);
      expect(existsSync(join(dist, u)), u).toBe(true);
    }
  });

  test("04:17.4 | the build fails, naming the file, when the font's bytes differ from the locked hash", async () => {
    const font = lockedFont();
    const root = copyWeb();
    flipLastByte(join(root, "dist", "fonts", font.file));
    expectOnly((await runGates({ webRoot: root })) as Finding[], "font", `dist/fonts/${font.file}`);
  });

  test("04:17.4 | the build fails, naming the file, when OFL.txt's bytes differ from the locked hash", async () => {
    lockedFont();
    const root = copyWeb();
    flipLastByte(join(root, "dist", "fonts", "OFL.txt"));
    expectOnly((await runGates({ webRoot: root })) as Finding[], "font", "dist/fonts/OFL.txt");
  });
});
