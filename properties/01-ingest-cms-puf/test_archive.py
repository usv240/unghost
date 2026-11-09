"""Property P1.5: archive limits hold whatever the archive claims (01:1.7).

The oracle below restates the rules from the requirement and the design's algorithm. The
design's P1.5 text says "accepted iff at most 10 MB, exactly one .xlsx entry, expands to at
most 50 MB" and leaves out the unsafe-name rule that its algorithm paragraph includes; the
oracle includes it, because the algorithm is the more specific statement.

Limits are parameters of extract_workbook, so the generated cases use small limits (tens to
thousands of bytes) with sizes on both sides of them; one example test at the end uses the
real 10 MB and 50 MB limits.
"""

from __future__ import annotations

import struct
import zipfile
from pathlib import Path

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from strategies_zip import Entry, ZipCase, build_zip, build_zip_streaming, central_directory, zip_cases
from unghost.puf.archive import ArchiveRejected, extract_workbook

MIB = 1024 * 1024
FIXTURES = Path(__file__).resolve().parents[2] / "fixtures" / "puf"


def oracle(case: ZipCase) -> str | None:
    """None if the archive must be accepted, else the code it must be rejected with."""
    if len(case.data) > case.max_archive_bytes:
        return "ARCHIVE_TOO_LARGE"
    if any(".." in e.name or e.name.startswith("/") for e in case.entries):
        return "UNSAFE_ENTRY_NAME"
    workbooks = [e for e in case.entries if e.is_xlsx]
    if len(workbooks) != 1:
        return "WORKBOOK_COUNT"
    if case.lie == "small":
        return "CORRUPT_ENTRY"  # declared size below the real size: the CRC check fails, as the probe showed
    if len(workbooks[0].content) > case.max_expanded_bytes:
        return "EXPANDS_TOO_LARGE"
    return None


def run(case: ZipCase):
    return extract_workbook(case.data, max_archive_bytes=case.max_archive_bytes,
                            max_expanded_bytes=case.max_expanded_bytes, chunk_size=case.chunk_size)


@given(zip_cases())
def test_p1_5_accepted_iff_the_limits_hold(case):
    """P1.5 | Validates: 01:1.7 | Accepted iff small enough, safely named, one .xlsx entry that expands within the limit."""
    expected = oracle(case)
    names = tuple(e.name for e in case.entries)
    try:
        result = run(case)
    except ArchiveRejected as err:
        assert expected is not None, f"rejected an archive that meets every limit: {err}"
        assert err.code == expected, f"{err.code} != {expected}: {err}"
        assert err.entries == (() if expected == "ARCHIVE_TOO_LARGE" else names)
        assert err.bytes_read <= case.max_expanded_bytes + case.chunk_size, "read past the cap plus one chunk"
        if expected == "EXPANDS_TOO_LARGE":
            assert case.max_expanded_bytes < err.bytes_read, "stopped before the limit was crossed"
        if expected == "WORKBOOK_COUNT":
            assert all(name in str(err) for name in names), "the message must name the entries found"
        if expected != "EXPANDS_TOO_LARGE":
            assert err.bytes_read <= case.max_expanded_bytes
        return
    assert expected is None, f"accepted an archive that should be rejected as {expected}"
    workbook = next(e for e in case.entries if e.is_xlsx)
    assert result.data == workbook.content
    assert result.entry_name == workbook.name
    assert result.bytes_read == len(workbook.content)
    assert result.extra_entries == tuple(e.name for e in case.entries if not e.is_xlsx)


@given(zip_cases())
def test_p1_5_other_entries_are_listed_and_never_read(case):
    """P1.5 | Validates: 01:1.7 | Entries marked encrypted would raise if opened; accepted archives still list them."""
    if oracle(case) is not None:
        return
    result = run(case)
    assert [n for n in result.extra_entries] == [e.name for e in case.entries if not e.is_xlsx]


def test_p1_5_poisoned_extras_do_occur_in_the_generator():
    """Guards the guard: if the generator stopped producing unreadable extra entries, the test above would prove nothing."""
    seen = []

    @settings(max_examples=400, deadline=None)
    @given(zip_cases())
    def probe(case):
        if oracle(case) is None and any(e.poisoned for e in case.entries):
            seen.append(case)

    probe()
    assert seen, "no accepted case with an unreadable extra entry was generated"


