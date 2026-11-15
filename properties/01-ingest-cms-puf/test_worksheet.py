"""Properties P1.9, P1.10, P1.12, P1.51, P1.52, P1.53 and P1.54: reading the worksheet.

Expected values come from what the generator wrote, never from the parser. Two facts about
the writer, openpyxl, are part of the oracle because they are properties of the file and not
of the parser: it stores floats with 16 significant digits ("%.16g"), and a number whose
stored text has no ".", "e" or "E" is read back as an int.
"""

from __future__ import annotations

import io
from datetime import date, datetime, time, timedelta

import pytest
from hypothesis import example, given
from hypothesis import strategies as st
from openpyxl import Workbook
from strategies_01 import (
    GeneratedSheet,
    GeneratedWorkbook,
    mr_puf_workbooks,
    text_without,
)
from unghost.puf.config import HEADERS
from unghost.puf.parse import FIELDS, WorkbookStructureError, parse_workbook

REQUIRED_PRIMARY = {field: names[0] for field, names in HEADERS.items()}


def expected_type(value: object) -> str:
    if value is None:
        return "empty"
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, (datetime, date, time, timedelta)):
        return "date"
    if isinstance(value, (int, float)):
        return "number"
    if isinstance(value, str):
        if value.strip() == "":
            return "empty"
        if value in ("#N/A", "#VALUE!", "#REF!", "#DIV/0!", "#NUM!", "#NAME?", "#NULL!"):
            return "error"
        return "text"
    raise AssertionError(f"unexpected generated value {value!r}")


def blank(row: list[object]) -> bool:
    return all(v is None or (isinstance(v, str) and v.strip() == "") for v in row)


def expected_rows(generated: GeneratedWorkbook) -> list[tuple[int, list[object]]]:
    """(row number, cells) for every non-blank data row of the first sheet."""
    rows = generated.sheets[0].rows
    return [(i + 1, row) for i, row in enumerate(rows) if i + 1 > generated.header_row and not blank(row)]


def check_cell(cell, value: object) -> None:
    """The raw cell has the type and text the generator's value implies."""
    kind = expected_type(value)
    assert cell.type == kind, f"{value!r}: type {cell.type} != {kind}"
    if kind == "text":
        assert cell.text == value
    elif kind == "number":
        if isinstance(value, int):
            assert cell.text == str(value)
        else:
            assert float(cell.text) == float(f"{value:.16g}")
            if "." not in cell.text and "e" not in cell.text.lower():
                assert cell.text == str(int(float(cell.text)))  # stored without a mark: read back as an int
    elif kind == "boolean":
        assert cell.text == str(value)
    elif kind == "error":
        assert cell.text == value
    elif kind == "empty":
        assert cell.text is None or cell.text == value  # None for no value; whitespace kept as written


safe = mr_puf_workbooks(parse_safe=True)


# --- P1.51 ---------------------------------------------------------------------------------


@given(generated=safe)
def test_p1_51_the_first_worksheet_is_read_whatever_its_name(generated):
    """P1.51 | Validates: 01:2.8 | The first sheet in workbook order is read; later sheets are named, never read."""
    sheet = parse_workbook(generated.to_bytes())
    assert sheet.sheet_name == generated.sheets[0].name
    assert sheet.extra_worksheets == tuple(s.name for s in generated.sheets[1:])
    assert [row.row_number for row in sheet.rows] == [n for n, _ in expected_rows(generated)]


# --- P1.52 ---------------------------------------------------------------------------------


@given(generated=safe)
def test_p1_52_header_row_is_the_first_non_empty_row_and_row_numbers_are_worksheet_rows(generated):
    """P1.52 | Validates: 01:2.9, 01:2.11 | Leading empty or whitespace rows are skipped; blank rows between data are skipped."""
    sheet = parse_workbook(generated.to_bytes())
    assert sheet.header_row == generated.header_row
    expected = expected_rows(generated)
    assert [row.row_number for row in sheet.rows] == [n for n, _ in expected]
    assert len({row.row_number for row in sheet.rows}) == len(sheet.rows)


