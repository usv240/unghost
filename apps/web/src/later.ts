// The later part of the Haunted Directory page (spec 04 task 16.12, decision 0004, 04:16.11):
// everything below the first screen. main.ts imports this module after the first screen has
// painted and calls `start`; before task 16.12 this was the page's entry point (tasks 2.10, 2.11,
// 3.2 and 3.4).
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
// read, one [data-action="toggle-view"] button sits in a .page-controls block at the start of main,
// before the first screen (task 3.5; moved there in task 5.4 so the first screen keeps one action). Every verdict card, the demo, pasted and candidate cards alike, ends with the
// [data-report-slot] of src/report/builder.ts, given REPORT below (task 4.2).
//
// The six demo cards are drawn here from the card states. The pasted card and the result of a
// candidate pick are drawn by their components (paste-box.ts, candidates.ts) from the outcome
// this file hands back to them; their checks still pass through the reducer, so the page state
// and the controls follow them.
// Visitor-facing text never lives here: the build defines the copy from content/ (04:7.6,
// 04:7.11). Every value enters the page with textContent or createElement, never as markup.
import { EngineClient, type CheckOutcome } from "./engine/client";
import type { CheckResult } from "./engine/protocol.js";
import { recordGap } from "./engine/record-gap.js";
import { isRecordedLookup, type ReplayManifest } from "./engine/recorded-lookup.js";
import type { ReplayHashes } from "./evidence/classify-ref.js";
import type { PasteKey, PastedListing } from "./paste/reader.js";
import { initialState, mb, PASTED_ID, reduce, visibleStatus, type CardState, type CardView, type Command, type PageEvent, type PageState, type StateCopy, type VisibleStatus } from "./state/machine.js";
import { initialTheme, readPrefs, savePrefs, type Theme } from "./state/prefs.js";
import { isAmbiguous, renderCandidateCard } from "./ui/candidates.js";
import type { ReportClipboard } from "./report/builder.js";
import { cardState, renderCard, renderPendingCard, type CardReport } from "./ui/card.js";
import { fill, type SiteContent } from "./ui/content.js";
import { uiDate } from "./ui/reason-panel.js";
import { todayIso } from "./ui/date.js";
import { letterOffered, renderLetterBox } from "./letter/letter.js";
import { announcement, renderLiveRegion } from "./ui/announce.js";
import { renderBuildPanel, type BuildEvidence } from "./ui/build-panel.js";
import { createFadeQueue } from "./ui/fade.js";
import { payoffAnnouncement } from "./ui/payoff.js";
import { guideFor, renderGuide, type GuideSituation } from "./ui/guide.js";
import { placeDots } from "./ui/dot-places.js";
import { renderDemoNote } from "./ui/demo-note.js";
import { renderLegend } from "./ui/legend.js";
import { renderRealListing } from "./ui/real-listing.js";
import { renderNpiBox } from "./live/npi-box.js";
import { renderClose } from "./ui/close.js";
import { fillLater, placeLater } from "./ui/later-sections.js";
import type { Handoff } from "./handoff.js";
import { refusalText, renderPasteBox } from "./ui/paste-box.js";
import { applyView, renderViewToggle } from "./ui/technical-view.js";

declare const __SITE_CONTENT__: SiteContent;
const { ui, page, candidates, paste, states, report, guide, buildPanel, dots, realListing, realNpi, letter: letterContent } = __SITE_CONTENT__;
const COPY: StateCopy = { page, paste, states, labels: ui.labels };

// The next step of 04:7.5 for an UNKNOWN result, joined after the no-report sentence of every
// UNKNOWN card (04:10.12): the candidates line for an ambiguous result, else the unrecorded one.
function unknownNext(result: CheckResult): string {
  if (!isAmbiguous(result)) return guide.unknownUnrecorded.next;
  const lines = guideFor({ state: "unknownCandidates" }, guide);
  return lines.plain[lines.next]!;
}

// The report slot of every verdict card (task 4.2): the words of report.json and the browser's
// clipboard, or null where the page has none (an insecure context or an old browser), so the
// slot shows the read-only text area instead (04:10.9).
function clipboard(): ReportClipboard | null {
  const c = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  return c && typeof c.writeText === "function" ? c : null;
}
const REPORT: CardReport = { words: report, env: { clipboard: clipboard() }, unknownNext };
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

