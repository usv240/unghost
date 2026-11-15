"""Run_Coordinator: lock, run record, manifest, every evidence append, metrics (01:5.4 to 01:5.6, 01:11, 01:13).

The ingest path, in order: check the plan year (no lock, no request for an unknown one); take the lock; fetch;
stop as UNCHANGED if the archive is the manifest's current one; check, parse and normalize; store the archive,
the parquet and the summary; append the `source` and `normalized` evidence lines; move the manifest pointer with
a conditional write (3 attempts). Anything that fails before the pointer moves leaves the manifest as it was.
A run that appended to the evidence chain ends by publishing an anchor (01:11.9). The lock is released on every path.
"""

from __future__ import annotations

import json
import random
import re
from collections import Counter
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Protocol

from unghost.common.clock import Clock, format_utc
from unghost.common.hashing import canonical, sha256_hex
from unghost.common.storage import (
    BlobStore,
    NoSuchKey,
    PreconditionFailed,
    archive_key,
    put_content_addressed,
)
from unghost.evidence.chain import Anchor
from unghost.evidence.writer import EvidenceWriter
from unghost.puf.archive import ArchiveRejected
from unghost.puf.config import (
    LOCK_TTL_S,
    MANIFEST_ATTEMPTS,
    SOURCES,
    IngestLimits,
    Source,
)
from unghost.puf.fetch import (
    SourceFetchFailed,
    UnknownPlanYear,
    configured_years,
    fetch_archive,
    open_archive,
)
from unghost.puf.lock import LockStore
from unghost.puf.parse import WorkbookStructureError, parse_workbook
from unghost.puf.table import build_table, to_parquet
from unghost.puf.workbook import WorkbookRejected

__all__ = ["LOCK_TTL_S", "IngestResult", "Metrics", "run_ingest", "run_probe"]

_RUN_ID = re.compile(r"[A-Za-z0-9._-]{1,128}")


class Metrics(Protocol):
    def emit(self, name: str, value: float = 1.0) -> None: ...


class NullMetrics:
    def emit(self, name: str, value: float = 1.0) -> None:
        pass


class ManifestConflict(Exception):
    """The manifest changed under us on every attempt. Nothing was moved."""


@dataclass
class IngestResult:
    run_id: str
    plan_year: str
    status: str = "RUNNING"  # COMPLETED, UNCHANGED, SKIPPED_LOCKED or FAILED
    error: str | None = None
    error_class: str | None = None
    configured_years: tuple[str, ...] = ()
    holder_run_id: str | None = None  # the lock's holder, when SKIPPED_LOCKED
    version: str | None = None  # archive SHA-256 of the version the manifest points at after the run
    parquet_key: str | None = None
    summary_key: str | None = None
    evidence_seqs: tuple[int, ...] = ()
    anchor: Anchor | None = None
    anchor_error: str | None = None
    retry_after_s: int | None = None
    started_at: str = ""
    extra: dict = field(default_factory=dict)


# --- keys ------------------------------------------------------------------------------------------


def manifest_key(plan_year: str) -> str:
    return f"sources/manifest/cms-mr-puf-{plan_year}.json"


def version_prefix(plan_year: str, sha: str) -> str:
    return f"sources/puf/plan_year={plan_year}/version={sha}/"


def run_key(run_id: str) -> str:
    return f"runs/{run_id}.json"


# --- the run record ----------------------------------------------------------------------------------


class RunRecord:
    """runs/<run_id>.json: written when the run starts and rewritten once when it ends."""

    def __init__(self, store: BlobStore, result: IngestResult) -> None:
        self.store = store
        self.result = result
        self.etag: str | None = None

    def _body(self) -> dict:
        r = self.result
        return {
            "run_id": r.run_id, "type": "puf_ingest", "plan_year": r.plan_year, "status": r.status, "started_at": r.started_at,
            "error": r.error, "error_class": r.error_class, "holder_run_id": r.holder_run_id, "version": r.version,
            "parquet_key": r.parquet_key, "summary_key": r.summary_key, "evidence_seqs": list(r.evidence_seqs),
            "anchor_seq": None if r.anchor is None else r.anchor["seq"],
        }

    def start(self) -> None:
        self.etag = self.store.put_if_absent(run_key(self.result.run_id), canonical(self._body()))

    def finish(self) -> None:
        data = canonical(self._body())
        if self.etag is None:
            self.store.put_if_absent(run_key(self.result.run_id), data)
        else:
            self.store.put_if_match(run_key(self.result.run_id), data, self.etag)


