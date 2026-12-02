// The budgets in the CI job summary and in build-info.json (spec 04 task 10.4, 04:16.7). Reads
// what e2e/perf.spec.ts measured (reports/perf/perf.json) and what scripts/lighthouse.mjs
// measured (reports/perf/lighthouse.json), writes the four numbers into dist/build-info.json, and
// prints a Markdown table for $GITHUB_STEP_SUMMARY. A number that was not measured is shown as
// "not measured" and stays null in build-info.json.
//   node scripts/budget-summary.mjs >> "$GITHUB_STEP_SUMMARY"
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const read = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {});

const perf = read(join(repoRoot, "reports", "perf", "perf.json"));
const lh = read(join(repoRoot, "reports", "perf", "lighthouse.json"));
const config = read(join(webRoot, "build.config.json"));
const infoPath = join(webRoot, "dist", "build-info.json");

const num = (v) => (Number.isFinite(v) ? v : null);
const values = {
  firstScreenBytes: num(perf.firstScreenBytes),
  enginePayloadBytes: num(perf.enginePayloadBytes),
  timeToReadyMs: num(perf.timeToReadyMs),
  slowestCheckMs: num(perf.slowestCheckMs),
};

if (existsSync(infoPath)) {
  const info = JSON.parse(readFileSync(infoPath, "utf8"));
  writeFileSync(infoPath, `${JSON.stringify({ ...info, ...values }, null, 2)}\n`, "utf8");
}

const show = (v, unit) => (v === null ? "not measured" : `${v.toLocaleString("en-US")} ${unit}`);
const rows = [
  ["First screen, compressed (04:16.1)", show(values.firstScreenBytes, "bytes"), "200,000 bytes"],
  ["Engine payload, compressed (04:16.5)", show(values.enginePayloadBytes, "bytes"), `${(config.enginePayloadBudgetBytes ?? 15000000).toLocaleString("en-US")} bytes`],
  ["Time to engine ready", show(values.timeToReadyMs, "ms"), "60,000 ms"],
  ["Slowest demo check (04:16.6)", show(values.slowestCheckMs, "ms"), "3,000 ms"],
  ["Lighthouse performance (04:16.2)", Number.isFinite(lh.score) ? String(lh.score) : "not measured", "at least 90"],
  ["Largest Contentful Paint (04:16.2)", show(num(lh.lcpMs), "ms"), "2,500 ms"],
];
console.log("## Haunted Directory budgets\n");
console.log("| Measure | Measured | Budget |");
console.log("|---|---|---|");
for (const [what, measured, budget] of rows) console.log(`| ${what} | ${measured} | ${budget} |`);
