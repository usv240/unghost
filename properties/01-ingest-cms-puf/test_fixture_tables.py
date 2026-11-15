"""Example tests over the redacted CMS fixtures (task 7.3): the counts the verified source notes record.

These are examples, not properties. They check that the real file shape, read end to end through
the archive, parser, normalizers and table, gives the numbers written down in
docs/sources/mr-puf-verified.md for the 2026 and 2027 files.
"""

from __future__ import annotations

import io
from pathlib import Path
from urllib.parse import urlsplit

import pyarrow.parquet as pq
import pytest
from unghost.puf.archive import extract_workbook
from unghost.puf.config import MIB
from unghost.puf.parse import parse_workbook
from unghost.puf.table import build_table, to_parquet

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures" / "puf"
SHEET_NAMES = {"2026": "05.20.2026 MR PUF", "2027": "10.30.2026 MR PUF"}
ROWS = {"2026": 346, "2027": 317}
STATES = {"2026": 30, "2027": 29}


def load(year: str):
    archive = (FIXTURES / year / f"machine-readable-url-puf-{year}-redacted.zip").read_bytes()
    workbook = extract_workbook(archive, max_archive_bytes=10 * MIB, max_expanded_bytes=50 * MIB)
    sheet = parse_workbook(workbook.data)
    return sheet, build_table(sheet, plan_year=year, source_sha256="0" * 64)


@pytest.mark.parametrize("year", ["2026", "2027"])
def test_the_sheet_name_and_row_count_match_the_verified_notes(year):
    sheet, table = load(year)
    assert sheet.sheet_name == SHEET_NAMES[year]
    assert sheet.extra_worksheets == () and sheet.extra_headers == () and sheet.header_row == 1
    assert len(table.rows) == ROWS[year]


@pytest.mark.parametrize("year", ["2026", "2027"])
def test_every_fixture_row_is_valid_with_no_findings_except_none(year):
    _, table = load(year)
    assert {r.row_status for r in table.rows} == {"valid"}
    assert {code for r in table.rows for code in r.findings} <= {"MISSING_TECH_POC_DOMAIN"}
    assert all(r.state and r.issuer_id and r.index_url and r.url_key for r in table.rows)


def test_2026_counts_states_urls_and_hosts():
    _, table = load("2026")
    assert len({r.state for r in table.rows}) == STATES["2026"]
    assert len({r.url_key for r in table.rows}) == 108
    assert len({urlsplit(r.url_key).hostname for r in table.rows}) == 89
    assert not [r for r in table.rows if r.index_url.lower().startswith("http:")]
    assert not [r for r in table.rows if r.duplicate_of_rows]
    assert len(table.shared_indexes) == 108


def test_2027_has_29_states_no_oregon_and_the_recorded_url_and_host_counts():
    _, table = load("2027")
    states = {r.state for r in table.rows}
    assert len(states) == STATES["2027"] and "OR" not in states
    assert len({r.url_key for r in table.rows}) == 98
    assert len({urlsplit(r.url_key).hostname for r in table.rows}) == 83


@pytest.mark.parametrize("year", ["2026", "2027"])
def test_the_parquet_reads_back_to_the_same_row_count_and_is_stable(year):
    _, table = load(year)
    first = to_parquet(table)
    assert first == to_parquet(load(year)[1])
    data = pq.read_table(io.BytesIO(first))
    assert data.num_rows == ROWS[year]
    assert "raw_tech_poc_email_text" not in data.schema.names
    assert str(data.schema.field("issuer_id").type) == "string"
