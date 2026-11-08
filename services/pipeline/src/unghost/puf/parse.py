"""Worksheet reading and cell typing (01:2, 01:3.1). Pure."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ParsedSheet:
    sheet_name: str
    extra_worksheets: tuple[str, ...]
    extra_headers: tuple[str, ...]
    rows: tuple[dict, ...]


def parse_workbook(data: bytes, *, plan_year: str, source_sha256: str) -> ParsedSheet:
    raise NotImplementedError("task 5.2")
