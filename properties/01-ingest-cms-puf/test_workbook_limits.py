"""Property P1.56: workbook limits and XML safety (01:1.8).

Workbooks are built part by part (strategies_xlsx.py), so the cases include lying <dimension>
elements, sparse sheets with a very high row number, DTDs and entities in several parts and
in UTF-16, a chart sheet ahead of the first worksheet, absolute and relative relationship
targets, and declared sizes that lie in both directions.

The "manifest is unchanged" clause of P1.56 is a property of the run, not of this function;
it is exercised by P1.4 (task 9.1), which injects a failure at the workbook check.
"""

from __future__ import annotations

import io
from pathlib import Path

import pytest
from hypothesis import given, settings
from openpyxl import Workbook

from strategies_01 import mr_puf_workbooks
from strategies_xlsx import DOCTYPE, XlsxCase, build, sheet_xml, xlsx_cases
from unghost.puf.archive import extract_workbook
from unghost.puf.config import (
    ARCHIVE_EXPANDED_MAX_BYTES,
    ARCHIVE_MAX_BYTES,
    WORKBOOK_MAX_COLUMNS,
    WORKBOOK_MAX_ROWS,
    WORKBOOK_PARTS_MAX_BYTES,
)
from unghost.puf.workbook import WorkbookRejected, check_workbook

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures" / "puf"
EXPECTED_CODE = {
    "none": None,
    "declared_big": "PARTS_DECLARED_TOO_LARGE",
    "corrupt_small_lie": "CORRUPT_PART",
    "doctype": "DOCTYPE_OR_ENTITY",
    "entity": "DOCTYPE_OR_ENTITY",
    "rows": "TOO_MANY_ROWS",
    "columns": "TOO_MANY_COLUMNS",
    "not_a_workbook": "NOT_A_WORKBOOK",
}


def run(case: XlsxCase):
    return check_workbook(case.data, max_parts_bytes=case.max_parts_bytes, max_rows=case.max_rows,
                          max_columns=case.max_columns, chunk_size=case.chunk_size)


@given(xlsx_cases())
def test_p1_56_limits_and_xml_safety(case):
    """P1.56 | Validates: 01:1.8 | Rejected with the named limit iff a limit is crossed or a DTD or entity is present; otherwise accepted."""
    expected = EXPECTED_CODE[case.defect]
    try:
        result = run(case)
    except WorkbookRejected as err:
        assert expected is not None, f"rejected a workbook inside every limit: {err}"
        assert err.code == expected, f"{err.code} != {expected}: {err}"
        assert err.bytes_read <= case.max_parts_bytes + case.chunk_size, "expanded past the cap plus one chunk"
        if expected == "PARTS_DECLARED_TOO_LARGE":
            assert err.bytes_read == 0, "declared sizes must be checked before anything is expanded"
        text = str(err)
        if expected == "TOO_MANY_ROWS":
            assert str(case.max_rows) in text
        if expected == "TOO_MANY_COLUMNS":
            assert str(case.max_columns) in text
        return
    assert expected is None, f"accepted a workbook that should be rejected as {expected}"
    assert result.sheet_part == case.first_sheet_part, "the first worksheet is the first <sheet> in workbook order, not the first file"
    assert result.max_row == case.first_sheet_rows
    assert result.max_column == case.first_sheet_columns
    assert result.bytes_read == case.notes["real_total"]


def test_p1_56_generator_reaches_every_kind_of_case():
    """Guards the guard: the generator must keep producing each defect and each structural variant."""
    seen: set[str] = set()

    @settings(max_examples=400, deadline=None)
    @given(xlsx_cases())
    def collect(case):
        seen.add(case.defect)
        seen.update(key for key in ("swap", "absolute", "chart_first", "sparse", "omit_refs") if case.notes.get(key))
        if case.notes.get("dimension") == "A1:A1" and case.first_sheet_rows > 1:
            seen.add("lying_dimension")

    collect()
    needed = set(EXPECTED_CODE) | {"swap", "absolute", "chart_first", "sparse", "omit_refs", "lying_dimension"}
    assert needed <= seen, f"never generated: {sorted(needed - seen)}"

# --- openpyxl-made workbooks and the real files are inside every limit -----------------------


def xlsx_bytes(setup) -> bytes:
    wb = Workbook()
    setup(wb.active)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def check_default(data: bytes):
    return check_workbook(data, max_parts_bytes=WORKBOOK_PARTS_MAX_BYTES, max_rows=WORKBOOK_MAX_ROWS,
                          max_columns=WORKBOOK_MAX_COLUMNS)


@pytest.mark.slow
@given(mr_puf_workbooks())
def test_p1_56_workbooks_written_by_openpyxl_are_accepted(generated):
    """P1.56 | Validates: 01:1.8 | Workbooks inside every limit are accepted, including ones with odd sheet names and extra sheets."""
    result = check_default(generated.to_bytes())
    assert result.max_row >= 0 and result.max_column >= 0


