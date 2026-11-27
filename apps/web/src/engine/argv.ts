// The argument list the check engine passes to unghost.cli.main.main (spec 04, design
// "Calling main"). Stub for task 2.4; task 2.5 implements buildArgv.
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

// The demo command's arguments with "uv run unghost" dropped, paths remapped to the MEMFS
// copies, --out set to the given fresh directory and --json added (04:1.3). A pasted listing
// also gets --deactivation-file with the replay set's deactivation-synthetic.zip (04:1.4).
export function buildArgv(entry: ArgvEntry, out: string): string[] {
  void entry;
  void out;
  throw new Error("NotImplemented");
}
