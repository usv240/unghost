"""Hypothesis strategies for zip archives that hold a workbook: entry mixes, sizes around the
limits, every compression method, lying declared sizes and poisoned entries.

Zips are written with the standard library and then patched at the byte level, because the
library will not write a lying header. The central directory layout used for patching is in
the ZIP appnote section 4.3.12: signature PK\\x01\\x02, flags at +8, uncompressed size at +24,
name/extra/comment lengths at +28/+30/+32, 46 fixed bytes.
"""

from __future__ import annotations

import io
import struct
import warnings
import zipfile
from dataclasses import dataclass

from hypothesis import strategies as st

METHODS = [zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED, zipfile.ZIP_BZIP2, zipfile.ZIP_LZMA]
XLSX_NAMES = ["machine-readable-url-puf.xlsx", "a.XLSX", "Book1.XlSx", "dir/b.xlsx", "ünï.xlsx"]
OTHER_NAMES = ["notes.txt", "a.xlsx.bak", "x.xlsxx", "readme", "folder/", "docProps/x.xml", "xlsx", "data.csv"]
UNSAFE_NAMES = ["../evil.xlsx", "/abs.xlsx", "a/../b.txt", "x..y.txt", "/etc/passwd"]


@dataclass
class Entry:
    name: str
    content: bytes
    method: int
    poisoned: bool = False  # encrypted flag set: reading it raises, so it proves the entry was never read

    @property
    def is_xlsx(self) -> bool:
        return self.name.lower().endswith(".xlsx")


@dataclass
class ZipCase:
    data: bytes
    entries: list[Entry]
    lie: str  # "none", "small" (declared below real) or "big" (declared above real)
    max_archive_bytes: int
    max_expanded_bytes: int
    chunk_size: int


def central_directory(data: bytearray):
    """Yield the offset of each central directory record, in order."""
    eocd = data.rfind(b"PK\x05\x06")
    count, _, cd_offset = struct.unpack_from("<HII", data, eocd + 10)
    pos = cd_offset
    for _ in range(count):
        assert data[pos:pos + 4] == b"PK\x01\x02"
        yield pos
        name_len, extra_len, comment_len = struct.unpack_from("<HHH", data, pos + 28)
        pos += 46 + name_len + extra_len + comment_len


def build_zip(entries: list[Entry], *, declared: dict[int, int] | None = None) -> bytes:
    buffer = io.BytesIO()
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # duplicate names are deliberate
        with zipfile.ZipFile(buffer, "w") as archive:
            for entry in entries:
                info = zipfile.ZipInfo(entry.name, date_time=(2026, 1, 1, 0, 0, 0))
                info.compress_type = entry.method
                archive.writestr(info, entry.content)
    data = bytearray(buffer.getvalue())
    for index, pos in enumerate(central_directory(data)):
        if declared and index in declared:
            struct.pack_into("<I", data, pos + 24, declared[index])
        if entries[index].poisoned:
            flags = struct.unpack_from("<H", data, pos + 8)[0]
            struct.pack_into("<H", data, pos + 8, flags | 1)
    return bytes(data)


def build_zip_streaming(name: str, size: int, *, method: int = zipfile.ZIP_DEFLATED, chunk: int = 64 * 1024) -> bytes:
    """A zip with one entry of `size` zero bytes, written chunk by chunk.

    The entry is never held in memory whole, so a 50 MiB bomb costs a few hundred kilobytes
    of zeros at a time and a compressed archive of about 50 KB.
    """
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = method
        with archive.open(info, "w") as entry:
            zeros = bytes(chunk)
            remaining = size
            while remaining > 0:
                step = min(chunk, remaining)
                entry.write(zeros if step == chunk else zeros[:step])
                remaining -= step
    return buffer.getvalue()


def content_of(size: int, kind: str, seed: int) -> bytes:
    if kind == "zeros":
        return bytes(size)
    return bytes((i * 31 + seed + (i >> 5)) % 256 for i in range(size))


@st.composite
def zip_cases(draw) -> ZipCase:
    max_expanded = draw(st.integers(50, 1500))
    boundary = [0, 1, max_expanded - 1, max_expanded, max_expanded + 1, 2 * max_expanded + 7]
    sizes = st.one_of(st.sampled_from(boundary), st.integers(0, 2 * max_expanded))
    xlsx_count = draw(st.sampled_from([0, 1, 1, 1, 1, 2]))
    names = [draw(st.sampled_from(XLSX_NAMES)) for _ in range(xlsx_count)]
    names += [draw(st.sampled_from(OTHER_NAMES)) for _ in range(draw(st.integers(0, 3)))]
    if draw(st.integers(0, 6)) == 0:
        names.append(draw(st.sampled_from(UNSAFE_NAMES)))
    names = draw(st.permutations(names))

    entries = []
    for name in names:
        size = 0 if name.endswith("/") else draw(sizes)
        entry = Entry(name, content_of(size, draw(st.sampled_from(["zeros", "pattern"])), draw(st.integers(0, 255))), draw(st.sampled_from(METHODS)))
        entries.append(entry)
    xlsx_entries = [e for e in entries if e.is_xlsx]
    for entry in entries:
        entry.poisoned = (not entry.is_xlsx) and draw(st.integers(0, 3)) == 0

    lie, declared = "none", None
    if len(xlsx_entries) == 1:
        index = entries.index(xlsx_entries[0])
        real = len(xlsx_entries[0].content)
        choice = draw(st.sampled_from(["none", "none", "small", "big"]))
        if choice == "small" and min(real, max_expanded) >= 1:
            lie, declared = "small", {index: draw(st.integers(0, min(real, max_expanded) - 1))}
        elif choice == "big":
            lie, declared = "big", {index: real + draw(st.integers(1, 2**31))}

    data = build_zip(entries, declared=declared)
    limit_choices = [len(data) + 1, len(data), len(data) * 10 + 100] + ([len(data) - 1] if data else [])
    return ZipCase(
        data=data, entries=entries, lie=lie,
        max_archive_bytes=draw(st.sampled_from(limit_choices)),
        max_expanded_bytes=max_expanded,
        chunk_size=draw(st.sampled_from([1, 3, 64, 4096])),
    )
