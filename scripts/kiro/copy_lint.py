"""Enforce the copy rules in .kiro/steering/copy.md (hook: copy-rules).

Checks product copy for em and en dashes, emojis, exclamation marks and the words to
avoid, and checks glossary integrity: every entry in content/glossary.json has
id, term, plain, why, technical and sources, ids are unique, and every InfoDot or
glossary reference in copy points at an existing id.

Where it looks:
  .md   text outside fenced code blocks and inline code
  .json every string value except keys, ids, URLs and source lists
  .tsx  JSX text between tags and string props named label, title, alt, aria-label,
        placeholder, description or children

Run on save with the saved path, or with no arguments to check content/,
services/letters/templates/ and apps/web/ (skipping apps/web/node_modules/ and
apps/web/dist/, the dependencies and the build output). Exit 1 with one line per problem.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

from _common import ROOT, path_from_args_or_input, read_hook_input_within, relative, trace

GLOSSARY = ROOT / "content" / "glossary.json"
SCOPES = (ROOT / "content", ROOT / "services" / "letters" / "templates", ROOT / "apps" / "web")
SKIP_UNDER = (ROOT / "apps" / "web" / "node_modules", ROOT / "apps" / "web" / "dist")
DASH = re.compile("[\u2013\u2014]")
EMOJI = re.compile(
    "[\U0001F000-\U0001FAFF\U00002600-\U000027BF\U0001F1E6-\U0001F1FF\u2B50\u2B55\u203C\u2049\uFE0F]"
)
BANG = re.compile(r"!(?=\s|$|[\"')\]])")
AVOID = re.compile(
    r"(?i)\b(delve|leverage[sd]?|robust|seamless(?:ly)?|landscape|pivotal|foster|unlock|empower|"
    r"revolutioni[sz]e|game-changing|cutting-edge|oops)\b"
)
GLOSSARY_REF = re.compile(r"""(?:<InfoDot[^>]*\b(?:id|term)=|glossaryId[=:]\s*|\{\{term:)\s*["'{]?([a-z0-9][a-z0-9-]*)""")
REQUIRED = ("id", "term", "plain", "why", "technical", "sources")
SKIP_JSON_KEYS = {"id", "url", "href", "sources", "source", "src", "slug"}
TSX_PROPS = re.compile(r"""\b(?:label|title|alt|aria-label|placeholder|description)=["']([^"']+)["']""")
JSX_TEXT = re.compile(r">([^<>{}]*[A-Za-z][^<>{}]*)<")


def line_of(text: str, index: int) -> int:
    return text.count("\n", 0, index) + 1


def check_prose(text: str, name: str, offset_text: str | None = None, base: int = 0) -> list[str]:
    source = offset_text if offset_text is not None else text
    problems = []
    for pattern, label in ((DASH, "em or en dash"), (EMOJI, "emoji"), (BANG, "exclamation mark"), (AVOID, "word to avoid")):
        for match in pattern.finditer(text):
            line = line_of(source, base + match.start()) if offset_text is not None else line_of(text, match.start())
            problems.append(f"{name}:{line}: {label} '{match.group(0)}'")
    return problems


def markdown_prose(text: str) -> str:
    """Blank out fenced code and inline code, keeping line numbers."""
    text = re.sub(r"```.*?```", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
    return re.sub(r"`[^`\n]*`", "", text)


def json_strings(value, key: str | None = None):
    if isinstance(value, dict):
        for k, v in value.items():
            if k not in SKIP_JSON_KEYS:
                yield from json_strings(v, k)
    elif isinstance(value, list):
        for item in value:
            yield from json_strings(item, key)
    elif isinstance(value, str) and not value.startswith(("http://", "https://")):
        yield value


def glossary_ids() -> tuple[set[str], list[str]]:
    if not GLOSSARY.exists():
        return set(), []
    try:
        data = json.loads(GLOSSARY.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return set(), [f"{relative(GLOSSARY)}: not valid JSON ({exc.msg})"]
    entries = data if isinstance(data, list) else data.get("entries", []) if isinstance(data, dict) else []
    ids: set[str] = set()
    problems = []
    for i, entry in enumerate(entries):
        if not isinstance(entry, dict):
            problems.append(f"{relative(GLOSSARY)}: entry {i} is not an object")
            continue
        missing = [f for f in REQUIRED if not entry.get(f)]
        if missing:
            problems.append(f"{relative(GLOSSARY)}: entry '{entry.get('id', i)}' is missing {', '.join(missing)}")
        entry_id = entry.get("id")
        if entry_id in ids:
            problems.append(f"{relative(GLOSSARY)}: duplicate id '{entry_id}'")
        if isinstance(entry_id, str):
            ids.add(entry_id)
    return ids, problems


def check_file(path: Path, ids: set[str]) -> list[str]:
    path = path if path.is_absolute() else ROOT / path
    if not path.is_file() or path.suffix not in (".md", ".json", ".tsx"):
        return []
    name = relative(path)
    text = path.read_text(encoding="utf-8", errors="replace")
    problems: list[str] = []
    if path.suffix == ".md":
        problems += check_prose(markdown_prose(text), name)
    elif path.suffix == ".json":
        try:
            data = json.loads(text)
        except json.JSONDecodeError as exc:
            return [f"{name}: not valid JSON ({exc.msg})"]
        for value in json_strings(data):
            for problem in check_prose(value, name):
                problems.append(problem.replace(f"{name}:1:", f"{name}: in \"{value[:40]}\":", 1))
    else:
        for pattern in (JSX_TEXT, TSX_PROPS):
            for match in pattern.finditer(text):
                problems += check_prose(match.group(1), name, offset_text=text, base=match.start(1))
    if path != GLOSSARY:
        for match in GLOSSARY_REF.finditer(text):
            if match.group(1) not in ids:
                problems.append(f"{name}:{line_of(text, match.start())}: glossary id '{match.group(1)}' is not in content/glossary.json")
    return problems


def in_scope(path: Path) -> list[Path]:
    """Every .md, .json and .tsx file under SCOPES, never descending into SKIP_UNDER."""
    found: list[Path] = []
    for scope in SCOPES:
        if not scope.exists():
            continue
        for folder, dirs, files in os.walk(scope):
            here = Path(folder)
            dirs[:] = sorted(d for d in dirs if here / d not in SKIP_UNDER)
            found += [here / f for f in sorted(files) if Path(f).suffix in (".md", ".json", ".tsx")]
    return found


def main(argv: list[str]) -> int:
    ids, problems = glossary_ids()
    hook = "--hook" in argv
    argv = [a for a in argv if a != "--hook"]
    payload = read_hook_input_within(2.0) if hook else {}
    target = path_from_args_or_input(argv, payload)
    paths = [target] if target else in_scope(ROOT)
    for path in paths:
        problems += check_file(path, ids)
    for problem in problems:
        print(problem)
    if hook:  # spec 08 task 7.2: a hook run leaves a trace line, so a firing can be seen (08:7.1)
        trace("copy-rules", payload, f"{relative(target) if target else 'all'}: {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
