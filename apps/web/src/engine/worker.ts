// The check engine worker (spec 04, design "How unghost.check loads in Pyodide" and the worker
// message protocol in "Data models"). Built by scripts/build.mjs into dist/worker.js as a classic
// worker script: it loads pyodide/pyodide.js with importScripts and calls the global loadPyodide.
// Everything it loads comes from its own origin; it posts codes and data, never sentences.
// Validates: 04:1.1, 04:1.2, 04:1.3, 04:1.4, 04:1.5, 04:1.6, 04:1.9, 04:1.10, 04:1.11, 04:17.5, 04:17.6.
import { MEMFS, buildArgv, listingPath, type ArgvEntry, type DemoEntry } from "./argv";
import { liveRun } from "./live";
import type { CheckResult, FailedStep, FromWorker, ToWorker } from "./protocol";

// Written by scripts/build.mjs from engine-lock.json and the built unghost wheel.
declare const __ENGINE_PAYLOAD__: {
  packages: string[];
  wheels: string[];
  bytes: { runtime: number; packages: number; wheels: number; replay: number };
};

interface PyProxy {
  (...args: unknown[]): unknown;
  destroy(): void;
}
interface Pyodide {
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, data: Uint8Array | string): void;
  };
  loadPackage(names: string[], options?: { messageCallback?: (m: string) => void; errorCallback?: (m: string) => void }): Promise<unknown>;
  pyimport(name: string): { install: { callKwargs(urls: string[], kwargs: Record<string, unknown>): Promise<unknown> }; destroy(): void };
  runPython(code: string): unknown;
  globals: { get(name: string): PyProxy };
  toPy(value: unknown): PyProxy;
}
interface WorkerScope {
  location: { href: string };
  // Task 8.4: wrapped while Pyodide loads, to name a runtime file that fails.
  fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  importScripts(...urls: string[]): void;
  loadPyodide(options: { indexURL: string; stdout?: (s: string) => void; stderr?: (s: string) => void }): Promise<Pyodide>;
  postMessage(message: FromWorker): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
}

const scope = self as unknown as WorkerScope;
const PAYLOAD = __ENGINE_PAYLOAD__;
const TOTAL_BYTES = PAYLOAD.bytes.runtime + PAYLOAD.bytes.packages + PAYLOAD.bytes.wheels + PAYLOAD.bytes.replay;
const MANIFEST = "replay-synthetic.json";

// Python helpers, defined once in the instance before ready.
// The os.link shim of design "Import and file-system shims": Pyodide's os has no link, which
// LocalBlobStore.put_if_absent needs; the shim refuses an existing target and otherwise renames
// the temporary file into place. The gate hashes every replay set file as placed in MEMFS.
// The check runs unghost.cli.main.main with stdout and stderr captured, reads the exit code,
// catches anything escaping main, reads the evidence lines, then removes --out and the listing.
// Task 10.3: the last line imports unghost.cli.main while the engine loads, so the first check
// carries no import time and meets the per-check budget of 04:16.6 like every later check; the
// import of a missing module fails the "shims" step before ready.
const PY_ENGINE = `
import errno, hashlib, io, json, os, re, shutil, sys

def _unghost_engine_link(src, dst, *args, **kwargs):
    if os.path.lexists(dst):
        raise FileExistsError(errno.EEXIST, os.strerror(errno.EEXIST), str(dst))
    os.replace(src, dst)

os.link = _unghost_engine_link

def _unghost_engine_sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 16), b""):
            h.update(block)
    return h.hexdigest()

def _unghost_engine_gate(replay_dir, expected_json):
    expected = json.loads(expected_json)
    def bad(name):
        path = os.path.join(replay_dir, name)
        if not os.path.isfile(path):
            return True
        return _unghost_engine_sha256(path) != expected.get(name)
    manifest_name = "${MANIFEST}"
    if manifest_name not in expected or bad(manifest_name):
        return manifest_name
    try:
        with open(os.path.join(replay_dir, manifest_name), "rb") as f:
            manifest = json.loads(f.read().decode("utf-8"))
        recorded = {manifest["classes"]["file"]: manifest["classes"]["sha256"]}
        for r in manifest["requests"]:
            recorded[r["reply"]] = r["sha256"]
    except (ValueError, KeyError, TypeError):
        return manifest_name
    for name in sorted(set(expected) | set(recorded)):
        if name not in expected or bad(name):
            return name
        if name in recorded and _unghost_engine_sha256(os.path.join(replay_dir, name)) != recorded[name]:
            return name
    return None

def _unghost_engine_check(argv, out, listing, replies_json=None):
    from unghost.cli.main import main
    stdout, stderr = io.StringIO(), io.StringIO()
    saved = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = stdout, stderr
    code, error_class = None, None
    try:
        if replies_json is None:
            code = main(list(argv))
        else:
            from unghost.check.replay import ReplayTransport
            replies = {url: reply.encode("utf-8") for url, reply in json.loads(replies_json)}
            code = main(list(argv), transport=ReplayTransport(replies))
    except BaseException as exc:
        error_class = type(exc).__name__
    finally:
        sys.stdout, sys.stderr = saved
    if code is not None and not isinstance(code, int):
        error_class, code = type(code).__name__, None
    if error_class is None and code == 1:
        m = re.search(r"the check failed: ([A-Za-z_][A-Za-z0-9_.]*):", stderr.getvalue())
        if m:
            error_class = m.group(1)
    evidence = []
    chain = os.path.join(out, "evidence", "chain")
    if error_class is None and os.path.isdir(chain):
        for name in sorted(os.listdir(chain)):
            with open(os.path.join(chain, name), "rb") as f:
                evidence.append(f.read().decode("utf-8"))
    shutil.rmtree(out, ignore_errors=True)
    if os.path.lexists(listing):
        os.remove(listing)
    return json.dumps({"code": code, "errorClass": error_class, "stdout": stdout.getvalue(), "evidence": evidence})

import unghost.cli.main
`;

