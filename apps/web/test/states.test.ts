// Example tests of spec 04 task 3.3: the page state machine of src/state/machine.ts as a pure
// reducer (design "Page state machine", "Budgets", "Error handling"). Time comes from an injected
// clock in the events; the system clock is never read. Every sentence is taken from content/
// through scripts/content.mjs; the `states` words are the keys task 3.4 adds in
// content/haunted-directory/states.json (the StateWords type of src/ui/content.ts).
// Validates: 04:8.1, 04:8.2, 04:8.3, 04:8.6, 04:8.7, 04:8.9, 04:8.10, 04:8.11, 04:8.12, 04:8.13.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, test } from "vitest";
import type { CheckResult, FailedStep } from "../src/engine/protocol.ts";
import { readPaste } from "../src/paste/reader.ts";
import {
  ENGINE_LOAD_TIMEOUT_MS,
  initialState,
  reduce,
  visibleStatus,
  type Command,
  type ControlId,
  type PageEvent,
  type StateCopy,
  type Transition,
  type VisibleStatus,
} from "../src/state/machine.ts";
import { fill, type SiteContent, type StateWords } from "../src/ui/content.ts";
// A plain ES module of the build, with no type declarations (tsconfig covers src/ only).
import { loadSiteContent } from "../scripts/content.mjs";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

const demo = readJson<{ listings: { id: string }[] }>(join(repoRoot, "fixtures", "check-demo", "demo-synthetic.json"));
const IDS: readonly string[] = demo.listings.map((l) => l.id);
// A real command line result (task 3.2 fixture). The reducer passes results through; which one
// is used does not matter here.
const RESULT = readJson<CheckResult>(join(fixtures, "pasted-unrecorded-npi-result-synthetic.json"));
const PASTED_TEXT = readFileSync(join(fixtures, "pasted-unrecorded-npi-listing-synthetic.json"), "utf8");

// The injected clock: page load at T0, in ms. Any value works; the reducer reads no other clock.
const T0 = 1_764_000_000_000;
const PREFS = { theme: "dark", view: "simple" } as const;
// Engine payload bytes as the worker reports them (design "Result of the spike").
const TOTAL = 7_383_163;

let site: SiteContent;
beforeAll(async () => {
  site = (await loadSiteContent(repoRoot)) as SiteContent;
});

// The copy for visibleStatus. Called after the reducer in every test, so that a stub fails with
// NotImplemented first. Until task 3.4 the loader returns no `states`, and this fails naming it.
function copy(): StateCopy {
  const states = (site as SiteContent & { states?: StateWords }).states;
  expect(states, "content/haunted-directory/states.json, returned by loadSiteContent as `states` (task 3.4)").toBeDefined();
  return { page: site.page, paste: site.paste, states: states!, labels: site.ui.labels };
}

function start(now = T0): Transition {
  return initialState(IDS, now, PREFS);
}

// Applies the events in order; returns every transition, the last one last.
function run(from: Transition, ...events: PageEvent[]): Transition[] {
  const out: Transition[] = [];
  let t = from;
  for (const e of events) {
    t = reduce(t.state, e);
    out.push(t);
  }
  return out;
}
function last(from: Transition, ...events: PageEvent[]): Transition {
  const all = run(from, ...events);
  return all[all.length - 1] ?? from;
}

function checks(commands: readonly Command[]): Command[] {
  return commands.filter((c) => c.type === "check");
}
function allChecks(ts: readonly Transition[]): Command[] {
  return ts.flatMap((t) => checks(t.commands));
}

function control(v: VisibleStatus, id: ControlId) {
  return v.controls.find((c) => c.id === id);
}

const mb = (bytes: number): string => (bytes / 1_000_000).toFixed(1);
const progress = (words: StateWords, loaded: number, total: number): string =>
  fill(words.loadingProgress, { loaded: mb(loaded), total: mb(total) });

const result = (id: string): PageEvent => ({ type: "result", id, result: RESULT, evidenceLines: [] });
const ready: PageEvent = { type: "ready" };
const checkDirectory: PageEvent = { type: "checkDirectory" };

