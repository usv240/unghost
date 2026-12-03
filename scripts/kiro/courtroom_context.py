"""SessionStart hook of the courtroom agents (spec 08, 08:4.6). Standard library only.

Kiro adds this script's standard output to the agent's context when the session starts. Inside a courtroom run,
UNGHOST_COURTROOM_CASE names the case folder written by courtroom.py; the script prints the case file: the
listing, the checker's result, and the turns so far. Outside a courtroom it prints nothing, so the agents still
run on their own. Every run writes one trace line.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from _common import read_hook_input_within, trace

MAX_CHARS = 60000


def case_text(case: Path) -> str:
    listing = (case / "listing.json").read_text(encoding="utf-8-sig")
    result = (case / "result.json").read_text(encoding="utf-8-sig")
    parts = [
        f"# Courtroom case {case.name}",
        "The listing as the directory shows it (synthetic):",
        "```json", listing.strip(), "```",
        "The checker's result (unghost check --json, spec 02). This is the evidence; every claim cites it.",
        "```json", result.strip(), "```",
    ]
    for turn in sorted(case.glob("turn-*.md")):
        parts += [f"## Earlier turn: {turn.stem[5:]}", turn.read_text(encoding="utf-8-sig").strip()]
    text = "\n".join(parts)
    return text[:MAX_CHARS]


def main() -> int:
    payload = read_hook_input_within(2.0)
    folder = os.environ.get("UNGHOST_COURTROOM_CASE")
    if not folder:
        trace("courtroom-context", payload, "no case set; printed nothing")
        return 0
    case = Path(folder)
    try:
        text = case_text(case)
    except (OSError, ValueError) as exc:
        trace("courtroom-context", payload, f"case unreadable: {type(exc).__name__}")
        print(f"courtroom_context: cannot read the case folder: {type(exc).__name__}", file=sys.stderr)
        return 1
    sys.stdout.buffer.write((text + "\n").encode("utf-8"))  # UTF-8 on every platform, not the console code page
    sys.stdout.flush()
    (case / "hooks.log").open("a", encoding="utf-8").write(
        json.dumps({"hook": "SessionStart", "script": "courtroom_context.py", "chars": len(text),
                    "input_keys": sorted(payload)}) + "\n")
    trace("courtroom-context", payload, f"printed case {case.name}, {len(text)} characters")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