# --- helpers -----------------------------------------------------------------------------------------


def put_once(store: BlobStore, key: str, data: bytes) -> bytes:
    """Write `data` under `key` unless the key exists; return what the key holds. An earlier version is never rewritten."""
    try:
        store.put_if_absent(key, data)
        return data
    except PreconditionFailed:
        return store.get(key)[0]


def read_manifest(store: BlobStore, plan_year: str) -> tuple[dict | None, str | None]:
    try:
        raw, etag = store.get(manifest_key(plan_year))
    except NoSuchKey:
        return None, None
    return json.loads(raw), etag


def _current_sha(manifest: dict | None) -> str | None:
    current = (manifest or {}).get("current")
    return None if not current else current["archive"]["sha256"]


def _summary(plan_year, fetched, contents, sheet, table, parquet_key) -> dict:
    codes = Counter(code for row in table.rows for code in row.findings)
    valid = sum(1 for row in table.rows if row.row_status == "valid")
    differs = not fetched.matches_verified
    return {
        "plan_year": plan_year,
        "sha256": fetched.version["sha256"],
        "verified_sha256": fetched.verified_sha256,
        "flags": ["CHANGED_SINCE_VERIFIED"] if differs else [],
        "source": {"archive": fetched.version, "workbook": contents.workbook_version},
        "entry_name": contents.entry_name,
        "extra_entries": list(contents.extra_entries),
        "sheet_name": sheet.sheet_name,
        "extra_worksheets": list(sheet.extra_worksheets),
        "extra_headers": list(sheet.extra_headers),
        "rows": len(table.rows),
        "valid_rows": valid,
        "invalid_rows": len(table.rows) - valid,
        "states": len({row.state for row in table.rows if row.state}),
        "row_findings": dict(sorted(codes.items())),
        "parquet_key": parquet_key,
    }


def _update_manifest(store: BlobStore, plan_year: str, entry: dict, current: dict) -> None:
    """Move the pointer with a conditional write; re-read and retry up to MANIFEST_ATTEMPTS times (01:5.5)."""
    for _ in range(MANIFEST_ATTEMPTS):
        document, etag = read_manifest(store, plan_year)
        if document is None:
            document = {"source": "cms-mr-puf", "plan_year": plan_year, "current": None, "history": [], "last_probe": None}
        if _current_sha(document) == current["archive"]["sha256"]:
            return  # another run installed this same version while we worked
        document["current"] = current
        document["history"] = [*document.get("history", []), entry]
        try:
            store.put_if_match(manifest_key(plan_year), canonical(document), etag)
            return
        except PreconditionFailed:
            continue
    raise ManifestConflict(f"The manifest for plan year {plan_year} kept changing; {MANIFEST_ATTEMPTS} attempts failed. Nothing was moved.")


# --- the ingest path ---------------------------------------------------------------------------------


