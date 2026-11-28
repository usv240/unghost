// Entry point of the Haunted Directory page (spec 04, tasks 2.10, 2.11, 3.2 and 3.4).
// The page is driven by the state machine of src/state/machine.ts (task 3.4): every worker
// message, clock tick and visitor action becomes a PageEvent, `reduce` gives the next state and
// the commands to run, this file runs the commands ("init" starts a new engine client, "check"
// asks it for one check) and draws what `visibleStatus` says. After every transition savePrefs
// stores the theme and view choices, and nothing else (04:12.6).
//
// DOM contract (e2e/states.spec.ts, e2e/parity.spec.ts, e2e/paste.spec.ts): the directory
// section carries data-page-state with the page state name; the loading progress sentence is the
// whole text of the one [data-field="engine-progress"] element, which is in the page only while
// the engine loads and is written on every progress message and on every clock tick (at least
// once a second); one card per demo listing, [data-listing-id]; a card whose check failed holds
// [data-field="check-error-detail"] lines and a [data-action="retry-check"] button; the failed
// state holds [data-field="engine-failure"] with a [data-action="retry-load"] button. A control
// that needs the engine is never hidden while it cannot work: it carries aria-disabled="true"
// and aria-describedby naming a visible sentence that says why (04:8.9). Once the demo files are
// read, one [data-action="toggle-view"] button sits in a .page-controls block right after the h1
// (task 3.5). Every verdict card, the demo, pasted and candidate cards alike, ends with the
// [data-report-slot] of src/report/builder.ts, given REPORT below (task 4.2).
//
// The six demo cards are drawn here from the card states. The pasted card and the result of a
// candidate pick are drawn by their components (paste-box.ts, candidates.ts) from the outcome
// this file hands back to them; their checks still pass through the reducer, so the page state
// and the controls follow them.
// Visitor-facing text never lives here: the build defines the copy from content/ (04:7.6,
// 04:7.11). Every value enters the page with textContent or createElement, never as markup.
import { EngineClient, type CheckOutcome } from "./engine/client";
import type { ReplayManifest } from "./engine/recorded-lookup.js";
import type { ReplayHashes } from "./evidence/classify-ref.js";
import type { PasteKey, PastedListing } from "./paste/reader.js";
import { initialState, PASTED_ID, reduce, visibleStatus, type CardState, type CardView, type Command, type PageEvent, type PageState, type StateCopy } from "./state/machine.js";
import { readPrefs, savePrefs, type Theme } from "./state/prefs.js";
import { isAmbiguous, renderCandidateCard } from "./ui/candidates.js";
import type { ReportClipboard } from "./report/builder.js";
import { renderCard, renderPendingCard, type CardReport } from "./ui/card.js";
import type { SiteContent } from "./ui/content.js";
import { renderPasteBox } from "./ui/paste-box.js";
import { applyView, renderViewToggle } from "./ui/technical-view.js";

declare const __SITE_CONTENT__: SiteContent;
const { ui, page, candidates, paste, states, report } = __SITE_CONTENT__;
const COPY: StateCopy = { page, paste, states };

// The report slot of every verdict card (task 4.2): the words of report.json and the browser's
// clipboard, or null where the page has none (an insecure context or an old browser), so the
// slot shows the read-only text area instead (04:10.9).
function clipboard(): ReportClipboard | null {
  const c = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  return c && typeof c.writeText === "function" ? c : null;
}
const REPORT: CardReport = { words: report, env: { clipboard: clipboard() } };
const PASTE_KEYS: readonly PasteKey[] = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"];

// The clock source of the page. Only this file reads time, and only through a Clock; the reducer
// gets time in events (testing.md: inject a clock).
interface Clock {
  now(): number;
  every(ms: number, run: () => void): void;
}
const systemClock: Clock = {
  now: () => Date.now(),
  every: (ms, run) => {
    window.setInterval(run, ms);
  },
};
// How often a tick runs while the engine loads: it checks the load timeout and rewrites the
// progress sentence, which 04:8.2 asks for at least every 2 seconds.
const TICK_MS = 1_000;

