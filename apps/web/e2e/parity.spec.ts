// Parity test: the built page against the command line (spec 04 task 2.6).
// Validates: 04:1.9 (it passes with every shim of the design in place), 04:2.9, 04:2.10, 04:3.1, 04:3.2, 04:3.3, 04:3.4; the two pick cases (task 2.11) 04:3.6.
//
// The command line side is the oracle of e2e/parity.global-setup.ts (UNGHOST_PARITY_DIR): each demo
// command run with --json through `uv run unghost check`, kept as RFC 8785 canonical JSON by the
// Python rfc8785 package. The page side is the product page dist/index.html. In the test only,
// page.addInitScript wraps the Worker constructor so each "result" message the product worker posts
// is copied for the test; the product holds no test hook (answer 4). The page side is made canonical
// by e2e/canonical-json.ts, which the setup checked against rfc8785 on every oracle file.
//
// DOM contract this test expects (task 2.10 implements it; recorded in tasks.md under 2.6):
//   - the button found by role and by the name content/haunted-directory/page.json "checkDirectory";
//   - one card per demo listing, [data-listing-id="<demo id>"];
//   - in the card, [data-field="label"] showing the exact spec 02 label, and [data-field="score"]
//     showing the score as its only integer;
//   - in the card, one [data-action="toggle-reasons"] button with aria-expanded and aria-controls
//     naming the reason panel's id; aria-expanded is "true" once open;
//   - in the panel, one [data-reason-signal="<signal>"] element per reason, in the result's order,
//     with data-reason-status and data-reason-source holding the spec 02 values, a
//     [data-field="points"] showing the points as its only integer, a [data-field="detail"] whose
//     text is the detail sentence, and one [data-evidence-hash="<64 hex>"] per source_record_ref
//     entry, in order, whose text holds the full hash and whose data-evidence-origin is
//     "replayFile" (with data-evidence-file), "storedListing", "built" (with
//     data-evidence-source-file and data-evidence-source-sha256) or "unnamed";
//   - in the panel, one [data-note] per result note, in order, whose text is the note.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { canonicalJson } from "./canonical-json.ts";
import type { ParityIndex } from "./parity.global-setup.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const demoDir = join(repoRoot, "fixtures", "check-demo");

const READY_AND_CHECKS_TIMEOUT_MS = 180_000; // engine load timeout 60 s plus six checks, design "Budgets"
const FIND_TIMEOUT_MS = 10_000;

// 02:13.8, quoted by 04:2.10. It comes from the result, not from content/.
const REPLAY_NOTE = "These NPPES replies are recorded synthetic data, checked as of Nov 20, 2026; no network was used.";
const HEX64 = /^[0-9a-f]{64}$/;

interface RecordRef { key: string; sha256: string; locator: string | null }
interface Reason { signal: string; kind: "hard" | "soft"; status: string; points: number; source: string; detail: string; source_record_ref: RecordRef[] }
interface CheckResult { check_id: string; label: string; score: number; reasons: Reason[]; notes: string[] }
interface ManifestEntry { id: string; expected_label: string; expected_score: number; picks?: { npi: string; expected_label: string; expected_score: number }[] }
interface Tapped { type: string; id: string; result: unknown; evidenceLines: string[] }

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function sha256File(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

// Task 16.5 (04:4.19): the card shows the score with its words, "Ghost Score {score} of 100".
const scoreWords = (score: number): string[] => {
  const tpl = (JSON.parse(readFileSync(join(repoRoot, "content", "haunted-directory", "page.json"), "utf8")) as { card: { score: string } }).card.score;
  return integersIn(tpl.replace("{score}", String(score)));
};

function integersIn(text: string): string[] {
  return text.match(/-?\d+/g) ?? [];
}

const parityDir = process.env.UNGHOST_PARITY_DIR;
const index: ParityIndex | null = parityDir ? readJson<ParityIndex>(join(parityDir, "index.json")) : null;
const demo = readJson<{ listings: ManifestEntry[] }>(join(demoDir, "demo-synthetic.json"));
const pageContent = readJson<Record<string, unknown>>(join(repoRoot, "content", "haunted-directory", "page.json"));

// Test only: copy every "result" message any Worker posts, before the page sees it.
function tapWorkerResults(): void {
  const NativeWorker = window.Worker;
  const tapped: string[] = [];
  Object.defineProperty(window, "__parityTapped", { value: tapped });
  window.Worker = class extends NativeWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      this.addEventListener("message", (event: MessageEvent) => {
        const data = event.data as { type?: unknown } | null;
        if (data && data.type === "result") tapped.push(JSON.stringify(data));
      });
    }
  } as typeof Worker;
}

