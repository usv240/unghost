// Check engine tests in a headless browser (spec 04 task 2.4).
// Validates: 04:1.2, 04:1.5, 04:1.6, 04:1.7, 04:1.8, 04:1.10, 04:17.5, 04:17.6.
//
// Harness: a test-only page and wrapper worker under e2e/fixtures/, served by page.route on the
// same origin as the built site, never part of dist/. The wrapper loads the product worker
// dist/worker.js unchanged and answers only its own "__harness" messages (see
// e2e/fixtures/engine-harness-worker.js). Every request to another origin fails the test.
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { buildArgv, type DemoEntry } from "../src/engine/argv.ts";
import { createStaticServer } from "../scripts/serve.mjs";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const distDir = join(webRoot, "dist");
const demoDir = join(repoRoot, "fixtures", "check-demo");
const harnessDir = join(webRoot, "e2e", "fixtures");

const READY_TIMEOUT_MS = 60_000; // engine load timeout, design "Budgets" (04:8.6)
const CHECK_TIMEOUT_MS = 30_000;
const HARNESS_TIMEOUT_MS = 10_000;

interface EngineLock {
  pyodide: { version: string; python: string; files: { kind: string; package?: string }[] };
  wheels: { name: string }[];
  builtWheel: { name: string };
}
interface ManifestEntry extends DemoEntry {
  expected_label: string;
  expected_score: number;
}
type Message = { type: string; [k: string]: unknown };

const lock = JSON.parse(readFileSync(join(webRoot, "engine-lock.json"), "utf8")) as EngineLock;
const demo = JSON.parse(readFileSync(join(demoDir, "demo-synthetic.json"), "utf8")) as { listings: ManifestEntry[] };

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function demoChecks(): { entry: ManifestEntry; listing: unknown; deactivation: boolean }[] {
  return demo.listings.map((entry) => ({
    entry,
    listing: readJson(join(repoRoot, entry.listing)),
    deactivation: entry.command.includes("--deactivation-file"),
  }));
}

// A pasted listing: the synthetic two-candidates listing with one candidate's synthetic NPI given,
// as the spike's pick (task 1.1). Built from the fixture at run time.
function pastedListing(): unknown {
  const two = demo.listings.find((l) => l.id === "unknown-two-candidates");
  if (!two) throw new Error("demo-synthetic.json has no unknown-two-candidates listing");
  return { ...(readJson(join(repoRoot, two.listing)) as Record<string, unknown>), npi: "3000000067" };
}

function normaliseName(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, "_");
}

// Serve the harness files on the page's own origin, and fail any request to another origin.
async function openHarness(page: Page, origin: string): Promise<string[]> {
  const offOrigin: string[] = [];
  await page.context().route("**/*", async (route) => {
    const url = route.request().url();
    if (!url.startsWith(`${origin}/`)) {
      offOrigin.push(url);
      await route.abort();
      return;
    }
    const path = new URL(url).pathname;
    const harnessFiles: Record<string, [string, string]> = {
      "/__engine-harness.html": ["engine-harness.html", "text/html; charset=utf-8"],
      "/__engine-harness.js": ["engine-harness.js", "text/javascript; charset=utf-8"],
      "/__engine-harness-worker.js": ["engine-harness-worker.js", "text/javascript; charset=utf-8"],
    };
    const file = harnessFiles[path];
    if (file) {
      await route.fulfill({ status: 200, contentType: file[1], body: readFileSync(join(harnessDir, file[0])) });
      return;
    }
    await route.continue();
  });
  await page.goto(`${origin}/__engine-harness.html`);
  await page.evaluate(() => (window as unknown as { engineHarness: { start(): void } }).engineHarness.start());
  return offOrigin;
}

async function init(page: Page): Promise<Message> {
  return page.evaluate(
    (t) => (window as unknown as { engineHarness: { init(t: number): Promise<Message> } }).engineHarness.init(t),
    READY_TIMEOUT_MS,
  );
}

async function check(page: Page, id: string, listing: unknown, deactivation: boolean): Promise<Message> {
  return page.evaluate(
    ([i, l, d, t]) =>
      (window as unknown as { engineHarness: { check(i: string, l: unknown, d: boolean, t: number): Promise<Message> } })
        .engineHarness.check(i, l, d, t),
    [id, listing, deactivation, CHECK_TIMEOUT_MS] as const,
  );
}

