// Lighthouse performance check (spec 04 task 10.3, 04:16.2). Runs in CI (the web job of ci.yml
// and pages.yml); a local run is not required. It starts scripts/serve.mjs in this process on a
// free port of 127.0.0.1, runs Lighthouse against it in Playwright's Chromium with Lighthouse's
// default mobile throttling and only the performance category, asserts a performance score of at
// least 90 and a Largest Contentful Paint within 2,500 ms, prints both, writes them to
// reports/perf/lighthouse.json for the job summary, and closes the server and the browser.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { createStaticServer } from "./serve.mjs";

const MIN_SCORE = 90;
const MAX_LCP_MS = 2500;

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

async function main() {
  const server = createStaticServer(join(webRoot, "dist"));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/`;
  // Playwright's Chromium with a DevTools port Lighthouse connects to; no other launcher.
  const debugPort = await freePort();
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${debugPort}`] });
  try {
    const run = await lighthouse(url, { port: debugPort, onlyCategories: ["performance"], output: "json", logLevel: "error" });
    if (!run) throw new Error("Lighthouse returned no result.");
    const score = Math.round((run.lhr.categories.performance.score ?? 0) * 100);
    const lcp = Math.round(run.lhr.audits["largest-contentful-paint"].numericValue ?? Infinity);
    const out = { url, score, lcpMs: lcp, throttling: run.lhr.configSettings.throttlingMethod, formFactor: run.lhr.configSettings.formFactor };
    await mkdir(join(repoRoot, "reports", "perf"), { recursive: true });
    await writeFile(join(repoRoot, "reports", "perf", "lighthouse.json"), `${JSON.stringify(out, null, 2)}\n`, "utf8");
    console.log(`Lighthouse performance ${score} (at least ${MIN_SCORE}), LCP ${lcp} ms (at most ${MAX_LCP_MS}), ${out.formFactor}, ${out.throttling} throttling.`);
    // The metrics the score is made of, so a low score can be traced.
    for (const id of ["first-contentful-paint", "largest-contentful-paint", "total-blocking-time", "cumulative-layout-shift", "speed-index"]) {
      const a = run.lhr.audits[id];
      console.log(`  ${a.title}: ${a.displayValue ?? a.numericValue} (score ${Math.round((a.score ?? 0) * 100)})`);
    }
    if (score < MIN_SCORE || lcp > MAX_LCP_MS) process.exitCode = 1;
  } finally {
    await browser.close();
    await new Promise((done) => server.close(done));
  }
}

function freePort() {
  return new Promise((done, failed) => {
    const probe = createServer();
    probe.once("error", failed);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
