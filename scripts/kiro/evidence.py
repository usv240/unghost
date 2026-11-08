"""Append one line to the Kiro evidence log, .kiro/EVIDENCE.md.

The log is append-only and written only by hooks through this script, never by hand
(docs/plan/KIRO_PLAYBOOK.md section 11). Each line is a table row:

    | timestamp (UTC) | kind | reference | one sentence |

Usage:
  python scripts/kiro/evidence.py --kind spec --ref ".kiro/specs/01-ingest-cms-puf/requirements.md" --sentence "..."
  python scripts/kiro/evidence.py --verify      # exit 1 if the log was edited rather than appended since HEAD
"""

from __future__ import annotations

import argparse
import re
import sys
from datetime import datetime, timezone

from _common import EVIDENCE, git_bytes, has_head

KINDS = ("spec", "property", "hook", "crew", "pbt-failure", "surface", "task")
DASHES = re.compile("[\u2012\u2013\u2014\u2015]")


def clean(text: str, limit: int) -> str:
    """One line, no table breaks, no em or en dashes, bounded length."""
    text = DASHES.sub("-", text)
    text = re.sub(r"\s+", " ", text.replace("|", "/")).strip()
    return text if len(text) <= limit else text[: limit - 3].rstrip() + "..."


def append(kind: str, ref: str, sentence: str, when: datetime | None = None) -> str:
    if kind not in KINDS:
        raise ValueError(f"kind must be one of {', '.join(KINDS)}")
    if not EVIDENCE.exists():
        raise FileNotFoundError(f"{EVIDENCE} is missing; it is created once and only appended to")
    stamp = (when or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%M:%SZ")
    row = f"| {stamp} | {kind} | `{clean(ref, 160).replace('`', '')}` | {clean(sentence, 400)} |\n"
    current = EVIDENCE.read_text(encoding="utf-8")
    prefix = "" if current.endswith("\n") or not current else "\n"
    with EVIDENCE.open("a", encoding="utf-8", newline="\n") as handle:
        handle.write(prefix + row)
    return row


def verify() -> tuple[bool, str]:
    """The working copy must start with the committed copy byte for byte."""
    if not has_head():
        return True, "No commit yet; nothing to compare."
    committed = git_bytes("show", "HEAD:.kiro/EVIDENCE.md")
    if committed is None:
        return True, "EVIDENCE.md is not in HEAD yet."
    working = EVIDENCE.read_bytes() if EVIDENCE.exists() else b""
    if working.startswith(committed):
        added = working[len(committed):].count(b"\n")
        return True, f"Append-only check passed; {added} new line(s) since HEAD."
    return False, "EVIDENCE.md changed above its last committed line. It is append-only; restore it from HEAD and append instead."


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--kind", choices=KINDS)
    parser.add_argument("--ref")
    parser.add_argument("--sentence")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args(argv)
    if args.verify:
        ok, message = verify()
        print(message)
        return 0 if ok else 1
    if not (args.kind and args.ref and args.sentence):
        parser.error("--kind, --ref and --sentence are required unless --verify is given")
    print(append(args.kind, args.ref, args.sentence), end="")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