describe("page states (04:8.1)", () => {
  test("the load timeout is the 60 seconds of design revision 3 (04:8.6)", () => {
    expect(ENGINE_LOAD_TIMEOUT_MS).toBe(60_000);
  });

  test("each page-wide state has its status sentence from content", () => {
    const s0 = start();
    const loading = last(s0, { type: "progress", loadedBytes: 1_200_000, totalBytes: TOTAL });
    const notChecked = last(loading, ready);
    const queued = last(loading, checkDirectory);
    const checking = last(notChecked, checkDirectory);
    const verdicts = last(checking, ...IDS.map(result));
    const failed = last(loading, { type: "failed", step: "loadPackage", file: "pyodide/urllib3-2.2.3-py3-none-any.whl" });
    const w = copy();
    const total = String(IDS.length);
    const cases: [Transition, string, string][] = [
      [loading, "engine_loading", w.states.status.engineLoading],
      [notChecked, "not_checked", w.states.status.notChecked],
      [queued, "checks_queued", fill(w.states.status.checksQueued, { count: total })],
      [checking, "checking", fill(w.page.progress, { n: "0", total })],
      [verdicts, "verdicts", fill(w.page.progress, { n: total, total })],
      [failed, "engine_failed", w.states.status.engineFailed],
    ];
    for (const [t, name, status] of cases) {
      const v = visibleStatus(t.state, w);
      expect(v.name, name).toBe(name);
      expect(v.status, name).toBe(status);
      expect(v.status.trim(), name).not.toBe("");
    }
  });
});

describe("loading (04:8.2, 04:8.3)", () => {
  test('"Loading the checker: {loaded} of {total} MB" follows each progress message', () => {
    const [a, b] = run(
      start(),
      { type: "progress", loadedBytes: 3_700_000, totalBytes: TOTAL },
      { type: "progress", loadedBytes: 5_250_001, totalBytes: TOTAL },
    );
    const w = copy();
    const va = visibleStatus(a!.state, w);
    const vb = visibleStatus(b!.state, w);
    expect(va.name).toBe("engine_loading");
    expect(va.progress).toBe(progress(w.states, 3_700_000, TOTAL));
    expect(va.progress).toBe(fill(w.states.loadingProgress, { loaded: "3.7", total: "7.4" }));
    expect(vb.progress).toBe(fill(w.states.loadingProgress, { loaded: "5.3", total: "7.4" }));
  });

  test('every card says "Not checked yet" while loading and after ready, until it is checked', () => {
    const s0 = start();
    const loading = last(s0, { type: "progress", loadedBytes: 100, totalBytes: TOTAL });
    const readyT = last(loading, ready);
    const w = copy();
    for (const t of [s0, loading, readyT]) {
      const v = visibleStatus(t.state, w);
      expect(Object.keys(v.cards).filter((id) => IDS.includes(id))).toEqual([...IDS]);
      for (const id of IDS) {
        expect(v.cards[id]?.status, id).toBe(w.page.notChecked);
        expect(v.cards[id]?.retry, id).toBeNull();
      }
    }
    expect(visibleStatus(readyT.state, w).progress).toBeNull();
  });
});

