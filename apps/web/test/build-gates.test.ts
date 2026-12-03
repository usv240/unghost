// Build gates test (spec 04 task 2.3).
// Validates: 04:12.2, 04:12.7, 04:13.3, 04:13.5, 04:17.8, 04:17.9, 04:19.16.
// Each example runs the gates of scripts/gates.mjs over a temporary copy of apps/web/ (dist/ included,
// node_modules/ and vendor/ left out) with one bad file planted, and expects a finding that names the
// file. The clean copy of the real build must pass. Run after `npm run build`.
// Planted values are assembled from parts, so this file itself holds no repository URL, no NPI and no
// NUCC-format code for the gates or the pre-commit linters to find.
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
// @ts-expect-error plain ESM build script, no type declarations
import { runGates } from "../scripts/gates.mjs";

interface Finding { gate: string; file: string; detail: string }

const webRoot = fileURLToPath(new URL("..", import.meta.url));
const designPath = fileURLToPath(new URL("../../../.kiro/specs/04-haunted-directory/design.md", import.meta.url));
const SKIP_TOP = new Set(["node_modules", "vendor"]);

let temps: string[] = [];
afterEach(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true });
  temps = [];
});

function copyWeb(): string {
  if (!existsSync(join(webRoot, "dist", "index.html"))) throw new Error("run npm run build first: apps/web/dist/ is missing");
  const root = mkdtempSync(join(tmpdir(), "unghost-gates-"));
  temps.push(root);
  cpSync(webRoot, root, {
    recursive: true,
    filter: (src) => {
      const rel = relative(webRoot, src);
      return rel === "" || !SKIP_TOP.has(rel.split(sep)[0]);
    },
  });
  return root;
}

async function gates(root: string): Promise<Finding[]> {
  return (await runGates({ webRoot: root })) as Finding[];
}

function plant(root: string, rel: string, text: string): void {
  writeFileSync(join(root, ...rel.split("/")), text, "utf8");
}

function editIndex(root: string, edit: (html: string) => string): void {
  const path = join(root, "dist", "index.html");
  writeFileSync(path, edit(readFileSync(path, "utf8")), "utf8");
}

function expectOnly(findings: Finding[], gate: string, file: string): void {
  expect(findings.length, JSON.stringify(findings)).toBeGreaterThan(0);
  expect(findings.map((f) => [f.gate, f.file])).toEqual(findings.map(() => [gate, file]));
  for (const f of findings) expect(f.detail).toContain(file);
}

const FORGE = ["github", "com"].join(".");
const NPI_ONE = ["1", "234567893"].join("");
const NUCC_FORMAT = ["2084", "P0800", "X"].join("");

