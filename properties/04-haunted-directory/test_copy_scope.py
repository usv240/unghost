"""Examples of the copy-rules hook and copy_lint scope change (spec 04 task 5.1; 04:7.9, 04:7.10).
Validates: 04:7.9, 04:7.10.

The new matcher is the one design.md records under "The copy-rules hook and lint scope change"
(its second fenced block; the first is the revision 1 matcher). The hook's matcher is read from
.kiro/hooks/copy-rules.json. Until task 5.3 changes the hook and copy_lint.SCOPES, the tests of
the hook's matcher and of copy_lint.in_scope fail.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "kiro"))

import copy_lint  # noqa: E402

DESIGN = ROOT / ".kiro" / "specs" / "04-haunted-directory" / "design.md"
HOOK = ROOT / ".kiro" / "hooks" / "copy-rules.json"
SECTION = "### The copy-rules hook and lint scope change"

MATCHED = ["apps/web/src/x.tsx", "apps/web/content.json", "content/a.md", "services/letters/templates/a.md"]
NOT_MATCHED = [
    "apps/web/node_modules/pkg/package.json",
    "apps/web/node_modules/pkg/README.md",
    "apps/web/dist/build-info.json",
    "apps/web/dist/demo/listing.json",
]
OLD_NOT_MATCHED = ["apps/web/src/x.tsx", "apps/web/content.json", "apps/web/README.md", "apps/web/build.config.json"]


def design_matchers() -> tuple[str, str]:
    """The (old, new) matchers: the first two fenced blocks of the design section."""
    text = DESIGN.read_text(encoding="utf-8")
    start = text.find(SECTION)
    assert start >= 0, f"{DESIGN.name}: no section {SECTION!r}"
    end = text.find("\n## ", start)
    blocks = re.findall(r"```[^\n]*\n(.*?)\n```", text[start:end if end >= 0 else None], flags=re.S)
    assert len(blocks) >= 2, f"{DESIGN.name}: the section needs the old and the new matcher in fenced blocks"
    return blocks[0].strip(), blocks[1].strip()


def hook_matcher() -> str:
    data = json.loads(HOOK.read_text(encoding="utf-8"))
    hooks = [h for h in data["hooks"] if h.get("name") == "Copy rules"]
    assert len(hooks) == 1, f"{HOOK.name}: expected one hook named Copy rules"
    return hooks[0]["matcher"]


def variants(path: str) -> list[str]:
    """The path as the hook may receive it: relative, with backslashes, and absolute."""
    return [path, path.replace("/", "\\"), f"C:\\work\\unghost\\{path.replace('/', chr(92))}", f"/home/ci/unghost/{path}"]


def matchers() -> list[tuple[str, str]]:
    return [("design", design_matchers()[1]), ("hook", hook_matcher())]


@pytest.mark.parametrize("source", ["design", "hook"])
def test_new_matcher_matches_apps_web_content_and_letter_templates(source: str):
    """04:7.9 | The new matcher matches apps/web/, content/ and services/letters/templates/ files."""
    pattern = re.compile(dict(matchers())[source])
    for path in MATCHED:
        for p in variants(path):
            assert pattern.search(p), f"{source} matcher does not match {p}"


@pytest.mark.parametrize("source", ["design", "hook"])
def test_new_matcher_skips_node_modules_and_dist(source: str):
    """04:7.9 | The new matcher matches no path under apps/web/node_modules/ or apps/web/dist/."""
    pattern = re.compile(dict(matchers())[source])
    for path in NOT_MATCHED:
        for p in variants(path):
            assert not pattern.search(p), f"{source} matcher matches {p}"


def test_old_matcher_matches_no_apps_web_path():
    """04:7.9 | The revision 1 matcher matches no apps/web/ path, and still matches content/."""
    pattern = re.compile(design_matchers()[0])
    for path in OLD_NOT_MATCHED:
        for p in variants(path):
            assert not pattern.search(p), f"old matcher matches {p}"
    assert pattern.search("content/a.md")


def test_hook_matcher_is_the_design_matcher():
    """04:7.9 | .kiro/hooks/copy-rules.json holds the new matcher of the design."""
    assert hook_matcher() == design_matchers()[1]


def test_copy_lint_run_with_no_path_covers_apps_web():
    """04:7.10 | copy_lint.in_scope, as a run with no path calls it, includes apps/web/ files and no file under
    apps/web/node_modules/ or apps/web/dist/, alongside content/ and services/letters/templates/."""
    found = [p.resolve().relative_to(ROOT).as_posix() for p in copy_lint.in_scope(copy_lint.ROOT)]
    web = [p for p in found if p.startswith("apps/web/")]
    assert "apps/web/package.json" in web
    assert "apps/web/build.config.json" in web
    assert not [p for p in web if p.startswith(("apps/web/node_modules/", "apps/web/dist/"))]
    assert any(p.startswith("content/") for p in found)