interface DemoEntry {
  readonly id: string;
  readonly command: string;
  readonly listing: string;
}
interface DemoListing {
  readonly entry: DemoEntry;
  readonly listing: Record<string, unknown>;
}

const DEMO_PREFIX = "fixtures/check-demo/";

// Own-origin files only, relative to the page.
async function getJson(path: string): Promise<unknown> {
  const response = await fetch(path, { credentials: "same-origin" });
  if (!response.ok) throw new Error(path);
  return response.json();
}

async function loadDemo(): Promise<{ listings: DemoListing[]; replayHashes: ReplayHashes; replayManifest: ReplayManifest }> {
  const manifest = (await getJson("demo/demo-synthetic.json")) as { listings?: unknown };
  if (!Array.isArray(manifest.listings)) throw new Error("demo/demo-synthetic.json");
  const entries = manifest.listings as DemoEntry[];
  const [replayHashes, replayManifest, ...listings] = await Promise.all([
    getJson("replay-hashes.json"),
    getJson("replay/replay-synthetic.json"),
    ...entries.map((e) => {
      if (typeof e.listing !== "string" || !e.listing.startsWith(DEMO_PREFIX)) throw new Error("demo/demo-synthetic.json");
      return getJson(`demo/${e.listing.slice(DEMO_PREFIX.length)}`);
    }),
  ]);
  if (replayManifest === null || typeof replayManifest !== "object") throw new Error("replay/replay-synthetic.json");
  return {
    replayHashes: replayHashes as ReplayHashes,
    replayManifest: replayManifest as ReplayManifest,
    listings: entries.map((entry, i) => ({ entry, listing: listings[i] as Record<string, unknown> })),
  };
}

// The two stored choices. A browser that refuses storage gives none.
function prefsStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function paragraph(text: string, field: string): HTMLParagraphElement {
  const p = document.createElement("p");
  p.setAttribute("data-field", field);
  p.textContent = text;
  return p;
}

// Marks a control that needs the engine as unavailable, with its reason as visible text tied by
// aria-describedby, or makes it usable again (04:8.9).
function setAvailability(control: HTMLElement, reasonEl: HTMLElement, reason: string | null): void {
  if (reason === null) {
    control.removeAttribute("aria-disabled");
    control.removeAttribute("aria-describedby");
    reasonEl.hidden = true;
    reasonEl.textContent = "";
    return;
  }
  control.setAttribute("aria-disabled", "true");
  control.setAttribute("aria-describedby", reasonEl.id);
  if (reasonEl.textContent !== reason) reasonEl.textContent = reason;
  reasonEl.hidden = false;
}

// A check whose result a component draws: the listing to check and where its outcome goes.
interface Owned {
  readonly listing: Readonly<Record<string, unknown>>;
  readonly resolve: (outcome: CheckOutcome) => void;
}

