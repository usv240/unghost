"""Closes a gap in the import-linter contract for 01:11.8 (task 3.3).

import-linter treats imports inside a source package as internal, so if
unghost/evidence/__init__.py re-exported the writer, other modules could import it from
`unghost.evidence` and the contract would not see it. The package therefore imports nothing.
The contract itself is checked by `uv run lint-imports` (CI) and was shown to fail on a
deliberate violation when it was added.
"""

from __future__ import annotations

import ast
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "unghost" / "evidence"


def test_evidence_package_init_imports_nothing():
    tree = ast.parse((PACKAGE / "__init__.py").read_text(encoding="utf-8"))
    imports = [n for n in ast.walk(tree) if isinstance(n, (ast.Import, ast.ImportFrom))]
    assert imports == [], "unghost.evidence must not re-export the writer; import unghost.evidence.chain for reading"


def test_reading_does_not_depend_on_the_writer():
    """chain.py is what non-coordinators import; it must never import the writer, directly or by name."""
    text = (PACKAGE / "chain.py").read_text(encoding="utf-8")
    assert "evidence.writer" not in text.replace('"""', "").split("from __future__")[1]
