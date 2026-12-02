// Build the Haunted Directory static site into apps/web/dist/ (spec 04, design "The build").
// Task 2.1: index.html with the CSP meta element first in <head>, one script, one stylesheet
// and the h1 from content/haunted-directory/page.json.
// Task 2.2: the engine payload (design "How unghost.check loads in Pyodide", revision 3): the
// Pyodide payload files and four pinned wheels, each checked against engine-lock.json; the
// unghost wheel built from services/pipeline; the replay set and the demo listings unchanged;
// replay-hashes.json and build-info.json. Downloads happen at build time only and are cached
// under apps/web/vendor/ (gitignored). The page fetches nothing from another origin.
// Task 2.3: scripts/gates.mjs runs last and fails the build on any finding.
// Task 2.4: src/engine/worker.ts bundled into dist/worker.js.
// Task 2.5: the worker's package list, wheel files and payload sizes defined at build time.
// Task 5.4: the first screen, its InfoDots and the stitched strip, from content/ (landing.mjs).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { dirname, join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { loadLanding, loadSiteContent } from "./content.mjs";
import { escapeHtml, firstScreenHtml, stitchedHtml } from "./landing.mjs";
import { formatFindings, runGates, zipEntries } from "./gates.mjs";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const distDir = `${webRoot}dist/`;
const demoDir = join(repoRoot, "fixtures", "check-demo");
const pipelineDir = join(repoRoot, "services", "pipeline");
const vendorDir = join(webRoot, "vendor");
const downloadsDir = join(vendorDir, "downloads");
const vendorPyodideDir = join(vendorDir, "pyodide");
const vendorWheelsDir = join(vendorDir, "wheels");
const unghostBuildDir = join(vendorDir, "unghost-build");
const vendorFontsDir = join(vendorDir, "fonts");

const USER_AGENT = "Unghost/0.1.0 (build of apps/web; pinned downloads verified by SHA-256)";
const MAX_REDIRECTS = 5;
const DOWNLOAD_ATTEMPTS = 3;

// design.md, "Content Security Policy and meta headers" (04:13.1, 04:13.2).
const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  "connect-src 'self'",
  "img-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
];

const H1_MAX_CHARS = 32; // 04:9.1

// Task 2.10: every page string from content/haunted-directory/, checked by the loader, which
// fails the build on a missing entry (04:2.11, 04:7.6).
async function readSiteContent() {
  const site = await loadSiteContent(repoRoot);
  const { page } = site;
  if ([...page.h1].length > H1_MAX_CHARS) {
    throw new Error(`content/haunted-directory/page.json: "h1" is longer than ${H1_MAX_CHARS} characters (04:9.1)`);
  }
  return site;
}

// Task 5.4: the first screen and the stitched strip are in index.html as built (scripts/landing.mjs),
// with the one "Check the directory" control; main.js puts the cards and the paste box between them.
function indexHtml(page, landing, info) {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    `<meta http-equiv="Content-Security-Policy" content="${CSP_DIRECTIVES.join("; ")}">`,
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="referrer" content="strict-origin-when-cross-origin">',
    '<meta name="robots" content="noindex">',
    `<title>${escapeHtml(page.title)}</title>`,
    '<link rel="stylesheet" href="styles.css">',
    '<script type="module" src="main.js"></script>',
    "</head>",
    "<body>",
    // Task 9.3 (04:14.2): the first focusable element, a skip link to the cards' heading.
    `<a class="skip-link" href="#directory-heading">${escapeHtml(page.skipToCards)}</a>`,
    "<main>",
    firstScreenHtml({ page, ...landing }),
    stitchedHtml({ stitched: landing.stitched, pyodideVersion: info.pyodideVersion, commit: info.commit }),
    "</main>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

// ---------------------------------------------------------------- hashing and downloads

async function sha256File(path) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}

async function fileMatches(path, sha256, bytes) {
  if (!existsSync(path)) return false;
  if ((await stat(path)).size !== bytes) return false;
  return (await sha256File(path)) === sha256;
}

