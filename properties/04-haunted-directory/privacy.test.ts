// P4.8: no listing or result reaches storage or the URL (design.md, "Privacy and no storage").
// Generated action sequences (loading, checking the demo listings, results and errors, pasting,
// clearing, picks, retries, theme and view) run through the page state machine of
// src/state/machine.ts, and after every transition the page's only storage writer,
// savePrefs of src/state/prefs.ts, runs with the previous and next state. Every web storage,
// cookie, Cache API, IndexedDB, history and location object is replaced, on globalThis and in
// the call, by an instrumented one that records each write; the property allows exactly the two
// choices of 04:12.6, each written when it changes and only with its allowed values. Time comes
// from an injected clock in the events. The Pyodide file system and the worker are covered by
// apps/web/e2e/privacy.spec.ts, which reads the browser's real storage after the checks.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { CheckResult, FailedStep } from "../../apps/web/src/engine/protocol.ts";
import { readPaste } from "../../apps/web/src/paste/reader.ts";
import { initialState, reduce, type PageEvent, type PageState } from "../../apps/web/src/state/machine.ts";
import { initialTheme, PREF_KEYS, readPrefs, savePrefs, type Theme, type View } from "../../apps/web/src/state/prefs.ts";
import { fcParams, profile } from "./fc-settings.ts";
import { npiString, renderWorldArb, richText } from "./strategies.ts";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const demo = JSON.parse(readFileSync(join(repoRoot, "fixtures", "check-demo", "demo-synthetic.json"), "utf8")) as {
  listings: { id: string }[];
};
const IDS: readonly string[] = demo.listings.map((l) => l.id);
const THEMES: readonly Theme[] = ["light", "dark"];
const VIEWS: readonly View[] = ["simple", "technical"];
const ALLOWED: Readonly<Record<string, readonly string[]>> = { [PREF_KEYS.theme]: THEMES, [PREF_KEYS.view]: VIEWS };
const STEPS: readonly FailedStep[] = ["loadPyodide", "loadPackage", "installWheels", "shims", "replayHashes", "placeReplay", "sha256Gate", "demoManifest"];

// ---------------------------------------------------------------------------------------------
// Instruments. Each records every call that writes or navigates; reads are allowed.

interface Call {
  readonly api: string;
  readonly args: readonly unknown[];
}

