"""Worksheet reading and cell typing (01:2, 01:3.1). Pure: bytes in, rows out.

Reads the first worksheet whatever its name, finds the header row (the first row with a
non-empty cell), maps headers to the four fields by case-insensitive comparison after
trimming (with the configured aliases), and returns every non-blank data row with its raw
cells typed as the design lists them. Normalizing (task 6) and the table (task 7) come later.

Cell typing, in this order: empty (None, or text that is empty after trimming), error, boolean,
date or time, number, text. A required cell that is an error, a boolean or a date makes the
row carry UNSUPPORTED_CELL_TYPE@<field>. Formulas are read by their cached result and never
evaluated. Raw values are kept exactly: text is not trimmed, numbers keep repr of the value
the file stores.

The hyperlink target of an index URL cell is carried in memory (index_url_link) only so that
the normalizer can compare it with the cell text (01:3.10). It is never part of any output.
"""

from __future__ import annotations

import io
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from openpyxl import load_workbook
from openpyxl.cell.cell import Cell

from unghost.puf.config import HEADERS

FIELDS = tuple(HEADERS)  # state, issuer_id, index_url, tech_poc_email


class WorkbookStructureError(Exception):
    """The worksheet does not have the shape the parser needs. Nothing was read into a table."""

    def __init__(self, code: str, message: str, missing: tuple[str, ...] = (), found: tuple[str, ...] = ()) -> None:
        super().__init__(message)
        self.code = code
        self.missing = missing  # primary names of the required headers that are absent
        self.found = found  # every non-empty header cell, trimmed, in column order


@dataclass(frozen=True)
class RawCell:
    type: str  # empty, error, boolean, date, number or text
    text: str | None  # as stored: text untrimmed; numbers as repr; None only for a cell with no value


@dataclass(frozen=True)
class ParsedRow:
    row_number: int  # worksheet row number, 1-based, as Excel shows it
    raw: dict[str, RawCell]  # keyed by field name
    findings: tuple[str, ...]  # sorted; UNSUPPORTED_CELL_TYPE@<field>
    index_url_link: str | None  # hyperlink target on the index URL cell, in memory only


@dataclass(frozen=True)
class ParsedSheet:
    sheet_name: str
    extra_worksheets: tuple[str, ...]
    extra_headers: tuple[str, ...]  # header cells that are not one of the four fields, trimmed, in column order
    header_row: int
    rows: tuple[ParsedRow, ...]


_ERROR_CODES = frozenset({"#N/A", "#VALUE!", "#REF!", "#DIV/0!", "#NUM!", "#NAME?", "#NULL!"})


def _is_empty(value: object) -> bool:
    return value is None or (isinstance(value, str) and value.strip() == "")


def _type_cell(cell: Cell) -> RawCell:
    value = cell.value
    if value is None:
        return RawCell("empty", None)
    if cell.data_type == "e":
        return RawCell("error", str(value))
    if isinstance(value, bool):
        return RawCell("boolean", str(value))
    if isinstance(value, (datetime, date, time, timedelta)):
        return RawCell("date", value.isoformat() if not isinstance(value, timedelta) else str(value))
    if isinstance(value, (int, float)):
        return RawCell("number", repr(value))
    text = str(value)
    if text.strip() == "":
        return RawCell("empty", text)
    if cell.data_type != "s" and text in _ERROR_CODES:
        return RawCell("error", text)
    return RawCell("text", text)


def _header_text(value: object) -> str:
    return str(value).strip()


def _structure_message(missing: tuple[str, ...], found: tuple[str, ...]) -> str:
    if len(missing) == 1:
        what = f"the column '{missing[0]}'"
    else:
        what = "the columns " + ", ".join(f"'{name}'" for name in missing)
    seen = ", ".join(found) if found else "no column headers"
    return f"The CMS file is missing {what}. Found: {seen}. Nothing was changed."


def parse_workbook(data: bytes) -> ParsedSheet:
    """Read the first worksheet of an XLSX workbook. Raises WorkbookStructureError on a wrong shape."""
    try:
        workbook = load_workbook(io.BytesIO(data), data_only=True, keep_links=False)
    except AttributeError as exc:
        # openpyxl 3.1 raises AttributeError for a chart sheet that has no drawing. Such a file has
        # no worksheet we could read, so it gets the same answer as a workbook with only chart sheets.
        raise WorkbookStructureError(
            "NO_WORKSHEET", "The CMS file has no worksheet to read. Nothing was changed."
        ) from exc
    try:
        if not workbook.worksheets:
            raise WorkbookStructureError("NO_WORKSHEET", "The CMS file has no worksheet to read. Nothing was changed.")
        sheet = workbook.worksheets[0]
        extra_worksheets = tuple(ws.title for ws in workbook.worksheets[1:])

        max_row = sheet.max_row or 1
        max_column = sheet.max_column or 1
        grid = list(sheet.iter_rows(min_row=1, max_row=max_row, max_col=max_column))

        header_index = next((i for i, cells in enumerate(grid) if any(not _is_empty(c.value) for c in cells)), None)
        header_cells = grid[header_index] if header_index is not None else []
        header_row = header_index + 1 if header_index is not None else 1

        found: list[str] = []
        column_of: dict[str, list[int]] = {field: [] for field in FIELDS}
        extra_headers: list[str] = []
        for column, cell in enumerate(header_cells):
            if _is_empty(cell.value):
                continue
            label = _header_text(cell.value)
            found.append(label)
            for field, aliases in HEADERS.items():
                if label.casefold() in (alias.casefold() for alias in aliases):
                    column_of[field].append(column)
                    break
            else:
                extra_headers.append(label)

        missing = tuple(HEADERS[field][0] for field in FIELDS if not column_of[field])
        if missing:
            raise WorkbookStructureError(
                "MISSING_HEADERS", _structure_message(missing, tuple(found)), missing=missing, found=tuple(found)
            )
        repeated = tuple(HEADERS[field][0] for field in FIELDS if len(column_of[field]) > 1)
        if repeated:
            raise WorkbookStructureError(
                "DUPLICATE_HEADERS",
                "The CMS file has the column " + ", ".join(f"'{name}'" for name in repeated)
                + " more than once. Found: " + ", ".join(found) + ". Nothing was changed.",
                found=tuple(found),
            )
        columns = {field: column_of[field][0] for field in FIELDS}

        rows: list[ParsedRow] = []
        for cells in grid[header_row:]:
            if all(_is_empty(c.value) for c in cells):
                continue
            raw = {field: _type_cell(cells[columns[field]]) for field in FIELDS}
            findings = tuple(
                sorted(f"UNSUPPORTED_CELL_TYPE@{field}" for field in FIELDS if raw[field].type in ("error", "boolean", "date"))
            )
            link_cell = cells[columns["index_url"]]
            link = link_cell.hyperlink.target if link_cell.hyperlink is not None else None
            rows.append(ParsedRow(cells[0].row, raw, findings, link))
        return ParsedSheet(sheet.title, extra_worksheets, tuple(extra_headers), header_row, tuple(rows))
    finally:
        workbook.close()
