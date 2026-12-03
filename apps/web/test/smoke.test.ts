// Smoke test of the built page head (spec 04 task 2.1).
// Validates: 04:12.7, 04:13.1, 04:13.2, 04:13.6. Reads apps/web/dist/index.html and later.html, so run\n// `npm run build` first.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const indexPath = fileURLToPath(new URL("../dist/index.html", import.meta.url));
const laterPath = fileURLToPath(new URL("../dist/later.html", import.meta.url));
const tokensPath = fileURLToPath(new URL("../src/styles/tokens.css", import.meta.url));
const pagePath = fileURLToPath(new URL("../../../content/haunted-directory/page.json", import.meta.url));
const configPath = fileURLToPath(new URL("../build.config.json", import.meta.url));
// Spec 08 (decision 0005, 08:6.6): with an NPI forwarder URL, connect-src also names its origin.
const forwarder = (JSON.parse(readFileSync(configPath, "utf8")) as { npiForwarderUrl?: string }).npiForwarderUrl;

// The policy of design.md, "Content Security Policy and meta headers", in order.
const DESIGN_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  forwarder ? `connect-src 'self' ${new URL(forwarder).origin}` : "connect-src 'self'",
  "img-src 'self' data:",
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
];

function readIndex(): string {
  return readFileSync(indexPath, "utf8");
}

function headOf(html: string): string {
  const match = /<head>([\s\S]*?)<\/head>/i.exec(html);
  if (!match) throw new Error("dist/index.html has no <head> element");
  return match[1];
}

function attr(tag: string, name: string): string | null {
  const match = new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag);
  return match ? match[1] : null;
}

function metaTags(head: string): string[] {
  return head.match(/<meta\b[^>]*>/gi) ?? [];
}

describe("built index.html head", () => {
  test("the CSP meta element is the first child of head and holds the design's directives (04:13.1, 04:13.2)", () => {
    const head = headOf(readIndex());
    const first = /^\s*(<[^>]+>)/.exec(head);
    expect(first, "head has no first element").not.toBeNull();
    const tag = first![1];
    expect(tag.startsWith("<meta")).toBe(true);
    expect(attr(tag, "http-equiv")).toBe("Content-Security-Policy");
    const directives = (attr(tag, "content") ?? "")
      .split(";")
      .map((d) => d.trim().replace(/\s+/g, " "))
      .filter((d) => d.length > 0);
    expect(directives).toEqual(DESIGN_DIRECTIVES);
    expect(attr(tag, "content")).not.toContain("unsafe-inline");
  });

  test("the referrer meta element is strict-origin-when-cross-origin (04:13.2)", () => {
    const tags = metaTags(headOf(readIndex())).filter((t) => attr(t, "name") === "referrer");
    expect(tags).toHaveLength(1);
    expect(attr(tags[0], "content")).toBe("strict-origin-when-cross-origin");
  });

  test("the robots meta element is noindex (04:12.7)", () => {
    const tags = metaTags(headOf(readIndex())).filter((t) => attr(t, "name") === "robots");
    expect(tags).toHaveLength(1);
    expect(attr(tags[0], "content")).toBe("noindex");
  });

  test("the page has one script, one stylesheet, no inline script and one h1 from content", () => {
    const html = readIndex();
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
    expect(scripts).toHaveLength(1);
    expect(attr(scripts[0], "src")).not.toBeNull();
    expect(scripts[0]).toMatch(/<script\b[^>]*><\/script>/i);
    const sheets = (html.match(/<link\b[^>]*>/gi) ?? []).filter((t) => attr(t, "rel") === "stylesheet");
    expect(sheets).toHaveLength(1);
    const page = JSON.parse(readFileSync(pagePath, "utf8")) as { h1: string };
    const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => m[1]);
    expect(h1s).toEqual([page.h1]);
  });
});

// 04:13.6 (revision 12): the light theme's value of one token, from the first :root block.
function lightToken(name: string): string {
  const root = /:root\s*\{([^}]*)\}/.exec(readFileSync(tokensPath, "utf8"));
  const value = root ? new RegExp(`--${name}:\\s*([^;]+);`).exec(root[1]) : null;
  if (!value) throw new Error(`tokens.css has no light --${name}`);
  return value[1].trim();
}

describe("the inline icon (04:13.6)", () => {
  for (const [name, path] of [["index.html", indexPath], ["later.html", laterPath]] as const) {
    test(`dist/${name} has one icon link, a data: SVG in the light ground and ink`, () => {
      const head = headOf(readFileSync(path, "utf8"));
      const icons = (head.match(/<link\b[^>]*>/gi) ?? []).filter((t) => (attr(t, "rel") ?? "").split(/\s+/).includes("icon"));
      expect(icons).toHaveLength(1);
      const href = (attr(icons[0], "href") ?? "").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
      const prefix = "data:image/svg+xml,";
      expect(href.startsWith(prefix), href).toBe(true);
      const svg = decodeURIComponent(href.slice(prefix.length));
      expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*>/);
      expect(svg.toLowerCase()).toContain(`fill="${lightToken("ground").toLowerCase()}"`);
      expect(svg.toLowerCase()).toContain(`fill="${lightToken("ink").toLowerCase()}"`);
      expect(svg).not.toMatch(/<script|\bon[a-z]+=|href=|<image|<foreignObject|url\(/i);
    });
  }
});
