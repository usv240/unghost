"""Workbook safety checks before parsing (01:1.8).

An XLSX file is itself a zip of XML parts, so it gets its own limits. check_workbook works on
the bytes only; it never builds a workbook object. Checks, in this order, which decides the
code when several apply:
  NOT_A_WORKBOOK            not a readable zip
  PARTS_DECLARED_TOO_LARGE  the declared uncompressed sizes of all parts add up to more than the cap;
                            nothing has been expanded at this point
  CORRUPT_PART              a part cannot be read (bad CRC, unsupported method, encrypted). CPython's
                            zipfile stops at the declared size, so a header that understates a part
                            ends here and not at the next check
  PARTS_EXPAND_TOO_LARGE    the real bytes read exceed the cap. Defence in depth: with CPython's zipfile
                            it is not reachable, because the check above fires first, but the design
                            requires counting real bytes whatever was declared
  DOCTYPE_OR_ENTITY         any XML part (.xml, .rels, .vml) contains a document type or entity
                            declaration, in UTF-8 or UTF-16; found by scanning bytes before any parse
  NOT_A_WORKBOOK            (again) there is no xl/workbook.xml, no relationship file, or no worksheet
                            to read
  TOO_MANY_ROWS             the first worksheet has a row numbered above max_rows
  TOO_MANY_COLUMNS          the first worksheet has a cell in a column above max_columns

The "first worksheet" is the first <sheet> in workbook order whose relationship type ends in
"/worksheet" (chart sheets are skipped), matching openpyxl's worksheets[0]. The workbook must
use the conventional layout, xl/workbook.xml with xl/_rels/workbook.xml.rels, which Excel and
openpyxl both write; any other layout is rejected rather than guessed at. Rows and columns are
counted from the sheet's own row and cell references (or from position when they are absent),
never from its <dimension> element, and counting stops as soon as a limit is crossed.
"""

from __future__ import annotations

import io
import posixpath
import re
import zipfile
from dataclasses import dataclass

from defusedxml import ElementTree as SafeET

READ_CHUNK = 64 * 1024
WORKBOOK_PART = "xl/workbook.xml"
WORKBOOK_RELS = "xl/_rels/workbook.xml.rels"
XML_SUFFIXES = (".xml", ".rels", ".vml")
_DECLARATION = re.compile(r"<!(?:DOCTYPE|ENTITY)", re.IGNORECASE)
_CELL_REF = re.compile(r"([A-Za-z]{1,3})\d*")


class WorkbookRejected(Exception):
    def __init__(self, code: str, message: str, bytes_read: int = 0) -> None:
        super().__init__(message)
        self.code = code
        self.bytes_read = bytes_read  # bytes of parts expanded before stopping


@dataclass(frozen=True)
class WorkbookCheck:
    sheet_part: str  # zip path of the first worksheet, e.g. "xl/worksheets/sheet1.xml"
    max_row: int  # highest row number present in it (0 if none)
    max_column: int  # highest column number present in it (0 if none)
    bytes_read: int


def _local(tag: object) -> str:
    return tag.rsplit("}", 1)[-1] if isinstance(tag, str) else ""


def declares_dtd(content: bytes) -> bool:
    """True if the bytes contain <!DOCTYPE or <!ENTITY, as UTF-8/ASCII or as UTF-16 (with or without a BOM)."""
    if _DECLARATION.search(content.decode("latin-1")):
        return True
    head = content[:8]
    if head[:2] in (b"\xff\xfe", b"\xfe\xff") or b"\x00" in head:
        for encoding in ("utf-16", "utf-16-le", "utf-16-be"):
            if _DECLARATION.search(content.decode(encoding, errors="replace")):
                return True
    return False


def _column_number(letters: str) -> int:
    number = 0
    for ch in letters.upper():
        number = number * 26 + (ord(ch) - 64)
    return number


def _first_worksheet_part(parts: dict[str, bytes]) -> str:
    def reject(why: str) -> WorkbookRejected:
        return WorkbookRejected("NOT_A_WORKBOOK", f"The file is not a workbook we can read: {why}. Nothing was changed.")

    if WORKBOOK_PART not in parts or WORKBOOK_RELS not in parts:
        raise reject(f"{WORKBOOK_PART} or {WORKBOOK_RELS} is missing")
    try:
        workbook = SafeET.fromstring(parts[WORKBOOK_PART], forbid_dtd=True)
        relationships = SafeET.fromstring(parts[WORKBOOK_RELS], forbid_dtd=True)
    except Exception as exc:  # noqa: BLE001 - malformed XML of any kind
        raise reject(f"the workbook index is not well-formed XML ({exc.__class__.__name__})") from exc

    targets: dict[str, str] = {}
    for rel in relationships.iter():
        if _local(rel.tag) == "Relationship" and rel.get("Type", "").rsplit("/", 1)[-1] == "worksheet" and rel.get("TargetMode") != "External":
            targets[rel.get("Id", "")] = rel.get("Target", "")
    for sheet in workbook.iter():
        if _local(sheet.tag) != "sheet":
            continue
        rid = next((value for key, value in sheet.attrib.items() if _local(key) == "id" and key.startswith("{")), None)
        target = targets.get(rid or "")
        if target is None:
            continue
        part = target[1:] if target.startswith("/") else posixpath.normpath(posixpath.join("xl", target))
        if part in parts:
            return part
        raise reject(f"the first worksheet points at {part}, which is not in the file")
    raise reject("it has no worksheet")


