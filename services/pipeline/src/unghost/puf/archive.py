"""Archive checks for the MR-PUF zip (01:1.7).

Order of checks, which decides the code when several apply:
  ARCHIVE_TOO_LARGE   the archive is larger than max_archive_bytes (checked before parsing)
  NOT_A_ZIP           the bytes are not a readable zip
  UNSAFE_ENTRY_NAME   any entry name contains ".." or starts with "/"
  WORKBOOK_COUNT      the number of entries ending in ".xlsx" (any case) is not exactly one
  CORRUPT_ENTRY       the workbook entry cannot be read (bad CRC, unsupported method, encrypted)
  EXPANDS_TOO_LARGE   the workbook entry expands beyond max_expanded_bytes
Only the workbook entry is ever read; other entries are listed and left alone. Declared sizes
in the zip are never trusted: bytes are counted as they are read.

Nothing is written to disk, so entry names cannot cause a path traversal; the name rule is
defence in depth and matches the design.
"""

from __future__ import annotations

import io
import zipfile
from dataclasses import dataclass

READ_CHUNK = 64 * 1024
MAX_NAMES_IN_MESSAGE = 20


class ArchiveRejected(Exception):
    def __init__(self, code: str, message: str, entries: tuple[str, ...] = (), bytes_read: int = 0) -> None:
        super().__init__(message)
        self.code = code
        self.entries = entries  # every entry name found, in archive order
        self.bytes_read = bytes_read  # bytes of the workbook entry read before stopping


@dataclass(frozen=True)
class ExtractedWorkbook:
    entry_name: str
    data: bytes
    extra_entries: tuple[str, ...]  # names of the other entries, in archive order, never read
    bytes_read: int


def _listing(names: tuple[str, ...]) -> str:
    shown = ", ".join(names[:MAX_NAMES_IN_MESSAGE]) or "none"
    more = len(names) - MAX_NAMES_IN_MESSAGE
    return shown + (f" and {more} more" if more > 0 else "")


def extract_workbook(archive: bytes, *, max_archive_bytes: int, max_expanded_bytes: int,
                     chunk_size: int = READ_CHUNK) -> ExtractedWorkbook:
    if len(archive) > max_archive_bytes:
        raise ArchiveRejected(
            "ARCHIVE_TOO_LARGE",
            f"The archive is {len(archive):,} bytes, more than the limit of {max_archive_bytes:,}. It was not opened and nothing was changed.",
        )
    try:
        reader = zipfile.ZipFile(io.BytesIO(archive))
        infos = reader.infolist()
    except Exception as exc:  # noqa: BLE001 - anything raised while reading the directory means "not a usable zip"
        raise ArchiveRejected("NOT_A_ZIP", "The file is not a readable zip archive. Nothing was changed.") from exc

    names = tuple(info.filename for info in infos)
    unsafe = [name for name in names if ".." in name or name.startswith("/")]
    if unsafe:
        raise ArchiveRejected(
            "UNSAFE_ENTRY_NAME",
            f"The archive has an entry name that could point outside its folder ({_listing(tuple(unsafe))}). Nothing was changed.",
            entries=names,
        )
    workbooks = [info for info in infos if info.filename.lower().endswith(".xlsx")]
    if len(workbooks) != 1:
        raise ArchiveRejected(
            "WORKBOOK_COUNT",
            f"Expected exactly one .xlsx file in the archive but found {len(workbooks)}. "
            f"Entries found: {_listing(names)}. Nothing was changed.",
            entries=names,
        )

    workbook = workbooks[0]
    chunks: list[bytes] = []
    total = 0
    try:
        with reader.open(workbook) as stream:
            while chunk := stream.read(chunk_size):
                total += len(chunk)
                if total > max_expanded_bytes:
                    raise ArchiveRejected(
                        "EXPANDS_TOO_LARGE",
                        f"{workbook.filename} expands to more than the limit of {max_expanded_bytes:,} bytes. "
                        f"Reading stopped after {total:,} bytes and nothing was changed.",
                        entries=names, bytes_read=total,
                    )
                chunks.append(chunk)
    except ArchiveRejected:
        raise
    except Exception as exc:  # noqa: BLE001 - bad CRC, encrypted, unsupported compression, truncated data
        raise ArchiveRejected(
            "CORRUPT_ENTRY",
            f"{workbook.filename} cannot be read from the archive ({exc.__class__.__name__}): it is damaged, encrypted "
            "or uses a compression method we do not support. Nothing was changed.",
            entries=names, bytes_read=total,
        ) from exc

    return ExtractedWorkbook(
        entry_name=workbook.filename,
        data=b"".join(chunks),
        extra_entries=tuple(info.filename for info in infos if info is not workbook),
        bytes_read=total,
    )
