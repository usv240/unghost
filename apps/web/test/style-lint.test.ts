// The style lint of spec 04 task 6.2 (04:4.10): the stylesheet uses only the tokens and rules of
// .kiro/steering/design-system.md. Static checks over the two source files the build joins into
// dist/styles.css: src/styles/tokens.css (the tokens, first) and src/styles.css (the rules).
// Validates: 04:4.10, 04:4.11, 04:14.6.
//
// Contract fixed here for task 6.3:
// - tokens.css holds only custom property declarations, in two blocks: `:root` (the light
//   theme) and `:root[data-theme="dark"]`. Task 16.4 (04:12.10) removed the third,
//   `@media (prefers-color-scheme: dark)`: the page is light on every first visit. The
//   design-system colour tokens take the values of its table, the light values in the first block
//   and the dark values in the other. Spec 04 sets
//   --surface, --surface-2, --ink-muted, --ok, --warn, --bad and --focus in both. The motion
//   tokens and --radius are in `:root`, with the design-system values.
// - styles.css holds no raw colour: no hex value, no colour function, and no named colour in a
//   colour property. Every var() it uses names a token tokens.css defines.
// - --accent appears only as the background of the `.primary` rule (the one primary action,
//   "Check the directory"), with --accent-ink as its text colour.
// - Every border-radius is var(--radius) or 0. No gradient, backdrop-filter, resting box-shadow,
//   border (a hairline box), uppercase text or positive letter-spacing (an eyebrow label). An
//   outline appears only in a :focus-visible rule, 2px solid var(--focus) at a 2px offset.
// - Every :hover rule sits inside `@media (hover: hover) and (pointer: fine)`.
// - Motion animates transform and opacity only: every transition names only transform or
//   opacity, every @keyframes declares only transform or opacity, except `ghost-fade`, the
//   signature move of design-system.md, which declares opacity and a blur filter of 0 to 2px.
//   `ghost-fade` runs 400ms with var(--ease-in-out).
// - `@media (prefers-reduced-motion: reduce)` sets animation: none, transition: none and
//   filter: none on the card surface (.card::before), so drift, fade and blur stop and the
//   opacity of the end state stays (design-system.md, "Signature move").
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const tokensPath = join(webRoot, "src", "styles", "tokens.css");
const stylesPath = join(webRoot, "src", "styles.css");
// Task 16.12 (04:16.11): the later styles, which the build writes as dist/later.css, are held to
// the same rules.
const laterStylesPath = join(webRoot, "src", "styles", "later.css");

// ---------------------------------------------------------------------------------------------
// A small CSS reader: blocks with their prelude, declarations and nested blocks.

