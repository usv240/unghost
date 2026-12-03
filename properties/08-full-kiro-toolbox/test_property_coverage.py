"""Example tests for 08:7.3: scripts/kiro/property_coverage.py finds every property with no test."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "kiro"))
from property_coverage import coverage, design_properties

DESIGN = """# Design

**P9.1 First.** Something. Validates: 09:1.1

**P9.2 Retired in revision 2.** It was wrong.

### P9.3: A heading form

**P9.12 Twelve.** Validates: 09:1.2

**P9.13 Waiting.** Validates: 09:1.3

### Properties waiting for deferred tasks

| Property | Waits for |
|---|---|
| P9.13 | task 10, deferred by decision 0002 |
"""


def make(tmp: Path, tests: dict[str, str]) -> Path:
    (tmp / ".kiro/specs/09-demo").mkdir(parents=True)
    (tmp / ".kiro/specs/09-demo/design.md").write_text(DESIGN, encoding="utf-8")
    folder = tmp / "properties/09-demo"
    folder.mkdir(parents=True)
    for name, text in tests.items():
        (folder / name).write_text(text, encoding="utf-8")
    return tmp


def test_design_properties_reads_both_forms_and_the_marks(tmp_path):
    """08:7.3 | Bold and heading ids are read; retired and waiting ids are set apart."""
    root = make(tmp_path, {})
    found = design_properties((root / ".kiro/specs/09-demo/design.md").read_text(encoding="utf-8"))
    assert found == {"active": ["P9.1", "P9.3", "P9.12"], "retired": ["P9.2"], "waiting": ["P9.13"]}


def test_a_property_with_no_test_is_reported(tmp_path):
    """08:7.3 | P9.12 has no test; P9.1 in a test does not cover P9.12 or P9.13."""
    root = make(tmp_path, {"test_a.py": 'def test_p9_1_x():\n    """P9.1 | Validates: 09:1.1"""\n',
                           "b.test.ts": 'test("P9.3 | Validates: 09:1.1 | x", () => {});\n'})
    report = coverage(root)
    assert report["09-demo"]["missing"] == ["P9.12"]
    assert report["09-demo"]["waiting"] == ["P9.13"]


def test_full_coverage_reports_nothing(tmp_path):
    """08:7.3 | With a test for every active property, nothing is missing."""
    root = make(tmp_path, {"test_a.py": '"""P9.1 and P9.12"""\n', "b.test.ts": "// P9.3\n"})
    assert coverage(root)["09-demo"]["missing"] == []


def test_the_repository_has_no_untested_property():
    """08:7.3 | Every active property of every spec in this repository has a test."""
    report = coverage(ROOT)
    assert {spec: r["missing"] for spec, r in report.items() if r["missing"]} == {}
