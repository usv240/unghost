"""Properties P1.2, P1.3, P1.4, P1.6 and P1.61 (and the example test for 01:1.9): fetching and the ingest path.

Everything runs through Run_Coordinator.run_ingest with a scripted transport and a local store. The expected
outcomes come from the requirements and from what was put in, not from the code under test.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from hypothesis import given, settings
from hypothesis import strategies as st
from ingest_support import (
    ENTRY,
    Env,
    FailingStore,
    FakeTransport,
    archive_bytes,
    chain_lines,
    error_result,
    good_archive,
    manifest_bytes,
    ok_result,
    rows_for,
    sha,
    snapshot,
    sources_for,
    status_result,
    workbook_bytes,
)
from unghost.puf.config import SOURCES, IngestLimits
from unghost.puf.coordinator import run_ingest

ROOT = Path(__file__).resolve().parents[2]
seeds = st.integers(0, 6)


class Metrics:
    def __init__(self) -> None:
        self.emitted: list[str] = []

    def emit(self, name: str, value: float = 1.0) -> None:
        self.emitted.append(name)


def ingest(env: Env, archive: bytes, *, store=None, sources=None, plan_year="2026", transport=None, **kwargs):
    transport = transport or FakeTransport(ok_result(archive))
    return run_ingest(
        plan_year,
        store=store or env.store,
        transport=transport,
        clock=env.clock,
        locks=env.locks,
        run_id=env.next_run_id(),
        sources=sources or sources_for(archive, plan_year),
        **kwargs,
    )


# --- 01:1.9 -------------------------------------------------------------------------------------


def test_the_config_has_2026_and_2027_with_the_urls_and_hashes_recorded_at_verification():
    """01:1.9 | The rows of docs/sources/mr-puf-verified.md and the config agree."""
    text = (ROOT / "docs" / "sources" / "mr-puf-verified.md").read_text(encoding="utf-8")
    recorded = {}
    for match in re.finditer(r"^\| (\d{4}) \| (https://\S+) \|[^|]*\|[^|]*\| ([0-9a-f]{64}) \|", text, re.MULTILINE):
        recorded[match.group(1)] = (match.group(2), match.group(3))
    assert {"2026", "2027"} <= set(recorded)
    for year in ("2026", "2027"):
        assert (SOURCES[year].url, SOURCES[year].verified_sha256) == recorded[year]


# --- P1.2 ---------------------------------------------------------------------------------------


@given(
    asked=st.one_of(st.sampled_from(["2025", "2028", "", "2026 ", "abc", "../2026", "20266"]), st.text(max_size=8)),
    configured=st.sets(st.sampled_from(["2026", "2027", "2030"]), min_size=1),
    local=st.booleans(),
)
@settings(max_examples=40)
def test_p1_2_an_unconfigured_plan_year_makes_no_request_and_lists_the_configured_years(asked, configured, local):
    """P1.2 | Validates: 01:1.3 | No request, no read of the local file, and an error that lists exactly the configured years."""
    if asked in configured:
        return
    env = Env()
    try:
        archive = good_archive()
        sources = {}
        for year in sorted(configured):
            sources.update(sources_for(archive, year))
        transport = FakeTransport(ok_result(archive))
        missing_file = str(env.root / "does-not-exist.zip")  # reading it would raise, which would show up as a different error
        result = ingest(env, archive, transport=transport, sources=sources, plan_year=asked, local_path=missing_file if local else None)
        assert result.status == "FAILED"
        assert transport.requests == []
        assert result.configured_years == tuple(sorted(configured))
        assert all(year in result.error for year in configured)
        assert snapshot(env.store, include_runs=False) == {}
    finally:
        env.close()


# --- P1.3 ---------------------------------------------------------------------------------------


@given(seed=seeds, count=st.integers(1, 5))
@settings(max_examples=20)
def test_p1_3_unchanged_input_is_a_no_op(seed, count):
    """P1.3 | Validates: 01:1.4 | The second ingest of the same archive writes only its run record and leaves the manifest as it was."""
    env = Env()
    try:
        archive = good_archive(seed, count)
        first = ingest(env, archive)
        assert first.status == "COMPLETED"
        before = snapshot(env.store, include_runs=False)
        manifest_before = manifest_bytes(env.store)
        env.clock.sleep(3600)
        second = ingest(env, archive)
        assert second.status == "UNCHANGED"
        assert snapshot(env.store, include_runs=False) == before
        assert manifest_bytes(env.store) == manifest_before
        assert second.evidence_seqs == () and second.anchor is None
        runs = [key for key in env.store.list("runs/")]
        assert len(runs) == 2
    finally:
        env.close()


# --- P1.4 ---------------------------------------------------------------------------------------

FAILURES = ["download-transient", "download-not-found", "download-too-large", "archive-two-workbooks", "archive-no-workbook",
            "archive-too-big", "workbook-too-many-rows", "headers", "parquet", "summary", "evidence"]


def build_failure(kind: str, env: Env):
    """(archive bytes, transport, store, limits) for a run that must fail in the named way."""
    good = good_archive(9, 4)
    limits = IngestLimits()
    store = env.store
    transport = None
    archive = good
    if kind == "download-transient":
        transport = FakeTransport(error_result("ConnectTimeout"))
    elif kind == "download-not-found":
        transport = FakeTransport(status_result(404))
    elif kind == "download-too-large":
        transport = FakeTransport(error_result("ResponseTooLarge"))
    elif kind == "archive-two-workbooks":
        archive = archive_bytes(b"", {"a.xlsx": workbook_bytes(rows_for(1)), "b.xlsx": workbook_bytes(rows_for(2))})
    elif kind == "archive-no-workbook":
        archive = archive_bytes(b"", {"notes.txt": b"nothing here"})
    elif kind == "archive-too-big":
        limits = IngestLimits(archive_max_bytes=len(good) - 1)
    elif kind == "workbook-too-many-rows":
        limits = IngestLimits(max_rows=2)
    elif kind == "headers":
        archive = archive_bytes(workbook_bytes(rows_for(3), header=["State", "Issuer ID", "Index URL", "Tech POC Email"]))
    elif kind == "parquet":
        store = FailingStore(env.store, lambda op, key: key.endswith("puf.parquet") and op == "put_if_absent")
    elif kind == "summary":
        store = FailingStore(env.store, lambda op, key: key.endswith("summary.json") and op == "put_if_absent")
    elif kind == "evidence":
        store = FailingStore(env.store, lambda op, key: key.startswith("evidence/chain/") and op == "put_if_absent")
    else:
        raise AssertionError(kind)
    return archive, transport, store, limits


@given(kind=st.sampled_from(FAILURES), prior=st.booleans())
@settings(max_examples=40)
def test_p1_4_failures_never_move_the_manifest(kind, prior):
    """P1.4 | Validates: 01:1.5, 01:1.7, 01:1.8, 01:2.4, 01:5.4 | After any single failure the manifest is byte-identical to before."""
    env = Env()
    try:
        if prior:
            assert ingest(env, good_archive(1, 2)).status == "COMPLETED"
        manifest_before = manifest_bytes(env.store)
        lines_before = len(chain_lines(env.store))
        archive, transport, store, limits = build_failure(kind, env)
        metrics = Metrics()
        env.clock.sleep(3600)
        result = ingest(env, archive, store=store, transport=transport, limits=limits, metrics=metrics,
                        sources=sources_for(archive))
        assert result.status == "FAILED", result
        assert manifest_bytes(env.store) == manifest_before
        new_lines = chain_lines(env.store)[lines_before:]
        failure_lines = [line for line in new_lines if line["kind"] == "source-fetch-failed"]
        if kind.startswith("download"):
            assert len(failure_lines) == 1 and len(new_lines) == 1, "a failed download appends exactly one failure line"
            assert metrics.emitted == ["SourceFetchFailed"]
            assert result.anchor is not None and result.anchor["seq"] == new_lines[0]["seq"]
        else:
            assert failure_lines == [] and "SourceFetchFailed" not in metrics.emitted
        # the lock was released and the run record says what happened
        assert env.locks.acquire("2026", "probe-after", 60, env.clock.now()).acquired
        record = json.loads(env.store.get(f"runs/{result.run_id}.json")[0])
        assert record["status"] == "FAILED" and record["plan_year"] == "2026" and record["error"]
    finally:
        env.close()


def test_p1_4_a_failed_download_is_retried_only_while_it_is_transient():
    env = Env()
    try:
        archive = good_archive()
        flaky = FakeTransport(status_result(503), error_result("ReadTimeout"), ok_result(archive))
        assert ingest(env, archive, transport=flaky).status == "COMPLETED" and len(flaky.requests) == 3
        env2 = Env()
        try:
            hopeless = FakeTransport(status_result(503))
            assert ingest(env2, archive, transport=hopeless).status == "FAILED" and len(hopeless.requests) == 3
            missing = FakeTransport(status_result(404))
            assert ingest(env2, archive, transport=missing).status == "FAILED" and len(missing.requests) == 1
            slow = FakeTransport(status_result(429, {"retry-after": "600"}))
            result = ingest(env2, archive, transport=slow)
            assert result.status == "FAILED" and len(slow.requests) == 1 and result.retry_after_s == 600
        finally:
            env2.close()
    finally:
        env.close()


# --- P1.6 ---------------------------------------------------------------------------------------


@given(seed=seeds, count=st.integers(1, 5))
@settings(max_examples=15)
def test_p1_6_a_local_file_and_a_url_give_the_same_parquet(seed, count):
    """P1.6 | Validates: 01:1.6, 01:12.2 | Byte-identical parquet; source versions differ only in url and fetched_at."""
    archive = good_archive(seed, count)
    by_url, by_file = Env(), Env()
    try:
        a = ingest(by_url, archive)
        path = by_file.root / "input" / "machine-readable-url-puf.zip"
        path.parent.mkdir()
        path.write_bytes(archive)
        by_file.clock.sleep(900)
        transport = FakeTransport(ok_result(b"must not be used"))
        b = ingest(by_file, archive, transport=transport, local_path=str(path))
        assert a.status == b.status == "COMPLETED" and transport.requests == []
        assert by_url.store.get(a.parquet_key)[0] == by_file.store.get(b.parquet_key)[0]
        assert a.parquet_key == b.parquet_key
        first = json.loads(by_url.store.get(a.summary_key)[0])
        second = json.loads(by_file.store.get(b.summary_key)[0])
        assert second["source"]["archive"]["url"] == "file:machine-readable-url-puf.zip"
        assert first["source"]["archive"]["url"].startswith("https://")
        for doc in (first, second):
            for version in doc["source"].values():
                version.pop("url"), version.pop("fetched_at")
        assert first == second
    finally:
        by_url.close()
        by_file.close()


# --- P1.61 --------------------------------------------------------------------------------------


@given(seed=seeds, verified=st.one_of(st.none(), st.text("0123456789abcdef", min_size=64, max_size=64)))
@settings(max_examples=20)
def test_p1_61_changed_since_verified_is_a_flag_not_a_gate(seed, verified):
    """P1.61 | Validates: 01:1.10 | The flag appears iff the hashes differ; the table is the same either way."""
    archive = good_archive(seed)
    actual = sha(archive)
    matching, other = Env(), Env()
    try:
        reference = ingest(matching, archive, sources=sources_for(archive, verified=actual))
        result = ingest(other, archive, sources=sources_for(archive, verified=verified or actual))
        assert reference.status == result.status == "COMPLETED"
        differs = (verified or actual) != actual
        summary = json.loads(other.store.get(result.summary_key)[0])
        manifest = json.loads(manifest_bytes(other.store))
        assert manifest["current"]["matches_verified"] is (not differs)
        assert ("CHANGED_SINCE_VERIFIED" in summary["flags"]) == differs
        if differs:
            assert summary["verified_sha256"] == verified and summary["sha256"] == actual
        assert other.store.get(result.parquet_key)[0] == matching.store.get(reference.parquet_key)[0]
        assert json.loads(manifest_bytes(matching.store))["current"]["matches_verified"] is True
    finally:
        matching.close()
        other.close()


def test_the_summary_describes_what_was_read():
    env = Env()
    try:
        extra = archive_bytes(b"", {ENTRY: workbook_bytes(rows_for(2, 3) + [["ZZ", 1, "", ""]]), "readme.txt": b"hello"})
        result = ingest(env, extra)
        summary = json.loads(env.store.get(result.summary_key)[0])
        assert (summary["rows"], summary["valid_rows"], summary["invalid_rows"]) == (4, 3, 1)
        assert summary["extra_entries"] == ["readme.txt"] and summary["plan_year"] == "2026"
        assert summary["source"]["archive"]["sha256"] == sha(extra) and summary["source"]["workbook"]["bytes"] > 0
        assert result.evidence_seqs == (0, 1)
        kinds = [(line["kind"], line["ref"]) for line in chain_lines(env.store)]
        assert kinds == [("source", f"raw/puf/2026/{sha(extra)}.zip"), ("normalized", result.parquet_key)]
    finally:
        env.close()