interface Decl { readonly prop: string; readonly value: string }
interface Block {
  readonly prelude: string;
  readonly decls: Decl[];
  readonly children: Block[];
  readonly parents: readonly string[];
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function splitDecls(body: string): Decl[] {
  const out: Decl[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = "";
  const push = (): void => {
    const i = cur.indexOf(":");
    if (i > 0) out.push({ prop: cur.slice(0, i).trim().toLowerCase(), value: cur.slice(i + 1).trim() });
    cur = "";
  };
  for (const ch of body) {
    if (quote) { if (ch === quote) quote = null; cur += ch; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === ";" && depth === 0) { push(); continue; }
    cur += ch;
  }
  if (cur.trim()) push();
  return out;
}

function parse(css: string, parents: readonly string[] = []): Block[] {
  const blocks: Block[] = [];
  let i = 0;
  const text = stripComments(css);
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const prelude = text.slice(i, open).trim().replace(/\s+/g, " ");
    let depth = 1;
    let j = open + 1;
    for (; j < text.length && depth > 0; j++) {
      if (text[j] === "{") depth++;
      else if (text[j] === "}") depth--;
    }
    const body = text.slice(open + 1, j - 1);
    // A body that holds a block (@media, @keyframes) is read as nested blocks; any other as declarations.
    if (body.includes("{")) blocks.push({ prelude, decls: [], children: parse(body, [...parents, prelude]), parents });
    else blocks.push({ prelude, decls: splitDecls(body), children: [], parents });
    i = j;
  }
  return blocks;
}

function flat(blocks: readonly Block[]): Block[] {
  return blocks.flatMap((b) => [b, ...flat(b.children)]);
}

const tokensCss = readFileSync(tokensPath, "utf8");
const stylesCss = `${readFileSync(stylesPath, "utf8")}\n${readFileSync(laterStylesPath, "utf8")}`;
const tokenBlocks = flat(parse(tokensCss));
const styleBlocks = flat(parse(stylesCss));
// Declarations of style rules, not of @keyframes or @font-face.
const ruleBlocks = styleBlocks.filter((b) => !b.prelude.startsWith("@") && !b.parents.some((p) => /^@keyframes/i.test(p)));
const keyframes = styleBlocks.filter((b) => /^@keyframes\b/i.test(b.prelude));

// ---------------------------------------------------------------------------------------------
// The design-system tables.

const designSystem = readFileSync(join(repoRoot, ".kiro", "steering", "design-system.md"), "utf8");

// | `--token` | dark | light | note |, the first hex value of each cell.
function colourTable(): Map<string, { dark: string; light: string }> {
  const out = new Map<string, { dark: string; light: string }>();
  for (const line of designSystem.split(/\r?\n/)) {
    const m = /^\| `(--[a-z0-9-]+)` \| ([^|]*) \| ([^|]*) \|/.exec(line);
    if (!m) continue;
    const dark = /#[0-9A-Fa-f]{6}/.exec(m[2]!)?.[0];
    const light = /#[0-9A-Fa-f]{6}/.exec(m[3]!)?.[0];
    if (dark && light) out.set(m[1]!, { dark: dark.toLowerCase(), light: light.toLowerCase() });
  }
  return out;
}

// `--ease-out: cubic-bezier(...)` and the duration tokens of "Motion tokens".
function motionTokens(): Map<string, string> {
  const line = designSystem.split(/\r?\n/).find((l) => l.startsWith("Motion tokens:")) ?? "";
  return new Map([...line.matchAll(/`(--[a-z-]+): ([^`]+)`/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

const COLOURS = colourTable();
const MOTION = motionTokens();
const SPEC04 = ["--surface", "--surface-2", "--ink-muted", "--ok", "--warn", "--bad", "--focus"];

const LIGHT = ":root";
const DARK = ':root[data-theme="dark"]';

function tokenBlock(selector: string, inMedia: boolean): Block | undefined {
  return tokenBlocks.find((b) => b.prelude === selector && (inMedia ? b.parents.some((p) => /prefers-color-scheme: ?dark/.test(p)) : b.parents.length === 0));
}

function declsOf(block: Block | undefined): Map<string, string> {
  return new Map((block?.decls ?? []).map((d) => [d.prop, d.value]));
}

const defined = new Set(tokenBlocks.flatMap((b) => b.decls.map((d) => d.prop)).filter((p) => p.startsWith("--")));
const varsIn = (value: string): string[] => [...value.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)].map((m) => m[1]!.toLowerCase());

const COLOUR_PROPS = /^(color|background|background-color|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|fill|stroke|text-decoration|text-decoration-color|caret-color|accent-color|column-rule|column-rule-color)$/;
// Keywords that are not colours: "solid" and "dashed" are border styles (dashed added with design revision 9).
const COLOUR_KEYWORDS = new Set(["transparent", "currentcolor", "inherit", "initial", "unset", "revert", "none", "solid", "dashed", "auto", "0"]);

// ---------------------------------------------------------------------------------------------

describe("tokens (04:4.10)", () => {
  test("tokens.css holds only custom properties, in the light and dark blocks", () => {
    for (const b of tokenBlocks.filter((x) => x.decls.length > 0)) {
      expect([LIGHT, DARK], b.prelude).toContain(b.prelude);
      for (const d of b.decls) expect(d.prop, `${b.prelude} ${d.prop}`).toMatch(/^--/);
    }
    expect(tokenBlock(LIGHT, false), ":root").toBeDefined();
    expect(tokenBlock(DARK, false), DARK).toBeDefined();
  });

  test("the design-system colour tokens have the values of its table in both themes", () => {
    expect(COLOURS.size).toBeGreaterThanOrEqual(5);
    const light = declsOf(tokenBlock(LIGHT, false));
    const dark = declsOf(tokenBlock(DARK, false));
    for (const [name, v] of COLOURS) {
      expect(light.get(name)?.toLowerCase(), `light ${name}`).toBe(v.light);
      expect(dark.get(name)?.toLowerCase(), `dark ${name}`).toBe(v.dark);
    }
  });

  test("spec 04 sets --surface, --surface-2, --ink-muted, --ok, --warn, --bad and --focus in every theme block", () => {
    for (const [selector, media] of [[LIGHT, false], [DARK, false]] as const) {
      const d = declsOf(tokenBlock(selector, media));
      for (const name of SPEC04) expect(d.get(name), `${selector} ${name}`).toBeTruthy();
    }
  });

  test("--radius is 0 and the motion tokens have the design-system values", () => {
    const root = declsOf(tokenBlock(LIGHT, false));
    expect(root.get("--radius")).toBe("0");
    expect(MOTION.size).toBe(6);
    for (const [name, value] of MOTION) expect(root.get(name), name).toBe(value);
  });

  // Design revision 9: the dark surfaces stand clearly apart from the ground, and every contrast
  // rule of design-system.md still holds on them, computed from the token values.
  test("the dark surfaces stand apart from the ground, and the contrast rules hold on every surface in both themes", () => {
    const hex = (v: string | undefined): number[] => {
      const m = /^#([0-9a-f]{6})$/i.exec((v ?? "").trim());
      if (!m) throw new Error(`not a hex colour: ${v}`);
      return [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16));
    };
    const lum = (c: number[]): number => {
      const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: string | undefined, b: string | undefined): number => {
      const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p);
      return (x! + 0.05) / (y! + 0.05);
    };
    const light = declsOf(tokenBlock(LIGHT, false));
    const dark = new Map([...light, ...declsOf(tokenBlock(DARK, false))]);
    expect(ratio(dark.get("--surface"), dark.get("--ground")), "dark --surface against the ground").toBeGreaterThanOrEqual(1.25);
    expect(ratio(dark.get("--surface-2"), dark.get("--ground")), "dark --surface-2 against the ground").toBeGreaterThanOrEqual(1.4);
    for (const [theme, t] of [["light", light], ["dark", dark]] as const) {
      for (const bg of ["--ground", "--surface", "--surface-2"]) {
        expect(ratio(t.get("--ink"), t.get(bg)), `${theme} --ink on ${bg}`).toBeGreaterThanOrEqual(7);
        for (const fg of ["--ink-muted", "--ok", "--warn", "--bad", "--accent-line"]) {
          expect(ratio(t.get(fg), t.get(bg)), `${theme} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(ratio(t.get("--ink-muted"), t.get("--ground")), `${theme} --ink-muted on the ground, the ghost listing text`).toBeGreaterThanOrEqual(7);
    }
  });

  // Task 16.4 (04:12.10): light on every first visit, whatever the system setting.
  test("neither stylesheet holds a prefers-color-scheme block", () => {
    expect(stripComments(tokensCss)).not.toMatch(/prefers-color-scheme/);
    expect(stripComments(stylesCss)).not.toMatch(/prefers-color-scheme/);
  });
});

