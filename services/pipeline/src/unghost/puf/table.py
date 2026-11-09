"""The normalized issuer table: duplicate flags, shared index sets and the parquet file (01:4, 01:5.1 to 01:5.3).

build_table is pure. It takes the parsed worksheet, normalizes each row, marks duplicates,
records which issuers share each index file, and sorts the rows by (state, issuer_id,
row_number) with missing values first. to_parquet writes the same rows with a fixed schema
and fixed encoding settings, so the same input gives the same bytes.

A row is a duplicate of another only when both have a valid state and a valid issuer id and
the pair is equal; rows with a missing or invalid state or id are never duplicates of each other.
"""

from __future__ import annotations

import io
from collections import defaultdict
from dataclasses import dataclass

import pyarrow as pa
import pyarrow.parquet as pq

from unghost.puf.normalize import normalize_row
from unghost.puf.parse import FIELDS, ParsedSheet, RawCell


@dataclass(frozen=True)
class PufRow:
    plan_year: str
    row_number: int
    raw: dict[str, RawCell]
    state: str | None
    issuer_id: str | None
    index_url: str | None
    url_key: str | None
    tech_poc_domain: str | None
    row_status: str  # "valid" or "invalid"
    findings: tuple[str, ...]  # sorted
    duplicate_of_rows: tuple[int, ...]  # row numbers of the other rows with the same state and issuer id
    shared_index_count: int | None  # distinct issuer ids that list this row's index file; None without a valid URL
    source_sha256: str  # SHA-256 of the archive the row came from


@dataclass(frozen=True)
class PufTable:
    plan_year: str
    source_sha256: str
    rows: tuple[PufRow, ...]  # sorted by (state or "", issuer_id or "", row_number)
    shared_indexes: dict[str, tuple[str, ...]]  # url_key -> sorted distinct issuer ids


def build_table(sheet: ParsedSheet, *, plan_year: str, source_sha256: str) -> PufTable:
    normalized = [normalize_row(row) for row in sheet.rows]

    pair_rows: dict[tuple[str, str], list[int]] = defaultdict(list)
    issuers_by_key: dict[str, set[str]] = defaultdict(set)
    for row in normalized:
        if row.state is not None and row.issuer_id is not None:
            pair_rows[(row.state, row.issuer_id)].append(row.row_number)
        if row.url_key is not None and row.issuer_id is not None:
            issuers_by_key[row.url_key].add(row.issuer_id)
    shared = {key: tuple(sorted(ids)) for key, ids in issuers_by_key.items()}

    rows: list[PufRow] = []
    for row in normalized:
        same = (
            tuple(n for n in pair_rows[(row.state, row.issuer_id)] if n != row.row_number)
            if row.state is not None and row.issuer_id is not None
            else ()
        )
        findings = tuple(sorted({*row.findings, "DUPLICATE_ISSUER_ROW"})) if same else row.findings
        rows.append(PufRow(
            plan_year=plan_year,
            row_number=row.row_number,
            raw=row.raw,
            state=row.state,
            issuer_id=row.issuer_id,
            index_url=row.index_url,
            url_key=row.url_key,
            tech_poc_domain=row.tech_poc_domain,
            row_status=row.row_status,
            findings=findings,
            duplicate_of_rows=same,
            shared_index_count=len(issuers_by_key[row.url_key]) if row.url_key is not None else None,
            source_sha256=source_sha256,
        ))
    rows.sort(key=lambda r: (r.state or "", r.issuer_id or "", r.row_number))
    return PufTable(plan_year, source_sha256, tuple(rows), shared)


# The raw email text is not a column: only its type and the domain reach the file (01:3.8).
_RAW_TEXT_FIELDS = tuple(f for f in FIELDS if f != "tech_poc_email")

SCHEMA = pa.schema(
    [
        ("plan_year", pa.string()),
        ("row_number", pa.int32()),
        ("row_status", pa.string()),
        ("findings", pa.list_(pa.string())),
        ("state", pa.string()),
        ("issuer_id", pa.string()),
        ("index_url", pa.string()),
        ("url_key", pa.string()),
        ("tech_poc_domain", pa.string()),
        ("duplicate_of_rows", pa.list_(pa.int32())),
        ("shared_index_count", pa.int32()),
        ("source_sha256", pa.string()),
        *((f"raw_{field}_type", pa.string()) for field in FIELDS),
        *((f"raw_{field}_text", pa.string()) for field in _RAW_TEXT_FIELDS),
    ]
)


def to_parquet(table: PufTable) -> bytes:
    """Parquet bytes with a fixed schema and settings, so equal tables give equal bytes (01:5.2)."""
    columns: dict[str, list] = {
        "plan_year": [r.plan_year for r in table.rows],
        "row_number": [r.row_number for r in table.rows],
        "row_status": [r.row_status for r in table.rows],
        "findings": [list(r.findings) for r in table.rows],
        "state": [r.state for r in table.rows],
        "issuer_id": [r.issuer_id for r in table.rows],
        "index_url": [r.index_url for r in table.rows],
        "url_key": [r.url_key for r in table.rows],
        "tech_poc_domain": [r.tech_poc_domain for r in table.rows],
        "duplicate_of_rows": [list(r.duplicate_of_rows) for r in table.rows],
        "shared_index_count": [r.shared_index_count for r in table.rows],
        "source_sha256": [r.source_sha256 for r in table.rows],
    }
    for field in FIELDS:
        columns[f"raw_{field}_type"] = [r.raw[field].type for r in table.rows]
    for field in _RAW_TEXT_FIELDS:
        columns[f"raw_{field}_text"] = [r.raw[field].text for r in table.rows]
    arrow = pa.table(columns, schema=SCHEMA)
    buffer = io.BytesIO()
    pq.write_table(
        arrow,
        buffer,
        compression="zstd",
        compression_level=3,
        row_group_size=max(1, len(table.rows)),
        use_dictionary=["state"],
        write_statistics=True,
    )
    return buffer.getvalue()