class EngineFailure extends Error {
  constructor(readonly step: FailedStep, readonly file: string | null) {
    super(step);
  }
}

function siteUrl(path: string): string {
  return new URL(path, scope.location.href).href;
}

async function fetchBytes(path: string, step: FailedStep): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await fetch(siteUrl(path), { credentials: "same-origin" });
  } catch {
    throw new EngineFailure(step, path);
  }
  if (!response.ok) throw new EngineFailure(step, path);
  return new Uint8Array(await response.arrayBuffer());
}

function dirname(path: string): string {
  return path.slice(0, path.lastIndexOf("/")) || "/";
}

function isSafeName(name: string): boolean {
  return name.length > 0 && !name.startsWith("/") && !name.includes("\\") && name.split("/").every((p) => p !== "" && p !== "." && p !== "..");
}

interface Engine {
  pyodide: Pyodide;
  demo: Map<string, DemoEntry>;
}

let loaded = 0;
function progress(bytes: number): void {
  loaded = Math.min(TOTAL_BYTES, loaded + bytes);
  scope.postMessage({ type: "progress", loadedBytes: loaded, totalBytes: TOTAL_BYTES });
}

async function step<T>(name: FailedStep, run: () => Promise<T> | T): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof EngineFailure) throw error;
    throw new EngineFailure(name, null);
  }
}

// Task 8.4 (04:8.6): Pyodide 0.27.8 only logs a warning when its WebAssembly runtime cannot be
// fetched, and its load never settles. While a step loads Pyodide files, the worker watches its own
// fetches of files under pyodide/: the first one that fails (a network error or a status that is not
// OK) fails the step at once, naming the file, instead of waiting for the page's engine timeout.
async function watchingPyodideFetches<T>(name: FailedStep, run: () => Promise<T>): Promise<T> {
  const base = siteUrl("pyodide/");
  const nativeFetch = scope.fetch.bind(scope);
  let fail: (error: EngineFailure) => void = () => {};
  const failed = new Promise<never>((_, reject) => { fail = reject; });
  failed.catch(() => {}); // a failure after the step settled is not an unhandled rejection
  const fileOf = (input: RequestInfo | URL): string | null => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, base);
    return url.href.startsWith(base) ? decodeURIComponent(url.pathname.split("/").pop() ?? "") : null;
  };
  scope.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const file = fileOf(input);
    try {
      const response = await nativeFetch(input, init);
      if (!response.ok && file) fail(new EngineFailure(name, file));
      return response;
    } catch (error) {
      if (file) fail(new EngineFailure(name, file));
      throw error;
    }
  };
  try {
    return await Promise.race([run(), failed]);
  } finally {
    scope.fetch = nativeFetch;
  }
}

