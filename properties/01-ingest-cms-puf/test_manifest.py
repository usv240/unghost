"""Property P1.22: manifest updates are never lost or premature (01:5.4, 01:5.5, 01:5.6). Stateful.

A model-based test runs interleaved ingests over a few distinct archives, with compare-and-swap conflicts
injected on the manifest write. The oracle is the model of which version should be current, and the objects
on disk: every pointer ever observed names a version whose parquet, summary and evidence line already exist,
and no version object is ever deleted or changed.
"""

from __future__ import annotations

import json

import pytest
from hypothesis import settings
from hypothesis import strategies as st
from hypothesis.stateful import RuleBasedStateMachine, invariant, rule
from ingest_support import (
    Env,
    FakeTransport,
    chain_lines,
    good_archive,
    manifest_bytes,
    ok_result,
    sha,
    snapshot,
    sources_for,
)
from unghost.common.storage import PreconditionFailed
from unghost.puf.coordinator import run_ingest

MANIFEST_KEY = "sources/manifest/cms-mr-puf-2026.json"
ARCHIVES = [good_archive(seed, 2 + seed) for seed in range(3)]


class ConflictingStore:
    """Before a manifest write, a competing run (a probe finishing, say) changes the manifest; the write then fails."""

    def __init__(self, inner) -> None:
        self.inner = inner
        self.conflicts_left = 0
        self.conflicts_made = 0

    def get(self, key):
        return self.inner.get(key)

    def exists(self, key):
        return self.inner.exists(key)

    def put_if_absent(self, key, data):
        return self.inner.put_if_absent(key, data)

    def list(self, prefix):
        return self.inner.list(prefix)

    def put_if_match(self, key, data, etag):
        if key == MANIFEST_KEY and self.conflicts_left > 0:
            self.conflicts_left -= 1
            self.conflicts_made += 1
            probe = {"run_id": f"competitor-{self.conflicts_made}", "completed_at": "2026-11-08T12:00:00Z", "summary_key": "x"}
            try:
                current, current_etag = self.inner.get(key)
            except KeyError:  # the first manifest does not exist yet: the competitor creates it, with no version in it
                document = {"source": "cms-mr-puf", "plan_year": "2026", "current": None, "history": [], "last_probe": probe}
                self.inner.put_if_absent(key, json.dumps(document, sort_keys=True).encode("utf-8"))
            else:
                document = json.loads(current)
                document["last_probe"] = probe
                self.inner.put_if_match(key, json.dumps(document, sort_keys=True).encode("utf-8"), current_etag)
            raise PreconditionFailed(f"{key} changed")
        return self.inner.put_if_match(key, data, etag)


class ManifestMachine(RuleBasedStateMachine):
    def __init__(self) -> None:
        super().__init__()
        self.env = Env()
        self.store = ConflictingStore(self.env.store)
        self.current: str | None = None  # sha of the archive the manifest should name
        self.completed: set[str] = set()
        self.pointers_seen: set[str] = set()
        self.version_objects: dict[str, bytes] = {}

    def teardown(self) -> None:
        self.env.close()

    def _run(self, index: int, conflicts: int):
        archive = ARCHIVES[index]
        before = manifest_bytes(self.env.store)
        self.env.clock.sleep(600)
        self.store.conflicts_left = conflicts
        result = run_ingest(
            "2026", store=self.store, transport=FakeTransport(ok_result(archive)), clock=self.env.clock, locks=self.env.locks,
            run_id=self.env.next_run_id(), sources=sources_for(archive),
        )
        self.store.conflicts_left = 0
        return archive, before, result

    @rule(index=st.integers(0, len(ARCHIVES) - 1))
    def ingest(self, index):
        archive, _, result = self._run(index, 0)
        if sha(archive) == self.current:
            assert result.status == "UNCHANGED"
        else:
            assert result.status == "COMPLETED"
            self.current = sha(archive)
            self.completed.add(self.current)

    @rule(index=st.integers(0, len(ARCHIVES) - 1), conflicts=st.integers(1, 4))
    def ingest_with_conflicts(self, index, conflicts):
        archive, before, result = self._run(index, conflicts)
        if sha(archive) == self.current:
            assert result.status == "UNCHANGED"
            return
        if conflicts <= 2:  # the third attempt succeeds
            assert result.status == "COMPLETED"
            self.current = sha(archive)
            self.completed.add(self.current)
        else:
            assert result.status == "FAILED"
            after = json.loads(manifest_bytes(self.env.store))
            previous = json.loads(before) if before else {"current": None, "history": []}
            assert after["current"] == previous["current"] and after["history"] == previous["history"]

    @invariant()
    def the_pointer_names_a_finished_version(self):
        raw = manifest_bytes(self.env.store)
        if raw is None:
            assert self.current is None
            return
        current = json.loads(raw).get("current")
        if current is None:
            assert self.current is None
            return
        self.pointers_seen.add(current["archive"]["sha256"])
        assert current["archive"]["sha256"] == self.current
        for pointer in self.pointers_seen:
            parquet = f"sources/puf/plan_year=2026/version={pointer}/puf.parquet"
            summary = f"sources/puf/plan_year=2026/version={pointer}/summary.json"
            assert self.env.store.exists(parquet) and self.env.store.exists(summary), "a pointer named a version that was not complete"
        lines = chain_lines(self.env.store)
        line = lines[current["evidence_seq"]]
        assert line["kind"] == "normalized" and line["ref"] == current["parquet_key"]
        assert current["archive"]["sha256"] in self.completed

    @invariant()
    def no_version_object_is_ever_changed_or_deleted(self):
        files = snapshot(self.env.store, include_runs=False)
        for key, content in files.items():
            if key == MANIFEST_KEY or key.startswith("evidence/anchors/") or key == "evidence/head.json":
                continue
            if key in self.version_objects:
                assert self.version_objects[key] == content, f"{key} changed"
            self.version_objects[key] = content
        for key in self.version_objects:
            assert key in files, f"{key} was deleted"

    @invariant()
    def history_only_lists_finished_versions(self):
        raw = manifest_bytes(self.env.store)
        if raw is None:
            return
        for entry in json.loads(raw).get("history", []):
            assert entry["sha256"] in self.completed


TestManifest = pytest.mark.slow(ManifestMachine.TestCase)
ManifestMachine.TestCase.settings = settings(max_examples=40, stateful_step_count=10, deadline=None)
