"""Hypothesis strategies that write XLSX files by hand, part by part.

openpyxl will not write a lying <dimension>, a DTD, a UTF-16 part, an oversized part, or a
chart sheet before the first worksheet, so these tests build the zip themselves. Each case
records what was built, so the test's expectation comes from the generator's own bookkeeping.
"""

from __future__ import annotations

import io
import struct
import zipfile
from dataclasses import dataclass, field

from hypothesis import strategies as st

from strategies_zip import central_directory

NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
REL_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
DOCTYPE = '<!DOCTYPE root [ <!ENTITY x "expansion"> ]>'
ENTITY_ONLY = '<!ENTITY y "z">'


def col_letters(n: int) -> str:
    letters = ""
    while n:
        n, rem = divmod(n - 1, 26)
        letters = chr(65 + rem) + letters
    return letters


def sheet_xml(rows: int, columns: int, *, sparse: bool, omit_refs: bool, dimension: str | None) -> str:
    """A sheet whose highest row is `rows` and highest column is `columns`."""
    parts = [f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="{NS_MAIN}">']
    if dimension:
        parts.append(f'<dimension ref="{dimension}"/>')
    parts.append("<sheetData>")
    numbers = [1, rows] if sparse and rows > 1 else range(1, rows + 1)
    for r in numbers:
        width = columns if r == rows else min(columns, 3)
        row_attr = "" if omit_refs and not sparse else f' r="{r}"'
        cells = "".join(
            f'<c{"" if omit_refs else f" r=\"{col_letters(c)}{r}\""} t="inlineStr"><is><t>v</t></is></c>' for c in range(1, width + 1)
        )
        parts.append(f"<row{row_attr}>{cells}</row>")
    parts.append("</sheetData></worksheet>")
    return "".join(parts)


@dataclass
class XlsxCase:
    data: bytes
    max_parts_bytes: int
    max_rows: int
    max_columns: int
    chunk_size: int
    defect: str  # none, declared_big, corrupt_small_lie, doctype, entity, rows, columns, not_a_workbook
    first_sheet_rows: int
    first_sheet_columns: int
    first_sheet_part: str
    notes: dict = field(default_factory=dict)


def encode(text: str, encoding: str) -> bytes:
    if encoding == "utf-8":
        return text.encode("utf-8")
    bom = {"utf-16-le": b"\xff\xfe", "utf-16-be": b"\xfe\xff"}[encoding]
    return bom + text.encode(encoding)


def build(parts: dict[str, bytes], *, declared: dict[str, int] | None = None) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, content in parts.items():
            info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(info, content)
    data = bytearray(buffer.getvalue())
    if declared:
        names = list(parts)
        for index, pos in enumerate(central_directory(data)):
            if names[index] in declared:
                struct.pack_into("<I", data, pos + 24, declared[names[index]])
    return bytes(data)


@st.composite
def xlsx_cases(draw) -> XlsxCase:
    max_rows = draw(st.integers(5, 40))
    max_columns = draw(st.integers(3, 20))
    defect = draw(st.sampled_from(["none", "none", "none", "declared_big", "corrupt_small_lie", "doctype", "entity", "rows", "columns", "not_a_workbook"]))

    # the first worksheet's size, on either side of the limits when that is the defect
    boundary_rows = draw(st.sampled_from([1, max_rows - 1, max_rows]))
    boundary_cols = draw(st.sampled_from([1, max_columns - 1, max_columns]))
    rows = max_rows + draw(st.sampled_from([1, 2, 500])) if defect == "rows" else boundary_rows
    columns = max_columns + draw(st.sampled_from([1, 2, 30])) if defect == "columns" else boundary_cols
    sparse = draw(st.booleans())
    omit_refs = draw(st.booleans()) and not sparse
    dimension = draw(st.sampled_from([None, "A1:A1", "A1:B2", f"A1:{col_letters(max_columns)}{max_rows}", "A1:XFD1048576"]))

    first_xml = sheet_xml(rows, columns, sparse=sparse, omit_refs=omit_refs, dimension=dimension)
    other_rows = draw(st.sampled_from([1, 3, max_rows * 3]))  # the second sheet may exceed the limits; only the first is read
    other_xml = sheet_xml(other_rows, 2, sparse=False, omit_refs=False, dimension=None)

    swap = draw(st.booleans())  # first <sheet> in workbook order lives in sheet2.xml
    absolute = draw(st.booleans())
    chart_first = draw(st.booleans())
    first_part, other_part = ("xl/worksheets/sheet2.xml", "xl/worksheets/sheet1.xml") if swap else ("xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml")

    def target(part: str) -> str:
        return "/" + part if absolute else part[len("xl/"):]

    sheets = []
    rels = [f'<Relationship Id="rId1" Type="{REL_TYPE}/worksheet" Target="{target(first_part)}"/>',
            f'<Relationship Id="rId2" Type="{REL_TYPE}/worksheet" Target="{target(other_part)}"/>']
    if chart_first:
        sheets.append('<sheet name="Chart" sheetId="9" r:id="rId9"/>')
        rels.append(f'<Relationship Id="rId9" Type="{REL_TYPE}/chartsheet" Target="chartsheets/sheet1.xml"/>')
    sheets += ['<sheet name="First" sheetId="1" r:id="rId1"/>', '<sheet name="Second" sheetId="2" r:id="rId2"/>']
    workbook = (f'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="{NS_MAIN}" xmlns:r="{NS_REL}">'
                f'<sheets>{"".join(sheets)}</sheets></workbook>')
    rels_xml = f'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{"".join(rels)}</Relationships>'

    parts: dict[str, bytes] = {
        "[Content_Types].xml": b'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
        "_rels/.rels": b'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>',
        "xl/workbook.xml": workbook.encode(),
        "xl/_rels/workbook.xml.rels": rels_xml.encode(),
        first_part: first_xml.encode(),
        other_part: other_xml.encode(),
        "xl/sharedStrings.xml": f'<sst xmlns="{NS_MAIN}"><si><t>text &lt;!DOCTYPE not a declaration&gt;</t></si></sst>'.encode(),
        "docProps/thumbnail.bin": bytes(range(256)) * 2,  # not XML: bytes that look like a DOCTYPE here are not scanned
    }
    if chart_first:
        parts["xl/chartsheets/sheet1.xml"] = b'<chartsheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"/>'
    parts["docProps/thumbnail.bin"] += b"<!DOCTYPE inside a binary part>"

    declared = None
    if defect in ("doctype", "entity"):
        target_part = draw(st.sampled_from([first_part, "xl/workbook.xml", "xl/sharedStrings.xml", other_part, "xl/_rels/workbook.xml.rels", "[Content_Types].xml"]))
        injected = DOCTYPE if defect == "doctype" else ENTITY_ONLY
        encoding = draw(st.sampled_from(["utf-8", "utf-8", "utf-16-le", "utf-16-be"]))
        text = parts[target_part].decode("utf-8")
        head, _, tail = text.partition("?>") if text.startswith("<?xml") else ("", "", text)
        text = (head + "?>" if head else "") + injected + tail
        if encoding != "utf-8":
            text = text.replace("encoding=\"UTF-8\"", "encoding=\"UTF-16\"")
        parts[target_part] = encode(text, encoding)

    real_total = sum(len(v) for v in parts.values())
    cap = real_total + draw(st.sampled_from([0, 0, 1, 40, 100_000]))
    if defect == "not_a_workbook":
        removal = draw(st.sampled_from(["workbook", "rels", "no_worksheet_rel", "missing_target", "junk"]))
        if removal == "workbook":
            del parts["xl/workbook.xml"]
        elif removal == "rels":
            del parts["xl/_rels/workbook.xml.rels"]
        elif removal == "no_worksheet_rel":
            parts["xl/_rels/workbook.xml.rels"] = rels_xml.replace("/worksheet\"", "/other\"").encode()
        elif removal == "missing_target":
            del parts[first_part]
        else:
            data = draw(st.binary(max_size=200))
            return XlsxCase(data, cap, max_rows, max_columns, 64, defect, 0, 0, "", {"removal": removal})
    if defect == "declared_big":
        declared = {"docProps/thumbnail.bin": cap + 1}
    if defect == "corrupt_small_lie":
        declared = {first_part: draw(st.integers(0, max(len(parts[first_part]) - 1, 0)))}

    return XlsxCase(
        data=build(parts, declared=declared), max_parts_bytes=cap, max_rows=max_rows, max_columns=max_columns,
        chunk_size=draw(st.sampled_from([1, 7, 256, 65536])), defect=defect,
        first_sheet_rows=rows, first_sheet_columns=columns, first_sheet_part=first_part,
        notes={"swap": swap, "absolute": absolute, "chart_first": chart_first, "sparse": sparse, "omit_refs": omit_refs,
               "dimension": dimension, "real_total": real_total},
    )