describe("no check before the visitor asks (04:8.10, 04:8.11)", () => {
  test("page load starts loading the engine and no check", () => {
    const s0 = start();
    expect(s0.commands).toEqual([{ type: "init" }]);
  });

  test("progress, ready, ticks, theme, view and refused pastes start no check", () => {
    const ts = run(
      start(),
      { type: "progress", loadedBytes: 10, totalBytes: TOTAL },
      { type: "tick", now: T0 + 1_000 },
      ready,
      { type: "tick", now: T0 + 2 * ENGINE_LOAD_TIMEOUT_MS },
      { type: "setTheme", theme: "light" },
      { type: "setView", view: "technical" },
      { type: "checkPasted", outcome: readPaste('{"name": "Riley Synthetic", "npi": "2000000000"}') },
      { type: "checkPasted", outcome: readPaste("{") },
      { type: "pasteCleared" },
    );
    expect(allChecks(ts)).toEqual([]);
    const w = copy();
    expect(visibleStatus(ts[ts.length - 1]!.state, w).name).toBe("not_checked");
  });

  test('"Check the directory", "Check this listing" and a pick each start their check once the engine is ready', () => {
    const readyT = last(start(), ready);
    expect(checks(reduce(readyT.state, checkDirectory).commands)).toEqual([{ type: "check", id: IDS[0], npi: null }]);
    expect(checks(reduce(readyT.state, { type: "checkPasted", outcome: readPaste(PASTED_TEXT) }).commands)).toEqual([
      { type: "check", id: "pasted", npi: null },
    ]);
    expect(checks(reduce(readyT.state, { type: "pick", id: "unknown-two-candidates", npi: "3000000067" }).commands)).toEqual([
      { type: "check", id: "unknown-two-candidates", npi: "3000000067" },
    ]);
  });

  test('"Check the directory" checks the six one at a time in the manifest order, with "Checked {n} of 6 listings"', () => {
    const go = last(start(), ready, checkDirectory);
    expect(checks(go.commands)).toEqual([{ type: "check", id: IDS[0], npi: null }]);
    const ts = run(go, ...IDS.map(result));
    const w = copy();
    const total = String(IDS.length);
    ts.forEach((t, k) => {
      const next = IDS[k + 1];
      expect(checks(t.commands), `after ${IDS[k]}`).toEqual(next === undefined ? [] : [{ type: "check", id: next, npi: null }]);
      const v = visibleStatus(t.state, w);
      expect(v.status).toBe(fill(w.page.progress, { n: String(k + 1), total }));
      expect(v.cards[IDS[k]!]?.status, IDS[k]).toBeNull();
      if (next !== undefined) expect(v.cards[next]?.status, next).toBe(w.page.checking);
    });
    expect(visibleStatus(go.state, w).cards[IDS[0]!]?.status).toBe(w.page.checking);
  });

  test("04:8.14 | the payoff comes with the last verdict, and not while a card is unchecked, checking or in error", () => {
    const w = copy();
    const go = last(start(), ready, checkDirectory);
    const ts = run(go, ...IDS.map(result));
    ts.slice(0, -1).forEach((t, k) => expect(visibleStatus(t.state, w).payoff, `after ${IDS[k]}`).toBeNull());
    const done = visibleStatus(ts[ts.length - 1]!.state, w).payoff;
    expect(done).not.toBeNull();
    expect(done!.total).toBe(IDS.length);
    expect(done!.headline).toBe(fill(w.page.payoff.headline, { count: String(done!.count), total: String(IDS.length) }));
    const failedLast = last(go, ...IDS.slice(0, -1).map(result), { type: "checkError", id: IDS[IDS.length - 1]!, exitCode: 2, errorClass: null });
    expect(visibleStatus(failedLast.state, w).payoff).toBeNull();
  });
});

