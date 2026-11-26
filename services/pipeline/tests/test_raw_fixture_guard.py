"""Example tests for the raw fixture guard (01:15.4, design: Not property tested)."""

from __future__ import annotations

import zipfile
from pathlib import Path

import pytest

ROOT_CONFTEST = Path(__file__).resolve().parents[3] / "conftest.py"


@pytest.fixture
def guard(pytestconfig):
    """The repository conftest module that installs the guard, found by its path.

    `from conftest import ...` is not used: properties/02-ghost-check has its own conftest.py, and pytest loads
    every conftest outside a package under the one module name `conftest`, so that name is not unique.
    """
    for plugin in pytestconfig.pluginmanager.get_plugins():
        file = getattr(plugin, "__file__", None)
        if file and Path(file).resolve() == ROOT_CONFTEST:
            return plugin
    raise AssertionError(f"{ROOT_CONFTEST} is not loaded")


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
def test_non_smoke_test_cannot_open_raw_download(opener, guard):
    with pytest.raises(guard.RawFixtureAccessError):
        opener(guard.RAW_FIXTURES / "2026" / "machine-readable-url-puf.zip")


def test_other_paths_still_open(tmp_path):
    target = tmp_path / "ok.txt"
    target.write_text("fine", encoding="utf-8")
    assert open(target, encoding="utf-8").read() == "fine"