describe("rules (04:4.10)", () => {
  test("styles.css holds no raw colour and uses only defined tokens", () => {
    expect(stripComments(stylesCss)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(stripComments(stylesCss)).not.toMatch(/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i);
    for (const b of ruleBlocks) {
      for (const d of b.decls) {
        for (const v of varsIn(d.value)) expect(defined.has(v), `${b.prelude} { ${d.prop}: ${d.value} } uses ${v}`).toBe(true);
        if (!COLOUR_PROPS.test(d.prop)) continue;
        // Tokens and lengths out (the "px" of "2px" is a unit, not a colour); every word left is a keyword.
        const words = d.value.replace(/var\([^)]*\)/g, " ").replace(/(^|[\s,(])-?\d*\.?\d+[a-z%]*/gi, " ").match(/[a-z][a-z-]*/gi) ?? [];
        for (const w of words) expect(COLOUR_KEYWORDS.has(w.toLowerCase()), `${b.prelude} { ${d.prop}: ${d.value} }`).toBe(true);
      }
    }
  });

  test("--accent is only the background of .primary, with --accent-ink text", () => {
    const uses = ruleBlocks.flatMap((b) => b.decls.filter((d) => varsIn(d.value).includes("--accent")).map((d) => ({ b, d })));
    expect(uses.length).toBeGreaterThan(0);
    for (const { b, d } of uses) {
      expect(b.prelude.split(",").every((s) => /^\.primary(:[a-z-]+)*$/.test(s.trim())), b.prelude).toBe(true);
      expect(["background", "background-color"], `${b.prelude} ${d.prop}`).toContain(d.prop);
    }
    const primary = ruleBlocks.find((b) => b.prelude === ".primary");
    expect(primary?.decls.find((d) => d.prop === "color")?.value).toBe("var(--accent-ink)");
  });

  test("square corners, no gradient, glass, resting shadow, hairline box or eyebrow label", () => {
    for (const b of ruleBlocks) {
      for (const d of b.decls) {
        const where = `${b.prelude} { ${d.prop}: ${d.value} }`;
        if (d.prop === "border-radius") expect(["var(--radius)", "0"], where).toContain(d.value);
        expect(d.value, where).not.toMatch(/gradient\(/i);
        expect(d.prop, where).not.toBe("backdrop-filter");
        if (d.prop === "box-shadow") expect(d.value, where).toBe("none");
        // Design revision 9: a card or control border is 2px or more, solid or dashed, in a token
        // colour; a 1px or hairline border (design-system.md, "a hairline, a 1px box") still fails.
        if (/^border(-(top|right|bottom|left))?$/.test(d.prop) && !["0", "none"].includes(d.value)) {
          expect(d.value, where).toMatch(/^([2-9]|[1-9]\d)px (solid|dashed) var\(--[a-z0-9-]+\)$/);
        }
        if (/^border(-(top|right|bottom|left))?-width$/.test(d.prop)) expect(d.value, where).toMatch(/^(0|([2-9]|[1-9]\d)px)$/);
        if (/^border(-(top|right|bottom|left))?-style$/.test(d.prop)) expect(["none", "solid", "dashed"], where).toContain(d.value);
        if (d.prop === "text-transform") expect(["none"], where).toContain(d.value);
        if (d.prop === "letter-spacing") expect(d.value.startsWith("-") || d.value === "0" || d.value === "normal", where).toBe(true);
      }
    }
  });

  test("an outline is only the focus ring: 2px solid var(--focus) at a 2px offset, in :focus-visible", () => {
    const rings = ruleBlocks.filter((b) => b.decls.some((d) => d.prop.startsWith("outline") && d.value !== "none" && d.value !== "0"));
    expect(rings.length).toBeGreaterThan(0);
    for (const b of rings) {
      expect(b.prelude, "an outline outside :focus-visible").toMatch(/:focus-visible/);
      const d = declsOf(b);
      expect(d.get("outline")).toBe("2px solid var(--focus)");
      expect(d.get("outline-offset")).toBe("2px");
    }
  });

  test("every :hover rule is inside @media (hover: hover) and (pointer: fine)", () => {
    for (const b of ruleBlocks.filter((x) => /:hover/.test(x.prelude))) {
      expect(b.parents.some((p) => /\(hover: ?hover\) and \(pointer: ?fine\)/.test(p)), b.prelude).toBe(true);
    }
  });
});

describe("motion (04:4.10, 04:4.11, 04:14.6)", () => {
  test("transitions name only transform or opacity", () => {
    for (const b of ruleBlocks) {
      for (const d of b.decls) {
        if (d.prop === "transition-property") {
          for (const p of d.value.split(",")) expect(["transform", "opacity", "none"], `${b.prelude} ${d.value}`).toContain(p.trim());
        }
        if (d.prop === "transition" && d.value !== "none") {
          for (const part of d.value.split(",")) {
            expect(["transform", "opacity"], `${b.prelude} { transition: ${d.value} }`).toContain(part.trim().split(/\s+/)[0]);
          }
        }
      }
    }
  });

  test("keyframes animate transform or opacity only; ghost-fade adds a blur of 0 to 2px", () => {
    expect(keyframes.map((k) => k.prelude)).toContain("@keyframes ghost-fade");
    for (const k of keyframes) {
      const fade = k.prelude === "@keyframes ghost-fade";
      for (const frame of k.children) {
        for (const d of frame.decls) {
          const where = `${k.prelude} ${frame.prelude} { ${d.prop}: ${d.value} }`;
          if (fade && d.prop === "filter") expect(["blur(0)", "blur(0px)", "blur(2px)"], where).toContain(d.value);
          else expect(["transform", "opacity"], where).toContain(d.prop);
        }
      }
    }
    const fade = keyframes.find((k) => k.prelude === "@keyframes ghost-fade")!;
    const props = new Set(fade.children.flatMap((f) => f.decls.map((d) => d.prop)));
    expect([...props].sort()).toEqual(["filter", "opacity"]);
  });

  test("ghost-fade runs 400ms with var(--ease-in-out)", () => {
    const uses = ruleBlocks.flatMap((b) => b.decls.filter((d) => /^animation(-name)?$/.test(d.prop) && /\bghost-fade\b/.test(d.value)).map((d) => ({ b, d })));
    expect(uses.length).toBeGreaterThan(0);
    for (const { b, d } of uses) {
      const all = declsOf(b);
      const shorthand = d.prop === "animation" ? d.value : `${all.get("animation-duration") ?? ""} ${all.get("animation-timing-function") ?? ""}`;
      expect(shorthand, b.prelude).toMatch(/\b400ms\b/);
      expect(shorthand, b.prelude).toContain("var(--ease-in-out)");
    }
  });

  test("reduced motion stops animation, transition and blur on the card surface", () => {
    const reduced = ruleBlocks.filter((b) => b.parents.some((p) => /prefers-reduced-motion: ?reduce/.test(p)));
    const surface = reduced.find((b) => b.prelude.split(",").some((s) => s.trim() === ".card::before"));
    expect(surface, ".card::before inside @media (prefers-reduced-motion: reduce)").toBeDefined();
    const d = declsOf(surface);
    expect(d.get("animation")).toBe("none");
    expect(d.get("transition")).toBe("none");
    expect(d.get("filter")).toBe("none");
  });
});