def test_p1_52_a_row_with_data_only_in_an_extra_column_is_not_blank():
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email", "Notes"])
    ws.append([None, None, None, None, "only a note"])
    ws.append([None, None, None, None, "   "])
    buffer = io.BytesIO()
    wb.save(buffer)
    rows = parse_workbook(buffer.getvalue()).rows
    assert [r.row_number for r in rows] == [2]
    assert all(rows[0].raw[f].type == "empty" for f in FIELDS)


# --- P1.53 and P1.12 --------------------------------------------------------------------------


@given(generated=safe)
def test_p1_53_every_cell_comes_back_with_its_type_and_value(generated):
    """P1.53 | Validates: 01:3.1, 01:2.3 | Text, numbers, booleans, dates, errors and empty cells survive a write and a read."""
    sheet = parse_workbook(generated.to_bytes())
    for parsed, (number, cells) in zip(sheet.rows, expected_rows(generated), strict=True):
        assert parsed.row_number == number
        for name, column in generated.field_columns.items():
            check_cell(parsed.raw[name], cells[column - 1])


@given(
    text=text_without("@\r").filter(lambda s: s.strip() != "").map(lambda s: s + " ").flatmap(lambda s: st.sampled_from([s, " " + s, "  " + s + "  ", s.upper()])),
    whole=st.integers(10000, 99999),
    fraction=st.floats(min_value=-1e9, max_value=1e9, allow_nan=False, allow_infinity=False),
    pad=st.sampled_from([" ", "  ", "\t", " \t "]),
)
def test_p1_12_raw_values_are_kept_exactly(text, whole, fraction, pad):
    """P1.12 | Validates: 01:3.1 | Text keeps its spaces, a whitespace-only cell keeps what was written, numbers keep their form."""
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email"])
    ws.append([text, whole, pad, fraction])
    buffer = io.BytesIO()
    wb.save(buffer)
    (row,) = parse_workbook(buffer.getvalue()).rows
    assert row.raw["state"].type == "text" and row.raw["state"].text == text
    assert row.raw["issuer_id"].type == "number" and row.raw["issuer_id"].text == str(whole)
    assert row.raw["index_url"].type == "empty" and row.raw["index_url"].text == pad
    assert row.raw["tech_poc_email"].type == "number" and float(row.raw["tech_poc_email"].text) == float(f"{fraction:.16g}")


def test_p1_12_booleans_are_booleans_not_the_numbers_one_and_zero():
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email"])
    ws.append([True, False, 1, 0])
    (row,) = parse_workbook(save(wb)).rows
    assert [row.raw[f].type for f in FIELDS] == ["boolean", "boolean", "number", "number"]
    assert [row.raw[f].text for f in FIELDS] == ["True", "False", "1", "0"]


def save(wb: Workbook) -> bytes:
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def test_p1_12_formulas_are_read_by_their_cached_result_and_never_evaluated():
    """openpyxl writes no cached value for a formula, so it reads as empty; the parser must not compute 1+1."""
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email"])
    ws.append(["TX", "=1+1", "https://example.org/x", "=A2"])
    (row,) = parse_workbook(save(wb)).rows
    assert row.raw["issuer_id"].type == "empty" and row.raw["tech_poc_email"].type == "empty"
    assert row.raw["state"].text == "TX"


# --- P1.54 ---------------------------------------------------------------------------------


def unsupported_fields(cells: list[object], generated: GeneratedWorkbook) -> tuple[str, ...]:
    return tuple(sorted(
        f"UNSUPPORTED_CELL_TYPE@{name}"
        for name, column in generated.field_columns.items()
        if expected_type(cells[column - 1]) in ("error", "boolean", "date")
    ))


@given(generated=safe)
def test_p1_54_unsupported_cell_types_are_flagged_on_their_own_row(generated):
    """P1.54 | Validates: 01:2.10 | Error, boolean and date cells in a required column flag that row and field only."""
    sheet = parse_workbook(generated.to_bytes())
    for parsed, (_, cells) in zip(sheet.rows, expected_rows(generated), strict=True):
        assert parsed.findings == unsupported_fields(cells, generated)


