"""Property P1.49: the plan year lock is exclusive (01:13.1, 01:13.2). Stateful.

The lock store is driven through starts, ends, crashes (a holder that never releases) and clock advances for two
plan years. The model is the specification in the design: a lock can be taken when none exists or the existing one's
expires_at is before now; a release by anyone but the holder changes nothing.
"""

from __future__ import annotations

import json
import tempfile
from datetime import timedelta
from pathlib import Path

import pytest
from hypothesis import settings
from hypothesis import strategies as st
from hypothesis.stateful import RuleBasedStateMachine, invariant, rule
from ingest_support import (
    START,
    Env,
    FailingStore,
    FakeTransport,
    error_result,
    good_archive,
    ok_result,
    snapshot,
    sources_for,
)
from unghost.common.clock import FakeClock
from unghost.puf.config import IngestLimits
from unghost.puf.coordinator import LOCK_TTL_S, run_ingest
from unghost.puf.lock import LocalLockStore

RUNS = ["run-a", "run-b", "run-c"]
YEARS = ["2026", "2027"]


class LockMachine(RuleBasedStateMachine):
    def __init__(self) -> None:
        super().__init__()
        self.tmp = tempfile.TemporaryDirectory()
        self.locks = LocalLockStore(Path(self.tmp.name))
        self.clock = FakeClock(START)
        self.model: dict[str, tuple[str, float]] = {}  # plan year -> (run id, expires_at epoch seconds)

    def teardown(self) -> None:
        self.tmp.cleanup()

    def _now(self) -> float:
        return int(self.clock.now().timestamp())

    @rule(year=st.sampled_from(YEARS), run=st.sampled_from(RUNS), ttl=st.sampled_from([60, 3600, LOCK_TTL_S]))
    def start(self, year, run, ttl):
        held = self.model.get(year)
        free = held is None or held[1] < self._now()
        result = self.locks.acquire(year, run, ttl, self.clock.now())
        assert result.acquired == free
        if free:
            self.model[year] = (run, self._now() + ttl)
            assert result.holder_run_id == run
        else:
            assert result.holder_run_id == held[0], "a contender must be told who holds the lock"

    @rule(year=st.sampled_from(YEARS), run=st.sampled_from(RUNS))
    def end(self, year, run):
        held = self.model.get(year)
        released = self.locks.release(year, run)
        assert released == (held is not None and held[0] == run)
        if released:
            del self.model[year]

    @rule(seconds=st.sampled_from([1, 59, 60, 61, 3599, 3600, 3601, LOCK_TTL_S, LOCK_TTL_S + 1]))
    def advance(self, seconds):
        self.clock.sleep(seconds)

    @rule(year=st.sampled_from(YEARS), run=st.sampled_from(RUNS))
    def crash(self, year, run):
        """A holder that dies does nothing: its lock stays until it expires."""

    @invariant()
    def at_most_one_unexpired_holder_per_year_and_it_is_the_model_one(self):
        for year in YEARS:
            files = list(Path(self.tmp.name).glob(f"locks/*{year}*"))
            live = [f for f in files if f.suffix == ".json"]
            assert len(live) <= 1
            held = self.model.get(year)
            if held is None:
                assert live == []
            else:
                content = json.loads(live[0].read_text(encoding="utf-8"))
                assert (content["run_id"], content["expires_at"]) == held


TestLocks = LockMachine.TestCase
TestLocks.settings = settings(max_examples=40, stateful_step_count=25, deadline=None)


@pytest.mark.parametrize("seconds,free", [(59, False), (60, False), (61, True)])
def test_p1_49_a_lock_is_free_only_after_its_expiry_second_has_passed(seconds, free):
    """The design's condition is `expires_at < :now`: at the expiry second itself the lock is still held."""
    with tempfile.TemporaryDirectory() as root:
        locks, clock = LocalLockStore(Path(root)), FakeClock(START)
        assert locks.acquire("2026", "first", 60, clock.now()).acquired
        clock.sleep(seconds)
        assert locks.acquire("2026", "second", 60, clock.now()).acquired is free


# --- every way a run can end releases its lock ----------------------------------------------------------


def lock_files(env: Env) -> list[Path]:
    return sorted((env.root / "state").glob("locks/*.json"))


@pytest.mark.parametrize("scenario", ["completed", "unchanged", "download-failed", "archive-rejected", "evidence-fails", "transport-raises"])
def test_p1_49_every_end_path_releases_the_lock(scenario):
    """P1.49 | Validates: 01:13.2 | Success, no change, an expected failure and an unexpected exception all release."""
    env = Env()
    try:
        archive = good_archive(2)
        store, transport, limits = env.store, FakeTransport(ok_result(archive)), IngestLimits()
        if scenario == "unchanged":
            run_ingest("2026", store=store, transport=transport, clock=env.clock, locks=env.locks, run_id="seed", sources=sources_for(archive))
            assert lock_files(env) == []
        elif scenario == "download-failed":
            transport = FakeTransport(error_result("ConnectTimeout"))
        elif scenario == "archive-rejected":
            limits = IngestLimits(archive_max_bytes=10)
        elif scenario == "evidence-fails":
            store = FailingStore(env.store, lambda op, key: key.startswith("evidence/chain/") and op == "put_if_absent")
        elif scenario == "transport-raises":
            class Exploding:
                def fetch(self, url, *, accept="x", limits=None):
                    raise MemoryError("boom")

            transport = Exploding()
        result = run_ingest("2026", store=store, transport=transport, clock=env.clock, locks=env.locks, run_id="mine",
                            sources=sources_for(archive), limits=limits)
        assert result.status == {"completed": "COMPLETED", "unchanged": "UNCHANGED"}.get(scenario, "FAILED")
        assert lock_files(env) == []
    finally:
        env.close()


def test_p1_49_a_run_that_meets_a_live_lock_skips_and_leaves_it_alone():
    env = Env()
    try:
        archive = good_archive()
        env.locks.acquire("2026", "holder", LOCK_TTL_S, env.clock.now())
        before = lock_files(env)[0].read_bytes()
        transport = FakeTransport(ok_result(archive))
        result = run_ingest("2026", store=env.store, transport=transport, clock=env.clock, locks=env.locks, run_id="contender",
                            sources=sources_for(archive))
        assert result.status == "SKIPPED_LOCKED" and result.holder_run_id == "holder"
        assert transport.requests == [] and lock_files(env)[0].read_bytes() == before
        assert snapshot(env.store, include_runs=False) == {}
        record = json.loads(env.store.get("runs/contender.json")[0])
        assert record["status"] == "SKIPPED_LOCKED" and record["holder_run_id"] == "holder"
        # the other plan year is not blocked by it (01:13.5)
        other = run_ingest("2027", store=env.store, transport=FakeTransport(ok_result(archive)), clock=env.clock, locks=env.locks,
                           run_id="other-year", sources=sources_for(archive, "2027"))
        assert other.status == "COMPLETED"
    finally:
        env.close()


def test_p1_49_an_expired_lock_is_taken_over_and_the_run_proceeds():
    env = Env()
    try:
        archive = good_archive()
        env.locks.acquire("2026", "crashed", 60, env.clock.now())
        env.clock.sleep(61)
        result = run_ingest("2026", store=env.store, transport=FakeTransport(ok_result(archive)), clock=env.clock, locks=env.locks,
                            run_id="next", sources=sources_for(archive))
        assert result.status == "COMPLETED" and lock_files(env) == []
        assert env.clock.now() > START + timedelta(seconds=60)
    finally:
        env.close()
