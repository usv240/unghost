"""Hypothesis strategies for spec 01: MR-PUF-shaped workbooks, emails and archives.

Workbooks are built with openpyxl from generated typed cells, so every generated file is
one Excel could have produced. Header spellings and aliases are the real ones from
docs/sources/mr-puf-verified.md.
"""

from __future__ import annotations

import io
import string
import zipfile
from dataclasses import dataclass, field
from datetime import datetime

from hypothesis import strategies as st
from openpyxl import Workbook

REQUIRED_HEADERS = {
    "state": ("State",),
    "issuer_id": ("Issuer ID",),
    "index_url": ("URL Submitted",),
    "tech_poc_email": ("Tech POC Email", "Technical POC Email"),
}
FORBIDDEN_SHEET_CHARS = set("[]:*?/\\")

# Text Excel can store: no C0 controls other than tab, newline and carriage return,
# no surrogates, no U+FFFE or U+FFFF.
xml_text_char = st.characters(
    blacklist_categories=("Cs",),
    blacklist_characters="\x00\x01\x02\x03\x04\x05\x06\x07\x08\x0b\x0c\x0e\x0f"
    "\x10\x11\x12\x13\x14\x15\x16\x17\x18\x19\x1a\x1b\x1c\x1d\x1e\x1f\ufffe\uffff\x7f",
)


def text_without(forbidden: str = "@") -> st.SearchStrategy[str]:
    """Cell text that openpyxl stores as text: never starts with '=', never contains `forbidden`.

    Include "\\r" in `forbidden` for tests that compare text after a round trip: an XML parser turns a
    bare carriage return into a newline, which is the XML rule and not something the parser under test does.
    """
    return (
        st.text(xml_text_char.filter(lambda c: c not in forbidden), min_size=1, max_size=20)
        .filter(lambda s: not s.startswith("="))
        .filter(lambda s: not s.startswith("#"))  # "#N/A" and friends would become error cells
    )


label = st.text(string.ascii_lowercase + string.digits, min_size=1, max_size=10).filter(
    lambda s: not s.startswith("-")
)
domains = st.builds(
    lambda labels, tld: ".".join([*labels, tld]),
    st.lists(label, min_size=1, max_size=3),
    st.sampled_from(["com", "org", "net", "gov", "us", "health"]),
)
local_parts = st.text(string.ascii_letters + string.digits + "._%+-", min_size=1, max_size=20)


@st.composite
def emails(draw) -> tuple[str, str, str]:
    """(email as written, its local part, its domain); case and padding vary like real data."""
    local = draw(local_parts)
    domain = draw(domains)
    domain_written = draw(st.sampled_from([domain, domain.upper(), domain.title()]))
    pad_left = draw(st.sampled_from(["", " ", "  ", "\t"]))
    pad_right = draw(st.sampled_from(["", " ", "\n"]))
    return f"{pad_left}{local}@{domain_written}{pad_right}", local, domain


numbers = st.one_of(
    st.integers(min_value=-(10**12), max_value=10**12),
    st.floats(min_value=-1e12, max_value=1e12, allow_nan=False, allow_infinity=False),
)
dates = st.datetimes(min_value=datetime(1900, 3, 1), max_value=datetime(2100, 1, 1)).map(
    lambda d: d.replace(microsecond=0)
)
error_values = st.sampled_from(["#N/A", "#VALUE!", "#REF!", "#DIV/0!", "#NUM!", "#NAME?", "#NULL!"])


def plain_cells(forbidden: str = "@") -> st.SearchStrategy[object]:
    return st.one_of(
        st.none(),
        text_without(forbidden),
        numbers,
        st.booleans(),
        dates,
        error_values,
    )


email_cells = st.one_of(
    emails().map(lambda e: e[0]),
    domains,  # already redacted, as in a fixture
    text_without("@"),  # junk such as "n/a" or a name without an address
    st.just(" "),
    st.none(),
    numbers,
    st.booleans(),
    dates,
    error_values,
)

sheet_names = st.text(
    st.characters(min_codepoint=32, max_codepoint=0x2FFF).filter(lambda c: c not in FORBIDDEN_SHEET_CHARS and c != "@"),
    min_size=1,
    max_size=31,
).filter(lambda s: s.strip() and not s.startswith("'") and not s.endswith("'") and s.lower() != "history")