@given(generated=safe, data=st.data())
@example(generated=GeneratedWorkbook(
    sheets=[GeneratedSheet("S", [["State", "Issuer ID", "URL Submitted", "Tech POC Email"], ["TX", 12345, "https://a.example.org/i", "a.example.org"], ["OK", 23456, "https://b.example.org/i", "b.example.org"]])],
    header_row=1, email_column=4, field_columns={"state": 1, "issuer_id": 2, "index_url": 3, "tech_poc_email": 4}, extra_headers=[]),
    data=None)
def test_p1_54_a_bad_cell_changes_only_its_row(generated, data):
    """P1.54 | Validates: 01:2.10 | Putting an error, a boolean or a date in one required cell leaves every other row unchanged."""
    rows = expected_rows(generated)
    if not rows:
        return
    index = 0 if data is None else data.draw(st.integers(0, len(rows) - 1))
    field = "issuer_id" if data is None else data.draw(st.sampled_from(sorted(generated.field_columns)))
    bad = True if data is None else data.draw(st.sampled_from([True, False, datetime(2026, 5, 20, 8, 30), "#N/A", "#DIV/0!"]))  # noqa: DTZ001 - Excel dates carry no time zone
    before = parse_workbook(generated.to_bytes())
    row_number = rows[index][0]
    generated.sheets[0].rows[row_number - 1][generated.field_columns[field] - 1] = bad
    after = parse_workbook(generated.to_bytes())

    assert [r.row_number for r in after.rows] == [r.row_number for r in before.rows]
    changed = [(b, a) for b, a in zip(before.rows, after.rows) if b != a]
    assert all(a.row_number == row_number for _, a in changed), "another row changed"
    target = next(r for r in after.rows if r.row_number == row_number)
    assert f"UNSUPPORTED_CELL_TYPE@{field}" in target.findings
    assert target.raw[field].type == expected_type(bad)
    if bad is True:
        assert target.raw[field].text == "True" and target.raw[field].type == "boolean", "True must not be read as the number 1"


# --- P1.9 and P1.10 ---------------------------------------------------------------------------

cell_values = st.one_of(
    text_without("@\r"), st.integers(10000, 99999), st.floats(-1e6, 1e6, allow_nan=False, allow_infinity=False), st.none()
).filter(lambda v: v is None or not isinstance(v, str) or v.strip() != "")
records = st.fixed_dictionaries({f: cell_values for f in FIELDS}).filter(lambda r: any(v is not None for v in r.values()))
data_tables = st.lists(records, min_size=1, max_size=6)  # a record with no values would be a blank row in one layout and not the other


def write_table(table: list[dict], *, order: list[str], labels: dict[str, str], extras: list[str], leading: int = 0) -> bytes:
    wb = Workbook()
    ws = wb.active
    for _ in range(leading):
        ws.append([])
    ws.append([labels[f] for f in order] + extras)
    for record in table:
        ws.append([record[f] for f in order] + [f"x{i}" for i in range(len(extras))])
    return save(wb)


def canonical_layout(table: list[dict]) -> bytes:
    return write_table(table, order=list(FIELDS), labels={f: HEADERS[f][0] for f in FIELDS}, extras=[])


def summary(sheet) -> list[tuple[int, dict[str, tuple[str, str | None]]]]:
    return [(r.row_number, {f: (r.raw[f].type, r.raw[f].text) for f in FIELDS}) for r in sheet.rows]