test.describe("parity with the command line", () => {
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  let context: BrowserContext;
  let page: Page;
  const offOrigin: string[] = [];
  const tapped = new Map<string, Tapped>();

  test.beforeAll(async ({ browser }, testInfo) => {
    // A broken setup fails here, before the page is opened.
    expect(index, "UNGHOST_PARITY_DIR from the globalSetup").not.toBeNull();
    expect(index!.demo.map((r) => r.id)).toEqual(demo.listings.map((l) => l.id));
    for (const run of [...index!.demo, ...index!.picks]) expect(existsSync(run.oracle), run.oracle).toBe(true);

    const baseURL = testInfo.project.use.baseURL!;
    const origin = new URL(baseURL).origin;
    context = await browser.newContext({ baseURL });
    // 04:3.4: every request to another origin fails the test.
    await context.route("**/*", async (route) => {
      const url = route.request().url();
      if (new URL(url).origin !== origin) {
        offOrigin.push(url);
        await route.abort();
        return;
      }
      await route.continue();
    });
    page = await context.newPage();
    await page.addInitScript(tapWorkerResults);
    await page.goto("/");
    // The product page itself loaded (its h1 from content/), so a failure below is the page's.
    await expect(page.getByRole("heading", { level: 1, name: String(pageContent.h1) })).toBeVisible();

    const name = pageContent.checkDirectory;
    expect(typeof name, 'content/haunted-directory/page.json "checkDirectory"').toBe("string");
    await page.getByRole("button", { name: name as string, exact: true }).click({ timeout: FIND_TIMEOUT_MS });

    await expect
      .poll(async () => page.evaluate(() => (window as unknown as { __parityTapped: string[] }).__parityTapped.length), {
        timeout: READY_AND_CHECKS_TIMEOUT_MS,
        message: "six result messages from the worker",
      })
      .toBeGreaterThanOrEqual(demo.listings.length);
    const raw = await page.evaluate(() => (window as unknown as { __parityTapped: string[] }).__parityTapped.slice());
    for (const text of raw) {
      const message = JSON.parse(text) as Tapped;
      expect(tapped.has(message.id), `one result for ${message.id}`).toBe(false);
      tapped.set(message.id, message);
    }
    expect([...tapped.keys()]).toEqual(demo.listings.map((l) => l.id));
  });

  test.afterAll(async () => {
    await context?.close();
  });

  for (const entry of demo.listings) {
    test(`${entry.id}: the page result equals the command line, byte for byte and on screen (04:2.9, 04:2.10, 04:3.1, 04:3.2, 04:3.3)`, async () => {
      const run = index!.demo.find((r) => r.id === entry.id)!;
      const oracleText = readFileSync(run.oracle, "utf8");
      const cli = JSON.parse(oracleText) as CheckResult;
      const message = tapped.get(entry.id)!;

      // 04:3.1: byte-identical canonical JSON.
      expect(canonicalJson(message.result)).toBe(oracleText);

      // 04:3.3: the command line and the page give the demo manifest's label and score.
      expect(cli.label).toBe(entry.expected_label);
      expect(cli.score).toBe(entry.expected_score);

      // 04:3.2: label and score on the card.
      const card = page.locator(`[data-listing-id="${entry.id}"]`);
      await expect(card).toHaveCount(1);
      const label = card.locator('[data-field="label"]');
      await expect(label).toHaveCount(1);
      expect((await label.textContent()) ?? "").toMatch(new RegExp(`(^|[^A-Z_])${cli.label}([^A-Z_]|$)`));
      const score = card.locator('[data-field="score"]');
      await expect(score).toHaveCount(1);
      expect(integersIn((await score.textContent()) ?? "")).toEqual(scoreWords(cli.score));

      // Open the reason panel.
      const toggle = card.locator('[data-action="toggle-reasons"]');
      await expect(toggle).toHaveCount(1);
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      const panelId = await toggle.getAttribute("aria-controls");
      expect(panelId, "aria-controls names the reason panel").toBeTruthy();
      const panel = page.locator(`[id="${panelId}"]`);
      await expect(panel).toBeVisible();

      // 04:3.2: every reason's signal, status, points, source, detail and evidence hashes.
      const reasons = panel.locator("[data-reason-signal]");
      await expect(reasons).toHaveCount(cli.reasons.length);
      let refCount = 0;
      for (const [i, reason] of cli.reasons.entries()) {
        const shown = reasons.nth(i);
        const where = `${entry.id} reason ${i} (${reason.signal})`;
        expect(await shown.getAttribute("data-reason-signal"), where).toBe(reason.signal);
        expect(await shown.getAttribute("data-reason-status"), where).toBe(reason.status);
        expect(await shown.getAttribute("data-reason-source"), where).toBe(reason.source);
        const points = shown.locator('[data-field="points"]');
        await expect(points, where).toHaveCount(1);
        expect(integersIn((await points.textContent()) ?? ""), where).toEqual([String(reason.points)]);
        const detail = shown.locator('[data-field="detail"]');
        await expect(detail, where).toHaveCount(1);
        expect(await detail.textContent(), where).toBe(reason.detail);
        // 04:2.15 (task 17.2): a fired hard reason says why the score is what the command line gave.
        const rule = shown.locator('[data-field="hard-rule"]');
        if (reason.kind === "hard" && reason.status === "fired") {
          await expect(rule, where).toHaveText(((pageContent.panel as Record<string, string>).hardRule!).replace("{score}", String(cli.score)));
        } else {
          await expect(rule, where).toHaveCount(0);
        }

        const hashes = shown.locator("[data-evidence-hash]");
        await expect(hashes, where).toHaveCount(reason.source_record_ref.length);
        for (const [j, ref] of reason.source_record_ref.entries()) {
          await expectEvidenceHash(hashes.nth(j), ref, cli, run.out, `${where} ref ${j}`);
        }
        refCount += reason.source_record_ref.length;
      }

      // Every evidence hash shown in the card and the panel is one of the result's references.
      const shownCount = await page.evaluate(
        ([listingId, id]) => {
          const scopes = [document.querySelector(`[data-listing-id="${listingId}"]`), document.getElementById(id)];
          const found = new Set<Element>();
          for (const scope of scopes) scope?.querySelectorAll("[data-evidence-hash]").forEach((el) => found.add(el));
          return found.size;
        },
        [entry.id, panelId!] as const,
      );
      expect(shownCount, `${entry.id}: evidence hashes shown in the card and panel`).toBe(refCount);

      // 04:2.10: every note, the replay note among them.
      expect(cli.notes).toContain(REPLAY_NOTE);
      const notes = panel.locator("[data-note]");
      await expect(notes).toHaveCount(cli.notes.length);
      for (const [k, note] of cli.notes.entries()) expect(await notes.nth(k).textContent()).toBe(note);

      expect(offOrigin).toEqual([]);
    });
  }

  // Task 16.11 (04:24.7): for every demo listing, the text `unghost check --report` prints after
  // the verdict equals the report the page builds, byte for byte: the text of the report panel for
  // a ghost or likely ghost card, and the no-report line the card shows otherwise (for UNKNOWN the
  // card adds the guide's next step after it, 04:10.12).
  for (const entry of demo.listings) {
    test(`${entry.id}: the --report text equals the page's report, byte for byte (04:24.5, 04:24.7)`, async () => {
      const run = index!.demo.find((r) => r.id === entry.id)!;
      expect(run.report, `the setup ran ${entry.id} with --report`).toBeTruthy();
      const cli = readFileSync(run.report!, "utf8");
      const card = page.locator(`.card[data-listing-id="${entry.id}"]`);
      const show = card.locator('[data-action="show-report"]');
      if ((await show.count()) === 1) {
        if ((await show.getAttribute("aria-expanded")) !== "true") await show.click();
        const text = await card.locator('textarea[data-field="report-text"]').inputValue();
        expect(text, `${entry.id}: the page's report and --report`).toBe(cli);
        expect(Buffer.from(cli, "utf8").equals(Buffer.from(text, "utf8")), `${entry.id}: --report and the page's report differ`).toBe(true);
      } else {
        const line = ((await card.locator('[data-field="no-report"]').textContent()) ?? "");
        expect(cli.endsWith("\n")).toBe(true);
        const said = cli.slice(0, -1);
        expect(said.includes("\n"), "one line").toBe(false);
        if (entry.expected_label === "UNKNOWN") expect(line.startsWith(`${said} `) || line === said, `${entry.id}: ${line}`).toBe(true);
        else expect(line).toBe(said);
      }
    });
  }

  // 04:3.6 (task 2.11): each candidate pick of the unknown-two-candidates card, run in the page,
  // against the command line run of the same listing with npi set (the globalSetup's picks). The
  // picks run in the setup's order, each after "Go back to the candidates" restored the card.
  for (const [k, npi] of ["3000000067", "3000000075"].entries()) {
    test(`unknown-two-candidates pick ${npi}: the page result equals the command line, byte for byte (04:3.6, 04:5.4, 04:5.6)`, async () => {
      const run = index!.picks.find((r) => r.npi === npi);
      expect(run, `the globalSetup ran the pick of ${npi}`).toBeDefined();
      const oracleText = readFileSync(run!.oracle, "utf8");
      const cli = JSON.parse(oracleText) as CheckResult;
      const words = pageContent.candidates as Record<string, string>;
      const card = page.locator('[data-listing-id="unknown-two-candidates"]');
      await expect(card).toHaveCount(1);
      await expect(card.locator('[data-field="candidates-prompt"]')).toHaveText(words.prompt!.replace("{total}", "2"));

      const pick = card.locator(`[data-candidate-npi="${npi}"] [data-action="pick-candidate"]`);
      await expect(pick).toHaveCount(1);
      await expect(pick).toHaveText(words.pick!);
      await pick.click();

      const tappedCount = demo.listings.length + k + 1;
      await expect
        .poll(async () => page.evaluate(() => (window as unknown as { __parityTapped: string[] }).__parityTapped.length), {
          timeout: 60_000,
          message: `the result message of the pick of ${npi}`,
        })
        .toBe(tappedCount);
      const raw = await page.evaluate(() => (window as unknown as { __parityTapped: string[] }).__parityTapped.slice());
      const message = JSON.parse(raw[tappedCount - 1]!) as Tapped;
      expect((message.result as { npi?: unknown }).npi).toBe(npi);
      expect(canonicalJson(message.result)).toBe(oracleText);

      // On screen: the command line label and score, and the 04:5.4 sentence, chosen from the manifest.
      await expect(card).toHaveAttribute("data-picked-npi", npi);
      expect((await card.locator('[data-field="label"]').textContent()) ?? "").toMatch(new RegExp(`(^|[^A-Z_])${cli.label}([^A-Z_]|$)`));
      expect(integersIn((await card.locator('[data-field="score"]').textContent()) ?? "")).toEqual(scoreWords(cli.score));
      // After the spec 02 change both lookups are recorded (02:13.24), so the 04:5.3 sentence shows,
      // and the result is the demo manifest's pick (task 7.6, 04:5.8).
      await expect(card.locator('[data-field="pick-outcome"]')).toHaveText(words.picked!.replace("{npi}", npi));
      const expectedPick = demo.listings.find((l) => l.id === "unknown-two-candidates")?.picks?.find((p) => p.npi === npi);
      expect(expectedPick, `the demo manifest lists the pick of ${npi}`).toBeDefined();
      expect([cli.label, cli.score]).toEqual([expectedPick!.expected_label, expectedPick!.expected_score]);

      // 04:5.6: going back restores the candidates with no new check.
      const back = card.locator('[data-action="back-to-candidates"]');
      await expect(back).toHaveText(words.back!);
      await back.click();
      await expect(card.locator("[data-candidate-npi]")).toHaveCount(2);
      await expect(card).not.toHaveAttribute("data-picked-npi", /.*/);
      expect(await page.evaluate(() => (window as unknown as { __parityTapped: string[] }).__parityTapped.length)).toBe(tappedCount);

      expect(offOrigin).toEqual([]);
    });
  }

  // Task 17.1 (04:24.7, 04:10.14): a pasted listing that gives only a name, an NPI and a state,
  // checked in the page through "Check the pasted JSON": its report equals the --report text of
  // the same listing, byte for byte, and prints every field in plain words.
  test("a pasted listing with missing fields: the --report text equals the page's report, byte for byte (04:10.14, 04:24.7)", async () => {
    const cli = readFileSync(index!.pasted.report, "utf8");
    const words = pageContent.paste as Record<string, string>;
    const details = page.locator("details.paste-json");
    if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await details.locator("summary").click();
    await page.getByLabel(words.label!, { exact: true }).fill(readFileSync(join(repoRoot, index!.pasted.listing), "utf8"));
    await page.getByRole("button", { name: words.checkJson!, exact: true }).click();
    const card = page.locator('.card[data-listing-id="pasted"]');
    await expect(card).toHaveAttribute("data-card-state", "ghost", { timeout: 60_000 });
    const show = card.locator('[data-action="show-report"]');
    await show.click();
    const text = await card.locator('textarea[data-field="report-text"]').inputValue();
    expect(text, "the page's report and --report").toBe(cli);
    expect(Buffer.from(cli, "utf8").equals(Buffer.from(text, "utf8")), "--report and the page's report differ").toBe(true);
    const listingWords = pageContent.listing as Record<string, unknown>;
    expect(cli).toContain((listingWords.accepting as string).replace("{accepting}", listingWords.notListed as string));
    expect(cli).not.toContain('{"raw"');
    expect(offOrigin).toEqual([]);
  });

  test("no request left the own origin over page load and the six checks (04:3.4)", async () => {
    expect(offOrigin).toEqual([]);
  });
});

