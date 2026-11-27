// Entry point of the Haunted Directory page (spec 04, task 2.10).
// Shows the six demo listings as unchecked cards (04:4.1, 04:8.3), starts the check engine, and on
// "Check the directory" checks the six one at a time in the demo manifest's order (04:8.10,
// 04:8.11): the card being checked says "Checking this listing" (04:8.5), each result replaces its
// card through renderCard, and "Checked {n} of 6 listings" follows each one.
// Visitor-facing text never lives here: the build defines the copy from content/ (04:7.6,
// 04:7.11). Every value enters the page with textContent or createElement, never as markup.
// The full page states (queue while loading, retry, errors) are task 3.4.
// An ambiguous result shows its candidates (task 2.11, requirement 5): a pick reruns the same
// listing with npi set, through EngineClient.pick.
// The paste box (task 3.2, requirement 6) follows the directory once the demo files are read.
import { EngineClient, type CheckOutcome, type EngineOutcome } from "./engine/client";
import type { ReplayManifest } from "./engine/recorded-lookup.js";
import type { ReplayHashes } from "./evidence/classify-ref.js";
import type { PasteKey } from "./paste/reader.js";
import { isAmbiguous, renderCandidateCard } from "./ui/candidates.js";
import { renderCard, renderPendingCard } from "./ui/card.js";
import { fill, type SiteContent } from "./ui/content.js";
import { renderPasteBox } from "./ui/paste-box.js";

declare const __SITE_CONTENT__: SiteContent;
const { ui, page, candidates, paste } = __SITE_CONTENT__;
const PASTE_KEYS: readonly PasteKey[] = ["name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting"];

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

// The paste box (task 3.2, requirement 6). Its example is the first demo listing, in the demo
// manifest's order, that holds every listing key, else the first. A pasted listing is checked as
// id "pasted" with the replay set's Deactivation File (04:1.4), after the engine is ready.
function pasteBox(
  client: EngineClient,
  engine: Promise<EngineOutcome>,
  listings: readonly DemoListing[],
  replayHashes: ReplayHashes,
  replayManifest: ReplayManifest,
): HTMLElement {
  const full = listings.find(({ listing }) => PASTE_KEYS.every((k) => Object.prototype.hasOwnProperty.call(listing, k)));
  const runWhenReady = async (run: () => Promise<CheckOutcome>): Promise<CheckOutcome> => {
    const outcome = await engine;
    if (outcome.type === "failed") return { type: "checkError", id: "pasted", exitCode: null, errorClass: "EngineNotReady" };
    return run();
  };
  return renderPasteBox({
    doc: document,
    ui,
    words: paste,
    candidateWords: candidates,
    checkingText: page.checking,
    checkFailedText: page.checkFailed,
    exampleListing: (full ?? listings[0])?.listing ?? {},
    replayHashes,
    replayManifest,
    runCheck: (listing) => runWhenReady(() => client.check("pasted", listing, true)),
    runPick: (listing, npi) => runWhenReady(() => client.pick(listing, npi)),
  }).element;
}

function start(): void {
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

  const cardsList = document.createElement("div");
  cardsList.className = "cards";
  section.append(heading, button, status, cardsList);
  main.append(section);

  const client = new EngineClient();
  const engine = client.init();
  const demo = loadDemo();
  const cards = new Map<string, HTMLElement>();

  const place = (id: string, card: HTMLElement): void => {
    const old = cards.get(id);
    if (old) old.replaceWith(card);
    else cardsList.append(card);
    cards.set(id, card);
  };

  demo.then(
    ({ listings, replayHashes, replayManifest }) => {
      for (const { entry, listing } of listings) {
        place(entry.id, renderPendingCard(entry.id, listing, ui, page.notChecked, "unchecked", document));
      }
      main.append(pasteBox(client, engine, listings, replayHashes, replayManifest));
    },
    () => {
      status.textContent = page.demoFailed;
    },
  );

  let running = false;
  button.addEventListener("click", () => {
    if (running) return;
    running = true;
    void (async () => {
      try {
        const { listings, replayHashes, replayManifest } = await demo;
        const outcome = await engine;
        if (outcome.type === "failed") {
          status.textContent = page.checkerFailed;
          return;
        }
        const total = String(listings.length);
        let checked = 0;
        status.textContent = fill(page.progress, { n: String(checked), total });
        for (const { entry, listing } of listings) {
          place(entry.id, renderPendingCard(entry.id, listing, ui, page.checking, "checking", document));
          const result = await client.check(entry.id, listing, entry.command.includes("--deactivation-file"));
          if (result.type === "result" && isAmbiguous(result.result)) {
            place(
              entry.id,
              renderCandidateCard({
                listingId: entry.id,
                result: result.result,
                listing,
                ui,
                words: candidates,
                checkingText: page.checking,
                checkFailedText: page.checkFailed,
                replayHashes,
                replayManifest,
                doc: document,
                runPick: (npi) => client.pick(listing, npi),
              }),
            );
            checked += 1;
            status.textContent = fill(page.progress, { n: String(checked), total });
          } else if (result.type === "result") {
            place(entry.id, renderCard(entry.id, result.result, listing, ui, replayHashes, document));
            checked += 1;
            status.textContent = fill(page.progress, { n: String(checked), total });
          } else {
            place(entry.id, renderPendingCard(entry.id, listing, ui, page.checkFailed, "unchecked", document));
          }
        }
      } catch {
        status.textContent = page.demoFailed;
      } finally {
        running = false;
      }
    })();
  });
}

start();