describe("build gates", () => {
  test("the clean build passes every gate", async () => {
    expect(await gates(copyWeb())).toEqual([]);
  });

  test("04:13.5 | an inline <script> with content fails, naming the file", async () => {
    const root = copyWeb();
    editIndex(root, (h) => h.replace("</body>", "<script>document.title = 1</script>\n</body>"));
    expectOnly(await gates(root), "inline-script", "dist/index.html");
  });

  test("04:13.5 | an inline event handler attribute fails, naming the file", async () => {
    const root = copyWeb();
    editIndex(root, (h) => h.replace("<main>", '<main onclick="void 0">'));
    expectOnly(await gates(root), "inline-script", "dist/index.html");
  });

  test("04:13.5 | a javascript: URL fails, naming the file", async () => {
    const root = copyWeb();
    plant(root, "dist/other.html", [
      "<!doctype html><html><head>",
      '<meta name="robots" content="noindex">',
      "</head><body><a href=\" JavaScript:void(0)\">x</a></body></html>",
    ].join("\n"));
    expectOnly(await gates(root), "inline-script", "dist/other.html");
  });

  test("04:17.8 | a file under a nucc path fails, naming the file", async () => {
    const root = copyWeb();
    cpSync(join(root, "dist", "styles.css"), join(root, "dist", "nucc", "styles.css"), { recursive: true });
    expectOnly(await gates(root), "nucc", "dist/nucc/styles.css");
  });

  test("04:17.8 | a NUCC-format taxonomy code fails, naming the file; the synthetic SYN codes pass", async () => {
    const root = copyWeb();
    plant(root, "dist/replay/taxonomy-classes-synthetic.csv",
      `code,class,rule\nSYNMH0001X,mental_health,synthetic demo code\n${NUCC_FORMAT},mental_health,planted\n`);
    expectOnly(await gates(root), "nucc", "dist/replay/taxonomy-classes-synthetic.csv");
  });

  test("04:17.9, 04:12.2 | an NPI field value starting with 1 fails, naming the file", async () => {
    const root = copyWeb();
    const path = join(root, "dist", "demo", "listings", "records-match-synthetic.json");
    const listing = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    writeFileSync(path, JSON.stringify({ ...listing, npi: NPI_ONE }), "utf8");
    expectOnly(await gates(root), "npi", "dist/demo/listings/records-match-synthetic.json");
  });

  test("04:17.9 | a 10-digit value in a field that is not an NPI field passes", async () => {
    const root = copyWeb();
    plant(root, "dist/planted.json", JSON.stringify({ phone: NPI_ONE, id: NPI_ONE }));
    expect(await gates(root)).toEqual([]);
  });

  test("04:19.16 | a repository URL in a file under apps/web/ other than build.config.json fails, naming the file", async () => {
    const root = copyWeb();
    const url = `https://${FORGE}/example-owner/example-repo`;
    const config = JSON.parse(readFileSync(join(root, "build.config.json"), "utf8")) as Record<string, unknown>;
    writeFileSync(join(root, "build.config.json"), JSON.stringify({ ...config, repositoryUrl: url }), "utf8");
    // As a build with this config does: build-info.json carries the same repositoryUrl.
    const infoPath = join(root, "dist", "build-info.json");
    writeFileSync(infoPath, JSON.stringify({ ...JSON.parse(readFileSync(infoPath, "utf8")), repositoryUrl: url }), "utf8");
    expect(await gates(root), "the URL in build.config.json and its copy in build-info.json pass").toEqual([]);
    plant(root, "src/planted.ts", `export const where = "${url}/tree/main";\n`);
    expectOnly(await gates(root), "repository-url", "src/planted.ts");
    // A repository URL anywhere else in build-info.json still fails.
    rmSync(join(root, "src", "planted.ts"));
    writeFileSync(infoPath, JSON.stringify({ ...JSON.parse(readFileSync(infoPath, "utf8")), note: `${url}/tree/main` }), "utf8");
    expectOnly(await gates(root), "repository-url", "dist/build-info.json");
  });

  test("04:19.16, 04:19.5 | a shipped evidence row of build-evidence.json may quote a repository URL; any other place in that file fails", async () => {
    // 04:19.5 and 04:19.9 ship the last ten rows of .kiro/EVIDENCE.md as written, and the
    // pbt-failure-to-evidence hook writes the issue URL it opened into its row. That quoted record is
    // not a second repository URL value (CI run 46930103802, Dec 2, 2026).
    const root = copyWeb();
    const url = `https://${FORGE}/example-owner/example-repo`;
    const config = JSON.parse(readFileSync(join(root, "build.config.json"), "utf8")) as Record<string, unknown>;
    writeFileSync(join(root, "build.config.json"), JSON.stringify({ ...config, repositoryUrl: url }), "utf8");
    const infoPath = join(root, "dist", "build-info.json");
    writeFileSync(infoPath, JSON.stringify({ ...JSON.parse(readFileSync(infoPath, "utf8")), repositoryUrl: url }), "utf8");
    const evPath = join(root, "dist", "build-evidence.json");
    const ev = JSON.parse(readFileSync(evPath, "utf8")) as { lastRows: Record<string, string>[] } & Record<string, unknown>;
    const row = { ...ev.lastRows[ev.lastRows.length - 1] };
    row.sentence = `${row.sentence} Opened ${url}/issues/2 and https://${FORGE}/example-owner/ex...`;
    writeFileSync(evPath, JSON.stringify({ ...ev, lastRows: [...ev.lastRows.slice(0, -1), row] }), "utf8");
    expect(await gates(root), "a URL quoted in a shipped row passes").toEqual([]);
    writeFileSync(evPath, JSON.stringify({ ...ev, note: `${url}/tree/main` }), "utf8");
    expectOnly(await gates(root), "repository-url", "dist/build-evidence.json");
    writeFileSync(evPath, JSON.stringify({ ...ev, lastRows: [...ev.lastRows, { [`${url}`]: "x" }] }), "utf8");
    expectOnly(await gates(root), "repository-url", "dist/build-evidence.json");
  });

  test("04:12.7 | a missing noindex element fails, naming the file", async () => {
    const root = copyWeb();
    editIndex(root, (h) => h.replace('<meta name="robots" content="noindex">', ""));
    expectOnly(await gates(root), "noindex", "dist/index.html");
  });
});

describe("design.md", () => {
  test("04:13.3 | 'Security and privacy' lists each header GitHub Pages cannot send, with the reason", () => {
    const design = readFileSync(designPath, "utf8");
    const start = design.indexOf("\n## Security and privacy\n");
    expect(start).toBeGreaterThan(-1);
    const end = design.indexOf("\n## ", start + 1);
    const section = design.slice(start, end);
    const line = section.split("\n").find((l) => l.startsWith("Headers GitHub Pages cannot send, with the reason (04:13.3):"));
    expect(line, "the 04:13.3 sentence").toBeDefined();
    expect(line).toContain("`frame-ancestors` (ignored in a meta policy)");
    expect(line).toContain("`X-Content-Type-Options`");
    expect(line).toContain("`X-Robots-Tag` (so `noindex` is a meta element instead, 04:12.7)");
    expect(line).toContain("HSTS unless GitHub Pages sends it");
  });
});