// 04:2.9 and 04:3.2: the hash shown equals the command line's, and its origin is recomputable from
// the repository: a fixtures/check-demo/ file, the stored listing of the demo command's --out, or a
// built file of that --out shown with its source file's SHA-256. None is unnamed.
async function expectEvidenceHash(shown: Locator, ref: RecordRef, cli: CheckResult, out: string, where: string): Promise<void> {
  expect(ref.sha256, where).toMatch(HEX64);
  expect(await shown.getAttribute("data-evidence-hash"), where).toBe(ref.sha256);
  const text = (await shown.textContent()) ?? "";
  expect(text, `${where}: the full 64 hex characters in the text`).toContain(ref.sha256);
  const origin = await shown.getAttribute("data-evidence-origin");
  expect(["replayFile", "storedListing", "built"], `${where}: origin ${origin}`).toContain(origin);

  if (origin === "replayFile") {
    const file = await shown.getAttribute("data-evidence-file");
    expect(file, `${where}: data-evidence-file`).toBeTruthy();
    expect(text, `${where}: the file name shown`).toContain(file!);
    const path = join(demoDir, ...file!.split("/"));
    expect(existsSync(path), `${where}: ${file} is a fixtures/check-demo/ file`).toBe(true);
    expect(sha256File(path), `${where}: SHA-256 of fixtures/check-demo/${file}`).toBe(ref.sha256);
  } else if (origin === "storedListing") {
    expect(ref.key, where).toBe(`checks/${cli.check_id}/listing.json`);
    expect(sha256File(join(out, ...ref.key.split("/"))), `${where}: SHA-256 of the stored listing`).toBe(ref.sha256);
  } else {
    const sourceFile = await shown.getAttribute("data-evidence-source-file");
    const sourceSha = await shown.getAttribute("data-evidence-source-sha256");
    expect(sourceFile, `${where}: data-evidence-source-file`).toBeTruthy();
    expect(sourceSha, `${where}: data-evidence-source-sha256`).toMatch(HEX64);
    expect(text, `${where}: the source file name shown`).toContain(sourceFile!);
    expect(text, `${where}: the source file SHA-256 shown`).toContain(sourceSha!);
    const sourcePath = join(demoDir, ...sourceFile!.split("/"));
    expect(existsSync(sourcePath), `${where}: ${sourceFile} is a fixtures/check-demo/ file`).toBe(true);
    expect(sha256File(sourcePath), `${where}: SHA-256 of fixtures/check-demo/${sourceFile}`).toBe(sourceSha);
    const built = join(out, ...ref.key.split("/"));
    expect(existsSync(built), `${where}: the built file in the demo command's --out`).toBe(true);
    expect(sha256File(built), `${where}: SHA-256 of the built file`).toBe(ref.sha256);
  }
}