def _count_rows_and_columns(content: bytes, part: str, max_rows: int, max_columns: int) -> tuple[int, int]:
    max_row = max_column = 0
    row_number = column_number = 0
    stack: list[str] = []
    try:
        for event, element in SafeET.iterparse(io.BytesIO(content), events=("start", "end"), forbid_dtd=True):
            name = _local(element.tag)
            if event == "start":
                parent = stack[-1] if stack else ""
                stack.append(name)
                if name == "row" and parent == "sheetData":
                    given = element.get("r", "")
                    row_number = int(given) if given.isdigit() else row_number + 1
                    column_number = 0
                    if row_number > max_rows:
                        raise WorkbookRejected(
                            "TOO_MANY_ROWS",
                            f"{part} has a row numbered {row_number:,}, above the limit of {max_rows:,} rows. "
                            "Reading stopped and nothing was changed.",
                        )
                    max_row = max(max_row, row_number)
                elif name == "c" and parent == "row":
                    ref = _CELL_REF.fullmatch(element.get("r", ""))
                    column_number = _column_number(ref.group(1)) if ref else column_number + 1
                    if column_number > max_columns:
                        raise WorkbookRejected(
                            "TOO_MANY_COLUMNS",
                            f"{part} has a cell in column {column_number}, above the limit of {max_columns} columns. "
                            "Reading stopped and nothing was changed.",
                        )
                    max_column = max(max_column, column_number)
            else:
                stack.pop()
                if name in ("c", "row"):
                    element.clear()
    except WorkbookRejected:
        raise
    except Exception as exc:  # noqa: BLE001 - malformed XML of any kind
        raise WorkbookRejected(
            "NOT_A_WORKBOOK", f"{part} is not well-formed worksheet XML ({exc.__class__.__name__}). Nothing was changed."
        ) from exc
    return max_row, max_column


def check_workbook(data: bytes, *, max_parts_bytes: int, max_rows: int, max_columns: int,
                   chunk_size: int = READ_CHUNK) -> WorkbookCheck:
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
        infos = archive.infolist()
    except Exception as exc:  # noqa: BLE001
        raise WorkbookRejected("NOT_A_WORKBOOK", "The file is not a readable workbook (it is not a valid zip). Nothing was changed.") from exc

    declared = sum(info.file_size for info in infos)
    if declared > max_parts_bytes:
        raise WorkbookRejected(
            "PARTS_DECLARED_TOO_LARGE",
            f"The workbook's parts declare {declared:,} bytes when expanded, more than the limit of {max_parts_bytes:,}. "
            "Nothing was expanded and nothing was changed.",
        )

    total = 0
    xml_parts: dict[str, bytes] = {}
    for info in infos:
        if info.is_dir():
            continue
        chunks: list[bytes] = []
        try:
            with archive.open(info) as stream:
                while chunk := stream.read(chunk_size):
                    total += len(chunk)
                    if total > max_parts_bytes:
                        raise WorkbookRejected(
                            "PARTS_EXPAND_TOO_LARGE",
                            f"The workbook's parts expand to more than the limit of {max_parts_bytes:,} bytes. "
                            f"Reading stopped after {total:,} bytes and nothing was changed.",
                            bytes_read=total,
                        )
                    chunks.append(chunk)
        except WorkbookRejected:
            raise
        except Exception as exc:  # noqa: BLE001 - bad CRC, encrypted, unsupported compression, truncated data
            raise WorkbookRejected(
                "CORRUPT_PART",
                f"{info.filename} cannot be read from the workbook ({exc.__class__.__name__}): it is damaged or encrypted. "
                "Nothing was changed.",
                bytes_read=total,
            ) from exc
        if info.filename.lower().endswith(XML_SUFFIXES):
            content = b"".join(chunks)
            if declares_dtd(content):
                raise WorkbookRejected(
                    "DOCTYPE_OR_ENTITY",
                    f"{info.filename} contains a document type or entity declaration, which can expand into a huge "
                    "document. The workbook was rejected before it was parsed and nothing was changed.",
                    bytes_read=total,
                )
            xml_parts[info.filename] = content

    sheet_part = _first_worksheet_part(xml_parts)
    max_row, max_column = _count_rows_and_columns(xml_parts[sheet_part], sheet_part, max_rows, max_columns)
    return WorkbookCheck(sheet_part=sheet_part, max_row=max_row, max_column=max_column, bytes_read=total)