async function harness<T>(page: Page, op: string, payload: Record<string, unknown> = {}): Promise<T> {
  return page.evaluate(
    ([o, p, t]) =>
      (window as unknown as { engineHarness: { harness(o: string, p: unknown, t: number): Promise<T> } })
        .engineHarness.harness(o, p, t),
    [op, payload, HARNESS_TIMEOUT_MS] as const,
  );
}

async function py<T>(page: Page, code: string): Promise<T> {
  return JSON.parse(await harness<string>(page, "py", { code })) as T;
}

const PY_PACKAGES = `
import importlib.util, importlib.metadata, json, platform, sys
json.dumps({
    "python": platform.python_version(),
    "major_minor": list(sys.version_info[:2]),
    "absent": {m: importlib.util.find_spec(m) is None for m in ("boto3", "botocore", "pyarrow")},
    "distributions": sorted({(d.metadata["Name"] or "").lower() for d in importlib.metadata.distributions()}),
})
`;

// Records each call of unghost.cli.main.main: its argv, whether a transport keyword was given,
// and the --out directory's state at the call and at the return. Test only.
const PY_RECORD_MAIN = `
import json, os, sys
_harness_main_calls = []
def _harness_files(p):
    found = []
    for d, _, files in os.walk(p):
        found.extend(os.path.join(d, f) for f in files)
    return found
def _harness_profile(frame, event, arg):
    if event != "call" and event != "return":
        return
    if frame.f_code.co_name != "main" or frame.f_globals.get("__name__") != "unghost.cli.main":
        return
    if event == "call":
        argv = [str(a) for a in (frame.f_locals.get("argv") or [])]
        out = argv[argv.index("--out") + 1] if "--out" in argv[:-1] else None
        _harness_main_calls.append({
            "argv": argv,
            "transport_is_none": frame.f_locals.get("transport") is None,
            "out": out,
            "out_existed_at_call": bool(out) and os.path.lexists(out),
            "out_entries_at_call": sorted(os.listdir(out)) if out and os.path.isdir(out) else [],
        })
    elif _harness_main_calls:
        rec = _harness_main_calls[-1]
        rec["out_files_at_return"] = len(_harness_files(rec["out"])) if rec["out"] else 0
sys.setprofile(_harness_profile)
json.dumps({"recording": True})
`;

// 04:17.6: SafeTransport raises on construction, and every construction is counted.
const PY_PATCH_SAFE_TRANSPORT = `
import json
import unghost.common.http_safe as _harness_http_safe
_harness_safe_transport = {"constructed": 0}
def _harness_refuse(self, *args, **kwargs):
    _harness_safe_transport["constructed"] += 1
    raise RuntimeError("SafeTransport was constructed in the check engine")
_harness_http_safe.SafeTransport.__init__ = _harness_refuse
json.dumps({"patched": _harness_http_safe.SafeTransport.__init__ is _harness_refuse})
`;