class RecordingStorage {
  readonly calls: Call[] = [];
  private readonly data = new Map<string, string>();
  private readonly name: string;
  constructor(name: string, seed: Readonly<Record<string, string>> = {}) {
    this.name = name;
    for (const [k, v] of Object.entries(seed)) this.data.set(k, v);
  }
  get length(): number {
    return this.data.size;
  }
  key(i: number): string | null {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(key: string): string | null {
    return this.data.get(String(key)) ?? null;
  }
  setItem(key: string, value: string): void {
    this.calls.push({ api: `${this.name}.setItem`, args: [key, value] });
    this.data.set(String(key), String(value));
  }
  removeItem(key: string): void {
    this.calls.push({ api: `${this.name}.removeItem`, args: [key] });
    this.data.delete(String(key));
  }
  clear(): void {
    this.calls.push({ api: `${this.name}.clear`, args: [] });
    this.data.clear();
  }
  entries(): Record<string, string> {
    return Object.fromEntries(this.data);
  }
}

interface Instruments {
  readonly local: RecordingStorage;
  readonly session: RecordingStorage;
  readonly other: Call[]; // cookies, Cache API, IndexedDB, history, location
}

const GLOBALS = ["localStorage", "sessionStorage", "document", "caches", "indexedDB", "history", "location"] as const;
const START_URL = "http://127.0.0.1:4173/";

function install(seed: Readonly<Record<string, string>>): Instruments {
  const local = new RecordingStorage("localStorage", seed);
  const session = new RecordingStorage("sessionStorage");
  const other: Call[] = [];
  const rec = (api: string) => (...args: unknown[]): never => {
    other.push({ api, args });
    throw new Error(`${api} is not allowed on this page`);
  };
  const document = {
    get cookie(): string {
      return "";
    },
    set cookie(value: string) {
      other.push({ api: "document.cookie", args: [value] });
    },
  };
  const caches = { open: rec("caches.open"), delete: rec("caches.delete"), has: async () => false, keys: async () => [], match: async () => undefined };
  const indexedDB = { open: rec("indexedDB.open"), deleteDatabase: rec("indexedDB.deleteDatabase"), databases: async () => [] };
  const history = {
    length: 1,
    state: null,
    pushState: rec("history.pushState"),
    replaceState: rec("history.replaceState"),
    back: rec("history.back"),
    forward: rec("history.forward"),
    go: rec("history.go"),
  };
  const location: Record<string, unknown> = { assign: rec("location.assign"), replace: rec("location.replace"), reload: rec("location.reload") };
  const url = new URL(START_URL);
  for (const part of ["href", "search", "hash", "pathname"] as const) {
    Object.defineProperty(location, part, {
      enumerable: true,
      get: () => url[part],
      set: (value: unknown) => {
        other.push({ api: `location.${part}`, args: [value] });
      },
    });
  }
  const values: Record<(typeof GLOBALS)[number], unknown> = { localStorage: local, sessionStorage: session, document, caches, indexedDB, history, location };
  for (const name of GLOBALS) Object.defineProperty(globalThis, name, { value: values[name], configurable: true, writable: true });
  return { local, session, other };
}

const saved = new Map<string, PropertyDescriptor | undefined>();
beforeEach(() => {
  for (const name of GLOBALS) saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
});
afterEach(() => {
  for (const name of GLOBALS) {
    const d = saved.get(name);
    if (d) Object.defineProperty(globalThis, name, d);
    else delete (globalThis as Record<string, unknown>)[name];
  }
});

// ---------------------------------------------------------------------------------------------
// Generators.

type Action =
  | { kind: "progress"; loaded: number }
  | { kind: "ready" }
  | { kind: "failed"; step: FailedStep; file: string | null }
  | { kind: "tick"; dt: number }
  | { kind: "checkDirectory" }
  | { kind: "result"; id: string; pick: number }
  | { kind: "checkError"; id: string; exitCode: number | null; errorClass: string | null }
  | { kind: "paste"; text: string }
  | { kind: "clear" }
  | { kind: "pick"; id: string; npi: string }
  | { kind: "retryLoad"; dt: number }
  | { kind: "retryCheck"; id: string }
  | { kind: "setTheme"; theme: Theme }
  | { kind: "setView"; view: View };

const TOTAL = 16_677_064;
const cardId = fc.constantFrom(...IDS, "pasted");

// A pasted listing as JSON text, its values free text and NPIs, or any text at all.
const pastedText = fc.oneof(
  {
    weight: 3,
    arbitrary: fc
      .record(
        { name: richText, specialty: richText, address: richText, phone: richText, state: fc.constantFrom("OR", "WA", "CA"), npi: npiString, last_updated_on: richText },
        { requiredKeys: ["name", "npi"] },
      )
      .map((l) => JSON.stringify(l)),
  },
  { weight: 1, arbitrary: richText },
);

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.record({ kind: fc.constant("progress" as const), loaded: fc.integer({ min: 0, max: TOTAL }) }),
  fc.constant({ kind: "ready" as const }),
  fc.record({
    kind: fc.constant("failed" as const),
    step: fc.constantFrom(...STEPS),
    file: fc.constantFrom(null, "pyodide/pyodide.asm.wasm", "replies/reply-empty-synthetic.json"),
  }),
  fc.record({ kind: fc.constant("tick" as const), dt: fc.integer({ min: 0, max: 120_000 }) }),
  { weight: 2, arbitrary: fc.constant({ kind: "checkDirectory" as const }) },
  { weight: 4, arbitrary: fc.record({ kind: fc.constant("result" as const), id: cardId, pick: fc.nat() }) },
  fc.record({
    kind: fc.constant("checkError" as const),
    id: cardId,
    exitCode: fc.constantFrom(null, 1, 2),
    errorClass: fc.constantFrom(null, "ValueError", "EngineNotReady"),
  }),
  { weight: 3, arbitrary: fc.record({ kind: fc.constant("paste" as const), text: pastedText }) },
  fc.constant({ kind: "clear" as const }),
  fc.record({ kind: fc.constant("pick" as const), id: cardId, npi: npiString }),
  fc.record({ kind: fc.constant("retryLoad" as const), dt: fc.integer({ min: 0, max: 120_000 }) }),
  fc.record({ kind: fc.constant("retryCheck" as const), id: cardId }),
  { weight: 2, arbitrary: fc.record({ kind: fc.constant("setTheme" as const), theme: fc.constantFrom(...THEMES) }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant("setView" as const), view: fc.constantFrom(...VIEWS) }) },
);

// What was stored before the visit: nothing, a valid choice, or a value the page did not write.
// "another-page-key" stands for a key of another page on the same origin; it must stay as it is.
const seedArb = fc.record(
  {
    [PREF_KEYS.theme]: fc.constantFrom("light", "dark", "purple", ""),
    [PREF_KEYS.view]: fc.constantFrom("simple", "technical", "Technical"),
    "another-page-key": fc.constantFrom("kept"),
  },
  { requiredKeys: [] },
);

