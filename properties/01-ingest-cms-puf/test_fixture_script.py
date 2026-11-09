"""Property P1.59: the fixture download is checked before anything is written (01:15.2)."""

from __future__ import annotations

import hashlib
import io
import json
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import pytest
from hypothesis import given
from hypothesis import strategies as st

from strategies_01 import mr_puf_workbooks, zip_single
from unghost.common.http_safe import FetchResult, Hop

URL = "https://download.cms.gov/marketplace-puf/2026/machine-readable-url-puf.zip"
NOW = datetime(2026, 11, 7, 18, 0, tzinfo=timezone.utc)
hex64 = st.text("0123456789abcdef", min_size=64, max_size=64)


class FakeTransport:
    def __init__(self, result: FetchResult) -> None:
        self.result = result
        self.requests: list[str] = []

    def fetch(self, url, *, accept="application/json", limits=None):
        self.requests.append(url)
        return self.result


def ok(body: bytes) -> FetchResult:
    return FetchResult(hops=(Hop(url=URL, resolved_ip="203.0.113.10", status=200),), body=body,
                       headers={"content-type": "application/zip"}, bytes_read=len(body))


def seed(root: Path, source_sha256: str, size: int) -> Path:
    sidecar = root / "puf" / "2026" / "machine-readable-url-puf-2026-redacted.zip.source.json"
    sidecar.parent.mkdir(parents=True)
    sidecar.write_text(json.dumps({
        "plan_year": "2026", "source_url": URL, "source_sha256": source_sha256,
        "source_bytes": size, "posted": "2026-05-20",
    }, indent=2) + "\n", encoding="utf-8")
    return sidecar


def files_under(path: Path) -> list[Path]:
    return sorted(p for p in path.rglob("*") if p.is_file()) if path.exists() else []


@pytest.mark.slow
@given(generated=mr_puf_workbooks())
def test_p1_59_matching_hash_writes_raw_redacted_and_sidecar(generated, puf_fixture_script):
    """P1.59 | Validates: 01:15.2, 01:15.3 | A matching download is kept raw and written redacted with a complete sidecar."""
    archive = zip_single("machine-readable-url-puf.xlsx", generated.to_bytes())
    digest = hashlib.sha256(archive).hexdigest()
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "fixtures"
        sidecar = seed(root, digest, len(archive))
        transport = FakeTransport(ok(archive))

        puf_fixture_script.run("2026", transport=transport, fixtures_root=root, now=NOW)

        assert transport.requests == [URL]
        raw = root / "puf" / "raw" / "2026" / "machine-readable-url-puf.zip"
        assert raw.read_bytes() == archive
        fixture = root / "puf" / "2026" / "machine-readable-url-puf-2026-redacted.zip"
        with zipfile.ZipFile(fixture) as z:
            assert [i.filename for i in z.infolist()] == ["machine-readable-url-puf.xlsx"]
            for part in zipfile.ZipFile(io.BytesIO(z.read("machine-readable-url-puf.xlsx"))).namelist():
                assert b"@" not in zipfile.ZipFile(io.BytesIO(z.read("machine-readable-url-puf.xlsx"))).read(part)
        meta = json.loads(sidecar.read_text(encoding="utf-8"))
        assert meta["source_url"] == URL
        assert meta["source_sha256"] == digest
        assert meta["source_bytes"] == len(archive)
        assert meta["redacted_sha256"] == hashlib.sha256(fixture.read_bytes()).hexdigest()
        assert meta["created_at"] == "2026-11-07T18:00:00Z"
        for name in ("plan_year", "posted", "redaction_rule", "script_version"):
            assert meta[name]


@given(body=st.binary(max_size=4096), claimed=hex64)
def test_p1_59_mismatch_writes_nothing(body, claimed, puf_fixture_script):
    """P1.59 | Validates: 01:15.2 | A hash mismatch leaves no file in raw/ or beside the sidecar and reports both hashes."""
    actual = hashlib.sha256(body).hexdigest()
    if claimed == actual:
        claimed = "0" * 64 if actual != "0" * 64 else "1" * 64
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "fixtures"
        sidecar = seed(root, claimed, len(body))
        before = sidecar.read_bytes()

        with pytest.raises(puf_fixture_script.ChecksumMismatch) as caught:
            puf_fixture_script.run("2026", transport=FakeTransport(ok(body)), fixtures_root=root, now=NOW)

        assert claimed in str(caught.value) and actual in str(caught.value)
        assert files_under(root / "puf" / "raw") == []
        assert files_under(root / "puf" / "2026") == [sidecar]
        assert sidecar.read_bytes() == before


@given(
    result=st.one_of(
        st.builds(lambda s: FetchResult(hops=(Hop(url=URL, status=s),), body=b"<html>no</html>"),
                  st.integers(300, 599)),
        st.builds(lambda e: FetchResult(hops=(Hop(url=URL, error_class=e),), body=None),
                  st.sampled_from(["DnsNameNotFound", "TlsCertificateExpired", "ConnectTimeout", "BlockedAddress"])),
    ),
    claimed=hex64,
)
def test_p1_59_failed_download_writes_nothing(result, claimed, puf_fixture_script):
    """P1.59 | Validates: 01:15.2 | A download that is not HTTP 200 with a body writes nothing."""
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "fixtures"
        sidecar = seed(root, claimed, 0)
        before = sidecar.read_bytes()
        with pytest.raises(puf_fixture_script.DownloadFailed):
            puf_fixture_script.run("2026", transport=FakeTransport(result), fixtures_root=root, now=NOW)
        assert files_under(root / "puf" / "raw") == []
        assert files_under(root / "puf" / "2026") == [sidecar]
        assert sidecar.read_bytes() == before
