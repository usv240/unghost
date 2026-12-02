"""The Build_Panel extractor (spec 04 task 8.2, design "Build panel").

Run by the build (apps/web/scripts/build.mjs) as
    uv run python scripts/web/build_evidence.py --out apps/web/dist/build-evidence.json

It reads, as committed at HEAD and never from the working copy, `.kiro/EVIDENCE.md` and every
`.kiro/specs/*/requirements.md`, `design.md` and `tasks.md`, and writes one static JSON: the count
of `pbt-failure` rows, the count of spec revision rows per file and in total, the last ten evidence
rows, and the 40-character commit (04:19.2 to 04:19.5, 04:19.8). Only those ship (04:19.10).

When a working copy differs from HEAD, a local build prints one warning naming every such file and
goes on with the committed copies; in CI (`CI=true`) it exits 1 naming them and writes nothing
(04:19.7). If `pii_lint.scan_text` finds anything in a shipped row, or a shipped row holds a
user-home path or a NUCC code, it exits 1 naming the row and the kind of finding and writes nothing
(04:19.11, 04:19.12).

Validates: 04:19.2, 04:19.3, 04:19.4, 04:19.5, 04:19.7, 04:19.8, 04:19.10, 04:19.11, 04:19.12.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "kiro"))

import pii_lint

EVIDENCE_PATH = ".kiro/EVIDENCE.md"
SPEC_FILE = re.compile(r"^\.kiro/specs/[^/]+/(requirements|design|tasks)\.md$")
LAST_ROWS = 10
UNESCAPED_PIPE = re.compile(r"(?<!\\)\|")
# A user-home absolute path (04:19.12): Windows, Linux and macOS.
USER_HOME = re.compile(r"(?i)\b[a-z]:\\users\\|/home/|/Users/")
# A NUCC-format taxonomy code, as the build gate of apps/web/scripts/gates.mjs finds it.
NUCC_CODE = re.compile(r"(?<![0-9A-Za-z])[0-9]{3}[0-9A-Z]{6}X(?![0-9A-Za-z])")
WHOLE = re.compile(r"^\d+$")


class ShipRefused(Exception):
    """The shipped text holds a finding; nothing is written."""

    def __init__(self, findings: list[tuple[str, str]]) -> None:
        super().__init__("; ".join(f"{row}: {kind}" for row, kind in findings))
        self.findings = findings


def _cells(line: str) -> list[str]:
    body = line.strip()
    body = body.removeprefix("|")
    if body.endswith("|") and not body.endswith("\\|"):
        body = body[:-1]
    return [c.strip().replace("\\|", "|") for c in UNESCAPED_PIPE.split(body)]


def _table(lines: list[str], start: int) -> list[list[str]]:
    """The data rows of the first table at or after `start`: header and separator skipped."""
    i = start
    while i < len(lines) and not lines[i].strip().startswith("|"):
        if lines[i].startswith("#"):
            return []
        i += 1
    rows: list[list[str]] = []
    seen_separator = False
    for line in lines[i:]:
        s = line.strip()
        if not s.startswith("|"):
            break
        if not seen_separator:
            if re.fullmatch(r"\|?(\s*:?-{3,}:?\s*\|)+\s*:?-*:?\s*\|?", s):
                seen_separator = True
            continue
        rows.append(_cells(s))
    return rows


def parse_rows(text: str) -> list[dict[str, str]]:
    """The evidence table's data rows in file order (04:19.3, 04:19.5)."""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    start = next((i for i, l in enumerate(lines) if l.strip().startswith("|")), len(lines))
    out = []
    for cells in _table(lines, start):
        if len(cells) < 4:
            continue
        out.append({"timestamp": cells[0], "kind": cells[1], "ref": cells[2].strip("`"), "sentence": " | ".join(cells[3:])})
    return out


