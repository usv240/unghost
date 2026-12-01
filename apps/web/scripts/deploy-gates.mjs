// The deploy gates (spec 04 task 10.2). Pure functions over the build config and what the workflow
// knows, each returning { ok, reason }, and a command line for .github/workflows/pages.yml and the
// web job of ci.yml:
//   node scripts/deploy-gates.mjs repository   (reads GITHUB_SERVER_URL and GITHUB_REPOSITORY)
//   node scripts/deploy-gates.mjs budget
// Each exits 1 and prints the reason when its gate fails, so the workflow deploys nothing.
// Validates: 04:16.8, 04:16.9, 04:19.15.
import { existsSync, readFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const BASE_BUDGET_BYTES = 15_000_000;

const pass = (reason) => ({ ok: true, reason });
const fail = (reason) => ({ ok: false, reason });

// A repository URL compared as the workflow names it: no trailing slash or ".git", host without case.
function normal(url) {
  try {
    const u = new URL(String(url).trim().replace(/\/+$/, "").replace(/\.git$/, ""));
    return `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

// 04:19.15: the deploy runs only from the repository build.config.json names.
export function checkRepositoryUrl(config, serverUrl, repository) {
  const url = config?.repositoryUrl ?? null;
  if (url === null || url === "") return fail("build.config.json repositoryUrl is null, so nothing is deployed. Set it to this repository's URL.");
  if (!serverUrl || !repository) return fail("The workflow did not give GITHUB_SERVER_URL and GITHUB_REPOSITORY, so the repository cannot be checked and nothing is deployed.");
  const here = normal(`${serverUrl}/${repository}`);
  if (here === null || normal(url) !== here) {
    return fail(`build.config.json repositoryUrl is ${url}, but the workflow runs in ${serverUrl}/${repository}, so nothing is deployed.`);
  }
  return pass(`repositoryUrl ${url} is the repository the workflow runs in.`);
}

const NUMBER = /(\d{1,3}(?:,\d{3})+|\d+)/;
const toInt = (s) => Number(String(s).replace(/,/g, ""));

// The four facts a budget decision record must hold (04:16.8), each on its own line that starts
// with its label: "Measured ...", "Date ...", "Build commit ..." and "New budget ...".
function readRecord(text) {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/^[\s>*-]+/, ""));
  const line = (label) => lines.find((l) => new RegExp(`^${label}\\b`, "i").test(l)) ?? null;
  const measured = line("measured");
  const date = line("date");
  const commit = line("build commit");
  const budget = line("new budget");
  return {
    measured: measured && NUMBER.exec(measured) ? toInt(NUMBER.exec(measured)[1]) : null,
    date: date && /\b\d{4}-\d{2}-\d{2}\b/.test(date) ? /\b(\d{4}-\d{2}-\d{2})\b/.exec(date)[1] : null,
    commit: commit && /\b[0-9a-f]{7,40}\b/.test(commit) ? /\b([0-9a-f]{7,40})\b/.exec(commit)[1] : null,
    budget: budget && NUMBER.exec(budget) ? toInt(NUMBER.exec(budget)[1]) : null,
  };
}

// 04:16.8, 04:16.9: a budget above 15,000,000 bytes needs a decision record and the ssl stub.
export function checkEngineBudget(config, decisionsDir, sslStubInPlace) {
  const budget = Number(config?.enginePayloadBudgetBytes);
  if (!Number.isInteger(budget) || budget <= 0) return fail("build.config.json enginePayloadBudgetBytes is not a whole number of bytes.");
  if (budget <= BASE_BUDGET_BYTES) return pass(`The engine payload budget is ${budget} bytes, within ${BASE_BUDGET_BYTES}.`);
  const named = config?.enginePayloadDecision ?? null;
  if (named === null || named === "") return fail(`The engine payload budget is ${budget} bytes, above ${BASE_BUDGET_BYTES}, and build.config.json names no decision record.`);
  const path = resolve(decisionsDir, basename(String(named)));
  const inside = relative(resolve(decisionsDir), path);
  if (!String(named).replace(/\\/g, "/").startsWith("docs/decisions/") || inside.startsWith("..") || isAbsolute(inside)) {
    return fail(`The decision record ${named} is not in docs/decisions/.`);
  }
  if (!existsSync(path)) return fail(`The decision record ${named} does not exist.`);
  const r = readRecord(readFileSync(path, "utf8"));
  const missing = [
    r.measured === null && "the measured engine payload in bytes",
    r.date === null && "the date of the measurement (YYYY-MM-DD)",
    r.commit === null && "the build commit",
    r.budget === null && "the new budget",
  ].filter(Boolean);
  if (missing.length) return fail(`The decision record ${named} does not hold ${missing.join(", ")}.`);
  if (r.budget !== budget) return fail(`The decision record ${named} sets a budget of ${r.budget} bytes, but build.config.json uses ${budget}.`);
  if (r.measured <= BASE_BUDGET_BYTES || r.measured > budget) {
    return fail(`The decision record ${named} measured ${r.measured} bytes, which must be above ${BASE_BUDGET_BYTES} and at most the new budget.`);
  }
  if (!sslStubInPlace) return fail(`The engine payload budget is above ${BASE_BUDGET_BYTES} bytes, but the ssl stub of 04:1.12 is not in place.`);
  return pass(`The engine payload budget of ${budget} bytes is set by ${named}, with the ssl stub in place.`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const webRoot = fileURLToPath(new URL("..", import.meta.url));
  const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
  const config = JSON.parse(readFileSync(join(webRoot, "build.config.json"), "utf8"));
  const which = process.argv[2];
  let gate;
  if (which === "repository") {
    gate = checkRepositoryUrl(config, process.env.GITHUB_SERVER_URL ?? "", process.env.GITHUB_REPOSITORY ?? "");
  } else if (which === "budget") {
    // The ssl stub is in place when the pinned Pyodide payload holds no ssl package.
    const lock = JSON.parse(readFileSync(join(webRoot, "engine-lock.json"), "utf8"));
    const sslPackage = (lock.pyodide?.files ?? []).some((f) => f.kind === "package" && f.package === "ssl");
    gate = checkEngineBudget(config, join(repoRoot, "docs", "decisions"), !sslPackage);
  } else {
    console.error("Usage: node scripts/deploy-gates.mjs repository|budget");
    process.exit(2);
  }
  console.log(gate.reason);
  process.exit(gate.ok ? 0 : 1);
}
