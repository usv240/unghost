"""Archive checks for the MR-PUF zip (01:1.7).

Order of checks, which decides the code when several apply:
  ARCHIVE_TOO_LARGE   the archive is larger than max_archive_bytes (checked before parsing)
  NOT_A_ZIP           the bytes are not a readable zip
  UNSAFE_ENTRY_NAME   any entry name contains ".." or starts with "/"
  WORKBOOK_COUNT      the number of entries ending in ".xlsx" (any case) is not exactly one
  CORRUPT_ENTRY       the workbook entry cannot be read (bad CRC, unsupported method, encrypted), or it is
                      LZMA and its header asks for a dictionary larger than MAX_LZMA_DICTIONARY_BYTES
  EXPANDS_TOO_LARGE   the workbook entry expands beyond max_expanded_bytes
Only the workbook entry is ever read; other entries are listed and left alone. Declared sizes
in the zip are never trusted: bytes are counted as they are read.

Nothing is written to disk, so entry names cannot cause a path traversal; the name rule is
defence in depth and matches the design.

An LZMA entry's header names the dictionary size the decoder allocates, up to 4 GiB. The header is untrusted, so
it is read and capped before the entry is opened: otherwise a damaged header makes the result depend on how much
memory is free (MemoryError on one run, a 4 GiB allocation on the next).
"""

from __future__ import annotations

import io
import struct
import zipfile
from dataclasses import dataclass

READ_CHUNK = 64 * 1024
MAX_NAMES_IN_MESSAGE = 20
# The xz presets use 64 KiB to 64 MiB (preset 9); zipfile writes LZMA entries with 8 MiB (preset 6).
MAX_LZMA_DICTIONARY_BYTES = 64 * 1024 * 1024
_LOCAL_HEADER = b"PK\x03\x04"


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


def _lzma_dictionary_bytes(archive: bytes, info: zipfile.ZipInfo) -> int | None:
    """The dictionary size an LZMA entry's header asks for, or None when the header cannot be read here.

    Layout: the local file header (30 bytes, name and extra field lengths at +26 and +28), then the zip LZMA header
    (APPNOTE 5.8.8: version 2 bytes, properties size 2 bytes), then the LZMA properties (lc/lp/pb 1 byte, dictionary
    size 4 bytes, little-endian). When it cannot be read, zipfile reports the damage itself.
    """
    start = info.header_offset
    if start < 0 or len(archive) < start + 30 or archive[start:start + 4] != _LOCAL_HEADER:
        return None
    name_len, extra_len = struct.unpack_from("<HH", archive, start + 26)
    data = start + 30 + name_len + extra_len
    if len(archive) < data + 9:
        return None
    return struct.unpack_from("<I", archive, data + 5)[0]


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
    if workbook.compress_type == zipfile.ZIP_LZMA:
        dictionary = _lzma_dictionary_bytes(archive, workbook)
        if dictionary is not None and dictionary > MAX_LZMA_DICTIONARY_BYTES:
            raise ArchiveRejected(
                "CORRUPT_ENTRY",
                f"{workbook.filename} cannot be read from the archive: its LZMA header asks for a dictionary of "
                f"{dictionary:,} bytes, more than the limit of {MAX_LZMA_DICTIONARY_BYTES:,}. It is damaged or was "
                "written with settings we do not support. Nothing was changed.",
                entries=names,
            )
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