function start(clock: Clock): void {
  const main = document.querySelector("main");
  if (!main) return;

  const section = document.createElement("section");
  section.className = "directory";
  const heading = document.createElement("h2");
  heading.id = "directory-heading";
  heading.textContent = page.cardsHeading;
  section.setAttribute("aria-labelledby", heading.id);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "primary";
  button.setAttribute("data-action", "check-directory");
  button.textContent = page.checkDirectory;

  const status = document.createElement("p");
  status.className = "progress";
  status.setAttribute("role", "status");
  status.setAttribute("data-field", "page-status");

  // Not a live region: it is rewritten every second while loading.
  const progress = document.createElement("p");
  progress.className = "engine-progress";
  progress.setAttribute("data-field", "engine-progress");

  const failure = document.createElement("div");
  failure.className = "engine-failure";
  failure.setAttribute("data-field", "engine-failure");
  failure.setAttribute("role", "alert");
  failure.hidden = true;
  const failureLines = document.createElement("div");
  const retryLoad = document.createElement("button");
  retryLoad.type = "button";
  retryLoad.setAttribute("data-action", "retry-load");
  failure.append(failureLines, retryLoad);

  const cardsList = document.createElement("div");
  cardsList.className = "cards";
  section.append(heading, button, status, failure, cardsList);
  main.append(section);

  let dispatch: ((event: PageEvent) => readonly Command[]) | null = null;
  let directoryAsked = false;
  button.addEventListener("click", () => {
    if (dispatch) dispatch({ type: "checkDirectory" });
    else directoryAsked = true; // the demo files are still being read
  });

  loadDemo().then(
    (demo) => {
      dispatch = setup(demo);
      if (directoryAsked) dispatch({ type: "checkDirectory" });
    },
    () => {
      status.textContent = page.demoFailed;
    },
  );

  function setup({ listings, replayHashes, replayManifest }: Awaited<ReturnType<typeof loadDemo>>): (event: PageEvent) => readonly Command[] {
    const byId = new Map(listings.map((l) => [l.entry.id, l] as const));
    const storage = prefsStorage();
    const stored = readPrefs(storage ?? { getItem: () => null });
    const cardEls = new Map<string, HTMLElement>();
    const rendered = new Map<string, CardState>();
    const owned = new Map<string, Owned>();
    let client: EngineClient | null = null;
    // Each engine load has its own generation; a message of an older load is ignored.
    let generation = 0;

    const place = (id: string, card: HTMLElement): void => {
      const old = cardEls.get(id);
      if (old) old.replaceWith(card);
      else cardsList.append(card);
      cardEls.set(id, card);
    };

    // The paste box (task 3.2): its example is the first demo listing, in the manifest's order,
    // that holds every listing key, else the first.
    const full = listings.find(({ listing }) => PASTE_KEYS.every((k) => Object.prototype.hasOwnProperty.call(listing, k)));
    const pasteEl = renderPasteBox({
      doc: document,
      ui,
      words: paste,
      candidateWords: candidates,
      checkingText: page.checking,
      checkFailedText: page.checkFailed,
      exampleListing: (full ?? listings[0])?.listing ?? {},
      replayHashes,
      replayManifest,
      runCheck: (listing) => ownCheck(PASTED_ID, listing, { type: "checkPasted", outcome: { code: "accepted", listing: listing as PastedListing } }),
      runPick: (listing, npi) => ownCheck(PASTED_ID, listing, { type: "pick", id: PASTED_ID, npi }),
      onRefused: (outcome) => {
        owned.delete(PASTED_ID);
        send({ type: "checkPasted", outcome });
      },
      onCleared: () => {
        owned.delete(PASTED_ID);
        send({ type: "pasteCleared" });
      },
      view: () => state.view,
      report: REPORT,
    }).element;
    const pasteCheck = pasteEl.querySelector<HTMLElement>('[data-action="check-paste"]');
    const pasteReason = paragraph("", "check-paste-reason");
    pasteReason.id = "check-paste-reason";
    pasteReason.hidden = true;
    pasteEl.querySelector(".paste-actions")?.after(pasteReason);
    // While "Check this listing" is unavailable, a click on it does nothing (its reason is shown).
    pasteEl.addEventListener(
      "click",
      (event) => {
        const target = event.target instanceof Element ? event.target.closest('[data-action="check-paste"]') : null;
        if (target !== null && target.getAttribute("aria-disabled") === "true") {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      true,
    );
    main!.append(pasteEl);

    const first = initialState(
      listings.map((l) => l.entry.id),
      clock.now(),
      { theme: stored.theme ?? systemTheme(), view: stored.view },
    );
    let state: PageState = first.state;

    // The Simple and Technical toggle in the page header, right after the h1 (task 3.5). A click
    // goes through the reducer's setView, so savePrefs stores the choice (04:12.6); render keeps
    // aria-pressed and every reason panel in step with state.view.
    const technicalWords = ui.technical;
    const viewToggle = technicalWords
      ? renderViewToggle(state.view, technicalWords, document, (view) => {
          send({ type: "setView", view });
        })
      : null;
    if (viewToggle) {
      const controls = document.createElement("div");
      controls.className = "page-controls";
      controls.append(viewToggle);
      const h1 = main!.querySelector("h1");
      if (h1) h1.after(controls);
      else main!.prepend(controls);
    }

    function renderDemoCard(id: string, card: CardState, view: CardView): HTMLElement {
      const { listing } = byId.get(id)!;
      switch (card.kind) {
        case "unchecked":
          return renderPendingCard(id, listing, ui, view.status ?? page.notChecked, "unchecked", document);
        case "checking":
          return renderPendingCard(id, listing, ui, view.status ?? page.checking, "checking", document);
        case "verdict":
          if (isAmbiguous(card.result)) {
            return renderCandidateCard({
              listingId: id,
              result: card.result,
              listing,
              ui,
              words: candidates,
              checkingText: page.checking,
              checkFailedText: page.checkFailed,
              replayHashes,
              replayManifest,
              doc: document,
              runPick: (npi) => ownCheck(id, listing, { type: "pick", id, npi }),
              view: () => state.view,
              report: REPORT,
            });
          }
          return renderCard(id, card.result, listing, ui, replayHashes, document, state.view, REPORT);
        case "error": {
          // 04:8.7: the sentence, the exit code or error class, and "Run this check again".
          const el = renderPendingCard(id, listing, ui, view.status ?? page.checkFailed, "unchecked", document);
          el.setAttribute("data-card-error", "true");
          for (const line of view.errorDetail) el.append(paragraph(line, "check-error-detail"));
          if (view.retry) {
            const retry = document.createElement("button");
            retry.type = "button";
            retry.setAttribute("data-action", "retry-check");
            retry.textContent = view.retry.label;
            const reason = paragraph("", "retry-check-reason");
            reason.id = `retry-check-reason-${id.replace(/[^A-Za-z0-9_-]/g, "_")}`;
            setAvailability(retry, reason, view.retry.reason);
            retry.addEventListener("click", () => {
              if (retry.getAttribute("aria-disabled") !== "true") send({ type: "retryCheck", id });
            });
            el.append(retry, reason);
          }
          return el;
        }
      }
    }

    function render(previous: PageState | null): void {
      const v = visibleStatus(state, COPY);
      if (section.getAttribute("data-page-state") !== v.name) section.setAttribute("data-page-state", v.name);
      if (status.textContent !== v.status) status.textContent = v.status;

      // Written on every render while loading, so each progress message and each tick rewrites it.
      if (v.progress !== null) {
        progress.textContent = v.progress;
        if (!progress.isConnected) status.after(progress);
      } else if (progress.isConnected) {
        progress.remove();
      }

      if (v.failure !== null) {
        const retryControl = v.controls.find((c) => c.id === "retryLoad");
        if (failure.hidden || failureLines.textContent !== v.failure.join("")) {
          failureLines.replaceChildren(...v.failure.map((line) => paragraph(line, "engine-failure-line")));
        }
        if (retryControl && retryLoad.textContent !== retryControl.label) retryLoad.textContent = retryControl.label;
        retryLoad.hidden = retryControl === undefined;
        failure.hidden = false;
      } else if (!failure.hidden) {
        failure.hidden = true;
        failureLines.replaceChildren();
      }

      const pasteControl = v.controls.find((c) => c.id === "checkPasted");
      if (pasteCheck && pasteControl) setAvailability(pasteCheck, pasteReason, pasteControl.available ? null : pasteControl.reason);

      for (const id of state.order) {
        const card = state.cards[id]!;
        if (rendered.get(id) === card) continue;
        rendered.set(id, card);
        // A pick in progress: the candidate card draws the pick and its result itself.
        if (owned.has(id)) continue;
        place(id, renderDemoCard(id, card, v.cards[id]!));
      }

      // The view: the toggle's pressed state, and every reason panel on the page, the pasted card
      // and the candidate cards included, redrawn in it (task 3.5).
      if (previous === null || previous.view !== state.view) {
        if (viewToggle) {
          const pressed = String(state.view === "technical");
          if (viewToggle.getAttribute("aria-pressed") !== pressed) viewToggle.setAttribute("aria-pressed", pressed);
        }
        applyView(main!, state.view);
      }

      if (previous === null ? stored.theme !== null : previous.theme !== state.theme) {
        document.documentElement.setAttribute("data-theme", state.theme);
      }
    }

    function send(event: PageEvent): readonly Command[] {
      const previous = state;
      const t = reduce(previous, event);
      state = t.state;
      if (storage) savePrefs(previous, state, storage);
      if (previous.engine !== "failed" && state.engine === "failed") {
        // A failed or timed-out load: stop that worker; a retry starts a new one.
        client?.terminate();
        client = null;
        generation += 1;
      }
      render(previous);
      for (const c of t.commands) run(c);
      return t.commands;
    }

    // "init": a new worker and a new load, so "Try loading the checker again" really reloads.
    function startEngine(): void {
      client?.terminate();
      generation += 1;
      const mine = generation;
      const next = new EngineClient({
        onProgress: (m) => {
          if (mine === generation) send({ type: "progress", loadedBytes: m.loadedBytes, totalBytes: m.totalBytes });
        },
      });
      client = next;
      void next.init().then((outcome) => {
        if (mine !== generation) return;
        send(outcome.type === "ready" ? { type: "ready" } : { type: "failed", step: outcome.step, file: outcome.file });
      });
    }

    function run(c: Command): void {
      if (c.type === "init") {
        startEngine();
        return;
      }
      const own = owned.get(c.id);
      const notReady: CheckOutcome = { type: "checkError", id: c.id, exitCode: null, errorClass: "EngineNotReady" };
      let outcome: Promise<CheckOutcome>;
      if (client === null) {
        outcome = Promise.resolve(notReady);
      } else if (c.id === PASTED_ID) {
        if (!own) outcome = Promise.resolve(notReady);
        else outcome = c.npi === null ? client.check(PASTED_ID, own.listing, true) : client.pick(own.listing, c.npi);
      } else {
        const demo = byId.get(c.id);
        if (!demo) outcome = Promise.resolve(notReady);
        else if (c.npi !== null) outcome = client.pick(demo.listing, c.npi);
        else outcome = client.check(c.id, demo.listing, demo.entry.command.includes("--deactivation-file"));
      }
      const failed: CheckOutcome = { type: "checkError", id: c.id, exitCode: null, errorClass: "Error" };
      outcome.then(
        (o) => finish(c.id, own, o),
        () => finish(c.id, own, failed),
      );
    }

    function finish(id: string, own: Owned | undefined, o: CheckOutcome): void {
      // A pasted check replaced by a newer paste or a clear: its component ignores it, and so
      // does the page state.
      if (own && owned.get(id) !== own) {
        own.resolve(o);
        return;
      }
      send(
        o.type === "result"
          ? { type: "result", id, result: o.result, evidenceLines: o.evidenceLines }
          : { type: "checkError", id, exitCode: o.exitCode, errorClass: o.errorClass },
      );
      if (own) {
        owned.delete(id);
        own.resolve(o);
      }
    }

    // A check a component draws: the pasted listing or a candidate pick. If the reducer starts no
    // check for it (the engine is not ready, or the card is already checking), the component gets
    // an EngineNotReady error at once.
    function ownCheck(id: string, listing: Readonly<Record<string, unknown>>, event: PageEvent): Promise<CheckOutcome> {
      return new Promise<CheckOutcome>((resolve) => {
        const before = owned.get(id);
        owned.set(id, { listing, resolve });
        const commands = send(event);
        if (!commands.some((c) => c.type === "check" && c.id === id)) {
          if (before) owned.set(id, before);
          else owned.delete(id);
          resolve({ type: "checkError", id, exitCode: null, errorClass: "EngineNotReady" });
        }
      });
    }

    retryLoad.addEventListener("click", () => {
      send({ type: "retryLoad", now: clock.now() });
    });

    clock.every(TICK_MS, () => {
      if (state.engine === "loading") send({ type: "tick", now: clock.now() });
    });

    render(null);
    for (const c of first.commands) run(c);
    return send;
  }
}

start(systemClock);