@given(table=data_tables, order=st.permutations(list(FIELDS)), data=st.data(), extras=st.lists(st.sampled_from(["Notes", "extra column", "Plan Name", "x"]), max_size=3, unique=True))
def test_p1_9_headers_match_in_any_order_case_spacing_alias_and_with_extras(table, order, data, extras):
    """P1.9 | Validates: 01:2.3, 01:2.5 | The same data in any layout parses to the same rows; extra headers are listed exactly."""
    labels = {}
    for f in FIELDS:
        name = data.draw(st.sampled_from(HEADERS[f]))
        name = data.draw(st.sampled_from([name, name.upper(), name.lower(), name.swapcase()]))
        labels[f] = data.draw(st.sampled_from(["", " ", "  ", "\t"])) + name + data.draw(st.sampled_from(["", " ", "   "]))
    reference = parse_workbook(canonical_layout(table))
    layout = parse_workbook(write_table(table, order=list(order), labels=labels, extras=extras))
    assert summary(layout) == summary(reference)
    assert layout.extra_headers == tuple(extras)
    assert reference.extra_headers == ()


@given(table=data_tables, order=st.permutations(list(FIELDS)), missing=st.sets(st.sampled_from(FIELDS), min_size=1, max_size=4), leading=st.integers(0, 2))
def test_p1_10_missing_headers_are_named_exactly(table, order, missing, leading):
    """P1.10 | Validates: 01:2.4 | Removing required headers fails with exactly those names and every header present."""
    present = [f for f in order if f not in missing]
    wb = Workbook()
    ws = wb.active
    for _ in range(leading):
        ws.append([])
    ws.append([HEADERS[f][0] for f in present] + ["Notes"])
    for record in table:
        ws.append([record[f] for f in present] + ["n"])
    with pytest.raises(WorkbookStructureError) as caught:
        parse_workbook(save(wb))
    error = caught.value
    assert error.code == "MISSING_HEADERS"
    assert error.missing == tuple(HEADERS[f][0] for f in FIELDS if f in missing)
    assert error.found == tuple([HEADERS[f][0] for f in present] + ["Notes"])
    text = str(error)
    assert all(name in text for name in error.missing) and all(name in text for name in error.found)
    assert "nothing was changed" in text.lower()


def test_p1_10_an_empty_worksheet_misses_all_four_headers():
    with pytest.raises(WorkbookStructureError) as caught:
        parse_workbook(save(Workbook()))
    assert caught.value.missing == tuple(REQUIRED_PRIMARY[f] for f in FIELDS) and caught.value.found == ()


def test_p1_10_the_message_matches_the_design_example():
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "Index URL", "Tech POC Email"])
    with pytest.raises(WorkbookStructureError) as caught:
        parse_workbook(save(wb))
    assert str(caught.value) == ("The CMS file is missing the column 'URL Submitted'. Found: State, Issuer ID, Index URL, "
                                 "Tech POC Email. Nothing was changed.")


def test_p1_10_a_repeated_header_fails_loudly_instead_of_picking_one():
    """Unspecified in the requirements; the user story says a format change must never give a silently wrong table."""
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email", "state"])
    with pytest.raises(WorkbookStructureError) as caught:
        parse_workbook(save(wb))
    assert caught.value.code == "DUPLICATE_HEADERS"


def test_a_chart_sheet_without_a_drawing_is_reported_not_crashed():
    """openpyxl raises AttributeError on it; the caller must see WorkbookStructureError(NO_WORKSHEET)."""
    wb = Workbook()
    wb.remove(wb.active)
    wb.create_chartsheet("Chart")
    with pytest.raises(WorkbookStructureError) as caught:
        parse_workbook(save(wb))
    assert caught.value.code == "NO_WORKSHEET"
    assert str(caught.value).endswith("Nothing was changed.")


def test_a_workbook_with_only_a_chart_sheet_has_no_worksheet_to_read():
    from openpyxl.chart import BarChart, Reference

    wb = Workbook()
    ws = wb.active
    ws.append([1])
    ws.append([2])
    chart = BarChart()
    chart.add_data(Reference(ws, min_col=1, min_row=1, max_row=2))
    chartsheet = wb.create_chartsheet("Chart")
    chartsheet.add_chart(chart)
    wb.remove(ws)  # openpyxl cannot read a chart sheet without a drawing, so the chart is real
    with pytest.raises(WorkbookStructureError) as caught:
        parse_workbook(save(wb))
    assert caught.value.code == "NO_WORKSHEET"
