"""Lint rule: SafeTransport is the only HTTP client (spec 01 design, Security; task 1.4).

Fails if any module in the package or in scripts/ (except scripts/kiro/, which is Kiro
tooling and makes no HTTP requests) imports urllib3, requests, httpx, urllib.request or
http.client, other than unghost/common/http_safe.py.
"""

from __future__ import annotations

import ast
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ALLOWED = {ROOT / "services" / "pipeline" / "src" / "unghost" / "common" / "http_safe.py"}
BANNED = ("urllib3", "requests", "httpx", "urllib.request", "http.client", "aiohttp")


def _imports(path: Path) -> list[tuple[int, str]]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    found = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            found += [(node.lineno, alias.name) for alias in node.names]
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            found.append((node.lineno, node.module))
            found += [(node.lineno, f"{node.module}.{alias.name}") for alias in node.names]
    return found


def _sources() -> list[Path]:
    package = list((ROOT / "services" / "pipeline" / "src").rglob("*.py"))
    scripts = [p for p in (ROOT / "scripts").rglob("*.py") if "kiro" not in p.relative_to(ROOT / "scripts").parts]
    return package + scripts


def test_only_safe_transport_imports_an_http_client():
    violations = []
    for path in _sources():
        if path in ALLOWED:
            continue
        for line, name in _imports(path):
            if any(name == banned or name.startswith(banned + ".") for banned in BANNED):
                violations.append(f"{path.relative_to(ROOT)}:{line} imports {name}")
    assert not violations, "Use unghost.common.http_safe.SafeTransport instead:\n" + "\n".join(violations)


def test_the_rule_catches_a_violation(tmp_path):
    sample = tmp_path / "bad.py"
    sample.write_text("import requests\nfrom urllib.request import urlopen\n", encoding="utf-8")
    names = [name for _, name in _imports(sample)]
    assert "requests" in names and "urllib.request" in names
