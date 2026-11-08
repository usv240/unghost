"""Archive checks for the MR-PUF zip (01:1.7)."""

from __future__ import annotations

from dataclasses import dataclass


class ArchiveRejected(Exception):
    pass


@dataclass(frozen=True)
class ExtractedWorkbook:
    entry_name: str
    data: bytes
    extra_entries: tuple[str, ...]


def extract_workbook(archive: bytes, *, max_archive_bytes: int, max_expanded_bytes: int) -> ExtractedWorkbook:
    raise NotImplementedError("task 4.2")
