// The built page as a visitor gets it once the later part has loaded (spec 04 task 16.12,
// decision 0004, 04:16.11): dist/index.html with the static sections of dist/later.html put in
// their placeholders by the page's own fillLater. Run `npm run build` first.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { fillLater } from "../../src/ui/later-sections.ts";

const dist = fileURLToPath(new URL("../../dist/", import.meta.url));

export function readDist(name: string): string {
  const path = join(dist, name);
  if (!existsSync(path)) throw new Error(`apps/web/dist/${name} is missing: run npm run build first`);
  return readFileSync(path, "utf8");
}

export function builtPage(): JSDOM {
  const dom = new JSDOM(readDist("index.html"));
  fillLater(dom.window.document, new JSDOM(readDist("later.html")).window.document);
  return dom;
}
