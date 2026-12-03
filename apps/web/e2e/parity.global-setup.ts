// Playwright globalSetup for the parity test (spec 04 task 2.6). Test only.
// Validates: 04:3.1, 04:3.6 (the oracle side).
//
// Task 16.11: each demo command is also run with --report, and the report text is kept.
// Runs, from the repository root, each of the six demo commands of
// fixtures/check-demo/demo-synthetic.json with --json added and a new --out, through
// `uv run unghost check`, plus the unknown-two-candidates listing with npi set to each candidate
// the command line result names, run by the manifest's own pick commands (task 7.7, 02:13.24).
// Everything goes to a new folder under the OS temp dir, never
// fixtures/. Each stdout line is kept raw, then made canonical (RFC 8785) by the Python rfc8785
// package through `uv run python -c`. The JS canonicalizer of canonical-json.ts must reproduce
// those bytes for every file, or the setup fails.
//
// The folder is passed to the tests as UNGHOST_PARITY_DIR and removed at teardown, unless
// UNGHOST_PARITY_KEEP is set.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalJson } from "./canonical-json.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const DEMO_MANIFEST = "fixtures/check-demo/demo-synthetic.json";
const PICK_SOURCE = "unknown-two-candidates";
// Task 17.1: a synthetic listing that gives only a name, an NPI and a state.
export const PASTED_MISSING = "apps/web/test/fixtures/ghost-missing-fields-listing-synthetic.json";

const PY_CANONICAL =
  "import json,pathlib,sys,rfc8785; raw=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2]); " +
  "out.mkdir(parents=True,exist_ok=True); names=[p.name for p in sorted(raw.glob('*.json'))]; " +
  "[(out/n).write_bytes(rfc8785.dumps(json.loads((raw/n).read_bytes()))) for n in names]; print(json.dumps(names))";

interface PickEntry { npi: string; command: string; listing: string }
interface ManifestEntry { id: string; command: string; listing: string; picks?: PickEntry[] }
export interface ParityRun { id: string; argv: string[]; oracle: string; out: string; npi?: string; report?: string }
export interface ParityIndex { dir: string; demo: ParityRun[]; picks: ParityRun[]; pasted: { listing: string; report: string } }

