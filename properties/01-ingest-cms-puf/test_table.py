"""Properties P1.18, P1.19, P1.20 and P1.21: duplicates, shared index sets and the parquet table.

Each generated worksheet draws its cells from small hand-written pools, so which rows are
duplicates, which URLs share a file and which rows are valid is known from the pools alone.
"""

from __future__ import annotations

import hashlib
import io
from collections import defaultdict

import pyarrow as pa
import pyarrow.parquet as pq
from hypothesis import given
from hypothesis import strategies as st
from openpyxl import Workbook
from unghost.puf.parse import parse_workbook
from unghost.puf.table import build_table, to_parquet

PLAN_YEAR = "2026"
SOURCE = hashlib.sha256(b"archive").hexdigest()

# (cell text, url_key) for valid URLs; two spellings share a key.
URL_POOL = [
    ("https://a.example.org/i", "https://a.example.org/i"),
    ("HTTPS://A.example.org:443/i#top", "https://a.example.org/i"),
    ("https://b.example.org/i", "https://b.example.org/i"),
    ("http://c.example.org", "http://c.example.org/"),
]
BAD_URLS = ["", None, "ftp://x/y", "not a url"]
STATE_POOL = ["TX", "tx", "OK", "ZZ", "", None]  # "tx" normalizes to TX; ZZ, "" and None are invalid
ISSUER_POOL = [10001, "10001", 10002, 10003, 1234, "x", None]  # 1234, "x" and None are invalid; "10001" is text
VALID_STATE = {"TX": "TX", "tx": "TX", "OK": "OK"}
VALID_ISSUER = {10001: "10001", "10001": "10001", 10002: "10002", 10003: "10003"}

records = st.fixed_dictionaries({
    "state": st.sampled_from(STATE_POOL),
    "issuer": st.sampled_from(ISSUER_POOL),
    "url": st.one_of(st.sampled_from(URL_POOL).map(lambda p: p[0]), st.sampled_from(BAD_URLS)),
    "email": st.sampled_from(["a@example.org", "example.org", "n/a", None]),
})
blank_rows = st.just(None)
sheets = st.lists(st.one_of(records, records, records, blank_rows), min_size=0, max_size=16)


def workbook_bytes(rows: list, leading: int = 0) -> bytes:
    wb = Workbook()
    ws = wb.active
    for _ in range(leading):
        ws.append([])
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email"])
    for r in rows:
        ws.append([None] * 4 if r is None else [r["state"], r["issuer"], r["url"], r["email"]])
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def key_of(url: str | None) -> str | None:
    return next((key for text, key in URL_POOL if text == url), None)


def expected(rows: list, leading: int) -> list[dict]:
    """What each non-blank data row should look like, from the pools alone. Row numbers are worksheet rows."""
    out = []
    for index, r in enumerate(rows):
        if r is None or all(v is None for v in r.values()) or all(v in (None, "") for v in (r["state"], r["issuer"], r["url"], r["email"])):
            continue
        out.append({
            "row_number": leading + 2 + index,
            "state": VALID_STATE.get(r["state"]),
            "issuer_id": VALID_ISSUER.get(r["issuer"]),
            "url_key": key_of(r["url"]),
        })
    return out


def build(rows: list, leading: int = 0):
    return build_table(parse_workbook(workbook_bytes(rows, leading)), plan_year=PLAN_YEAR, source_sha256=SOURCE)


# --- P1.18 -------------------------------------------------------------------------------------


@given(rows=sheets, leading=st.integers(0, 2))
def test_p1_18_duplicate_flags_are_symmetric_and_exact(rows, leading):
    """P1.18 | Validates: 01:4.1 | A row is a duplicate iff another row has the same valid state and issuer id; it lists exactly those rows."""
    table = build(rows, leading)
    groups = defaultdict(list)
    for e in expected(rows, leading):
        if e["state"] is not None and e["issuer_id"] is not None:
            groups[(e["state"], e["issuer_id"])].append(e["row_number"])
    by_number = {r.row_number: r for r in table.rows}
    for e in expected(rows, leading):
        row = by_number[e["row_number"]]
        others = tuple(n for n in groups.get((e["state"], e["issuer_id"]), []) if n != e["row_number"]) if e["state"] and e["issuer_id"] else ()
        assert row.duplicate_of_rows == others
        assert ("DUPLICATE_ISSUER_ROW" in row.findings) == bool(others)
        for other in others:
            assert row.row_number in by_number[other].duplicate_of_rows, "the duplicate relation must be symmetric"


