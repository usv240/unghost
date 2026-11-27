// The argument list the check engine passes to unghost.cli.main.main (spec 04, design
// "Calling main").
// Validates: 04:1.2, 04:1.3, 04:1.4, 04:17.5.

// Fixed in-memory file system (MEMFS) paths inside the worker. The replay set is placed under
// replayDir with its committed names; each listing is placed under listingDir; each check gets
// its own new directory under outRoot as --out.
export const MEMFS = {
  replayDir: "/replay",
  listingDir: "/listing",
  pastedListing: "/listing/pasted-listing.json",
  outRoot: "/out",
} as const;

// One entry of fixtures/check-demo/demo-synthetic.json "listings".
export interface DemoEntry {
  id: string;
  command: string;
  listing: string;
}

export type ArgvEntry = ({ kind: "demo" } & DemoEntry) | { kind: "pasted" };

// The repository folder the demo commands name; it holds the replay set placed under replayDir.
const DEMO_DIR = "fixtures/check-demo";
const COMMAND_PREFIX = ["uv", "run", "unghost"];
const DEACTIVATION_FILE = "deactivation-synthetic.zip";

function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

// Where the worker places a listing in MEMFS before its check.
export function listingPath(entry: ArgvEntry): string {
  return entry.kind === "pasted" ? MEMFS.pastedListing : `${MEMFS.listingDir}/${basename(entry.listing)}`;
}

function demoArgv(entry: DemoEntry & { kind: "demo" }, out: string): string[] {
  const tokens = entry.command.trim().split(/\s+/);
  if (COMMAND_PREFIX.some((t, i) => tokens[i] !== t)) {
    throw new Error(`demo command of ${entry.id} does not start with ${COMMAND_PREFIX.join(" ")}`);
  }
  const args = tokens.slice(COMMAND_PREFIX.length);
  const argv: string[] = [];
  let sawOut = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    const prev = i > 0 ? args[i - 1] : undefined;
    if (prev === "--out") {
      argv.push(out);
      sawOut = true;
    } else if (prev === "--listing") {
      if (a !== entry.listing) throw new Error(`demo command of ${entry.id} names listing ${a}, not ${entry.listing}`);
      argv.push(listingPath(entry));
    } else if (a === DEMO_DIR) {
      argv.push(MEMFS.replayDir);
    } else if (a.startsWith(`${DEMO_DIR}/`)) {
      argv.push(`${MEMFS.replayDir}/${a.slice(DEMO_DIR.length + 1)}`);
    } else {
      argv.push(a);
    }
  }
  if (!sawOut) argv.push("--out", out);
  if (!argv.includes("--json")) argv.push("--json");
  return argv;
}

// The demo command's arguments with "uv run unghost" dropped, paths remapped to the MEMFS
// copies, --out set to the given fresh directory and --json added (04:1.3). A pasted listing
// also gets --deactivation-file with the replay set's deactivation-synthetic.zip (04:1.4).
// No transport is ever named: the replay directory makes the engine build its own (04:17.5).
export function buildArgv(entry: ArgvEntry, out: string): string[] {
  if (entry.kind === "demo") return demoArgv(entry, out);
  return [
    "check",
    "--listing", MEMFS.pastedListing,
    "--replay", MEMFS.replayDir,
    "--deactivation-file", `${MEMFS.replayDir}/${DEACTIVATION_FILE}`,
    "--out", out,
    "--json",
  ];
}