@dataclass
class GeneratedSheet:
    name: str
    rows: list[list[object]]
    hyperlinks: dict[tuple[int, int], str] = field(default_factory=dict)  # (row, col), 1-based


@dataclass
class GeneratedWorkbook:
    sheets: list[GeneratedSheet]
    header_row: int  # 1-based row of the header in the first sheet
    email_column: int  # 1-based column of the Tech POC Email header in the first sheet
    field_columns: dict[str, int] = field(default_factory=dict)  # field name -> 1-based column in the first sheet
    extra_headers: list[str] = field(default_factory=list)  # extra header labels, in column order

    def to_bytes(self) -> bytes:
        wb = Workbook()
        wb.remove(wb.active)
        for sheet in self.sheets:
            ws = wb.create_sheet(sheet.name)
            for r, row in enumerate(sheet.rows, start=1):
                for c, value in enumerate(row, start=1):
                    if value is not None:
                        ws.cell(row=r, column=c, value=value)
            for (r, c), target in sheet.hyperlinks.items():
                ws.cell(row=r, column=c).hyperlink = target
        buffer = io.BytesIO()
        wb.save(buffer)
        return buffer.getvalue()


@st.composite
def mr_puf_workbooks(draw, *, at_outside_email: bool = False, parse_safe: bool = False) -> GeneratedWorkbook:
    """An MR-PUF-shaped workbook.

    Leading empty rows, the four required headers in any order with any case and padding
    (either email spelling), extra headers, data rows of mixed types, empty rows between
    them, mailto hyperlinks on some email cells, and optional extra worksheets. When
    `at_outside_email` is False, no text outside the email column contains "@". When `parse_safe` is True,
    "\r" never appears in text (XML rewrites it) and blank rows may hold whitespace-only text.
    """
    forbidden = "" if at_outside_email else "@"
    fields = draw(st.permutations(list(REQUIRED_HEADERS)))
    extra_count = draw(st.integers(0, 2))
    headers: list[str] = []
    for name in fields:
        spelling = draw(st.sampled_from(REQUIRED_HEADERS[name]))
        spelling = draw(st.sampled_from([spelling, spelling.upper(), spelling.lower()]))
        pad = draw(st.sampled_from(["", " ", "  "]))
        headers.append(f"{pad}{spelling}{pad}")
    for i in range(extra_count):
        headers.append(f"Extra column {i + 1}")
    email_column = fields.index("tech_poc_email") + 1

    leading = draw(st.integers(0, 3))
    blank_cell = st.sampled_from([None, " ", "\t", "  "]) if parse_safe else st.none()
    rows: list[list[object]] = [[draw(blank_cell) for _ in headers] for _ in range(leading)]
    rows.append(headers)
    hyperlinks: dict[tuple[int, int], str] = {}
    for _ in range(draw(st.integers(0, 12))):
        if draw(st.integers(0, 9)) == 0:
            rows.append([draw(blank_cell) for _ in headers])
            continue
        row = [draw(plain_cells(forbidden)) for _ in headers]
        row[email_column - 1] = draw(email_cells)
        rows.append(row)
        value = row[email_column - 1]
        if isinstance(value, str) and "@" in value and draw(st.booleans()):
            hyperlinks[(len(rows), email_column)] = f"mailto:{value.strip()}"

    if parse_safe:
        rows = [[v.replace("\r", "\n") if isinstance(v, str) else v for v in row] for row in rows]
    first = GeneratedSheet(draw(sheet_names), rows, hyperlinks)
    sheets = [first]
    for _ in range(draw(st.integers(0, 2))):
        name = draw(sheet_names.filter(lambda n: n.lower() not in {s.name.lower() for s in sheets}))
        extra_rows = draw(st.lists(st.lists(plain_cells(forbidden), min_size=1, max_size=3), max_size=3))
        sheets.append(GeneratedSheet(name, extra_rows))
    return GeneratedWorkbook(
        sheets, header_row=leading + 1, email_column=email_column,
        field_columns={name: i + 1 for i, name in enumerate(fields)},
        extra_headers=[f"Extra column {i + 1}" for i in range(extra_count)],
    )


def zip_single(entry_name: str, data: bytes) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(entry_name, data)
    return buffer.getvalue()