@given(rows=sheets)
def test_p1_18_all_duplicates_are_kept(rows):
    """P1.18 | Validates: 01:4.1 | Marking never removes a row, and DUPLICATE_ISSUER_ROW alone does not make a row invalid."""
    table = build(rows)
    assert len(table.rows) == len(expected(rows, 0))
    for row in table.rows:
        if row.findings and set(row.findings) <= {"DUPLICATE_ISSUER_ROW", "INDEX_URL_NOT_HTTPS", "MISSING_TECH_POC_DOMAIN"}:
            assert row.row_status == "valid"


def test_p1_18_the_same_issuer_in_two_states_is_not_a_duplicate():
    table = build([{"state": "TX", "issuer": 10001, "url": URL_POOL[0][0], "email": None},
                   {"state": "OK", "issuer": 10001, "url": URL_POOL[0][0], "email": None}])
    assert all(r.duplicate_of_rows == () for r in table.rows)
    assert table.shared_indexes == {"https://a.example.org/i": ("10001",)}
    assert all(r.shared_index_count == 1 for r in table.rows)


def test_p1_18_two_invalid_rows_are_not_duplicates_of_each_other():
    table = build([{"state": "ZZ", "issuer": "x", "url": None, "email": None}, {"state": "ZZ", "issuer": "x", "url": None, "email": None}])
    assert [r.duplicate_of_rows for r in table.rows] == [(), ()]


# --- P1.19 -------------------------------------------------------------------------------------


@given(rows=sheets, leading=st.integers(0, 2))
def test_p1_19_shared_index_sets_partition_the_rows_with_a_valid_url(rows, leading):
    """P1.19 | Validates: 01:4.3 | Each url_key maps to the issuer ids that list it; the counts and the union agree."""
    table = build(rows, leading)
    sets = defaultdict(set)
    with_url = set()
    for e in expected(rows, leading):
        if e["url_key"] is not None:
            with_url.add(e["row_number"])
            if e["issuer_id"] is not None:
                sets[e["url_key"]].add(e["issuer_id"])
    assert table.shared_indexes == {key: tuple(sorted(ids)) for key, ids in sets.items() if ids}
    for row in table.rows:
        if row.row_number in with_url:
            assert row.shared_index_count == len(sets[row.url_key])
        else:
            assert row.shared_index_count is None and row.url_key is None
    union = set().union(*table.shared_indexes.values()) if table.shared_indexes else set()
    assert union == {e["issuer_id"] for e in expected(rows, leading) if e["url_key"] and e["issuer_id"]}


def test_p1_19_two_spellings_of_one_url_are_one_file_listed_by_two_issuers():
    table = build([{"state": "TX", "issuer": 10001, "url": URL_POOL[0][0], "email": None},
                   {"state": "OK", "issuer": 10002, "url": URL_POOL[1][0], "email": None},
                   {"state": "OK", "issuer": 10003, "url": URL_POOL[2][0], "email": None}])
    assert table.shared_indexes == {"https://a.example.org/i": ("10001", "10002"), "https://b.example.org/i": ("10003",)}
    assert sorted(r.shared_index_count for r in table.rows) == [1, 2, 2]


# --- P1.20 -------------------------------------------------------------------------------------


def read(parquet_bytes: bytes) -> pa.Table:
    return pq.read_table(io.BytesIO(parquet_bytes))


@given(rows=sheets, leading=st.integers(0, 2))
def test_p1_20_one_parquet_row_per_non_blank_data_row(rows, leading):
    """P1.20 | Validates: 01:5.1, 01:5.3 | Valid plus invalid equals the non-blank data rows; every row number appears once."""
    table = build(rows, leading)
    data = read(to_parquet(table)).to_pydict()
    wanted = [e["row_number"] for e in expected(rows, leading)]
    assert len(data["row_number"]) == len(wanted)
    assert sorted(data["row_number"]) == sorted(wanted) and len(set(data["row_number"])) == len(wanted)
    valid = data["row_status"].count("valid")
    invalid = data["row_status"].count("invalid")
    assert valid + invalid == len(wanted) and set(data["row_status"]) <= {"valid", "invalid"}


