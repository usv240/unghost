"""Workbook safety checks before parsing (01:1.8)."""

from __future__ import annotations


class WorkbookRejected(Exception):
    pass


def check_workbook(data: bytes, *, max_parts_bytes: int, max_rows: int, max_columns: int) -> None:
    raise NotImplementedError("task 4.2")
