"""Property coverage (spec 08, 08:7.3): every numbered property in a spec's design has a test.

For each .kiro/specs/<spec>/design.md:
  - a property is a bold `**P<n>.<m> ...**` paragraph or a `### P<n>.<m>` heading;
  - it is retired when its first words after the id are "Retired";
  - it is waiting when the design's "Properties waiting for deferred tasks" table names it, with the task
    it waits for;
  - every other property is active, and must appear (as P<n>.<m> not followed by another digit) in a file
    under properties/<spec>/.

    python scripts/kiro/property_coverage.py    # exit 1, naming each property with no test

Standard library only, so CI can run it before installing anything.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

_BOLD = re.compile(r"^\*\*(P\d+\.\d+)\b(?P<rest>[^\n]*)", re.MULTILINE)
_HEADING = re.compile(r"^#{2,4} (P\d+\.\d+)\b(?P<rest>[^\n]*)", re.MULTILINE)
_WAITING_SECTION = re.compile(r"^#{2,4} Properties waiting for deferred tasks\s*$(?P<body>.*?)(?=^#{1,4} |\Z)", re.MULTILINE | re.DOTALL)
_ROW = re.compile(r"^\|\s*(P\d+\.\d+)\s*\|", re.MULTILINE)


def _key(pid: str) -> tuple[int, int]:
    a, b = pid[1:].split(".")
    return int(a), int(b)


def design_properties(text: str) -> dict[str, list[str]]:
    seen: dict[str, bool] = {}
    for pattern in (_BOLD, _HEADING):
        for m in pattern.finditer(text):
            retired = m["rest"].lstrip(" :.*").lower().startswith("retired")
            seen[m.group(1)] = seen.get(m.group(1), False) or retired
    waiting: set[str] = set()
    for section in _WAITING_SECTION.finditer(text):
        waiting.update(_ROW.findall(section["body"]))
    retired = sorted((p for p, r in seen.items() if r), key=_key)
    active = sorted((p for p, r in seen.items() if not r and p not in waiting), key=_key)
    return {"active": active, "retired": retired, "waiting": sorted(waiting, key=_key)}


def coverage(root: Path) -> dict[str, dict[str, list[str]]]:
    report: dict[str, dict[str, list[str]]] = {}
    for design in sorted((root / ".kiro" / "specs").glob("*/design.md")):
        spec = design.parent.name
        found = design_properties(design.read_text(encoding="utf-8"))
        folder = root / "properties" / spec
        text = "\n".join(p.read_text(encoding="utf-8", errors="replace") for p in sorted(folder.rglob("*"))
                         if p.is_file() and p.suffix in (".py", ".ts")) if folder.is_dir() else ""
        missing = [p for p in found["active"] if not re.search(re.escape(p) + r"(?![\d])", text)]
        report[spec] = {**found, "missing": missing}
    return report


def main() -> int:
    root = Path(__file__).resolve().parents[2]
    report = coverage(root)
    bad = False
    for spec, r in report.items():
        print(f"{spec}: {len(r['active'])} active, {len(r['waiting'])} waiting for deferred tasks, {len(r['retired'])} retired, "
              f"{len(r['missing'])} with no test")
        for pid in r["missing"]:
            bad = True
            print(f"  {pid} has no test in properties/{spec}/", file=sys.stderr)
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
