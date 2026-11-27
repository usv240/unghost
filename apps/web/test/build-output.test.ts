// Build output test (spec 04 task 2.2).
// Validates: 04:1.1, 04:1.6, 04:1.7, 04:1.8, 04:1.11, 04:17.4, 04:17.7, 04:17.10.
// Reads apps/web/dist/ after `npm run build`. The wheel set follows design revision 3:
// openpyxl and et_xmlfile are vendored wheels, because Pyodide 0.27.8 has no such packages.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { describe, expect, test } from "vitest";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const dist = join(webRoot, "dist");
const demoDir = join(repoRoot, "fixtures", "check-demo");

interface LockFile { file: string; kind: string; package?: string; sha256: string; bytes: number }
interface LockWheel { name: string; version: string; file: string; source: string; url: string; sha256: string; bytes: number }
interface EngineLock {
  pyodide: { version: string; python: string; tarball: { sha256: string }; files: LockFile[] };
  wheels: LockWheel[];
}

const lock = JSON.parse(readFileSync(join(webRoot, "engine-lock.json"), "utf8")) as EngineLock;
const buildConfig = JSON.parse(readFileSync(join(webRoot, "build.config.json"), "utf8")) as {
  repositoryUrl: string | null;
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
    expect(expected.length).toBe(8);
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
      ].sort(),
    );
    expect(info.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(info.pyodideVersion).toBe(lock.pyodide.version);
    expect(info.unghostWheelSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(info.repositoryUrl).toBe(buildConfig.repositoryUrl);
    expect(info.enginePayloadBudgetBytes).toBe(buildConfig.enginePayloadBudgetBytes);
    expect(info.fontSha256).toBeNull();
    expect(info.fontLicenceSha256).toBeNull();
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
