"""Deactivation_Index: the NPPES Monthly NPI Deactivation File as a sorted index (02:3.1, 02:3.5, 02:4.3).

Layout, from docs/sources/nppes-verified.md: one `.xlsx` in the zip, one worksheet, an optional title row
("NPPES Deactivated Records as of Nov 09 2026"), the header `NPI` and `NPPES Deactivation Date`, then one row
per NPI with text cells: 10 digits, and a date `MM/DD/YYYY`. Any other data row stops the load with its
worksheet row number, so a format change never gives a silently wrong index. A repeated NPI keeps its latest
date (on a tie, its first row) and is counted.

The raw zip is stored content-addressed and its index once per file SHA-256, so later checks read the stored
index instead of the workbook.
"""

from __future__ import annotations

import bisect
import io
import json
import re
from dataclasses import dataclass
from datetime import date, datetime

from openpyxl import load_workbook

from unghost.common.hashing import sha256_hex
from unghost.common.storage import (
    BlobStore,
    NoSuchKey,
    PreconditionFailed,
    SourceVersion,
    put_content_addressed,
)
from unghost.puf.archive import ArchiveRejected, extract_workbook
from unghost.puf.workbook import WorkbookRejected, check_workbook

MIB = 1024 * 1024
ARCHIVE_MAX_BYTES = 20 * MIB  # about 7 times the Nov 9, 2026 file (2.7 MB)
EXPANDED_MAX_BYTES = 100 * MIB
MAX_ROWS = 2_000_000  # about 5 times the 360,673 rows of Nov 9, 2026
MAX_COLUMNS = 5
CUMULATIVE_FLOOR = date(2005, 12, 31)  # NPPES began issuing NPIs on May 23, 2005
HEADER = ("npi", "nppes deactivation date")
_NPI = re.compile(r"[0-9]{10}")
_US_DATE = re.compile(r"([0-9]{2})/([0-9]{2})/([0-9]{4})")
_AS_OF = re.compile(r"as of ([A-Za-z]{3} [0-9]{1,2} [0-9]{4})")


class DeactivationRejected(Exception):
    """The file is not in the verified layout or breaks a limit. Nothing was indexed."""

    def __init__(self, message: str, row: int | None = None) -> None:
        super().__init__(message)
        self.row = row


@dataclass(frozen=True)
class Entry:
    date: str  # ISO 8601 date
    row: int  # worksheet row, 1-based


@dataclass(frozen=True)
class DeactivationIndex:
    npis: tuple[str, ...]  # sorted
    entries: tuple[Entry, ...]  # same order as npis
    row_count: int
    repeated: int
    earliest: str | None
    latest: str | None
    as_of: str | None  # the date in the title row, if there is one

    @property
    def cumulative(self) -> bool:
        return self.earliest is not None and date.fromisoformat(self.earliest) <= CUMULATIVE_FLOOR

    def lookup(self, npi: str) -> Entry | None:
        i = bisect.bisect_left(self.npis, npi)
        return self.entries[i] if i < len(self.npis) and self.npis[i] == npi else None

    def age_days(self, on: date) -> int | None:
        """Days from the file's date (title row, else its latest deactivation date plus one day) to `on`."""
        if self.as_of is not None:
            return (on - date.fromisoformat(self.as_of)).days
        if self.latest is None:
            return None
        return (on - date.fromisoformat(self.latest)).days - 1

    def to_json(self, source_version: SourceVersion | None = None) -> bytes:
        body = {"as_of": self.as_of, "row_count": self.row_count, "repeated": self.repeated, "earliest": self.earliest,
                "latest": self.latest, "entries": [[n, e.date, e.row] for n, e in zip(self.npis, self.entries)]}
        if source_version is not None:
            body["source_version"] = dict(source_version)
        return json.dumps(body, sort_keys=True, separators=(",", ":")).encode("utf-8")

    @classmethod
    def from_json(cls, data: bytes) -> DeactivationIndex:
        body = json.loads(data)
        rows = body["entries"]
        return cls(tuple(r[0] for r in rows), tuple(Entry(r[1], r[2]) for r in rows), body["row_count"], body["repeated"],
                   body["earliest"], body["latest"], body["as_of"])


def _cell_text(value: object) -> str:
    return " ".join(str(value).split()).casefold() if value is not None else ""


