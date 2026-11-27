// Local static server for apps/web/dist/ (npm run preview). node:http only, no dependency.
// Serves its own files only, bound to 127.0.0.1, GET and HEAD only. Not for production:
// GitHub Pages hosts the site (design "Hosting and CI").
import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HOST = "127.0.0.1";
const DEFAULT_PORT = 4173;

export const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".whl": "application/zip",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", ...headers });
  res.end(body);
}

// Resolve a request path to a file under root, or null if it leaves root or is not a file.
export async function resolveFile(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const rootReal = await realpath(root);
  let candidate = resolve(rootReal, `.${decoded.startsWith("/") ? decoded : `/${decoded}`}`);
  if (candidate !== rootReal && !candidate.startsWith(rootReal + sep)) return null;
  try {
    if ((await stat(candidate)).isDirectory()) candidate = resolve(candidate, "index.html");
    const real = await realpath(candidate);
    if (!real.startsWith(rootReal + sep)) return null;
    return (await stat(real)).isFile() ? real : null;
  } catch {
    return null;
  }
}

export function createStaticServer(root) {
  return createServer(async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      send(res, 405, "Method not allowed\n", { Allow: "GET, HEAD" });
      return;
    }
    try {
      const file = await resolveFile(root, req.url ?? "/");
      if (!file) {
        send(res, 404, "Not found\n");
        return;
      }
      const size = (await stat(file)).size;
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
        "Content-Length": String(size),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      createReadStream(file)
        .on("error", () => res.destroy())
        .pipe(res);
    } catch {
      if (!res.headersSent) send(res, 500, "The file could not be read. Run npm run build and try again.\n");
      else res.destroy();
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL("../dist/", import.meta.url));
  const port = Number.parseInt(process.env.PORT ?? "", 10) || DEFAULT_PORT;
  createStaticServer(root).listen(port, HOST, () => {
    console.log(`Serving apps/web/dist/ at http://${HOST}:${port}/`);
  });
}