async function start(): Promise<Engine> {
  scope.postMessage({ type: "progress", loadedBytes: 0, totalBytes: TOTAL_BYTES });
  const pyodide = await step("loadPyodide", () => watchingPyodideFetches("loadPyodide", async () => {
    try {
      scope.importScripts(siteUrl("pyodide/pyodide.js"));
    } catch {
      throw new EngineFailure("loadPyodide", "pyodide.js");
    }
    const quiet = () => {};
    return scope.loadPyodide({ indexURL: siteUrl("pyodide/"), stdout: quiet, stderr: quiet });
  }));
  progress(PAYLOAD.bytes.runtime);

  await step("loadPackage", () => watchingPyodideFetches("loadPackage", async () => {
    let failed = false;
    await pyodide.loadPackage(PAYLOAD.packages, { messageCallback: () => {}, errorCallback: () => { failed = true; } });
    if (failed) throw new Error("loadPackage");
  }));
  progress(PAYLOAD.bytes.packages);

  await step("installWheels", async () => {
    const micropip = pyodide.pyimport("micropip");
    try {
      await micropip.install.callKwargs(PAYLOAD.wheels.map((w) => siteUrl(`wheels/${w}`)), { deps: false });
    } finally {
      micropip.destroy();
    }
  });
  progress(PAYLOAD.bytes.wheels);

  await step("shims", () => {
    pyodide.runPython(PY_ENGINE);
  });

  const hashes = await step("replayHashes", async () => {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(await fetchBytes("replay-hashes.json", "replayHashes")));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new EngineFailure("replayHashes", "replay-hashes.json");
    const map = parsed as Record<string, unknown>;
    for (const [name, value] of Object.entries(map)) {
      if (!isSafeName(name) || typeof value !== "string" || !/^[0-9a-f]{64}$/.test(value)) {
        throw new EngineFailure("replayHashes", "replay-hashes.json");
      }
    }
    return map as Record<string, string>;
  });

  await step("placeReplay", async () => {
    for (const name of Object.keys(hashes).sort()) {
      const bytes = await fetchBytes(`replay/${name}`, "placeReplay");
      const target = `${MEMFS.replayDir}/${name}`;
      try {
        pyodide.FS.mkdirTree(dirname(target));
        pyodide.FS.writeFile(target, bytes);
      } catch {
        throw new EngineFailure("placeReplay", name);
      }
      progress(bytes.byteLength);
    }
  });

  // 04:1.6: every replay set file in MEMFS against replay-hashes.json and the manifest values.
  await step("sha256Gate", () => {
    const gate = pyodide.globals.get("_unghost_engine_gate");
    try {
      const bad = gate(MEMFS.replayDir, JSON.stringify(hashes));
      if (typeof bad === "string") throw new EngineFailure("sha256Gate", bad);
    } finally {
      gate.destroy();
    }
  });

  const demo = await step("demoManifest", async () => {
    const parsed = JSON.parse(new TextDecoder().decode(await fetchBytes("demo/demo-synthetic.json", "demoManifest"))) as { listings?: unknown };
    if (!Array.isArray(parsed.listings)) throw new EngineFailure("demoManifest", "demo/demo-synthetic.json");
    const entries = new Map<string, DemoEntry>();
    for (const l of parsed.listings as Record<string, unknown>[]) {
      const { id, command, listing } = l;
      if (typeof id !== "string" || typeof command !== "string" || typeof listing !== "string" || id === "pasted") {
        throw new EngineFailure("demoManifest", "demo/demo-synthetic.json");
      }
      entries.set(id, { id, command, listing });
    }
    return entries;
  });

  pyodide.FS.mkdirTree(MEMFS.listingDir);
  pyodide.FS.mkdirTree(MEMFS.outRoot);
  loaded = TOTAL_BYTES;
  scope.postMessage({ type: "progress", loadedBytes: loaded, totalBytes: TOTAL_BYTES });
  return { pyodide, demo };
}

let engine: Promise<Engine> | null = null;
let outcome: FromWorker | null = null;

function init(): void {
  if (engine) {
    if (outcome) scope.postMessage(outcome);
    return;
  }
  engine = start();
  engine.then(
    () => {
      outcome = { type: "ready" };
      scope.postMessage(outcome);
    },
    (error: unknown) => {
      outcome = error instanceof EngineFailure
        ? { type: "failed", step: error.step, file: error.file }
        : { type: "failed", step: "loadPyodide", file: null };
      scope.postMessage(outcome);
    },
  );
}

let checkCount = 0;

