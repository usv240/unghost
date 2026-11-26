"""The run-kind marker: live and replay results never share an `--out` directory (02:13.23).

`--out/run-kind.json` holds `{"kind": "live"}` or `{"kind": "replay", "replay_manifest_sha256": "<64 hex>"}` as
canonical JSON. `run_kind_refusal` reads `--out` with `Path` calls only, before the store is constructed, and
returns the refusal message or None. `write_run_kind` writes the marker with `put_if_absent`.

| `--out` holds | Live run | Replay run with manifest SHA `m` |
|---|---|---|
| nothing, or does not exist | allowed | allowed |
| `run-kind.json` with `live` | allowed | refused |
| `run-kind.json` with replay `m` | refused | allowed |
| `run-kind.json` with replay `m2` | refused | refused |
| no marker, a file under `raw/nppes/` or `sources/nppes/` | allowed | refused: treated as live |
| no marker, nothing under those | allowed | allowed |

A marker that is not one of the two forms (not a file, over 4 KiB, not canonical JSON of a known kind) is refused
for both kinds: the directory's owner cannot be told, so neither kind may add to it.
"""

from __future__ import annotations

import json
from pathlib import Path

from unghost.common.hashing import canonical
from unghost.common.storage import BlobStore, NoSuchKey, PreconditionFailed

MARKER = "run-kind.json"
MAX_MARKER_BYTES = 4096
LIVE = {"kind": "live"}
_LEGACY_PREFIXES = (("raw", "nppes"), ("sources", "nppes"))


def live_kind() -> dict:
    return dict(LIVE)


def replay_kind(manifest_sha256: str) -> dict:
    return {"kind": "replay", "replay_manifest_sha256": manifest_sha256}


def _parse(data: bytes) -> dict | None:
    """The marker as a dict when it is one of the two known forms, else None."""
    try:
        value = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, ValueError, RecursionError):
        return None
    if value == LIVE:
        return value
    if (isinstance(value, dict) and set(value) == {"kind", "replay_manifest_sha256"} and value["kind"] == "replay"
            and isinstance(value["replay_manifest_sha256"], str)):
        return value
    return None


def _holds_legacy_nppes(out: Path) -> bool:
    """A directory from before revision 6: some file under raw/nppes/ or sources/nppes/ and no marker."""
    for parts in _LEGACY_PREFIXES:
        folder = out.joinpath(*parts)
        if folder.is_dir() and any(item.is_file() for item in folder.rglob("*")):
            return True
    return False


def _suggestion(out: Path, kind: dict) -> Path:
    """`{out}-replay` or `{out}-live`, then `-2`, `-3` and so on: the first that does not exist."""
    stem = f"{out}-{kind['kind']}"
    candidate, n = Path(stem), 1
    while candidate.exists():
        n += 1
        candidate = Path(f"{stem}-{n}")
    return candidate


def _message(out: Path, kind: dict, holds: str) -> str:
    return (f"Live and replay results cannot share an --out directory. {out} holds {holds}. "
            f"Run again with a new empty directory, for example --out {_suggestion(out, kind)}.")


def _what_it_holds(found: dict | None) -> str:
    if found is None:
        return f"a {MARKER} that does not record a known kind of run"
    return "live results" if found["kind"] == "live" else "replay results"


def _refusal_for(out: Path, kind: dict, found: dict | None) -> str | None:
    if found == kind:
        return None
    holds = _what_it_holds(found)
    if found is not None and found["kind"] == "replay" and kind["kind"] == "replay":
        holds = "replay results of another replay manifest"
    return _message(out, kind, holds)


def run_kind_refusal(out: Path, kind: dict) -> str | None:
    """The refusal message when `out` belongs to another kind of run, else None (design table, 02:13.23)."""
    out = Path(out)
    if not out.is_dir():
        return None  # does not exist (or is not a directory, which the store reports on its own)
    marker = out / MARKER
    if marker.exists() or marker.is_symlink():
        data = None
        if marker.is_file() and not marker.is_symlink() and marker.stat().st_size <= MAX_MARKER_BYTES:
            data = marker.read_bytes()
        found = _parse(data) if data is not None and len(data) <= MAX_MARKER_BYTES else None
        return _refusal_for(out, kind, found)
    if kind["kind"] == "replay" and _holds_legacy_nppes(out):
        return _message(out, kind, "live results")
    return None


def write_run_kind(store: BlobStore, out: Path, kind: dict) -> str | None:
    """Write the marker if absent; on a lost race re-read it and return the refusal message if it differs."""
    try:
        store.put_if_absent(MARKER, canonical(kind))
        return None
    except PreconditionFailed:
        pass
    try:
        data = store.get(MARKER)[0]
    except NoSuchKey:
        data = None
    found = _parse(data) if data is not None and len(data) <= MAX_MARKER_BYTES else None
    return _refusal_for(Path(out), kind, found)