def parse_deactivation(data: bytes) -> DeactivationIndex:
    try:
        extracted = extract_workbook(data, max_archive_bytes=ARCHIVE_MAX_BYTES, max_expanded_bytes=EXPANDED_MAX_BYTES)
        check_workbook(extracted.data, max_parts_bytes=EXPANDED_MAX_BYTES, max_rows=MAX_ROWS, max_columns=MAX_COLUMNS)
    except (ArchiveRejected, WorkbookRejected) as exc:
        raise DeactivationRejected(f"The Deactivation File failed a safety check: {exc}") from exc
    workbook = load_workbook(io.BytesIO(extracted.data), read_only=True, data_only=True)
    try:
        sheet = workbook.worksheets[0]
        best: dict[str, Entry] = {}
        row_count = 0
        as_of: str | None = None
        header_seen = False
        dates: list[str] = []
        for row_number, cells in enumerate(sheet.iter_rows(values_only=True), start=1):
            values = list(cells) + [None, None]
            if not header_seen:
                if tuple(_cell_text(v) for v in values[:2]) == HEADER:
                    header_seen = True
                    continue
                title = _AS_OF.search(str(values[0] or ""))
                if title:
                    as_of = datetime.strptime(title.group(1), "%b %d %Y").date().isoformat()
                if row_number >= 5:
                    raise DeactivationRejected("The header `NPI`, `NPPES Deactivation Date` was not found in the first rows.")
                continue
            if all(v is None for v in values):
                continue
            npi, when = values[0], values[1]
            if not isinstance(npi, str) or not _NPI.fullmatch(npi.strip()):
                raise DeactivationRejected(f"Row {row_number}: the NPI is not 10 digits as text.", row_number)
            match = _US_DATE.fullmatch(when.strip()) if isinstance(when, str) else None
            try:
                day = date(int(match.group(3)), int(match.group(1)), int(match.group(2))) if match else None
            except ValueError:
                day = None
            if day is None:
                raise DeactivationRejected(f"Row {row_number}: the deactivation date is not MM/DD/YYYY text.", row_number)
            row_count += 1
            iso = day.isoformat()
            dates.append(iso)
            key = npi.strip()
            if key not in best or iso > best[key].date:
                best[key] = Entry(iso, row_number)
        if not header_seen:
            raise DeactivationRejected("The header `NPI`, `NPPES Deactivation Date` was not found.")
    finally:
        workbook.close()
    npis = tuple(sorted(best))
    return DeactivationIndex(npis, tuple(best[n] for n in npis), row_count, row_count - len(best),
                             min(dates) if dates else None, max(dates) if dates else None, as_of)


@dataclass(frozen=True)
class LoadedDeactivation:
    index: DeactivationIndex
    version: SourceVersion
    raw_key: str
    index_key: str
    index_sha256: str
    new: bool  # True when this load stored the file for the first time
    index_built: bool = False  # True when this load parsed the file instead of reading a stored index


def _stored_version(index_bytes: bytes) -> SourceVersion | None:
    stored = json.loads(index_bytes).get("source_version")
    return None if stored is None else SourceVersion(**stored)


def load_deactivation(store: BlobStore, data: bytes, *, url: str, fetched_at: str) -> LoadedDeactivation:
    """Store the file and its index once per SHA-256; read the stored index when it is there.

    The index file holds the source version of the load that first stored it (`fetched_at` is that load's time),
    and every later load returns that stored version, so the same file always gives the same source version
    (design revision 4). `url` and `fetched_at` are used only when this load writes the index.
    """
    digest = sha256_hex(data)
    index_key = f"sources/nppes/deactivation/version={digest}/index.json"
    version = SourceVersion(url=url, fetched_at=fetched_at, sha256=digest, bytes=len(data))
    built = False
    try:
        index_bytes = store.get(index_key)[0]
        index = DeactivationIndex.from_json(index_bytes)
    except NoSuchKey:
        index = parse_deactivation(data)  # a rejected file is never stored, as in spec 01
        index_bytes = index.to_json(version)
        built = True
    stored = put_content_addressed(store, data, lambda d: f"raw/nppes/deactivation/{d}.zip")
    if built:
        try:
            store.put_if_absent(index_key, index_bytes)
        except PreconditionFailed:  # another load stored it first; its version wins
            index_bytes = store.get(index_key)[0]
    # An index stored before revision 4 has no source version; it is not migrated and gets this load's version.
    version = _stored_version(index_bytes) or version
    return LoadedDeactivation(index, version, stored.key, index_key, sha256_hex(index_bytes), stored.created, built)