def run_ingest(
    plan_year: str,
    *,
    store: BlobStore,
    transport: object,
    clock: Clock,
    locks: LockStore,
    run_id: str,
    sources: Mapping[str, Source] | None = None,
    limits: IngestLimits | None = None,
    local_path: str | None = None,
    rng: Callable[[], float] = random.random,
    metrics: Metrics | None = None,
    lock_ttl_s: int = LOCK_TTL_S,
) -> IngestResult:
    if not _RUN_ID.fullmatch(run_id):
        raise ValueError("A run id is 1 to 128 letters, digits, '.', '_' and '-'.")
    metrics = metrics or NullMetrics()
    table_of_sources = SOURCES if sources is None else sources
    result = IngestResult(run_id=run_id, plan_year=plan_year, started_at=format_utc(clock.now()))
    record = RunRecord(store, result)
    record.start()

    if plan_year not in table_of_sources:
        error = UnknownPlanYear(plan_year, configured_years(table_of_sources))
        result.status, result.error, result.error_class = "FAILED", str(error), "UnknownPlanYear"
        result.configured_years = error.configured
        record.finish()
        return result

    lock = locks.acquire(plan_year, run_id, lock_ttl_s, clock.now())
    if not lock.acquired:
        result.status, result.holder_run_id = "SKIPPED_LOCKED", lock.holder_run_id
        result.error = f"Plan year {plan_year} is already being processed by run {lock.holder_run_id}. Nothing was changed."
        record.finish()
        return result

    writer = EvidenceWriter(store, clock)
    try:
        try:
            _ingest(result, writer, store, transport, clock, table_of_sources, limits, local_path, rng, metrics)
        except SourceFetchFailed as exc:
            result.status, result.error, result.error_class, result.retry_after_s = "FAILED", str(exc), "SourceFetchFailed", exc.retry_after_s
        except (ArchiveRejected, WorkbookRejected, WorkbookStructureError) as exc:
            result.status, result.error, result.error_class = "FAILED", str(exc), type(exc).__name__
        except Exception as exc:  # noqa: BLE001 - whatever else goes wrong ends the run as FAILED; the lock is released below
            result.status, result.error, result.error_class = "FAILED", f"{type(exc).__name__}: {exc}", type(exc).__name__
        if result.evidence_seqs:
            try:
                result.anchor = writer.publish_anchor()
            except Exception as exc:  # noqa: BLE001 - the run's own outcome stands; the missing anchor is reported
                result.anchor_error = f"{type(exc).__name__}: {exc}"
    finally:
        locks.release(plan_year, run_id)
    record.finish()
    return result


def _ingest(result, writer, store, transport, clock, sources, limits, local_path, rng, metrics) -> None:
    plan_year = result.plan_year
    try:
        fetched = fetch_archive(plan_year, transport=transport, clock=clock, sources=sources, local_path=local_path, rng=rng)
    except SourceFetchFailed as exc:
        _record_fetch_failure(result, writer, store, clock, metrics, exc)
        raise

    sha = fetched.version["sha256"]
    manifest, _ = read_manifest(store, plan_year)
    result.version = sha
    result.parquet_key = f"{version_prefix(plan_year, sha)}puf.parquet"
    result.summary_key = f"{version_prefix(plan_year, sha)}summary.json"
    if _current_sha(manifest) == sha:
        result.status = "UNCHANGED"
        return

    contents = open_archive(fetched, clock, limits)
    sheet = parse_workbook(contents.workbook)
    table = build_table(sheet, plan_year=plan_year, source_sha256=sha)
    parquet = to_parquet(table)

    stored = put_content_addressed(store, fetched.data, lambda digest: archive_key(plan_year, digest))
    parquet = put_once(store, result.parquet_key, parquet)
    summary = _summary(plan_year, fetched, contents, sheet, table, result.parquet_key)
    put_once(store, result.summary_key, canonical(summary))

    seqs = [
        writer.append("source", stored.key, sha).get("seq"),
        writer.append("normalized", result.parquet_key, sha256_hex(parquet)).get("seq"),
    ]
    result.evidence_seqs = (*result.evidence_seqs, *seqs)

    current = {
        "archive": fetched.version,
        "workbook_sha256": contents.workbook_version["sha256"],
        "sheet_name": sheet.sheet_name,
        "matches_verified": fetched.matches_verified,
        "parquet_key": result.parquet_key,
        "evidence_seq": seqs[-1],
    }
    entry = {"sha256": sha, "fetched_at": fetched.version["fetched_at"], "evidence_seq": seqs[-1]}
    _update_manifest(store, plan_year, entry, current)
    result.status = "COMPLETED"


def _record_fetch_failure(result, writer, store, clock, metrics, exc: SourceFetchFailed) -> None:
    """01:1.5: leave the manifest alone, append one failure line, emit the metric. The line's payload is stored write-once."""
    payload = {
        "plan_year": result.plan_year,
        "run_id": result.run_id,
        "error_class": exc.error_class,
        "attempts": exc.attempts,
        "status": exc.status,
        "retry_after_s": exc.retry_after_s,
        "failed_at": format_utc(clock.now()),
    }
    data = canonical(payload)
    key = f"sources/puf/plan_year={result.plan_year}/failures/{result.run_id}.json"
    store.put_if_absent(key, data)
    line = writer.append("source-fetch-failed", key, sha256_hex(data))
    result.evidence_seqs = (*result.evidence_seqs, line["seq"])
    metrics.emit("SourceFetchFailed")


def run_probe(plan_year: str, **dependencies: object) -> dict:
    raise NotImplementedError("task 14.2")