const worldArb = fc.record({
  seed: seedArb,
  // Design revision 12 (04:12.10): no system theme. The page is light unless a choice is stored.
  clock: fc.integer({ min: 0, max: 4_102_444_800_000 }), // the injected clock at page load, ms
  results: fc.array(renderWorldArb().map((w) => w.result), { minLength: 1, maxLength: 3 }),
  actions: fc.array(actionArb, { maxLength: 24 }),
});

function toEvent(a: Action, results: readonly CheckResult[], now: () => number): PageEvent {
  switch (a.kind) {
    case "progress":
      return { type: "progress", loadedBytes: a.loaded, totalBytes: TOTAL };
    case "ready":
      return { type: "ready" };
    case "failed":
      return { type: "failed", step: a.step, file: a.file };
    case "tick":
      return { type: "tick", now: now() };
    case "checkDirectory":
      return { type: "checkDirectory" };
    case "result":
      return { type: "result", id: a.id, result: results[a.pick % results.length]!, evidenceLines: [] };
    case "checkError":
      return { type: "checkError", id: a.id, exitCode: a.exitCode, errorClass: a.errorClass };
    case "paste":
      return { type: "checkPasted", outcome: readPaste(a.text) };
    case "clear":
      return { type: "pasteCleared" };
    case "pick":
      return { type: "pick", id: a.id, npi: a.npi };
    case "retryLoad":
      return { type: "retryLoad", now: now() };
    case "retryCheck":
      return { type: "retryCheck", id: a.id };
    case "setTheme":
      return { type: "setTheme", theme: a.theme };
    case "setView":
      return { type: "setView", view: a.view };
  }
}

// ---------------------------------------------------------------------------------------------
// The property.

describe("P4.8", () => {
  test(`P4.8 | Validates: 04:12.3, 04:12.5, 04:12.6, 04:12.10, 04:15.6 | No listing or result reaches storage or the URL (${profile} profile, ${fcParams.numRuns} runs)`, () => {
    fc.assert(
      fc.property(worldArb, ({ seed, clock, results, actions }) => {
        const seedCopy: Record<string, string> = { ...seed };
        const env = install(seedCopy);

        const stored = readPrefs(env.local);
        // The model of the two choices, independent of the page: what a valid stored value or
        // light says first, then each choice the visitor makes.
        const seededTheme = seed[PREF_KEYS.theme];
        const seededView = seed[PREF_KEYS.view];
        let theme: Theme = seededTheme === "light" || seededTheme === "dark" ? seededTheme : "light";
        let view: View = seededView === "simple" || seededView === "technical" ? seededView : "simple";
        let themeChanges = 0;
        let viewChanges = 0;

        let now = clock;
        let state: PageState = initialState(IDS, now, { theme: initialTheme(stored), view: stored.view }).state;
        expect(state.theme, "the initial theme is the stored choice, or light").toBe(theme);
        for (const a of actions) {
          if (a.kind === "tick" || a.kind === "retryLoad") now += a.dt;
          const next = reduce(state, toEvent(a, results, () => now)).state;
          savePrefs(state, next, env.local);
          if (a.kind === "setTheme" && a.theme !== theme) {
            theme = a.theme;
            themeChanges += 1;
          }
          if (a.kind === "setView" && a.view !== view) {
            view = a.view;
            viewChanges += 1;
          }
          state = next;
        }

        // localStorage: only setItem, only the two keys, only their allowed values.
        for (const call of env.local.calls) {
          expect(call.api).toBe("localStorage.setItem");
          const [key, value] = call.args as [string, string];
          expect(Object.keys(ALLOWED)).toContain(key);
          expect(ALLOWED[key]).toContain(value);
        }
        // Each choice is written exactly when it changes, and the stored value is the last one.
        const writes = (key: string) => env.local.calls.filter((c) => c.args[0] === key).length;
        expect(writes(PREF_KEYS.theme)).toBe(themeChanges);
        expect(writes(PREF_KEYS.view)).toBe(viewChanges);
        const after = env.local.entries();
        expect(after[PREF_KEYS.theme]).toBe(themeChanges > 0 ? theme : seed[PREF_KEYS.theme]);
        expect(after[PREF_KEYS.view]).toBe(viewChanges > 0 ? view : seed[PREF_KEYS.view]);
        expect(after["another-page-key"]).toBe(seed["another-page-key"]);
        // No other key appears: the stored keys are the seeded ones plus the choices written.
        const expectedKeys = new Set(Object.keys(seedCopy));
        for (const key of Object.keys(ALLOWED)) if (writes(key) > 0) expectedKeys.add(key);
        expect(Object.keys(after).sort()).toEqual([...expectedKeys].sort());

        // Nothing else is written, and the URL and history never change.
        expect(env.session.calls).toEqual([]);
        expect(env.other).toEqual([]);
      }),
      fcParams,
    );
  });
});
