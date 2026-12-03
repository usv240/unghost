// The static half of the copy-source test of 04:7.11 (spec 04 task 5.1): no visitor-facing text
// in apps/web/src/**/*.ts. Every string and template literal of every file is read with the
// TypeScript compiler's own scanner. TypeScript 7 (the version in package.json) ships no parser in
// JavaScript, only the scanner of `typescript/unstable/ast/scanner`, so this file tracks the two
// places a scanner needs context: a `/` that starts a regular expression, and the `}` that ends a
// template substitution. Comments are trivia and are skipped.
// A literal fails when it holds a word of two or more letters, a space and another word. The
// short list below names each literal that does and is never shown to a visitor, with its file
// and why; an entry that matches nothing fails too, so the list cannot go stale.
// `.ts` stays outside copy_lint.py and the copy-rules matcher (04:7.9, 04:7.10 unchanged).
// Validates: 04:7.6 (page copy lives in content/, so none is in the source), 04:7.11.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { SyntaxKind } from "typescript/unstable/ast";
import { createScanner } from "typescript/unstable/ast/scanner";

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const srcRoot = join(webRoot, "src");

// Literals that are not visitor text. `file` is relative to apps/web/src, with forward slashes;
// `includes` is a part of the literal's text.
const NOT_VISITOR_TEXT: readonly { file: string; includes: string; why: string }[] = [
  { file: "engine/argv.ts", includes: "demo command of ", why: "Error message for a broken demo manifest; the page shows only the error class (04:8.7)" },
  { file: "engine/argv.ts", includes: " does not start with ", why: "the same Error message" },
  { file: "engine/argv.ts", includes: " names listing ", why: "the same Error message" },
  { file: "engine/worker.ts", includes: "def _unghost_engine_link(", why: "the Python source the worker runs in Pyodide" },
  { file: "engine/worker.ts", includes: "the check failed: ", why: "a regular expression inside the Python source, matched against stderr" },
  { file: "ui/date.ts", includes: "not an ISO 8601 date", why: "RangeError message for a value that is not a date; never shown" },
  { file: "ui/paste-box.ts", includes: "not accepting", why: "a spec 02 accepting value (02:1.1), the value of a form option; its words come from page.json (task 16.8)" },
  { file: "ui/paste-box.ts", includes: "accepting in some locations", why: "the same, the third spec 02 accepting value" },
  { file: "ui/content.ts", includes: "not accepting", why: "the same value as a key of the PasteWords type (task 16.8)" },
  { file: "ui/content.ts", includes: "accepting in some locations", why: "the same" },
];

const TWO_WORDS = /\p{L}{2,} \p{L}/u;

// Tokens after which a `/` divides; after anything else it starts a regular expression.
const ENDS_EXPRESSION: ReadonlySet<SyntaxKind> = new Set([
  SyntaxKind.Identifier, SyntaxKind.PrivateIdentifier, SyntaxKind.NumericLiteral, SyntaxKind.BigIntLiteral,
  SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral, SyntaxKind.TemplateTail,
  SyntaxKind.RegularExpressionLiteral, SyntaxKind.CloseParenToken, SyntaxKind.CloseBracketToken,
  SyntaxKind.CloseBraceToken, SyntaxKind.PlusPlusToken, SyntaxKind.MinusMinusToken,
  SyntaxKind.ThisKeyword, SyntaxKind.SuperKeyword, SyntaxKind.TrueKeyword, SyntaxKind.FalseKeyword, SyntaxKind.NullKeyword,
]);
const LITERALS: ReadonlySet<SyntaxKind> = new Set([
  SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral,
  SyntaxKind.TemplateHead, SyntaxKind.TemplateMiddle, SyntaxKind.TemplateTail,
]);

interface Literal {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

function tsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return tsFiles(p);
    return e.isFile() && e.name.endsWith(".ts") ? [p] : [];
  });
}

// Every string literal and template part of a file, cooked, with its line.
function literals(path: string): Literal[] {
  const text = readFileSync(path, "utf8");
  const file = relative(srcRoot, path).split("\\").join("/");
  const scanner = createScanner(true);
  scanner.setText(text);
  const braces: ("brace" | "template")[] = [];
  const out: Literal[] = [];
  let previous: SyntaxKind = SyntaxKind.Unknown;
  for (let kind = scanner.scan(); kind !== SyntaxKind.EndOfFile; kind = scanner.scan()) {
    if ((kind === SyntaxKind.SlashToken || kind === SyntaxKind.SlashEqualsToken) && !ENDS_EXPRESSION.has(previous)) {
      kind = scanner.reScanSlashToken();
    } else if (kind === SyntaxKind.OpenBraceToken) {
      braces.push("brace");
    } else if (kind === SyntaxKind.CloseBraceToken) {
      if (braces.pop() === "template") kind = scanner.reScanTemplateToken(false);
    }
    if (kind === SyntaxKind.TemplateHead || kind === SyntaxKind.TemplateMiddle) braces.push("template");
    if (LITERALS.has(kind)) {
      const line = text.slice(0, scanner.getTokenStart()).split("\n").length;
      out.push({ file, line, text: scanner.getTokenValue() });
    }
    previous = kind;
  }
  return out;
}

const allowed = (l: Literal): boolean => NOT_VISITOR_TEXT.some((a) => a.file === l.file && l.text.includes(a.includes));

describe("no visitor-facing text in apps/web/src (04:7.11)", () => {
  const files = tsFiles(srcRoot);
  const found = files.flatMap(literals);

  test("the scan reads every source file and finds literals", () => {
    expect(files.length).toBeGreaterThan(0);
    expect(found.length).toBeGreaterThan(files.length);
    // The scanner reads template parts and regular expressions as the parser would: a known
    // template literal of date.ts is split into its parts, and no regular expression is a literal.
    expect(found.some((l) => l.file === "ui/date.ts" && l.text === ", ")).toBe(true);
  });

  test("no string or template literal holds two words, outside the listed non-visitor strings", () => {
    const bad = found.filter((l) => TWO_WORDS.test(l.text) && !allowed(l)).map((l) => `${l.file}:${l.line}: ${JSON.stringify(l.text.slice(0, 80))}`);
    expect(bad).toEqual([]);
  });

  test("every listed non-visitor string still exists", () => {
    const stale = NOT_VISITOR_TEXT.filter((a) => !found.some((l) => l.file === a.file && l.text.includes(a.includes)));
    expect(stale).toEqual([]);
  });
});
