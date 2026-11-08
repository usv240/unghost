"""Example tests for the raw fixture guard (01:15.4, design: Not property tested)."""

from __future__ import annotations

import zipfile

import pytest

from conftest import RAW_FIXTURES, RawFixtureAccessError


@pytest.mark.parametrize(
    "opener",
    [
        lambda p: open(p, "rb"),
        lambda p: p.read_bytes(),
        lambda p: p.open("rb"),
        lambda p: zipfile.ZipFile(p),
    ],
    ids=["open", "Path.read_bytes", "Path.open", "zipfile"],
)
def test_non_smoke_test_cannot_open_raw_download(opener):
    with pytest.raises(RawFixtureAccessError):
        opener(RAW_FIXTURES / "2026" / "machine-readable-url-puf.zip")


def test_other_paths_still_open(tmp_path):
    target = tmp_path / "ok.txt"
    target.write_text("fine", encoding="utf-8")
    assert open(target, encoding="utf-8").read() == "fine"