// Private, loopback, link-local, multicast and reserved ranges (security.md, untrusted URLs).
const BLOCKED = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) BLOCKED.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [
  // No ::ffff:0:0/96 rule: Node's BlockList maps IPv4 onto it, so it would block every IPv4
  // address. IPv4-mapped IPv6 addresses are checked against the IPv4 rules above instead.
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["100::", 64], ["2001:db8::", 32],
  ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
]) BLOCKED.addSubnet(net, prefix, "ipv6");

async function checkHop(url) {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error(`refused ${url}: only https is allowed for pinned downloads`);
  if (u.port !== "" && u.port !== "443") throw new Error(`refused ${url}: only port 443 is allowed`);
  if (u.username || u.password) throw new Error(`refused ${url}: credentials in the URL`);
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true });
  for (const a of addresses) {
    if (BLOCKED.check(a.address, a.family === 6 ? "ipv6" : "ipv4")) {
      throw new Error(`refused ${url}: ${u.hostname} resolves to a blocked address`);
    }
  }
}

async function fetchOnce(url, dest, expected) {
  let current = url;
  for (let hop = 0; ; hop++) {
    await checkHop(current);
    const res = await fetch(current, {
      redirect: "manual",
      credentials: "omit",
      headers: { "User-Agent": USER_AGENT, Accept: "application/octet-stream" },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      if (hop >= MAX_REDIRECTS) throw new Error(`more than ${MAX_REDIRECTS} redirects from ${url}`);
      current = new URL(res.headers.get("location"), current).toString();
      await res.body?.cancel();
      continue;
    }
    if (!res.ok || !res.body) {
      const error = new Error(`${url} answered HTTP ${res.status}`);
      error.retryAfter = Number(res.headers.get("retry-after")) || 0;
      error.transient = res.status === 429 || res.status >= 500;
      await res.body?.cancel();
      throw error;
    }
    const declared = Number(res.headers.get("content-length"));
    if (declared && declared !== expected.bytes) {
      await res.body.cancel();
      throw new Error(`${url} declares ${declared} bytes, engine-lock.json pins ${expected.bytes}`);
    }
    const hash = createHash("sha256");
    let seen = 0;
    const meter = new Transform({
      transform(chunk, _enc, done) {
        seen += chunk.length;
        if (seen > expected.bytes) return done(new Error(`${url} sent more than the pinned ${expected.bytes} bytes`));
        hash.update(chunk);
        done(null, chunk);
      },
    });
    const part = `${dest}.part`;
    await pipeline(Readable.fromWeb(res.body), meter, createWriteStream(part));
    const sha = hash.digest("hex");
    if (seen !== expected.bytes || sha !== expected.sha256) {
      await rm(part, { force: true });
      throw new Error(`${url}: got ${seen} bytes with SHA-256 ${sha}; engine-lock.json pins ${expected.bytes} bytes, ${expected.sha256}`);
    }
    await rename(part, dest);
    return;
  }
}

// Fetch a pinned file into the cache unless the cached copy already matches engine-lock.json.
async function ensurePinned(url, dest, expected) {
  if (await fileMatches(dest, expected.sha256, expected.bytes)) return "cached";
  await mkdir(dirname(dest), { recursive: true });
  await rm(dest, { force: true });
  for (let attempt = 1; ; attempt++) {
    try {
      console.log(`Downloading ${url}`);
      await fetchOnce(url, dest, expected);
      return "downloaded";
    } catch (error) {
      const transient = error.transient ?? !/refused|pins|declares|more than/.test(String(error.message));
      if (!transient || attempt >= DOWNLOAD_ATTEMPTS) throw error;
      const backoff = Math.min(30_000, 1000 * 2 ** attempt + Math.floor(Math.random() * 500));
      const wait = Math.min(60_000, Math.max(backoff, (error.retryAfter || 0) * 1000));
      console.warn(`${error.message}; attempt ${attempt} of ${DOWNLOAD_ATTEMPTS}, retrying in ${wait} ms`);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

// ---------------------------------------------------------------- engine payload

async function readEngineLock() {
  const lock = JSON.parse(await readFile(join(webRoot, "engine-lock.json"), "utf8"));
  const hex64 = /^[0-9a-f]{64}$/;
  for (const f of [lock.pyodide.tarball, ...lock.pyodide.files, ...lock.wheels]) {
    if (!hex64.test(f.sha256) || !Number.isInteger(f.bytes)) {
      throw new Error(`engine-lock.json: ${f.file} needs a 64-character sha256 and a whole number of bytes`);
    }
  }
  return lock;
}

// Vendor only the payload files of the design's table from the pinned full tarball.
async function vendorPyodide(lock) {
  const files = lock.pyodide.files;
  const present = existsSync(vendorPyodideDir) ? await readdir(vendorPyodideDir) : [];
  for (const name of present) {
    if (!files.some((f) => f.file === name)) await rm(join(vendorPyodideDir, name), { recursive: true, force: true });
  }
  const missing = [];
  for (const f of files) {
    if (!(await fileMatches(join(vendorPyodideDir, f.file), f.sha256, f.bytes))) missing.push(f);
  }
  if (missing.length === 0) return "cached";

  const { tarball } = lock.pyodide;
  const tarPath = join(downloadsDir, tarball.file);
  await ensurePinned(tarball.url, tarPath, tarball);
  const extractDir = join(vendorDir, "pyodide-extract");
  await rm(extractDir, { recursive: true, force: true });
  await mkdir(extractDir, { recursive: true });
  // Relative paths only, so neither bsdtar nor GNU tar reads a drive letter as a host.
  const members = missing.map((f) => `${tarball.memberPrefix}${f.file}`);
  console.log(`Extracting ${members.length} files from ${tarball.file}`);
  execFileSync("tar", ["-xjf", `../downloads/${tarball.file}`, ...members], { cwd: extractDir, stdio: "inherit" });
  await mkdir(vendorPyodideDir, { recursive: true });
  for (const f of missing) {
    const from = join(extractDir, tarball.memberPrefix, f.file);
    if (!(await fileMatches(from, f.sha256, f.bytes))) {
      throw new Error(`${tarball.file}: ${f.file} does not match engine-lock.json (${f.sha256}, ${f.bytes} bytes)`);
    }
    await rm(join(vendorPyodideDir, f.file), { force: true });
    await rename(from, join(vendorPyodideDir, f.file));
  }
  await rm(extractDir, { recursive: true, force: true });
  return "extracted";
}

// The Pyodide package files must also equal the pinned release's own pyodide-lock.json.
async function checkPyodideLock(lock) {
  const pl = JSON.parse(await readFile(join(vendorPyodideDir, "pyodide-lock.json"), "utf8"));
  if (pl.info?.version !== lock.pyodide.version || pl.info?.python !== lock.pyodide.python) {
    throw new Error(`pyodide-lock.json is Pyodide ${pl.info?.version} with Python ${pl.info?.python}; engine-lock.json pins ${lock.pyodide.version} with ${lock.pyodide.python}`);
  }
  for (const f of lock.pyodide.files.filter((x) => x.kind === "package")) {
    const entry = pl.packages?.[f.package];
    if (!entry || entry.file_name !== f.file || entry.sha256 !== f.sha256) {
      throw new Error(`pyodide-lock.json entry for ${f.package} does not match engine-lock.json (${f.file})`);
    }
  }
}

async function vendorWheels(lock) {
  await mkdir(vendorWheelsDir, { recursive: true });
  for (const name of await readdir(vendorWheelsDir)) {
    if (!lock.wheels.some((w) => w.file === name)) await rm(join(vendorWheelsDir, name), { recursive: true, force: true });
  }
  for (const w of lock.wheels) {
    if (w.source !== "uv.lock") throw new Error(`engine-lock.json: ${w.file} must come from uv.lock`);
    await ensurePinned(w.url, join(vendorWheelsDir, w.file), w);
  }
}

// Task 6.1 (04:17.4): Source Sans 3 from its pinned release asset, unchanged, and the release
// tag's licence file shipped as OFL.txt with its bytes unchanged (design revision 7).
async function vendorFont(lock) {
  const font = lock.font;
  const hex64 = /^[0-9a-f]{64}$/;
  if (!font?.file || !hex64.test(font.sha256 ?? "") || !hex64.test(font.oflSha256 ?? "") || !Number.isInteger(font.bytes)) {
    throw new Error("engine-lock.json: font needs file, a 64-character sha256 and oflSha256, and a whole number of bytes");
  }
  const fontPath = join(vendorFontsDir, font.file);
  const oflPath = join(vendorFontsDir, "OFL.txt");
  if (await fileMatches(fontPath, font.sha256, font.bytes)
    && await fileMatches(oflPath, font.oflSha256, font.licence.bytes)) return { fontPath, oflPath };

  const assetPath = join(downloadsDir, `source-sans-${font.release}-${font.asset.url.split("/").pop()}`);
  const licencePath = join(downloadsDir, `source-sans-${font.release}-${font.licence.url.split("/").pop()}`);
  await ensurePinned(font.asset.url, assetPath, font.asset);
  await ensurePinned(font.licence.url, licencePath, font.licence);
  if (font.licence.sha256 !== font.oflSha256) {
    throw new Error("engine-lock.json: font.oflSha256 must equal font.licence.sha256 (OFL.txt ships unchanged)");
  }
  const member = zipEntries(await readFile(assetPath)).find((e) => e.name === font.asset.fontMember);
  if (!member) throw new Error(`${font.asset.url} has no ${font.asset.fontMember}`);
  const bytes = member.read();
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== font.bytes || sha !== font.sha256) {
    throw new Error(`${font.asset.fontMember}: ${bytes.length} bytes with SHA-256 ${sha}; engine-lock.json pins ${font.bytes} bytes, ${font.sha256}`);
  }
  await rm(vendorFontsDir, { recursive: true, force: true });
  await mkdir(vendorFontsDir, { recursive: true });
  await writeFile(fontPath, bytes);
  await copyFile(licencePath, oflPath);
  return { fontPath, oflPath };
}

function git(args) {
  return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
}

// uv build --wheel from services/pipeline; SOURCE_DATE_EPOCH from the commit keeps zip times stable.
async function buildUnghostWheel() {
  await rm(unghostBuildDir, { recursive: true, force: true });
  await mkdir(unghostBuildDir, { recursive: true });
  execFileSync("uv", ["build", "--wheel", "--out-dir", unghostBuildDir], {
    cwd: pipelineDir,
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, SOURCE_DATE_EPOCH: git(["log", "-1", "--format=%ct"]) },
  });
  const wheels = (await readdir(unghostBuildDir)).filter((n) => n.endsWith(".whl"));
  if (wheels.length !== 1 || !wheels[0].startsWith("unghost-")) {
    throw new Error(`uv build --wheel wrote ${wheels.length} wheels (${wheels.join(", ")}); expected one unghost wheel`);
  }
  const path = join(unghostBuildDir, wheels[0]);
  return { file: wheels[0], path, sha256: await sha256File(path) };
}

// The replay set: the manifest, every reply it names, its classes file, and the Deactivation
// File the demo commands pass with --deactivation-file. Names stay unchanged (design step 2).
async function readReplaySet() {
  const manifest = JSON.parse(await readFile(join(demoDir, "replay-synthetic.json"), "utf8"));
  const demo = JSON.parse(await readFile(join(demoDir, "demo-synthetic.json"), "utf8"));
  const recorded = new Map([[manifest.classes.file, manifest.classes.sha256]]);
  for (const r of manifest.requests) recorded.set(r.reply, r.sha256);
  const names = new Set(["replay-synthetic.json", ...recorded.keys()]);
  for (const l of demo.listings) {
    const m = /--deactivation-file\s+fixtures\/check-demo\/(\S+)/.exec(l.command);
    if (m) names.add(m[1]);
  }
  const hashes = {};
  for (const name of [...names].sort()) {
    if (name.includes("..") || name.startsWith("/")) throw new Error(`replay set name ${name} leaves fixtures/check-demo/`);
    hashes[name] = await sha256File(join(demoDir, name));
    if (recorded.has(name) && recorded.get(name) !== hashes[name]) {
      throw new Error(`fixtures/check-demo/${name} has SHA-256 ${hashes[name]}; replay-synthetic.json records ${recorded.get(name)}`);
    }
  }
  const listings = demo.listings.map((l) => {
    if (!l.listing.startsWith("fixtures/check-demo/")) throw new Error(`demo listing ${l.listing} is outside fixtures/check-demo/`);
    return l.listing.slice("fixtures/check-demo/".length);
  });
  return { hashes, demoFiles: ["demo-synthetic.json", ...listings] };
}

async function copyInto(fromDir, names, toDir) {
  for (const name of names) {
    await mkdir(dirname(join(toDir, name)), { recursive: true });
    await copyFile(join(fromDir, name), join(toDir, name));
  }
}

async function main() {
  const started = Date.now();
  const site = await readSiteContent();
  const { page } = site;
  const landing = await loadLanding(repoRoot);
  const buildConfig = JSON.parse(await readFile(join(webRoot, "build.config.json"), "utf8"));
  const lock = await readEngineLock();
  const commit = git(["rev-parse", "HEAD"]);
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`git rev-parse HEAD gave "${commit}", not a 40-character commit`);

  const pyodideState = await vendorPyodide(lock);
  await checkPyodideLock(lock);
  await vendorWheels(lock);
  const unghost = await buildUnghostWheel();
  const replay = await readReplaySet();
  const vendoredFont = await vendorFont(lock);

  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });
  await build({
    entryPoints: [`${webRoot}src/main.ts`],
    outfile: `${distDir}main.js`,
    define: { __SITE_CONTENT__: JSON.stringify(site) },
    bundle: true,
    format: "esm",
    target: "es2022",
    minify: true,
    legalComments: "none",
    logLevel: "warning",
  });
  // The check engine worker, a classic worker script (it loads pyodide.js with importScripts).
  // Task 2.5: the worker gets the package names, the wheel files and the payload sizes from
  // engine-lock.json and this build, so its install list and progress totals have one source.
  const sizeOf = async (path) => (await stat(path)).size;
  let replayBytes = 0;
  for (const name of Object.keys(replay.hashes)) replayBytes += await sizeOf(join(demoDir, name));
  const enginePayload = {
    packages: lock.pyodide.files.filter((f) => f.kind === "package").map((f) => f.package),
    wheels: [...lock.wheels.map((w) => w.file), unghost.file],
    bytes: {
      runtime: lock.pyodide.files.filter((f) => f.kind !== "package").reduce((n, f) => n + f.bytes, 0),
      packages: lock.pyodide.files.filter((f) => f.kind === "package").reduce((n, f) => n + f.bytes, 0),
      wheels: lock.wheels.reduce((n, w) => n + w.bytes, 0) + (await sizeOf(unghost.path)),
      replay: replayBytes,
    },
  };
  await build({
    entryPoints: [`${webRoot}src/engine/worker.ts`],
    outfile: `${distDir}worker.js`,
    define: { __ENGINE_PAYLOAD__: JSON.stringify(enginePayload) },
    bundle: true,
    format: "iife",
    target: "es2022",
    minify: true,
    legalComments: "none",
    logLevel: "warning",
  });
  // Task 6.3: one stylesheet, the tokens first, so the first screen makes one CSS request.
  const tokensCss = await readFile(`${webRoot}src/styles/tokens.css`, "utf8");
  const rulesCss = await readFile(`${webRoot}src/styles.css`, "utf8");
  await writeFile(`${distDir}styles.css`, `${tokensCss.trimEnd()}\n\n${rulesCss}`, "utf8");
  await mkdir(join(distDir, "fonts"), { recursive: true });
  await copyFile(vendoredFont.fontPath, join(distDir, "fonts", lock.font.file));
  await copyFile(vendoredFont.oflPath, join(distDir, "fonts", "OFL.txt"));
  // The same commit and Pyodide version build-info.json records below (04:11.3).
  await writeFile(`${distDir}index.html`, indexHtml(page, landing, { commit, pyodideVersion: lock.pyodide.version }), "utf8");

  // Engine payload into the output, each copy checked again against its pinned hash.
  const distPyodide = join(distDir, "pyodide");
  const distWheels = join(distDir, "wheels");
  await copyInto(vendorPyodideDir, lock.pyodide.files.map((f) => f.file), distPyodide);
  await copyInto(vendorWheelsDir, lock.wheels.map((w) => w.file), distWheels);
  await copyFile(unghost.path, join(distWheels, unghost.file));
  for (const f of [...lock.pyodide.files.map((x) => ({ ...x, dir: distPyodide })), ...lock.wheels.map((x) => ({ ...x, dir: distWheels }))]) {
    if (!(await fileMatches(join(f.dir, f.file), f.sha256, f.bytes))) throw new Error(`dist copy of ${f.file} does not match engine-lock.json`);
  }
  if ((await sha256File(join(distWheels, unghost.file))) !== unghost.sha256) throw new Error(`dist copy of ${unghost.file} changed`);

  await copyInto(demoDir, Object.keys(replay.hashes), join(distDir, "replay"));
  await copyInto(demoDir, replay.demoFiles, join(distDir, "demo"));
  await writeFile(join(distDir, "replay-hashes.json"), `${JSON.stringify(replay.hashes, null, 2)}\n`, "utf8");

  // Task 8.2 (04:19.2 to 04:19.12): the Build_Panel's counts and last ten evidence rows, read from
  // HEAD by scripts/web/build_evidence.py. It exits 1 on a ship-gate finding, or in CI on a working
  // copy that differs from HEAD, and then this build fails and publishes nothing.
  execFileSync("uv", ["run", "python", "scripts/web/build_evidence.py", "--out", join(distDir, "build-evidence.json")], {
    cwd: repoRoot,
    stdio: ["ignore", "inherit", "inherit"],
  });

  // design.md "Data models", build-info.json. The font hashes are the locked ones, which the font
  // gate checks against dist/fonts/; the measured sizes and timings stay null until the budget
  // tasks measure them.
  const buildInfo = {
    commit,
    pyodideVersion: lock.pyodide.version,
    unghostWheelSha256: unghost.sha256,
    fontSha256: lock.font.sha256,
    fontLicenceSha256: lock.font.oflSha256,
    repositoryUrl: buildConfig.repositoryUrl ?? null,
    enginePayloadBudgetBytes: buildConfig.enginePayloadBudgetBytes,
    firstScreenBytes: null,
    enginePayloadBytes: null,
    timeToReadyMs: null,
    slowestCheckMs: null,
    fallback: false,
  };
  await writeFile(join(distDir, "build-info.json"), `${JSON.stringify(buildInfo, null, 2)}\n`, "utf8");

  console.log(`Pyodide ${lock.pyodide.version}: ${pyodideState}; unghost wheel ${unghost.file} ${unghost.sha256}`);

  // Task 2.3: the build gates over dist/ and apps/web/ (04:12.7, 04:13.5, 04:17.8, 04:17.9, 04:19.16).
  const findings = await runGates({ webRoot });
  if (findings.length) {
    throw new Error(`Build gates failed with ${findings.length} findings; apps/web/dist/ must not be published:\n${formatFindings(findings)}`);
  }
  console.log("Build gates passed: inline-script, noindex, nucc, npi, repository-url, font");
  console.log(`Built apps/web/dist/ in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
