"""Property P1.1: content-addressed storage round trip (archives and index bodies).

The expected keys and hashes are computed here with hashlib and the layout from the spec 01
design, not with the code under test.
"""

from __future__ import annotations

import hashlib
import re
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from hypothesis import given
from hypothesis import strategies as st

from unghost.common.storage import (
    ContentMismatch,
    LocalBlobStore,
    archive_key,
    index_body_key,
    make_source_version,
    put_content_addressed,
)

years = st.sampled_from(["2026", "2027", "2028"])
payloads = st.binary(max_size=2048)
urls = st.builds(lambda host, path: f"https://{host}/{path}", st.sampled_from(["a.example.org", "b.example.net"]), st.text("abc123/-_", max_size=12))
url_keys = st.builds(lambda host, path: f"https://{host}/{path}", st.sampled_from(["issuer-a.com", "files.plan-b.org"]), st.text("abc123/-_.", max_size=16))
moments = st.datetimes(min_value=datetime(2020, 1, 1), max_value=datetime(2040, 1, 1), timezones=st.sampled_from([
    timezone.utc, timezone(timedelta(hours=-5)), timezone(timedelta(hours=9, minutes=30)),
]))


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


@given(plan_year=years, data=payloads, url=urls, fetched_at=moments)
def test_p1_1_archive_round_trip(plan_year, data, url, fetched_at):
    """P1.1 | Validates: 01:1.1, 01:1.2 | An archive is stored under its SHA-256 and reads back unchanged."""
    digest = sha(data)
    with tempfile.TemporaryDirectory() as tmp:
        store = LocalBlobStore(tmp)
        stored = put_content_addressed(store, data, lambda d: archive_key(plan_year, d))

        assert stored.key == f"raw/puf/{plan_year}/{digest}.zip"
        assert digest in stored.key
        assert stored.sha256 == digest and stored.size == len(data) and stored.created is True
        assert store.get(stored.key)[0] == data

        version = make_source_version(url, fetched_at, data)
        assert version["url"] == url
        assert version["sha256"] == digest
        assert version["bytes"] == len(data)
        expected_time = fetched_at.astimezone(timezone.utc).replace(microsecond=0)
        assert version["fetched_at"] == expected_time.strftime("%Y-%m-%dT%H:%M:%SZ")
        assert set(version) == {"url", "fetched_at", "sha256", "bytes"}


@given(url_key=url_keys, body=payloads)
def test_p1_1_index_body_round_trip(url_key, body):
    """P1.1 | Validates: 01:6.10 | An index body is stored under the URL key hash and its own SHA-256."""
    digest = sha(body)
    with tempfile.TemporaryDirectory() as tmp:
        store = LocalBlobStore(tmp)
        stored = put_content_addressed(store, body, lambda d: index_body_key(url_key, d))
        assert stored.key == f"raw/index/{sha(url_key.encode('utf-8'))}/{digest}.json"
        assert store.get(stored.key)[0] == body
        assert stored.sha256 == digest and stored.size == len(body)


@given(plan_year=years, data=payloads)
def test_p1_1_storing_twice_is_a_no_op(plan_year, data):
    """P1.1 | Validates: 01:1.1 | Identical bytes stored again keep the key and change nothing."""
    with tempfile.TemporaryDirectory() as tmp:
        store = LocalBlobStore(tmp)
        first = put_content_addressed(store, data, lambda d: archive_key(plan_year, d))
        files = sorted(p for p in Path(tmp).rglob("*") if p.is_file())
        second = put_content_addressed(store, data, lambda d: archive_key(plan_year, d))
        assert second.key == first.key and first.created and not second.created
        assert sorted(p for p in Path(tmp).rglob("*") if p.is_file()) == files
        assert store.get(first.key)[0] == data


@given(plan_year=years, a=payloads, b=payloads)
def test_p1_1_different_bytes_never_share_a_key(plan_year, a, b):
    """P1.1 | Validates: 01:1.1 | Different bytes get different keys, and the first object is never overwritten."""
    if a == b:
        return
    with tempfile.TemporaryDirectory() as tmp:
        store = LocalBlobStore(tmp)
        first = put_content_addressed(store, a, lambda d: archive_key(plan_year, d))
        second = put_content_addressed(store, b, lambda d: archive_key(plan_year, d))
        assert first.key != second.key
        assert store.get(first.key)[0] == a and store.get(second.key)[0] == b


@given(data=payloads)
def test_p1_1_a_corrupted_object_is_reported_not_overwritten(data):
    """P1.1 | Validates: 01:1.1 | If the key already holds other bytes, raise ContentMismatch and leave them alone."""
    with tempfile.TemporaryDirectory() as tmp:
        store = LocalBlobStore(tmp)
        key = archive_key("2026", sha(data))
        store.put_if_absent(key, data + b"corrupted")
        with pytest.raises(ContentMismatch):
            put_content_addressed(store, data, lambda d: archive_key("2026", d))
        assert store.get(key)[0] == data + b"corrupted"


def test_p1_1_key_function_must_contain_the_digest():
    with tempfile.TemporaryDirectory() as tmp:
        with pytest.raises(ValueError):
            put_content_addressed(LocalBlobStore(tmp), b"x", lambda d: "raw/puf/2026/fixed.zip")


def test_p1_1_naive_timestamps_are_refused():
    """Time is injected and must be timezone-aware UTC-convertible (testing.md)."""
    with pytest.raises(ValueError):
        make_source_version("https://a.example.org/x", datetime(2026, 11, 8, 12, 0), b"x")
    assert re.fullmatch(
        r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ",
        make_source_version("https://a.example.org/x", datetime(2026, 11, 8, 12, 0, tzinfo=timezone.utc), b"x")["fetched_at"],
    )