async function runCheck(id: string, listing: unknown, deactivation: boolean): Promise<FromWorker> {
  const checkError = (exitCode: number | null, errorClass: string | null): FromWorker => ({ type: "checkError", id, exitCode, errorClass });
  let ready: Engine;
  try {
    if (!engine) return checkError(null, "EngineNotReady");
    ready = await engine;
  } catch {
    return checkError(null, "EngineNotReady");
  }
  let entry: ArgvEntry;
  if (id === "pasted") {
    entry = { kind: "pasted" };
  } else {
    const demoEntry = ready.demo.get(id);
    if (!demoEntry) return checkError(null, "UnknownListingId");
    entry = { kind: "demo", ...demoEntry };
  }
  const argvUsesDeactivation = entry.kind === "pasted" || entry.command.includes("--deactivation-file");
  if (deactivation !== argvUsesDeactivation) return checkError(null, "DeactivationMismatch");

  checkCount += 1;
  const out = `${MEMFS.outRoot}/check-${checkCount}`;
  const listingFile = listingPath(entry);
  const argv = buildArgv(entry, out);
  const { pyodide } = ready;
  let raw: string;
  const run = pyodide.globals.get("_unghost_engine_check");
  const pyArgv = pyodide.toPy(argv);
  try {
    pyodide.FS.mkdirTree(out);
    pyodide.FS.writeFile(listingFile, JSON.stringify(listing) ?? "null");
    raw = String(run(pyArgv, out, listingFile));
  } catch (error) {
    return checkError(null, error instanceof Error ? error.name : "Error");
  } finally {
    pyArgv.destroy();
    run.destroy();
  }
  const parsed = JSON.parse(raw) as { code: number | null; errorClass: string | null; stdout: string; evidence: string[] };
  if (parsed.errorClass !== null || parsed.code !== 0) return checkError(parsed.code, parsed.errorClass);
  let result: CheckResult;
  try {
    result = JSON.parse(parsed.stdout.trim()) as CheckResult;
  } catch {
    return checkError(0, "ResultNotJson");
  }
  if (!result || typeof result !== "object" || Array.isArray(result)) return checkError(0, "ResultNotJson");
  return { type: "result", id, result, evidenceLines: parsed.evidence };
}

// Spec 08 (08:6.7): a live check from the reply the NPI forwarder returned. main runs with no
// --replay, so it is a live run, and its transport answers only the lookup URL of this NPI with
// the reply's exact text (P8.13).
async function runLiveCheck(npi: string, reply: string, listing: Readonly<Record<string, string>>): Promise<FromWorker> {
  const id = "live";
  const checkError = (exitCode: number | null, errorClass: string | null): FromWorker => ({ type: "checkError", id, exitCode, errorClass });
  let ready: Engine;
  try {
    if (!engine) return checkError(null, "EngineNotReady");
    ready = await engine;
  } catch {
    return checkError(null, "EngineNotReady");
  }
  checkCount += 1;
  const out = `${MEMFS.outRoot}/live-${checkCount}`;
  const listingFile = `${MEMFS.listingDir}/live-listing.json`;
  const plan = liveRun(npi, reply, listing, out, listingFile);
  const { pyodide } = ready;
  const run = pyodide.globals.get("_unghost_engine_check");
  const pyArgv = pyodide.toPy(plan.argv);
  let raw: string;
  try {
    pyodide.FS.mkdirTree(out);
    pyodide.FS.writeFile(listingFile, JSON.stringify(plan.listing));
    raw = String(run(pyArgv, out, listingFile, JSON.stringify(plan.replies)));
  } catch (error) {
    return checkError(null, error instanceof Error ? error.name : "Error");
  } finally {
    pyArgv.destroy();
    run.destroy();
  }
  const parsed = JSON.parse(raw) as { code: number | null; errorClass: string | null; stdout: string; evidence: string[] };
  if (parsed.errorClass !== null || parsed.code !== 0) return checkError(parsed.code, parsed.errorClass);
  try {
    const result = JSON.parse(parsed.stdout.trim()) as CheckResult;
    if (!result || typeof result !== "object" || Array.isArray(result)) return checkError(0, "ResultNotJson");
    return { type: "result", id, result, evidenceLines: parsed.evidence };
  } catch {
    return checkError(0, "ResultNotJson");
  }
}

// One check at a time, in the order the messages arrive.
let queue: Promise<void> = Promise.resolve();

function isToWorker(data: unknown): data is ToWorker {
  if (!data || typeof data !== "object") return false;
  const m = data as Record<string, unknown>;
  if (m.type === "init") return true;
  if (m.type === "checkLive") {
    const l = m.listing;
    return m.id === "live" && typeof m.npi === "string" && typeof m.reply === "string" && !!l && typeof l === "object" && !Array.isArray(l)
      && Object.values(l as Record<string, unknown>).every((v) => typeof v === "string");
  }
  return m.type === "check" && typeof m.id === "string" && typeof m.deactivation === "boolean";
}

scope.addEventListener("message", (event) => {
  const data = event.data;
  if (!isToWorker(data)) return;
  if (data.type === "init") {
    init();
    return;
  }
  queue = queue.then(async () => {
    if (data.type === "checkLive") scope.postMessage(await runLiveCheck(data.npi, data.reply, data.listing));
    else scope.postMessage(await runCheck(data.id, data.listing, data.deactivation));
  });
});