def test_p1_56_text_that_looks_like_a_doctype_is_not_a_doctype():
    """Cell text is escaped by the writer (&lt;!DOCTYPE), so only real declarations are refused."""
    def fill(ws):
        ws["A1"] = '<!DOCTYPE html><!ENTITY x "y">'
        ws["B1"] = "<![CDATA[ <!DOCTYPE ]]>"

    result = check_default(xlsx_bytes(fill))
    assert (result.max_row, result.max_column) == (1, 2)


@pytest.mark.parametrize("year,rows", [("2026", 347), ("2027", 318)])
def test_p1_56_the_redacted_cms_workbooks_pass_the_real_limits(year, rows):
    archive = (FIXTURES / year / f"machine-readable-url-puf-{year}-redacted.zip").read_bytes()
    workbook = extract_workbook(archive, max_archive_bytes=ARCHIVE_MAX_BYTES, max_expanded_bytes=ARCHIVE_EXPANDED_MAX_BYTES).data
    result = check_default(workbook)
    assert (result.max_row, result.max_column) == (rows, 4)


# --- the real limits, at their boundaries -----------------------------------------------------


def package(first_sheet_xml: str, extra: dict[str, bytes] | None = None, *, declared=None) -> bytes:
    base = {
        "[Content_Types].xml": b"<Types/>",
        "xl/workbook.xml": b'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels": b'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
        "xl/worksheets/sheet1.xml": first_sheet_xml.encode(),
    }
    base.update(extra or {})
    return build(base, declared=declared)


@pytest.mark.parametrize("rows,ok", [(WORKBOOK_MAX_ROWS, True), (WORKBOOK_MAX_ROWS + 1, False)])
def test_p1_56_ten_thousand_rows_is_the_limit(rows, ok):
    data = package(sheet_xml(rows, 4, sparse=False, omit_refs=False, dimension="A1:D3"))
    if ok:
        assert check_default(data).max_row == rows
    else:
        with pytest.raises(WorkbookRejected) as caught:
            check_default(data)
        assert caught.value.code == "TOO_MANY_ROWS"


@pytest.mark.parametrize("columns,ok", [(WORKBOOK_MAX_COLUMNS, True), (WORKBOOK_MAX_COLUMNS + 1, False)])
def test_p1_56_fifty_columns_is_the_limit(columns, ok):
    data = package(sheet_xml(3, columns, sparse=False, omit_refs=False, dimension="A1:B2"))
    if ok:
        assert check_default(data).max_column == columns
    else:
        with pytest.raises(WorkbookRejected) as caught:
            check_default(data)
        assert caught.value.code == "TOO_MANY_COLUMNS"


def test_p1_56_one_cell_at_the_last_excel_row_is_refused_without_walking_a_million_rows():
    data = package(sheet_xml(1_048_576, 2, sparse=True, omit_refs=False, dimension="A1:A1"))
    with pytest.raises(WorkbookRejected) as caught:
        check_default(data)
    assert caught.value.code == "TOO_MANY_ROWS"


def test_p1_56_twenty_one_mebibytes_of_parts_is_refused_before_any_part_is_expanded():
    big = bytes(21 * 1024 * 1024)
    data = package(sheet_xml(2, 2, sparse=False, omit_refs=False, dimension=None), {"xl/media/image1.bin": big})
    assert len(data) < 200_000
    with pytest.raises(WorkbookRejected) as caught:
        check_default(data)
    assert caught.value.code == "PARTS_DECLARED_TOO_LARGE" and caught.value.bytes_read == 0


def test_p1_56_a_lying_declared_size_cannot_hide_a_large_part():
    """Declared 10 bytes, really 21 MiB: CPython's zipfile stops at the declared size, the CRC fails, and nothing is expanded."""
    big = bytes(21 * 1024 * 1024)
    data = package(sheet_xml(2, 2, sparse=False, omit_refs=False, dimension=None), {"xl/media/image1.bin": big},
                   declared={"xl/media/image1.bin": 10})
    with pytest.raises(WorkbookRejected) as caught:
        check_default(data)
    assert caught.value.code == "CORRUPT_PART"
    assert caught.value.bytes_read <= WORKBOOK_PARTS_MAX_BYTES + 64 * 1024


def test_p1_56_a_billion_laughs_document_is_refused_before_it_is_parsed():
    laughs = ('<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;">'
              '<!ENTITY lol3 "&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;">]><worksheet>&lol3;</worksheet>')
    data = package(laughs)
    with pytest.raises(WorkbookRejected) as caught:
        check_default(data)
    assert caught.value.code == "DOCTYPE_OR_ENTITY"
    assert "xl/worksheets/sheet1.xml" in str(caught.value)


def test_p1_56_the_error_names_the_part_and_says_what_to_do():
    data = package(sheet_xml(2, 2, sparse=False, omit_refs=False, dimension=None), {"xl/sharedStrings.xml": f"{DOCTYPE}<sst/>".encode()})
    with pytest.raises(WorkbookRejected) as caught:
        check_default(data)
    message = str(caught.value)
    assert "xl/sharedStrings.xml" in message and "nothing was changed" in message.lower()
