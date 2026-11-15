"""Test support for the ingest path (tasks 9.1 and later): small workbooks and archives, a scripted transport,
a store that fails on request, and a snapshot of everything a run could have written.
"""

from __future__ import annotations

import hashlib
import io
import json
import tempfile
import zipfile
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

from openpyxl import Workbook
from unghost.common.clock import FakeClock
from unghost.common.http_safe import FetchResult, Hop
from unghost.common.storage import BlobStore, LocalBlobStore
from unghost.puf.config import Source
from unghost.puf.lock import LocalLockStore

START = datetime(2026, 11, 8, 12, 0, 0, tzinfo=UTC)
URL_2026 = "https://download.cms.gov/marketplace-puf/2026/machine-readable-url-puf.zip"
ENTRY = "machine-readable-url-puf.xlsx"
HEADER = ["State", "Issuer ID", "URL Submitted", "Tech POC Email"]
PREFIXES = ("raw/", "sources/", "evidence/", "runs/")


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def workbook_bytes(rows: list[list], header: list[str] | None = None) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.append(HEADER if header is None else header)
    for row in rows:
        ws.append(row)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def archive_bytes(workbook: bytes, entries: dict[str, bytes] | None = None) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        if entries is None:
            archive.writestr(ENTRY, workbook)
        else:
            for name, content in entries.items():
                archive.writestr(name, content)
    return buffer.getvalue()


def rows_for(seed: int, count: int = 3) -> list[list]:
    """Valid rows that differ with `seed`, so different seeds give different archives."""
    states = ["TX", "OK", "CA", "NY", "OR"]
    return [
        [states[(seed + i) % 5], 10000 + seed * 100 + i, f"https://host{seed}-{i}.example.org/index.json", "example.org"]
        for i in range(count)
    ]


def good_archive(seed: int = 0, count: int = 3) -> bytes:
    return archive_bytes(workbook_bytes(rows_for(seed, count)))


def sources_for(archive: bytes, plan_year: str = "2026", verified: str | None = None) -> dict[str, Source]:
    return {
        plan_year: Source(
            plan_year=plan_year,
            url=f"https://download.cms.gov/marketplace-puf/{plan_year}/machine-readable-url-puf.zip",
            verified_sha256=verified if verified is not None else sha(archive),
            verified_bytes=len(archive),
            posted="2026-05-20",
        )
    }


def ok_result(body: bytes, url: str = URL_2026) -> FetchResult:
    return FetchResult(hops=(Hop(url=url, resolved_ip="203.0.113.10", status=200),), body=body,
                       headers={"content-type": "application/zip"}, bytes_read=len(body))


def status_result(status: int, headers: dict[str, str] | None = None, url: str = URL_2026) -> FetchResult:
    return FetchResult(hops=(Hop(url=url, resolved_ip="203.0.113.10", status=status),), body=None, headers=headers or {})


def error_result(error_class: str, url: str = URL_2026) -> FetchResult:
    return FetchResult(hops=(Hop(url=url, error_class=error_class),), body=None)


class FakeTransport:
    """Serves scripted results in order (the last one repeats) and records every request."""

    def __init__(self, *results: FetchResult) -> None:
        self.results = list(results)
        self.requests: list[str] = []

    def fetch(self, url, *, accept="application/json", limits=None):
        self.requests.append(url)
        return self.results[min(len(self.requests) - 1, len(self.results) - 1)]


class FailingStore:
    """Wraps a store and raises when `should_fail(operation, key)` says so. Counts every call."""

    def __init__(self, inner: BlobStore, should_fail: Callable[[str, str], bool] = lambda op, key: False) -> None:
        self.inner = inner
        self.should_fail = should_fail
        self.calls: list[tuple[str, str]] = []

    def _check(self, op: str, key: str) -> None:
        self.calls.append((op, key))
        if self.should_fail(op, key):
            raise OSError(f"injected failure on {op} {key}")

    def get(self, key):
        self._check("get", key)
        return self.inner.get(key)

    def exists(self, key):
        self._check("exists", key)
        return self.inner.exists(key)

    def put_if_absent(self, key, data):
        self._check("put_if_absent", key)
        return self.inner.put_if_absent(key, data)

    def put_if_match(self, key, data, etag):
        self._check("put_if_match", key)
        return self.inner.put_if_match(key, data, etag)

    def list(self, prefix):
        self._check("list", prefix)
        return self.inner.list(prefix)


@dataclass
class Env:
    tmp: tempfile.TemporaryDirectory = field(default_factory=tempfile.TemporaryDirectory)
    clock: FakeClock = field(default_factory=lambda: FakeClock(START))
    counter: int = 0

    def __post_init__(self) -> None:
        self.root = Path(self.tmp.name)
        self.store = LocalBlobStore(self.tmp.name)
        self.locks = LocalLockStore(self.root / "state")

    def close(self) -> None:
        self.tmp.cleanup()

    def next_run_id(self) -> str:
        self.counter += 1
        return f"run-{self.counter:04d}"


def snapshot(store: BlobStore, *, include_runs: bool = True) -> dict[str, bytes]:
    """Every object a run can write, by key."""
    out: dict[str, bytes] = {}
    for prefix in PREFIXES:
        if prefix == "runs/" and not include_runs:
            continue
        for key in store.list(prefix):
            out[key] = store.get(key)[0]
    return out


def manifest_bytes(store: BlobStore, plan_year: str = "2026") -> bytes | None:
    try:
        return store.get(f"sources/manifest/cms-mr-puf-{plan_year}.json")[0]
    except KeyError:
        return None


def chain_lines(store: BlobStore) -> list[dict]:
    return [json.loads(store.get(key)[0]) for key in store.list("evidence/chain/")]