function uv(args: string[], what: string): string {
  const proc = spawnSync("uv", args, { cwd: repoRoot, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  if (proc.error) throw new Error(`parity setup: could not start uv for ${what}: ${proc.error.message}`);
  if (proc.status !== 0) throw new Error(`parity setup: exit ${proc.status} for ${what}\n${proc.stderr}`);
  return proc.stdout;
}

function demoArgv(command: string, out: string): string[] {
  const parts = command.trim().split(/\s+/);
  if (parts.slice(0, 4).join(" ") !== "uv run unghost check") throw new Error(`parity setup: unexpected demo command ${command}`);
  const argv = parts.slice(3);
  const i = argv.indexOf("--out");
  if (i < 0 || i + 1 >= argv.length) throw new Error(`parity setup: no --out in ${command}`);
  argv[i + 1] = out;
  return [...argv, "--json"];
}

function runCheck(argv: string[], rawFile: string, what: string): unknown {
  const lines = uv(["run", "unghost", ...argv], what).split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length !== 1) throw new Error(`parity setup: expected one JSON line on stdout for ${what}, got ${lines.length}`);
  writeFileSync(rawFile, `${lines[0]}\n`, "utf8");
  return JSON.parse(lines[0]!);
}

export default function globalSetup(): () => void {
  const dir = mkdtempSync(join(tmpdir(), "unghost-parity-"));
  const rawDir = join(dir, "raw");
  const oracleDir = join(dir, "oracle");
  for (const d of [rawDir, join(dir, "out")]) mkdirSync(d, { recursive: true });

  const manifest = JSON.parse(readFileSync(join(repoRoot, DEMO_MANIFEST), "utf8")) as { listings: ManifestEntry[] };
  if (manifest.listings.length !== 6) throw new Error(`parity setup: the demo manifest has ${manifest.listings.length} listings, not 6`);

  const demo: ParityRun[] = [];
  let pickSource: { entry: ManifestEntry; result: { resolution?: { candidates?: { npi: string }[] } | null } } | null = null;
  for (const entry of manifest.listings) {
    const out = join(dir, "out", entry.id);
    const argv = demoArgv(entry.command, out);
    const result = runCheck(argv, join(rawDir, `${entry.id}.json`), entry.id);
    // Task 16.11 (04:24.7): the same command with --report in place of --json; the text after the
    // verdict and its blank line is kept byte for byte.
    const reportArgv = [...demoArgv(entry.command, join(dir, "out-report", entry.id)).filter((a) => a !== "--json"), "--report"];
    const stdout = uv(["run", "unghost", ...reportArgv], `${entry.id} --report`);
    const split = stdout.indexOf("\n\n");
    if (split < 0) throw new Error(`parity setup: no blank line after the verdict in the --report output of ${entry.id}`);
    const reportFile = join(dir, "report", `${entry.id}.txt`);
    mkdirSync(join(dir, "report"), { recursive: true });
    writeFileSync(reportFile, stdout.slice(split + 2), "utf8");
    demo.push({ id: entry.id, argv, oracle: join(oracleDir, `${entry.id}.json`), out, report: reportFile });
    if (entry.id === PICK_SOURCE) pickSource = { entry, result: result as never };
  }

  // The two candidate picks (task 2.11; task 7.7 after the spec 02 change): the NPIs come from the
  // command line result, and each must be a pick of the demo manifest (02:13.24), run by its own
  // command with its committed listing. That listing must equal the demo listing with npi set,
  // which is what the page checks (04:5.3), or the parity of the two sides would mean nothing.
  if (!pickSource) throw new Error(`parity setup: no ${PICK_SOURCE} listing in the demo manifest`);
  const candidates = pickSource.result.resolution?.candidates ?? [];
  if (candidates.length !== 2) throw new Error(`parity setup: ${PICK_SOURCE} gave ${candidates.length} candidates, not 2`);
  const manifestPicks = pickSource.entry.picks ?? [];
  const candidateNpis = candidates.map((c) => c.npi);
  if (JSON.stringify(manifestPicks.map((p) => p.npi)) !== JSON.stringify(candidateNpis)) {
    throw new Error(`parity setup: the manifest picks ${manifestPicks.map((p) => p.npi).join(", ")} are not the candidates ${candidateNpis.join(", ")}`);
  }
  const baseListing = JSON.parse(readFileSync(join(repoRoot, pickSource.entry.listing), "utf8")) as Record<string, unknown>;
  const picks: ParityRun[] = [];
  for (const entry of manifestPicks) {
    const npi = entry.npi;
    if (typeof npi !== "string") throw new Error("parity setup: a pick NPI is not a string");
    const committed = JSON.parse(readFileSync(join(repoRoot, entry.listing), "utf8")) as Record<string, unknown>;
    if (canonicalJson(committed) !== canonicalJson({ ...baseListing, npi })) {
      throw new Error(`parity setup: ${entry.listing} is not the ${PICK_SOURCE} listing with npi ${npi}`);
    }
    const id = `${PICK_SOURCE}-pick-${npi}`;
    const out = join(dir, "out", id);
    const argv = demoArgv(entry.command, out);
    runCheck(argv, join(rawDir, `${id}.json`), id);
    picks.push({ id, argv, oracle: join(oracleDir, `${id}.json`), out, npi });
  }

  // Task 17.1 (04:24.7): the pasted listing with missing fields, checked with the replay set and the
  // Deactivation File as the page checks a pasted listing, with --report.
  const pastedArgv = ["check", "--listing", PASTED_MISSING, "--replay", "fixtures/check-demo", "--deactivation-file",
    "fixtures/check-demo/deactivation-synthetic.zip", "--out", join(dir, "out-report", "pasted-missing-fields"), "--report"];
  const pastedOut = uv(["run", "unghost", ...pastedArgv], "pasted-missing-fields --report");
  const pastedSplit = pastedOut.indexOf("\n\n");
  if (pastedSplit < 0) throw new Error("parity setup: no blank line after the verdict in the --report output of the pasted listing");
  const pastedReport = join(dir, "report", "pasted-missing-fields.txt");
  writeFileSync(pastedReport, pastedOut.slice(pastedSplit + 2), "utf8");

  // Canonical JSON by the Python rfc8785 package.
  const names = JSON.parse(uv(["run", "python", "-c", PY_CANONICAL, rawDir, oracleDir], "rfc8785 canonicalization").trim()) as string[];
  const expected = [...demo, ...picks].map((r) => `${r.id}.json`).sort();
  const written = readdirSync(oracleDir).filter((n) => n.endsWith(".json")).sort();
  if (JSON.stringify(names.slice().sort()) !== JSON.stringify(expected) || JSON.stringify(written) !== JSON.stringify(expected)) {
    throw new Error(`parity setup: expected oracle files ${expected.join(", ")}, found ${written.join(", ")}`);
  }

  // The JS canonicalizer the tests use for the page side must give the same bytes.
  for (const name of written) {
    const bytes = readFileSync(join(oracleDir, name));
    const again = Buffer.from(canonicalJson(JSON.parse(bytes.toString("utf8"))), "utf8");
    if (!again.equals(bytes)) throw new Error(`parity setup: canonical-json.ts differs from rfc8785 on ${name}`);
  }

  const index: ParityIndex = { dir, demo, picks, pasted: { listing: PASTED_MISSING, report: pastedReport } };
  writeFileSync(join(dir, "index.json"), `${JSON.stringify(index, null, 2)}\n`, "utf8");
  process.env.UNGHOST_PARITY_DIR = dir;
  console.log(`parity setup: ${written.length} oracle files (${demo.length} demo, ${picks.length} picks) in ${oracleDir}`);

  return () => {
    if (!process.env.UNGHOST_PARITY_KEEP) rmSync(dir, { recursive: true, force: true });
  };
}
