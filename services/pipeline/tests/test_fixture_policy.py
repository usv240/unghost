"""Example tests for the Requirement 15 CI checks (01:15.1, 01:15.5; design: Not property tested)."""

from __future__ import annotations

import importlib.util
import io
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]


@pytest.fixture(scope="module")
def policy():
    spec = importlib.util.spec_from_file_location("check_fixture_policy", ROOT / "scripts" / "ci" / "check_fixture_policy.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def xlsx_zip_with_cell(text: str) -> bytes:
    inner = io.BytesIO()
    with zipfile.ZipFile(inner, "w") as book:
        book.writestr("xl/sharedStrings.xml", f'<sst><si><t>{text}</t></si></sst>')
        book.writestr("xl/worksheets/sheet1.xml", "<worksheet/>")
    outer = io.BytesIO()
    with zipfile.ZipFile(outer, "w") as archive:
        archive.writestr("machine-readable-url-puf.xlsx", inner.getvalue())
    return outer.getvalue()


def test_fixture_with_an_address_fails(policy):
    problems = policy.email_problems({"fixtures/index/issuer/x.json": b'{"contact": "name@example.org"}'})
    assert len(problems) == 1 and "01:15.5" in problems[0]


def test_bare_domain_passes(policy):
    assert policy.email_problems({"fixtures/index/issuer/x.json": b'{"contact": "domain.org"}'}) == []


def test_address_inside_a_redacted_workbook_fails(policy):
    problems = policy.email_problems({"fixtures/puf/2026/x-redacted.zip": xlsx_zip_with_cell("jane.doe@example.org")})
    assert len(problems) == 1


def test_example_domains_are_not_allowlisted_for_fixtures(policy):
    assert policy.email_problems({"fixtures/a.json": b"someone@example.com"}) != []


def test_raw_folder_is_not_scanned(policy):
    assert policy.email_problems({"fixtures/puf/raw/2026/real.zip": b"jane@example.org"}) == []


@pytest.mark.parametrize("line", ["fixtures/puf/raw/", "/fixtures/puf/raw/", "fixtures/puf/raw"])
def test_gitignore_forms_accepted(policy, line):
    assert policy.gitignore_problems(f"# comment\n{line}\nout/\n") == []


@pytest.mark.parametrize("text", ["", "out/\n", "# fixtures/puf/raw/\n", "fixtures/puf/\n"])
def test_gitignore_without_the_line_fails(policy, text):
    assert policy.gitignore_problems(text) != []


def test_tracked_raw_file_fails(policy):
    assert policy.tracked_raw_problems(["fixtures/puf/raw/2026/machine-readable-url-puf.zip", "LICENSE"]) != []
    assert policy.tracked_raw_problems(["fixtures/puf/2026/x-redacted.zip"]) == []


def test_repository_meets_the_policy(policy):
    assert policy.main() == 0