@given(st.binary(max_size=2000), st.integers(100, 5000))
def test_p1_5_junk_is_rejected_cleanly(junk, max_archive):
    """P1.5 | Validates: 01:1.7 | Bytes that are not a zip are rejected with ArchiveRejected, never another error."""
    with pytest.raises(ArchiveRejected) as caught:
        extract_workbook(junk, max_archive_bytes=max_archive, max_expanded_bytes=1000)
    assert caught.value.code in ("NOT_A_ZIP", "ARCHIVE_TOO_LARGE")


@given(zip_cases(), st.data())
def test_p1_5_damaged_archives_never_raise_anything_else(case, data):
    """P1.5 | Validates: 01:1.7 | A truncated or bit-flipped zip is accepted or rejected cleanly; no stray exception escapes."""
    raw = case.data
    cut = data.draw(st.integers(0, max(len(raw) - 1, 0)))
    flip = data.draw(st.integers(0, max(len(raw) - 1, 0)))
    damaged = [raw[:cut], raw[:flip] + bytes([raw[flip] ^ data.draw(st.integers(1, 255))]) + raw[flip + 1:] if raw else raw]
    for blob in damaged:
        try:
            extract_workbook(blob, max_archive_bytes=10**6, max_expanded_bytes=case.max_expanded_bytes, chunk_size=case.chunk_size)
        except ArchiveRejected as err:
            assert err.bytes_read <= case.max_expanded_bytes + case.chunk_size


def test_p1_5_truncated_zip_is_not_a_zip():
    case_data = build_zip([Entry("a.xlsx", b"x" * 500, zipfile.ZIP_DEFLATED)])
    with pytest.raises(ArchiveRejected) as caught:
        extract_workbook(case_data[:-10], max_archive_bytes=10**6, max_expanded_bytes=10**6)
    assert caught.value.code == "NOT_A_ZIP"


def test_p1_5_an_encrypted_workbook_entry_is_corrupt_not_a_crash():
    data = build_zip([Entry("a.xlsx", b"secret" * 50, zipfile.ZIP_DEFLATED, poisoned=True)])
    with pytest.raises(ArchiveRejected) as caught:
        extract_workbook(data, max_archive_bytes=10**6, max_expanded_bytes=10**6)
    assert caught.value.code == "CORRUPT_ENTRY"


def test_p1_5_an_unsupported_compression_method_is_corrupt_not_a_crash():
    raw = bytearray(build_zip([Entry("a.xlsx", b"data" * 50, zipfile.ZIP_DEFLATED)]))
    for pos in central_directory(raw):
        struct.pack_into("<H", raw, pos + 10, 99)
    with pytest.raises(ArchiveRejected) as caught:
        extract_workbook(bytes(raw), max_archive_bytes=10**6, max_expanded_bytes=10**6)
    assert caught.value.code == "CORRUPT_ENTRY"


def test_p1_5_a_real_sized_decompression_bomb_is_stopped_at_the_limit_plus_one_byte():
    """50 MiB + 1 byte of zeros compresses to about 50 KB. With the real limits it is rejected after reading
    the limit plus at most one chunk. The archive is built by streaming, so the bomb is never in memory whole."""
    limit = 50 * MIB
    bomb = build_zip_streaming("machine-readable-url-puf.xlsx", limit + 1)
    assert len(bomb) < 200_000
    with pytest.raises(ArchiveRejected) as caught:
        extract_workbook(bomb, max_archive_bytes=10 * MIB, max_expanded_bytes=limit)
    assert caught.value.code == "EXPANDS_TOO_LARGE"
    assert limit < caught.value.bytes_read <= limit + 64 * 1024


def test_p1_5_exactly_the_limits_are_accepted():
    payload = bytes(range(256)) * 4
    data = build_zip([Entry("a.xlsx", payload, zipfile.ZIP_STORED)])
    result = extract_workbook(data, max_archive_bytes=len(data), max_expanded_bytes=len(payload))
    assert result.data == payload
    with pytest.raises(ArchiveRejected):
        extract_workbook(data, max_archive_bytes=len(data) - 1, max_expanded_bytes=len(payload))
    with pytest.raises(ArchiveRejected):
        extract_workbook(data, max_archive_bytes=len(data), max_expanded_bytes=len(payload) - 1)


@pytest.mark.parametrize("year", ["2026", "2027"])
def test_p1_5_the_redacted_cms_fixtures_pass_with_the_real_limits(year):
    archive = (FIXTURES / year / f"machine-readable-url-puf-{year}-redacted.zip").read_bytes()
    result = extract_workbook(archive, max_archive_bytes=10 * MIB, max_expanded_bytes=50 * MIB)
    assert result.entry_name == "machine-readable-url-puf.xlsx"
    assert result.extra_entries == () and result.bytes_read == len(result.data) > 1000