describe("checks queued while loading (04:8.12, 04:8.13)", () => {
  test('"Check the directory" while loading queues the six, shows "checks queued" with the progress sentence, and starts them on ready', () => {
    const loading = last(start(), { type: "progress", loadedBytes: 2_000_000, totalBytes: TOTAL });
    const queued = reduce(loading.state, checkDirectory);
    expect(checks(queued.commands)).toEqual([]);
    const later = run(queued, { type: "progress", loadedBytes: 4_000_000, totalBytes: TOTAL }, { type: "tick", now: T0 + 30_000 });
    expect(allChecks(later)).toEqual([]);
    const onReady = reduce(later[later.length - 1]!.state, ready);
    expect(checks(onReady.commands)).toEqual([{ type: "check", id: IDS[0], npi: null }]);
    const w = copy();
    const v = visibleStatus(queued.state, w);
    expect(v.name).toBe("checks_queued");
    expect(v.status).toBe(fill(w.states.status.checksQueued, { count: String(IDS.length) }));
    expect(v.progress).toBe(progress(w.states, 2_000_000, TOTAL));
    for (const id of IDS) expect(v.cards[id]?.status, id).toBe(w.page.notChecked);
    expect(control(v, "checkDirectory")?.available).toBe(true);
    expect(visibleStatus(onReady.state, w).name).toBe("checking");
  });

  test("a failure while queued keeps the six unchecked, and the retry runs the queued checks on ready", () => {
    const queued = last(start(), checkDirectory);
    const failed = reduce(queued.state, { type: "failed", step: "sha256Gate", file: "replies/reply-empty-synthetic.json" });
    expect(checks(failed.commands)).toEqual([]);
    const retry = reduce(failed.state, { type: "retryLoad", now: T0 + 90_000 });
    expect(retry.commands).toEqual([{ type: "init" }]);
    const onReady = reduce(retry.state, ready);
    expect(checks(onReady.commands)).toEqual([{ type: "check", id: IDS[0], npi: null }]);
    const w = copy();
    const vf = visibleStatus(failed.state, w);
    expect(vf.name).toBe("engine_failed");
    for (const id of IDS) expect(vf.cards[id]?.status, id).toBe(w.page.notChecked);
    expect(visibleStatus(retry.state, w).name).toBe("checks_queued");
    for (const id of IDS) expect(visibleStatus(retry.state, w).cards[id]?.status, id).toBe(w.page.notChecked);
  });

  test('"Try loading the checker again" with nothing queued goes back to not checked and starts no check on ready', () => {
    const failed = last(start(), { type: "failed", step: "loadPyodide", file: "pyodide/pyodide.asm.wasm" });
    const retry = reduce(failed.state, { type: "retryLoad", now: T0 + 5_000 });
    expect(retry.commands).toEqual([{ type: "init" }]);
    const onReady = reduce(retry.state, ready);
    expect(checks(onReady.commands)).toEqual([]);
    const w = copy();
    expect(visibleStatus(retry.state, w).name).toBe("not_checked");
    expect(visibleStatus(onReady.state, w).name).toBe("not_checked");
  });
});

describe("engine failed (04:8.6)", () => {
  const failures: [FailedStep, string | null][] = [
    ["loadPyodide", "pyodide/pyodide.asm.wasm"],
    ["sha256Gate", "replies/reply-empty-synthetic.json"],
    ["installWheels", null],
  ];
  for (const [step, file] of failures) {
    test(`a failed message at ${step} names the step${file === null ? "" : " and the file"}, says the listings are still the demo listings, and offers the retry`, () => {
      const failed = last(start(), { type: "progress", loadedBytes: 1, totalBytes: TOTAL }, { type: "failed", step, file });
      const w = copy();
      const v = visibleStatus(failed.state, w);
      expect(v.name).toBe("engine_failed");
      expect(v.status).toBe(w.states.status.engineFailed);
      const expected = [fill(w.states.failedStep, { step: w.states.steps[step] })];
      if (file !== null) expected.push(fill(w.states.failedFile, { file }));
      expected.push(w.states.stillDemo);
      expect(v.failure).toEqual(expected);
      expect(v.progress).toBeNull();
      expect(control(v, "retryLoad")).toEqual({ id: "retryLoad", label: w.states.retryLoad, available: true, reason: null });
    });
  }

  test("the load timeout on the injected clock fails the engine at 60 seconds, not before, and again after a retry", () => {
    const s0 = start();
    const before = reduce(s0.state, { type: "tick", now: T0 + ENGINE_LOAD_TIMEOUT_MS - 1 });
    const at = reduce(before.state, { type: "tick", now: T0 + ENGINE_LOAD_TIMEOUT_MS });
    const t1 = T0 + 200_000;
    const retry = reduce(at.state, { type: "retryLoad", now: t1 });
    const beforeAgain = reduce(retry.state, { type: "tick", now: t1 + ENGINE_LOAD_TIMEOUT_MS - 1 });
    const atAgain = reduce(beforeAgain.state, { type: "tick", now: t1 + ENGINE_LOAD_TIMEOUT_MS });
    const w = copy();
    expect(visibleStatus(before.state, w).name).toBe("engine_loading");
    const v = visibleStatus(at.state, w);
    expect(v.name).toBe("engine_failed");
    expect(v.failure).toEqual([fill(w.states.failedStep, { step: w.states.steps.timeout }), w.states.stillDemo]);
    expect(control(v, "retryLoad")?.label).toBe(w.states.retryLoad);
    expect(retry.commands).toEqual([{ type: "init" }]);
    expect(visibleStatus(beforeAgain.state, w).name).not.toBe("engine_failed");
    expect(visibleStatus(atAgain.state, w).name).toBe("engine_failed");
    expect(visibleStatus(atAgain.state, w).failure?.[0]).toBe(fill(w.states.failedStep, { step: w.states.steps.timeout }));
  });

  test("a tick after ready never fails the engine", () => {
    const t = last(start(), { type: "tick", now: T0 + 10_000 }, ready, { type: "tick", now: T0 + 10 * ENGINE_LOAD_TIMEOUT_MS });
    const w = copy();
    expect(visibleStatus(t.state, w).name).toBe("not_checked");
  });
});