// later.html, the static later sections (04:16.11), read as data: DOMParser runs no script.
async function getLaterSections(): Promise<Document> {
  const response = await fetch("later.html", { credentials: "same-origin" });
  if (!response.ok) throw new Error("later.html");
  return new DOMParser().parseFromString(await response.text(), "text/html");
}

// The two stored choices. A browser that refuses storage gives none.
function prefsStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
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

export async function start(handoff: Handoff, styled: Promise<void>): Promise<void> {
  const clock = systemClock;
  const main = document.querySelector("main");
  if (!main) return;

  // Task 16.12: index.html holds the directory section and its heading (04:16.11).
  const section = main.querySelector<HTMLElement>("section.directory") ?? document.createElement("section");
  section.className = "directory";
  const heading = section.querySelector<HTMLElement>("#directory-heading") ?? document.createElement("h2");
  heading.id = "directory-heading";
  heading.textContent = page.cardsHeading;
  section.setAttribute("aria-labelledby", heading.id);

  // Nothing is drawn before later.css has loaded, so no later section shows unstyled.
  await styled;
  // The static later sections, in their placeholders' places. A file that cannot be read leaves
  // the headings index.html holds.
  try {
    fillLater(document, await getLaterSections());
  } catch {
    // The headings stay; the page works without the static sections.
  }

  // Task 5.4: the first screen is in index.html as built, and so is the one "Check the directory"
  // control, on the first screen (04:9.6).
  const firstScreen = main.querySelector('[data-section="first-screen"]');
  const existing = main.querySelector<HTMLButtonElement>('[data-action="check-directory"]');
  const button = existing ?? document.createElement("button");
  if (existing === null) {
    button.type = "button";
    button.className = "primary";
    button.setAttribute("data-action", "check-directory");
    button.textContent = page.checkDirectory;
  }
  // Task 15.3 (requirement 21): main.ts binds every Info_Button on the document; placeDots puts the
  // run-time ones in their places now and after every change under main (it skips a place that
  // holds its button already).
  placeDots(main, document, dots);
  new MutationObserver(() => placeDots(main, document, dots)).observe(main, { childList: true, subtree: true });
  const status = document.createElement("p");
  status.className = "progress";
  status.setAttribute("role", "status");
  status.setAttribute("data-field", "page-status");

  // Task 13.1 (04:8.14): the payoff line once every demo check has finished, in place of the
  // status sentence, which is hidden meanwhile. Not a live region: the one live region of 04:14.3
  // announces it once (04:14.11), so it is never read twice.
  const payoffEl = document.createElement("div");
  payoffEl.className = "payoff";
  payoffEl.setAttribute("data-field", "payoff");
  payoffEl.hidden = true;
  const payoffHeadline = document.createElement("p");
  payoffHeadline.className = "payoff-headline";
  payoffHeadline.setAttribute("data-field", "payoff-headline");
  // Task 15.3: the headline's words in their own span, so its Info_Button stays when they change.
  const payoffText = document.createElement("span");
  payoffHeadline.append(payoffText);
  const payoffSplit = document.createElement("p");
  payoffSplit.className = "payoff-split";
  payoffSplit.setAttribute("data-field", "payoff-split");
  payoffEl.append(payoffHeadline, payoffSplit);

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

  // The one Ghost_Guide of the page (task 5.2), filled once the demo files are read.
  const guideSlot = document.createElement("div");
  guideSlot.className = "guide-slot";

  const cardsList = document.createElement("div");
  cardsList.className = "cards";
  section.append(heading);
  if (existing === null) section.append(button);
  // Task 16.6 (04:8.15): the demo note right under the heading, then (task 16.5, 04:4.18) the
  // legend of the four labels and the score's range.
  if (page.demoNote && page.syntheticBadge) section.append(renderDemoNote(page.demoNote, page.syntheticBadge, document));
  if (page.legend) section.append(renderLegend(page.legend, ui.labels, document));
  section.append(status, payoffEl, failure, guideSlot, cardsList);
  if (!section.isConnected) {
    if (firstScreen) firstScreen.after(section);
    else main.append(section);
  }

  // 04:9.6: the action moves focus and the view to the cards, whose heading takes the focus.
  // main.ts does the move on every press; from here on a press checks the directory.
  heading.tabIndex = -1;
  let dispatch: ((event: PageEvent) => readonly Command[]) | null = null;
  let directoryAsked = handoff.asked;
  handoff.check = () => {
    if (dispatch) dispatch({ type: "checkDirectory" });
    else directoryAsked = true; // the demo files are still being read
  };
  if (existing === null) {
    button.addEventListener("click", () => {
      handoff.check?.();
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start" });
    });
  }

  // 04:16.4 (task 10.3): the demo files include the replay manifest, part of the engine payload,
  // so they are read only after the first screen has painted, which it has once this part runs.
  const afterFirstPaint = Promise.resolve();
  // Task 8.3 (04:19.1, 04:19.8): "How this was built", in its placeholder after the stitched strip,
  // from the static build-evidence.json and the repositoryUrl of build-info.json, both written at
  // build time. A file that cannot be read leaves the panel out; nothing is computed here.
  // Task 16.1 (requirement 24): "Check a real listing", in its placeholder, with the repository URL
  // of build-info.json as the Build_Panel gets it (04:19.13, 04:19.16).
  const buildInfo = afterFirstPaint.then(() => getJson("build-info.json"));
  const repositoryOf = (info: unknown): string | null =>
    typeof (info as { repositoryUrl?: unknown }).repositoryUrl === "string" ? (info as { repositoryUrl: string }).repositoryUrl : null;
  // Spec 08 (08:6.5): the NPI forwarder URL of build-info.json; with none, no "Check a real NPI" box.
  const forwarderOf = (info: unknown): string | null =>
    typeof (info as { npiForwarderUrl?: unknown }).npiForwarderUrl === "string" ? (info as { npiForwarderUrl: string }).npiForwarderUrl : null;
  const realPlaced: Promise<HTMLElement | null> = realListing
    ? buildInfo.then(repositoryOf, () => null).then((repositoryUrl) => {
      const real = renderRealListing(realListing, repositoryUrl, buildPanel.noRepository, document);
      placeLater(document, "real-listing", real);
      return real;
    })
    : Promise.resolve(null);
  // Task 16.10 (04:25.1): the close, after main, with the same repository URL.
  const closeWords = page.close;
  if (closeWords) {
    buildInfo.then(repositoryOf, () => null).then((repositoryUrl) => {
      placeLater(document, "close", renderClose(closeWords, repositoryUrl, buildPanel.noRepository, document));
    });
  }
  afterFirstPaint.then(async () => {
    const [evidence, info] = await Promise.all([getJson("build-evidence.json"), buildInfo]);
    const repositoryUrl = repositoryOf(info);
    const built = renderBuildPanel(evidence as BuildEvidence, buildPanel, repositoryUrl, ui.months, document);
    if (main.querySelector('[data-later="build-panel"]')) placeLater(document, "build-panel", built);
    else {
      const stitched = main.querySelector('[data-section="stitched"]');
      if (stitched) stitched.after(built);
      else main.append(built);
    }
  }).catch(() => {
    // No panel: the page works without it.
    placeLater(document, "build-panel", null);
  });

  afterFirstPaint.then(loadDemo).then(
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
    // Task 9.1: the one polite live region of the page (04:14.3).
    const liveRegion = renderLiveRegion(document);
    main!.append(liveRegion);
    const fades = createFadeQueue(
      { set: (run, ms) => window.setTimeout(run, ms) },
      () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const owned = new Map<string, Owned>();
    let client: EngineClient | null = null;
    // Each engine load has its own generation; a message of an older load is ignored.
    let generation = 0;
    // The Ghost_Guide (task 5.2): the card the visitor last met (its result landed, or focus
    // moved into it, or "Skip" or "Go back to the candidates" was used on it), or the refused
    // paste; and the NPI of each card's last candidate pick, for the 04:5.4 sentence.
    let guideFocus: { readonly id: string; readonly candidates: boolean } | "paste" | null = null;
    const picks = new Map<string, string>();
    let guideShown = "";
    // Whether the payoff line was announced on this page load (04:14.11).
    let payoffSaid = false;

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
    // Task 16.8: "Check this listing" (the form) and "Check the pasted JSON" both need the engine.
    const pasteChecks = Array.from(pasteEl.querySelectorAll<HTMLElement>('[data-action="check-paste"], [data-action="check-json"]'));
    const pasteReason = paragraph("", "check-paste-reason");
    pasteReason.id = "check-paste-reason";
    pasteReason.hidden = true;
    pasteEl.querySelector(".paste-actions")?.after(pasteReason);
    // While "Check this listing" is unavailable, a click on it does nothing (its reason is shown).
    pasteEl.addEventListener(
      "click",
      (event) => {
        const target = event.target instanceof Element ? event.target.closest('[data-action="check-paste"], [data-action="check-json"]') : null;
        if (target !== null && target.getAttribute("aria-disabled") === "true") {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      true,
    );
    // Task 16.12: in its placeholder below the top row (04:16.11); below the row the first screen
    // and the directory share (task 15.5) when there is none.
    if (main!.querySelector('[data-later="paste"]')) placeLater(document, "paste", pasteEl);
    else (section.parentElement?.classList.contains("top-row") ? section.parentElement : section).after(pasteEl);

    // Spec 08 (08:6.5 to 08:6.7): "Check a real NPI", inside "Check a real listing", before its
    // steps. It sends a request only on press, only to the forwarder, and draws its result with
    // the card every check of the page uses.
    if (realNpi) {
      void Promise.all([realPlaced, buildInfo.then(forwarderOf, () => null)]).then(([real, url]) => {
        if (!real || !url) return;
        const box = renderNpiBox({
          words: realNpi,
          url,
          doc: document,
          fetchImpl: (input, init) => fetch(input, init),
          // Spec 09 (09:3.3): the box starts the checker itself when it is not loaded yet.
          engineReady: () => {
            wake();
            return state.engine === "ready" && client !== null;
          },
          runLive: (npi, reply, listing) =>
            client === null
              ? Promise.resolve({ type: "checkError", id: "live", exitCode: null, errorClass: "EngineNotReady" } as CheckOutcome)
              : client.checkLive(npi, reply, listing),
          drawCard: (result, listing) => renderCard("live", result, listing, ui, replayHashes, document, state.view),
          formatDate: (iso) => uiDate(iso, ui),
          letterFor: (result, typed, deactivationLine, deactivatedOn) => {
            const letter = letterContent;
            if (!letter || !letterOffered(result, deactivatedOn)) return null;
            return renderLetterBox({ words: { ...letter.words, labels: ui.labels }, template: letter.template, result, typed,
              deactivationLine, doc: document, today: uiDate(todayIso(), ui) });
          },
        });
        const steps = real.querySelector("ol.real-steps");
        if (steps) steps.before(box);
        else real.append(box);
      });
    }

    const first = initialState(
      listings.map((l) => l.entry.id),
      clock.now(),
      { theme: initialTheme(stored), view: stored.view },
    );
    let state: PageState = first.state;
    // Spec 09 (09:5.8): on a phone (600 px wide or less) or with Save-Data on, the engine payload waits until
    // a check is wanted; elsewhere it loads after the first screen, as before.
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    let deferred = saveData || window.matchMedia("(max-width: 600px)").matches;

    // The Simple and Technical toggle in the page header, right after the h1 (task 3.5). A click
    // goes through the reducer's setView, so savePrefs stores the choice (04:12.6); render keeps
    // aria-pressed and every reason panel in step with state.view.
    const technicalWords = ui.technical;
    const viewToggle = technicalWords
      ? renderViewToggle(state.view, technicalWords, document, (view) => {
          send({ type: "setView", view });
        })
      : null;
    // Task 6.3: the header theme toggle (design-system.md "Tokens"). Pressed when the dark theme is
    // on; a click goes through the reducer's setTheme, so savePrefs stores the choice (04:12.6) and
    // render sets data-theme on html.
    const themeToggle = document.createElement("button");
    themeToggle.type = "button";
    themeToggle.setAttribute("data-action", "toggle-theme");
    themeToggle.setAttribute("aria-pressed", String(state.theme === "dark"));
    themeToggle.textContent = page.themeToggle;
    themeToggle.addEventListener("click", () => {
      send({ type: "setTheme", theme: themeToggle.getAttribute("aria-pressed") === "true" ? "light" : "dark" });
    });
    // Task 5.4: placed before the first screen, so the first screen keeps one action (04:9.6).
    // The build reserves the block in index.html so the first screen does not move (04:16.2).
    const reserved = main!.querySelector<HTMLElement>('[data-field="page-controls"]');
    const controls = reserved ?? document.createElement("div");
    controls.className = "page-controls";
    if (viewToggle) controls.append(viewToggle);
    controls.append(themeToggle);
    if (!reserved) main!.prepend(controls);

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

    // The guide situation of one card, from the state's card and what the page shows on it; null
    // when the card holds no verdict.
    function cardSituation(id: string, candidatesShown: boolean): GuideSituation | null {
      const card = id === PASTED_ID ? (state.pasted?.card ?? null) : (state.cards[id] ?? null);
      if (card === null) return null;
      if (card.kind === "checking") return { state: "checking" };
      if (card.kind !== "verdict") return null;
      // The ambiguous card is on the page: after "Skip" (04:5.5) or "Go back to the candidates".
      if (candidatesShown || isAmbiguous(card.result)) return { state: "unknownCandidates" };
      switch (cardState(card.result)) {
        case "ghost":
          return { state: "ghost" };
        case "tombstone":
          return { state: "ghostTombstone" };
        case "likely-ghost":
          return { state: "likelyGhost" };
        case "records-match":
          return { state: "recordsMatch" };
        case "unknown": {
          const npi = picks.get(id);
          if (npi !== undefined && !isRecordedLookup(npi, replayManifest)) {
            return { state: "unknownUnrecorded", sentence: fill(candidates.notRecorded, { npi }) };
          }
          const gap = recordGap(card.result, replayManifest);
          if (gap !== null) {
            return { state: "unknownUnrecorded", sentence: gap.kind === "npi" ? fill(paste.npiNotRecorded, { npi: gap.npi }) : paste.nameNotRecorded };
          }
          // No recorded request is missing, and still the records could not settle it.
          return { state: "unknownUnrecorded", sentence: report.noReportUnknown };
        }
      }
    }

    // One guide for the page: the engine failure first, then a refused paste the visitor just
    // made, the loading and checking states, the card the visitor last met, and else the first
    // demo verdict or "not checked".
    // Design revision 9: with the situation comes the card it is about, or null for a message about
    // the whole directory or the paste box, which stays in the slot above the cards.
    function guideSituation(v: VisibleStatus): { readonly situation: GuideSituation; readonly card: string | null } {
      const directory = (situation: GuideSituation) => ({ situation, card: null });
      if (v.name === "engine_failed") return directory({ state: "engineFailed", message: [v.status, ...(v.failure ?? [])] });
      const refusal = state.pasted?.refusal ?? null;
      if (guideFocus === "paste" && refusal !== null) {
        return directory(refusal.code === "npiRefused"
          ? { state: "pasteRefused", sentence: paste.npiRefused }
          : { state: "invalidPaste", location: refusalText(refusal, paste) });
      }
      if (v.name === "checks_queued") return directory({ state: "checksQueued", loaded: mb(state.loadedBytes), total: mb(state.totalBytes) });
      if (v.name === "engine_loading") return directory({ state: "engineLoading" });
      if (v.name === "checking") return directory({ state: "checking" });
      const about = (id: string, s: GuideSituation) => ({ situation: s, card: s.state === "checking" ? null : id });
      if (guideFocus !== null && guideFocus !== "paste") {
        const s = cardSituation(guideFocus.id, guideFocus.candidates);
        if (s !== null) return about(guideFocus.id, s);
      }
      if (v.name === "verdicts") {
        for (const id of state.order) {
          const s = cardSituation(id, false);
          if (s !== null) return about(id, s);
        }
      }
      return directory({ state: "notChecked" });
    }

    // Redrawn only when its lines change, so a clock tick rewrites nothing that stays the same.
    // Placed on every render: right after the card it is about (or after that card's candidate
    // slot), whose aria-describedby names it, or in the slot above the cards (design revision 9).
    let guideEl: HTMLElement | null = null;
    let describedCard: Element | null = null;
    function drawGuide(v: VisibleStatus): void {
      const { situation, card } = guideSituation(v);
      const lines = guideFor(situation, guide);
      const key = JSON.stringify(lines);
      if (key !== guideShown || guideEl === null) {
        guideShown = key;
        const next = renderGuide(lines, document);
        next.id = "guide";
        if (guideEl) guideEl.replaceWith(next);
        guideEl = next;
      }
      const cardEl = card === null ? null : main!.querySelector(`.card[data-listing-id="${CSS.escape(card)}"]`);
      if (describedCard !== null && describedCard !== cardEl) describedCard.removeAttribute("aria-describedby");
      describedCard = cardEl;
      if (cardEl === null) {
        if (guideEl.parentElement !== guideSlot) guideSlot.replaceChildren(guideEl);
        return;
      }
      const anchor = cardEl.parentElement?.classList.contains("card-slot") ? cardEl.parentElement : cardEl;
      if (anchor.nextElementSibling !== guideEl) anchor.after(guideEl);
      if (cardEl.getAttribute("aria-describedby") !== guideEl.id) cardEl.setAttribute("aria-describedby", guideEl.id);
    }

    // What the guide follows from each event, before the page is drawn.
    function followGuide(event: PageEvent): void {
      switch (event.type) {
        case "result":
          guideFocus = { id: event.id, candidates: false };
          break;
        case "pick":
          picks.set(event.id, event.npi);
          break;
        case "retryCheck":
          picks.delete(event.id);
          break;
        case "checkPasted":
          picks.delete(PASTED_ID);
          guideFocus = event.outcome.code === "accepted" ? { id: PASTED_ID, candidates: false } : "paste";
          break;
        case "pasteCleared":
          picks.delete(PASTED_ID);
          if (guideFocus === "paste" || guideFocus?.id === PASTED_ID) guideFocus = null;
          break;
        default:
          break;
      }
    }

    // The card the visitor moves into, and "Skip" or "Go back to the candidates" on a card. The
    // ambiguous card is the one that holds the candidates prompt.
    const cardOf = (target: EventTarget | null): Element | null => (target instanceof Element ? target.closest("[data-listing-id]") : null);
    // Design revision 9: the guide moves next to the card it is about, which shifts the cards below
    // it. A pointer press focuses before it clicks, so a move on that focus would pull the control
    // away before the click lands; while a pointer is down, the move waits until the click is done.
    let pointerDown = false;
    let guidePending = false;
    main!.addEventListener("pointerdown", () => { pointerDown = true; }, true);
    window.addEventListener("pointerup", () => {
      pointerDown = false;
      if (!guidePending) return;
      guidePending = false;
      window.setTimeout(() => drawGuide(visibleStatus(state, COPY)), 0);
    }, true);
    window.addEventListener("pointercancel", () => { pointerDown = false; }, true);
    main!.addEventListener("focusin", (event) => {
      const card = cardOf(event.target);
      const id = card?.getAttribute("data-listing-id");
      if (!card || !id) return;
      guideFocus = { id, candidates: card.querySelector('[data-field="candidates-prompt"]') !== null };
      if (pointerDown) guidePending = true;
      else drawGuide(visibleStatus(state, COPY));
    });
    main!.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const action = target?.closest("[data-action]")?.getAttribute("data-action");
      if (action !== "skip-candidates" && action !== "back-to-candidates") return;
      const id = cardOf(target)?.getAttribute("data-listing-id");
      if (!id) return;
      guideFocus = { id, candidates: true };
      drawGuide(visibleStatus(state, COPY));
    });

    function render(previous: PageState | null): void {
      const v = visibleStatus(state, COPY);
      if (section.getAttribute("data-page-state") !== v.name) section.setAttribute("data-page-state", v.name);
      if (status.textContent !== v.status) status.textContent = v.status;
      if (v.payoff !== null) {
        const split = v.payoff.parts.join(" ");
        if (payoffText.textContent !== v.payoff.headline) payoffText.textContent = v.payoff.headline;
        if (payoffSplit.textContent !== split) payoffSplit.textContent = split;
        payoffEl.hidden = false;
        status.hidden = true;
        // Task 16.10 (04:25.2): the primary button takes the secondary style, its words unchanged.
        if (!button.hasAttribute("data-done")) button.setAttribute("data-done", "");
      } else {
        payoffEl.hidden = true;
        status.hidden = false;
      }

      // Spec 09: before the engine is wanted, the status says when it will load, and no progress shows.
      if (deferred && v.name === "engine_loading") {
        const waits = page.engineWaits ?? v.status;
        if (status.textContent !== waits) status.textContent = waits;
        if (progress.isConnected) progress.remove();
      } else if (v.progress !== null) {
        // Written on every render while loading, so each progress message and each tick rewrites it.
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
      if (pasteControl) for (const control of pasteChecks) setAvailability(control, pasteReason, pasteControl.available ? null : pasteControl.reason);

      for (const id of state.order) {
        const card = state.cards[id]!;
        const before = rendered.get(id);
        if (before === card) continue;
        rendered.set(id, card);
        // A pick in progress: the candidate card draws the pick and its result itself.
        if (owned.has(id)) continue;
        const drawn = renderDemoCard(id, card, v.cards[id]!);
        place(id, drawn);
        // Task 6.4: a GHOST verdict that just landed on a demo card fades with the signature move,
        // one card at a time in landing order (04:4.11). A redraw of a card that already held its
        // verdict shows the end state at once.
        if (card.kind === "verdict" && card.result.label === "GHOST" && before !== undefined && before.kind !== "verdict") {
          fades.add(drawn);
        }
      }

      // The view: the toggle's pressed state, and every reason panel on the page, the pasted card
      // and the candidate cards included, redrawn in it (task 3.5).
      if (previous === null || previous.view !== state.view) {
        if (viewToggle) {
          const pressed = String(state.view === "technical");
          if (viewToggle.getAttribute("aria-pressed") !== pressed) viewToggle.setAttribute("aria-pressed", pressed);
        }
        applyView(main!, state.view);
        // Design revision 9: the stylesheet shows the raw label code and a redundant state only in
        // the Technical view.
        main!.setAttribute("data-view", state.view);
      }

      if (previous === null ? stored.theme !== null : previous.theme !== state.theme) {
        document.documentElement.setAttribute("data-theme", state.theme);
      }
      const dark = String(state.theme === "dark");
      if (themeToggle.getAttribute("aria-pressed") !== dark) themeToggle.setAttribute("aria-pressed", dark);

      drawGuide(v);
    }

    function send(event: PageEvent): readonly Command[] {
      const previous = state;
      const t = reduce(previous, event);
      state = t.state;
      followGuide(event);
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
      // Task 9.1 (04:14.3): every verdict that appears or changes, demo, picked or pasted, is
      // announced once in the polite live region.
      if (o.type === "result") {
        const listing = own?.listing ?? byId.get(id)?.listing ?? o.result.listing;
        const said = announcement(o.result, listing, ui);
        // Task 13.1 (04:14.11): the result that completes the demo checks also carries the payoff,
        // in the same write, the first time only on this page load.
        const payoff = payoffSaid ? null : visibleStatus(state, COPY).payoff;
        if (payoff !== null) payoffSaid = true;
        liveRegion.textContent = payoff === null ? said : payoffAnnouncement(said, payoff, page.payoff);
      }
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
      if (!deferred && state.engine === "loading") send({ type: "tick", now: clock.now() });
    });

    // Spec 09 (09:5.8, the judge's fix 7): the engine payload loads only when a check is wanted: a press of
    // Check the directory, or a visitor reaching a control that checks (the paste box, the own-listing form,
    // the NPI box). Until then nothing of the engine is requested and the load clock has not started.
    const wanted = (e: Event): void => {
      const target = e.target as Element | null;
      if (target?.closest?.('.paste, .real-listing, .npi-box, [data-section="npi"]')) wake();
    };
    function wake(): void {
      if (!deferred) return;
      deferred = false;
      document.removeEventListener("focusin", wanted);
      document.removeEventListener("pointerdown", wanted);
      state = { ...state, loadStartedAt: clock.now() };
      render(null);
      for (const c of first.commands) run(c);
    }
    render(null);
    if (deferred) {
      document.addEventListener("focusin", wanted);
      document.addEventListener("pointerdown", wanted);
    } else {
      for (const c of first.commands) run(c);
    }
    return (event: PageEvent): readonly Command[] => {
      if (event.type === "checkDirectory" || event.type === "checkPasted" || event.type === "pick") wake();
      return send(event);
    };
  }
}