@given(rows=sheets)
def test_p1_20_the_parquet_holds_what_the_table_holds(rows):
    """P1.20 | Validates: 01:5.1 | Columns for the raw and normalized fields, the codes, the duplicates and the source hash."""
    table = build(rows)
    data = read(to_parquet(table)).to_pylist()
    assert len(data) == len(table.rows)
    for record, row in zip(data, table.rows):
        assert record["plan_year"] == PLAN_YEAR and record["source_sha256"] == SOURCE
        assert (record["row_number"], record["state"], record["issuer_id"], record["index_url"], record["url_key"],
                record["tech_poc_domain"], record["row_status"]) == (row.row_number, row.state, row.issuer_id, row.index_url,
                                                                      row.url_key, row.tech_poc_domain, row.row_status)
        assert tuple(record["findings"]) == row.findings and tuple(record["duplicate_of_rows"]) == row.duplicate_of_rows
        assert record["shared_index_count"] == row.shared_index_count
        for field, cell in row.raw.items():
            assert record[f"raw_{field}_type"] == cell.type
            if field == "tech_poc_email":  # the address itself never goes into the table; only its domain does (01:3.8)
                assert f"raw_{field}_text" not in record
            else:
                assert record[f"raw_{field}_text"] == cell.text


def test_p1_20_the_schema_types_identifiers_as_strings():
    """P1.14 | Validates: 01:3.3 | state and issuer_id are string columns even when every id is all digits."""
    schema = read(to_parquet(build([{"state": "TX", "issuer": 10001, "url": URL_POOL[0][0], "email": "a@example.org"}]))).schema
    assert schema.field("issuer_id").type == pa.string() and schema.field("state").type == pa.string()
    assert schema.field("raw_issuer_id_text").type == pa.string()
    assert pa.types.is_list(schema.field("findings").type) and schema.field("findings").type.value_type == pa.string()


def test_p1_20_no_email_address_reaches_the_parquet():
    data = to_parquet(build([{"state": "TX", "issuer": 10001, "url": URL_POOL[0][0], "email": "jane.doe@example.org"}]))
    decoded = read(data)
    assert "raw_tech_poc_email_text" not in decoded.schema.names
    assert "jane" not in repr(decoded.to_pylist()).lower() and "@" not in repr(decoded.to_pylist())  # the file is compressed, so read it back
    assert decoded.to_pydict()["tech_poc_domain"] == ["example.org"]


def test_p1_20_an_empty_sheet_gives_an_empty_table_with_the_full_schema():
    parquet = read(to_parquet(build([])))
    assert parquet.num_rows == 0 and "issuer_id" in parquet.schema.names


# --- P1.21 -------------------------------------------------------------------------------------


@given(rows=sheets, leading=st.integers(0, 2))
def test_p1_21_identical_input_gives_identical_bytes_in_sorted_order(rows, leading):
    """P1.21 | Validates: 01:5.2 | Same workbook bytes, same parquet bytes; rows ordered by state, issuer id, row number."""
    source = workbook_bytes(rows, leading)
    first = to_parquet(build_table(parse_workbook(source), plan_year=PLAN_YEAR, source_sha256=SOURCE))
    second = to_parquet(build_table(parse_workbook(source), plan_year=PLAN_YEAR, source_sha256=SOURCE))
    assert first == second
    data = read(first).to_pydict()
    keys = [(s or "", i or "", n) for s, i, n in zip(data["state"], data["issuer_id"], data["row_number"])]
    assert keys == sorted(keys)


@given(rows=sheets)
def test_p1_21_row_order_in_the_sheet_does_not_change_the_sorted_rows_except_row_numbers(rows):
    """Sorting is by value, not by position: the same records in reverse order give the same sorted values."""
    forward = [(r.state, r.issuer_id, r.index_url) for r in build(rows).rows]
    backward = [(r.state, r.issuer_id, r.index_url) for r in build(list(reversed(rows))).rows]
    assert sorted(forward, key=lambda t: tuple(x or "" for x in t)) == sorted(backward, key=lambda t: tuple(x or "" for x in t))


def test_p1_21_a_different_source_hash_gives_different_bytes():
    rows = [{"state": "TX", "issuer": 10001, "url": URL_POOL[0][0], "email": None}]
    source = parse_workbook(workbook_bytes(rows))
    a = to_parquet(build_table(source, plan_year=PLAN_YEAR, source_sha256=SOURCE))
    b = to_parquet(build_table(source, plan_year=PLAN_YEAR, source_sha256=hashlib.sha256(b"other").hexdigest()))
    assert a != b


def test_p1_21_the_parquet_settings_are_fixed():
    """zstd, one row group, no pandas metadata: the settings the design names for determinism."""
    meta = pq.ParquetFile(io.BytesIO(to_parquet(build([{"state": "TX", "issuer": 10001, "url": URL_POOL[0][0], "email": None}] * 3)))).metadata
    assert meta.num_row_groups == 1
    assert meta.row_group(0).column(0).compression == "ZSTD"
    assert b"pandas" not in (meta.metadata or {})