describe("a check error (04:8.7)", () => {
  const errors: [number | null, string | null][] = [
    [2, null],
    [null, "KeyError"],
    [1, "ValueError"],
  ];
  for (const [exitCode, errorClass] of errors) {
    test(`exit code ${String(exitCode)}, error class ${String(errorClass)}: the card says the check could not finish and offers "Run this check again"`, () => {
      const go = last(start(), ready, checkDirectory);
      const err = reduce(go.state, { type: "checkError", id: IDS[0]!, exitCode, errorClass });
      // The other listings are still checked in order.
      expect(checks(err.commands)).toEqual([{ type: "check", id: IDS[1], npi: null }]);
      const rerun = reduce(err.state, { type: "retryCheck", id: IDS[0]! });
      expect(checks(rerun.commands)).toEqual([{ type: "check", id: IDS[0], npi: null }]);
      const w = copy();
      const card = visibleStatus(err.state, w).cards[IDS[0]!];
      expect(card?.status).toBe(w.page.checkFailed);
      const detail: string[] = [];
      if (exitCode !== null) detail.push(fill(w.states.checkErrorExitCode, { code: String(exitCode) }));
      if (errorClass !== null) detail.push(fill(w.states.checkErrorClass, { name: errorClass }));
      expect(card?.errorDetail).toEqual(detail);
      expect(card?.retry?.label).toBe(w.states.retryCheck);
      expect(card?.retry?.available).toBe(true);
    });
  }
});

describe("controls that need the engine (04:8.9)", () => {
  test('while loading or failed, "Check this listing" is shown unavailable with its reason; "Check the directory" stays usable while loading', () => {
    const loading = start();
    const failed = last(loading, { type: "failed", step: "loadPackage", file: null });
    const readyT = last(loading, ready);
    // An accepted paste while loading or failed starts nothing.
    const outcome = readPaste(PASTED_TEXT);
    expect(checks(reduce(loading.state, { type: "checkPasted", outcome }).commands)).toEqual([]);
    expect(checks(reduce(failed.state, { type: "checkPasted", outcome }).commands)).toEqual([]);
    const w = copy();
    const vl = visibleStatus(loading.state, w);
    expect(control(vl, "checkPasted")).toEqual({ id: "checkPasted", label: w.paste.check, available: false, reason: w.states.unavailableLoading });
    expect(control(vl, "checkDirectory")).toEqual({ id: "checkDirectory", label: w.page.checkDirectory, available: true, reason: null });
    const vf = visibleStatus(failed.state, w);
    expect(control(vf, "checkPasted")).toEqual({ id: "checkPasted", label: w.paste.check, available: false, reason: w.states.unavailableFailed });
    const vr = visibleStatus(readyT.state, w);
    expect(control(vr, "checkPasted")).toEqual({ id: "checkPasted", label: w.paste.check, available: true, reason: null });
    expect(control(vr, "checkDirectory")?.available).toBe(true);
  });
});
