// Check engine argv test (spec 04 task 2.4).
// Validates: 04:1.2, 04:1.3, 04:1.4, 04:17.5. Example tests, as design.md "Not property tested"
// lists 04:1.3 and 04:1.4: six fixed demo commands and one rule for a pasted listing.
// The expected argv is computed here from each demo command in fixtures/check-demo/demo-synthetic.json,
// independently of src/engine/argv.ts.
import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { MEMFS, buildArgv, type ArgvEntry, type DemoEntry } from "../src/engine/argv.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const demoDir = join(repoRoot, "fixtures", "check-demo");
const demo = JSON.parse(readFileSync(join(demoDir, "demo-synthetic.json"), "utf8")) as { listings: DemoEntry[] };
const manifest = JSON.parse(readFileSync(join(demoDir, "replay-synthetic.json"), "utf8")) as {
  classes: { file: string };
  requests: { reply: string }[];
};

const DEMO_PREFIX = "fixtures/check-demo";
const DEACTIVATION_FILE = "deactivation-synthetic.zip";
const OUT = `${MEMFS.outRoot}/check-1`;

// The replay set by its committed names: the manifest, the replies it names, its classes file and
// the Deactivation File the demo commands pass (design "Calling main").
const replaySet = new Set<string>(["replay-synthetic.json", manifest.classes.file, ...manifest.requests.map((r) => r.reply)]);
for (const l of demo.listings) {
  const m = /--deactivation-file\s+fixtures\/check-demo\/(\S+)/.exec(l.command);
  if (m?.[1]) replaySet.add(m[1]);
}

// The demo command's arguments, "uv run unghost" dropped, paths remapped, --out set, --json added.
function expectedDemoArgv(entry: DemoEntry, out: string): string[] {
  const tokens = entry.command.trim().split(/\s+/);
  expect(tokens.slice(0, 3)).toEqual(["uv", "run", "unghost"]);
  const args = tokens.slice(3);
  const result: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    const prev = args[i - 1];
    if (prev === "--out") result.push(out);
    else if (prev === "--listing") {
      expect(a).toBe(entry.listing);
      result.push(`${MEMFS.listingDir}/${posix.basename(a)}`);
    } else if (a === DEMO_PREFIX) result.push(MEMFS.replayDir);
    else if (a.startsWith(`${DEMO_PREFIX}/`)) result.push(`${MEMFS.replayDir}/${a.slice(DEMO_PREFIX.length + 1)}`);
    else result.push(a);
  }
  return [...result, "--json"];
}

function demoEntry(entry: DemoEntry): ArgvEntry {
  return { kind: "demo", id: entry.id, command: entry.command, listing: entry.listing };
}

function valueOf(argv: string[], flag: string): string | undefined {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}

const allEntries: { name: string; entry: ArgvEntry }[] = [
  ...demo.listings.map((l) => ({ name: l.id, entry: demoEntry(l) })),
  { name: "pasted", entry: { kind: "pasted" } as ArgvEntry },
];

describe("MEMFS layout", () => {
  test("the MEMFS paths are absolute and none lies inside another", () => {
    const dirs = [MEMFS.replayDir, MEMFS.listingDir, MEMFS.outRoot];
    for (const d of dirs) expect(d.startsWith("/"), d).toBe(true);
    for (const a of dirs) {
      for (const b of dirs) {
        if (a !== b) expect(b.startsWith(`${a}/`), `${b} inside ${a}`).toBe(false);
      }
    }
    expect(posix.dirname(MEMFS.pastedListing)).toBe(MEMFS.listingDir);
  });
});

describe("buildArgv for the six demo listings (04:1.2, 04:1.3)", () => {
  test("the demo manifest has six listings", () => {
    expect(demo.listings).toHaveLength(6);
  });

  for (const entry of demo.listings) {
    test(`${entry.id}: equals the demo command's arguments with paths remapped and --json added`, () => {
      expect(buildArgv(demoEntry(entry), OUT)).toEqual(expectedDemoArgv(entry, OUT));
    });
  }

  test("--deactivation-file is present exactly when the demo command has it (04:1.2, 04:1.3)", () => {
    for (const entry of demo.listings) {
      const argv = buildArgv(demoEntry(entry), OUT);
      expect(argv.includes("--deactivation-file"), entry.id).toBe(entry.command.includes("--deactivation-file"));
    }
  });

  test("every remapped replay path names a replay set file under its committed name", () => {
    for (const entry of demo.listings) {
      const argv = buildArgv(demoEntry(entry), OUT);
      for (const a of argv.filter((x) => x.startsWith(`${MEMFS.replayDir}/`))) {
        expect(replaySet.has(a.slice(MEMFS.replayDir.length + 1)), `${entry.id}: ${a}`).toBe(true);
      }
    }
  });
});

describe("buildArgv for a pasted listing (04:1.4)", () => {
  test("adds --deactivation-file with the replay set's deactivation-synthetic.zip", () => {
    expect(existsSync(join(demoDir, DEACTIVATION_FILE))).toBe(true);
    expect(replaySet.has(DEACTIVATION_FILE)).toBe(true);
    expect(buildArgv({ kind: "pasted" }, OUT)).toEqual([
      "check",
      "--listing", MEMFS.pastedListing,
      "--replay", MEMFS.replayDir,
      "--deactivation-file", `${MEMFS.replayDir}/${DEACTIVATION_FILE}`,
      "--out", OUT,
      "--json",
    ]);
  });
});

describe("every argv (04:1.2, 04:17.5)", () => {
  for (const { name, entry } of allEntries) {
    test(`${name}: holds --listing, --replay, --out and --json once, --replay is the MEMFS replay set, and no transport keyword`, () => {
      const argv = buildArgv(entry, OUT);
      expect(argv[0]).toBe("check");
      for (const flag of ["--listing", "--replay", "--out", "--json"]) {
        expect(argv.filter((a) => a === flag), flag).toHaveLength(1);
      }
      expect(valueOf(argv, "--replay")).toBe(MEMFS.replayDir);
      expect(valueOf(argv, "--out")).toBe(OUT);
      expect(argv.filter((a) => /transport/i.test(a))).toEqual([]);
      expect(argv.filter((a) => a === "uv" || a === "run" || a === "unghost")).toEqual([]);
      expect(argv.every((a) => typeof a === "string" && a.length > 0)).toBe(true);
    });
  }

  test("the --out given is used as passed, and only --out differs between two checks", () => {
    for (const { name, entry } of allEntries) {
      const a = buildArgv(entry, `${MEMFS.outRoot}/check-1`);
      const b = buildArgv(entry, `${MEMFS.outRoot}/check-2`);
      expect(a.length, name).toBe(b.length);
      const differing = a.map((x, i) => (x === b[i] ? -1 : i)).filter((i) => i >= 0);
      expect(differing, name).toEqual([a.indexOf("--out") + 1]);
    }
  });
});