def revision_count(text: str) -> int | None:
    """Rows of the "## Revision history" table whose first cell is a whole number (04:19.4)."""
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    head = next((i for i, l in enumerate(lines) if l.strip().lower() == "## revision history"), None)
    if head is None:
        return None
    rows = _table(lines, head + 1)
    if not rows and not any(l.strip().startswith("|") for l in lines[head + 1:head + 4]):
        return None
    return sum(1 for r in rows if r and WHOLE.match(r[0]))


def _findings(row: dict[str, str], label: str) -> list[tuple[str, str]]:
    text = " ".join([row["timestamp"], row["kind"], row["ref"], row["sentence"]])
    found = [(label, f.kind) for f in pii_lint.scan_text(text, EVIDENCE_PATH)]
    if USER_HOME.search(text):
        found.append((label, "user-home-path"))
    if NUCC_CODE.search(text):
        found.append((label, "nucc-code"))
    return found


def extract(evidence: str, spec_files: dict[str, str], commit: str) -> dict:
    rows = parse_rows(evidence)
    first = len(rows) - min(LAST_ROWS, len(rows))
    last = rows[first:]
    findings: list[tuple[str, str]] = []
    for n, row in enumerate(last, start=first + 1):
        findings += _findings(row, f"row {n} of {EVIDENCE_PATH} ({row['timestamp']})")
    if findings:
        raise ShipRefused(findings)
    per = []
    for path in sorted(spec_files):
        n = revision_count(spec_files[path])
        if n is not None:
            per.append({"path": path, "count": n})
    return {
        "commit": commit,
        "pbtFailures": {"count": sum(1 for r in rows if r["kind"] == "pbt-failure"), "sources": [EVIDENCE_PATH]},
        "specRevisions": {"count": sum(p["count"] for p in per), "perFile": per},
        "lastRows": last,
    }


def _git(repo: Path, *args: str) -> bytes:
    return subprocess.run(["git", *args], cwd=repo, check=True, capture_output=True).stdout


def _read_head(repo: Path) -> tuple[str, dict[str, str], str, list[str]]:
    """The committed inputs, the commit, and the input paths whose working copy differs."""
    commit = _git(repo, "rev-parse", "HEAD").decode().strip()
    listed = _git(repo, "ls-tree", "-r", "--name-only", "HEAD", ".kiro").decode().splitlines()
    paths = [p for p in listed if p == EVIDENCE_PATH or SPEC_FILE.match(p)]
    committed = {p: _git(repo, "show", f"HEAD:{p}") for p in paths}
    differing = []
    for p, data in committed.items():
        working = repo / p
        if not working.exists() or working.read_bytes().replace(b"\r\n", b"\n") != data.replace(b"\r\n", b"\n"):
            differing.append(p)
    text = {p: d.decode("utf-8", errors="replace") for p, d in committed.items()}
    evidence = text.pop(EVIDENCE_PATH, "")
    return evidence, text, commit, differing


def main(argv: list[str] | None = None, env: dict[str, str] | None = None, repo: Path | None = None) -> int:
    parser = argparse.ArgumentParser(description="Write the Build_Panel's build-evidence.json from HEAD.")
    parser.add_argument("--out", required=True, help="path of the JSON file to write")
    args = parser.parse_args(sys.argv[1:] if argv is None else argv)
    env = dict(os.environ) if env is None else env
    repo = ROOT if repo is None else repo
    ci = env.get("CI", "").lower() == "true"

    evidence, specs, commit, differing = _read_head(repo)
    if differing:
        names = ", ".join(differing)
        if ci:
            print(f"The working copy differs from HEAD in {names}; a CI build reads only committed files, so nothing was written.", file=sys.stderr)
            return 1
        print(f"Warning: the working copy differs from HEAD in {names}; the Build_Panel uses the committed copies.", file=sys.stderr)
    try:
        out = extract(evidence, specs, commit)
    except ShipRefused as refused:
        for row, kind in refused.findings:
            print(f"Not published: {row} holds a {kind} finding.", file=sys.stderr)
        return 1
    path = Path(args.out)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
