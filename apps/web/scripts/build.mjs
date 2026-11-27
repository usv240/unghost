// Build the Haunted Directory static site into apps/web/dist/ (spec 04, design "The build").
// Task 2.1: index.html with the CSP meta element first in <head>, one script, one stylesheet
// and the h1 from content/haunted-directory/page.json. Later tasks add the engine payload.
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const distDir = `${webRoot}dist/`;
const pageContentPath = `${repoRoot}content/haunted-directory/page.json`;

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

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function readPageContent() {
  const page = JSON.parse(await readFile(pageContentPath, "utf8"));
  for (const key of ["title", "h1"]) {
    if (typeof page[key] !== "string" || page[key].trim() === "") {
      throw new Error(`content/haunted-directory/page.json: "${key}" must be a non-empty string`);
    }
  }
  if ([...page.h1].length > H1_MAX_CHARS) {
    throw new Error(`content/haunted-directory/page.json: "h1" is longer than ${H1_MAX_CHARS} characters (04:9.1)`);
  }
  return page;
}

function indexHtml(page) {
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
    "<main>",
    `<h1>${escapeHtml(page.h1)}</h1>`,
    "</main>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

async function main() {
  const page = await readPageContent();
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });
  await build({
    entryPoints: [`${webRoot}src/main.ts`],
    outfile: `${distDir}main.js`,
    bundle: true,
    format: "esm",
    target: "es2022",
    minify: true,
    legalComments: "none",
    logLevel: "warning",
  });
  await copyFile(`${webRoot}src/styles.css`, `${distDir}styles.css`);
  await writeFile(`${distDir}index.html`, indexHtml(page), "utf8");
  console.log("Built apps/web/dist/index.html, main.js and styles.css");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