test.describe("check engine", () => {
  test.setTimeout(240_000);

  test("reaches ready in a worker on the pinned Pyodide with exactly the locked packages, and no boto3, botocore or pyarrow (04:1.7, 04:1.8, 04:1.10)", async ({ page, baseURL }) => {
    const offOrigin = await openHarness(page, baseURL!);
    const first = await init(page);
    expect(first, JSON.stringify(first)).toMatchObject({ type: "ready" });

    const info = await harness<{ version: string; loadedPackages: string[] }>(page, "info");
    expect(info.version).toBe(lock.pyodide.version);
    const expectedPackages = [
      ...lock.pyodide.files.filter((f) => f.kind === "package").map((f) => f.package!),
      ...lock.wheels.map((w) => w.name),
      lock.builtWheel.name,
    ].map(normaliseName).sort();
    expect(info.loadedPackages.map(normaliseName).sort()).toEqual(expectedPackages);

    const env = await py<{ python: string; major_minor: number[]; absent: Record<string, boolean>; distributions: string[] }>(page, PY_PACKAGES);
    expect(env.python).toBe(lock.pyodide.python);
    expect(env.major_minor).toEqual([3, 12]);
    expect(env.absent).toEqual({ boto3: true, botocore: true, pyarrow: true });
    for (const banned of ["boto3", "botocore", "pyarrow"]) expect(env.distributions).not.toContain(banned);
    expect(offOrigin).toEqual([]);
  });

  test("a build with one replay file's bytes changed puts the engine in failed, naming that file (04:1.6)", async ({ page }) => {
    const tampered = mkdtempSync(join(tmpdir(), "unghost-engine-tampered-"));
    const server = createStaticServer(join(tampered, "dist"));
    try {
      cpSync(distDir, join(tampered, "dist"), { recursive: true });
      const hashes = readJson(join(distDir, "replay-hashes.json")) as Record<string, string>;
      const rel = Object.keys(hashes).find((k) => k.startsWith("replies/"));
      expect(rel, "replay-hashes.json names a reply").toBeDefined();
      const target = join(tampered, "dist", "replay", ...rel!.split("/"));
      const bytes = readFileSync(target);
      bytes[Math.floor(bytes.length / 2)] ^= 0x01;
      writeFileSync(target, bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).not.toBe(hashes[rel!]);

      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const offOrigin = await openHarness(page, origin);
      const first = await init(page);
      expect(first, JSON.stringify(first)).toMatchObject({ type: "failed" });
      expect(typeof first.file).toBe("string");
      expect((first.file as string).replaceAll("\\", "/").endsWith(rel!)).toBe(true);
      expect(offOrigin).toEqual([]);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      rmSync(tampered, { recursive: true, force: true });
    }
  });

  test("each check gets a new, empty MEMFS --out that no longer exists after the result is read, with the argv of buildArgv and no transport (04:1.2, 04:1.5, 04:17.5)", async ({ page, baseURL }) => {
    const offOrigin = await openHarness(page, baseURL!);
    const first = await init(page);
    expect(first, JSON.stringify(first)).toMatchObject({ type: "ready" });
    expect(await py<{ recording: boolean }>(page, PY_RECORD_MAIN)).toEqual({ recording: true });

    const outs: string[] = [];
    const checks = demoChecks();
    for (const [i, c] of checks.entries()) {
      const message = await check(page, c.entry.id, c.listing, c.deactivation);
      expect(message, JSON.stringify(message).slice(0, 400)).toMatchObject({ type: "result", id: c.entry.id });
      const calls = await py<{ argv: string[]; transport_is_none: boolean; out: string | null; out_existed_at_call: boolean; out_entries_at_call: string[]; out_files_at_return: number }[]>(
        page,
        "json.dumps(_harness_main_calls)",
      );
      expect(calls, c.entry.id).toHaveLength(i + 1);
      const call = calls[i]!;
      expect(call.out, c.entry.id).not.toBeNull();
      const out = call.out!;
      expect(out.startsWith("/"), out).toBe(true);
      expect(outs, `${c.entry.id}: --out ${out} reused`).not.toContain(out);
      outs.push(out);
      expect(call.out_entries_at_call, `${c.entry.id}: --out not empty at the call`).toEqual([]);
      expect(call.out_files_at_return, `${c.entry.id}: the check wrote nothing to --out`).toBeGreaterThan(0);
      expect(call.transport_is_none, c.entry.id).toBe(true);
      expect(call.argv).toEqual(buildArgv({ kind: "demo", id: c.entry.id, command: c.entry.command, listing: c.entry.listing }, out));
      const after = await py<{ exists: boolean }>(page, `json.dumps({"exists": os.path.lexists(${JSON.stringify(out)})})`);
      expect(after.exists, `${c.entry.id}: ${out} still exists after the result`).toBe(false);
    }
    expect(outs).toHaveLength(6);
    expect(offOrigin).toEqual([]);
  });

  test("with SafeTransport patched to raise on construction, the six demo checks and one pasted check all return results (04:17.6)", async ({ page, baseURL }) => {
    const offOrigin = await openHarness(page, baseURL!);
    const first = await init(page);
    expect(first, JSON.stringify(first)).toMatchObject({ type: "ready" });
    expect(await py<{ patched: boolean }>(page, PY_PATCH_SAFE_TRANSPORT)).toEqual({ patched: true });

    for (const c of demoChecks()) {
      const message = await check(page, c.entry.id, c.listing, c.deactivation);
      expect(message, JSON.stringify(message).slice(0, 400)).toMatchObject({ type: "result", id: c.entry.id });
      const result = message.result as { label: string; score: number };
      expect(result.label, c.entry.id).toBe(c.entry.expected_label);
      expect(result.score, c.entry.id).toBe(c.entry.expected_score);
    }
    const pasted = await check(page, "pasted", pastedListing(), true);
    expect(pasted, JSON.stringify(pasted).slice(0, 400)).toMatchObject({ type: "result", id: "pasted" });
    expect((pasted.result as { label: string }).label).toMatch(/^(GHOST|LIKELY_GHOST|RECORDS_MATCH|UNKNOWN)$/);

    const count = await py<{ constructed: number }>(page, "json.dumps(_harness_safe_transport)");
    expect(count).toEqual({ constructed: 0 });
    expect(offOrigin).toEqual([]);
  });
});
