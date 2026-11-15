"""Property P1.62: a published anchor catches a change to the final line (01:11.9, 01:11.5).

Oracles use hashlib, json and the raw files, not the code under test. An anchor is the file
evidence/anchors/<seq, 12 digits>.json holding {seq, line_hash, utc_date, published_at}.
"""

from __future__ import annotations

import hashlib
import json
import tempfile
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from hypothesis import given
from hypothesis import strategies as st
from unghost.common.clock import FakeClock, format_utc
from unghost.common.storage import LocalBlobStore
from unghost.evidence.chain import (
    HEAD_KEY,
    LineMalformed,
    anchor_key,
    latest_anchor,
    verify_chain,
)
from unghost.evidence.writer import EvidenceWriter

START = datetime(2026, 11, 8, 12, 0, 0, tzinfo=UTC)
ANCHOR_FIELDS = {"seq", "line_hash", "utc_date", "published_at"}
hex64 = st.text("0123456789abcdef", min_size=64, max_size=64)
refs = st.sampled_from(["raw/puf/2026/a.zip", "sources/manifest/x", "evidence/y", "normalized/2026/z.parquet"])


def oracle_hash(line: dict) -> str:
    return hashlib.sha256(json.dumps(line, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()


def slot(root: Path, seq: int) -> Path:
    return root / "evidence" / "chain" / f"{seq:012d}.json"


def anchor_files(root: Path) -> dict[str, bytes]:
    folder = root / "evidence" / "anchors"
    return {p.name: p.read_bytes() for p in sorted(folder.glob("*"))} if folder.exists() else {}


# One run: seconds to wait before it starts, then for each append the seconds to wait after it, then seconds before publishing.
run_strategy = st.tuples(
    st.one_of(st.integers(0, 3 * 3600), st.just(86400)),
    st.lists(st.tuples(st.sampled_from(["source", "normalized", "handoff"]), refs, hex64, st.integers(0, 4000)), max_size=3),
    st.integers(0, 4000),
)
start_times = st.integers(21 * 3600, 24 * 3600 - 1).map(lambda s: datetime(2026, 11, 8, tzinfo=UTC) + timedelta(seconds=s))


class World:
    def __init__(self, start: datetime) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.store = LocalBlobStore(self.tmp.name)
        self.clock = FakeClock(start)
        self.writer = EvidenceWriter(self.store, self.clock)

    def close(self) -> None:
        self.tmp.cleanup()

    def do_run(self, wait: int, appends: list, tail: int):
        self.clock.sleep(wait)
        lines = []
        for kind, ref, payload, pause in appends:
            lines.append(self.writer.append(kind, ref, payload))
            self.clock.sleep(pause)
        self.clock.sleep(tail)
        before = anchor_files(self.root)
        published = self.writer.publish_anchor()
        return lines, before, published, format_utc(self.clock.now())


def assert_every_line_is_covered(world: World, newest: dict) -> None:
    """Every line, whatever its UTC date, is covered by the newest anchor: with the head hint gone, changing line k
    is reported at k + 1 (the next line's link) when k is before the anchored tip, and at k itself when k is the tip."""
    head = world.root / HEAD_KEY
    hint = head.read_bytes() if head.exists() else None
    head.unlink(missing_ok=True)
    try:
        for k in range(newest["seq"] + 1):
            path = slot(world.root, k)
            original = path.read_bytes()
            line = json.loads(original)
            line["ref"] = line["ref"] + "x"
            path.write_bytes(json.dumps(line, sort_keys=True, separators=(",", ":")).encode("utf-8"))
            try:
                report = verify_chain(world.store, (newest["seq"], newest["line_hash"]))
                assert report["intact"] is False, f"a change to line {k} ({line['ts'][:10]}) was not seen"
                assert report["first_broken_seq"] == (k + 1 if k < newest["seq"] else k)
            finally:
                path.write_bytes(original)
        assert verify_chain(world.store, (newest["seq"], newest["line_hash"]))["intact"] is True
    finally:
        if hint is not None:
            head.write_bytes(hint)


def test_p1_62_a_run_that_appends_across_midnight_anchors_its_tip_and_the_links_cover_the_day_before():
    """P1.62 | Validates: 01:11.9, 01:11.5 | The anchor carries the tip's date; the line from before midnight has no anchor of its own."""
    world = World(datetime(2026, 11, 8, 23, 59, 30, tzinfo=UTC))
    try:
        world.writer.append("source", "raw/puf/2026/a.zip", "a" * 64)
        world.clock.sleep(60)
        world.writer.append("normalized", "normalized/2026/z.parquet", "b" * 64)
        anchor = world.writer.publish_anchor()
        assert (anchor["seq"], anchor["utc_date"]) == (1, "2026-11-09")
        assert [json.loads(v)["utc_date"] for v in anchor_files(world.root).values()] == ["2026-11-09"]
        assert_every_line_is_covered(world, anchor)
    finally:
        world.close()


@pytest.mark.slow
@given(start=start_times, runs=st.lists(run_strategy, min_size=1, max_size=5))
def test_p1_62_a_run_that_appended_publishes_exactly_one_correct_anchor_and_never_changes_one(start, runs):
    """P1.62 | Validates: 01:11.9, 01:11.5 | Each anchor names the tip at publish time and is never rewritten; the links cover every earlier line, on any date."""
    world = World(start)
    try:
        seen: dict[str, bytes] = {}
        for wait, appends, tail in runs:
            lines, before, published, now = world.do_run(wait, appends, tail)
            after = anchor_files(world.root)
            if not lines:
                assert published is None and after == before, "a run that appended nothing must publish nothing"
            else:
                last = json.loads(slot(world.root, lines[-1]["seq"]).read_bytes())
                expected = {"seq": last["seq"], "line_hash": oracle_hash(last), "utc_date": last["ts"][:10], "published_at": now}
                assert published == expected and set(published) == ANCHOR_FIELDS
                assert sorted(set(after) - set(before)) == [f"{last['seq']:012d}.json"]
                assert json.loads(after[f"{last['seq']:012d}.json"]) == expected
                assert latest_anchor(world.store) == expected, "the newest anchor names the tip at publish time"
            for name, content in seen.items():
                assert after[name] == content, "a published anchor changed"
            seen = after

        newest = latest_anchor(world.store)
        if seen:
            assert newest is not None and f"{newest['seq']:012d}.json" == max(seen)
            assert newest["seq"] == len(list((world.root / "evidence" / "chain").glob("*.json"))) - 1
            assert_every_line_is_covered(world, newest)  # no date is skipped: every line, before or after midnight
        else:
            assert newest is None
    finally:
        world.close()


def test_p1_62_publishing_twice_without_a_new_line_writes_nothing():
    world = World(START)
    try:
        world.writer.append("source", "raw/puf/2026/a.zip", "a" * 64)
        first = world.writer.publish_anchor()
        files = anchor_files(world.root)
        assert first is not None and world.writer.publish_anchor() is None
        assert anchor_files(world.root) == files
        world.writer.append("normalized", "normalized/2026/z.parquet", "b" * 64)
        second = world.writer.publish_anchor()
        assert second is not None and second["seq"] == 1 and len(anchor_files(world.root)) == 2
    finally:
        world.close()


def test_p1_62_an_empty_chain_publishes_nothing():
    world = World(START)
    try:
        assert world.writer.publish_anchor() is None and anchor_files(world.root) == {}
        assert latest_anchor(world.store) is None
    finally:
        world.close()


# --- a change to the final line -------------------------------------------------------------------

FIELD_CHANGES = {
    "ts": lambda v: "2031-01-01T00:00:00Z" if v != "2031-01-01T00:00:00Z" else "2031-01-01T00:00:01Z",
    "kind": lambda v: "findings" if v != "findings" else "source",
    "ref": lambda v: v + "x",
    "payload_hash": lambda v: ("0" if v[0] != "0" else "1") + v[1:],
}


@pytest.mark.slow
@given(
    start=start_times,
    items=st.lists(st.tuples(st.sampled_from(["source", "normalized"]), refs, hex64), min_size=1, max_size=5),
    field=st.sampled_from(sorted(FIELD_CHANGES)),
    hint=st.sampled_from(["missing", "stale", "current"]),
)
def test_p1_62_a_change_to_the_final_line_is_caught_by_the_anchor_without_a_usable_head_hint(start, items, field, hint):
    """P1.62 | Validates: 01:11.9, 01:11.5 | With the hint missing or stale, verify against the newest anchor names the final line."""
    world = World(start)
    try:
        for kind, ref, payload in items:
            world.writer.append(kind, ref, payload)
            world.clock.sleep(1)
        anchor = world.writer.publish_anchor()
        last_seq = len(items) - 1
        path = slot(world.root, last_seq)
        line = json.loads(path.read_bytes())
        line[field] = FIELD_CHANGES[field](line[field])
        path.write_bytes(json.dumps(line, sort_keys=True, separators=(",", ":")).encode("utf-8"))
        head = world.root / HEAD_KEY
        if hint == "missing":
            head.unlink()
        elif hint == "stale":
            # a hint that names the same last line but with the line's old hash is what a rewrite of the line with a
            # refreshed hint would not produce; use a hint for the previous line, or none when there is no previous line
            if last_seq == 0:
                head.unlink()
            else:
                previous = json.loads(slot(world.root, last_seq - 1).read_bytes())
                head.write_bytes(json.dumps({"seq": last_seq - 1, "line_hash": oracle_hash(previous)}, sort_keys=True, separators=(",", ":")).encode())
        else:
            head.write_bytes(json.dumps({"seq": last_seq, "line_hash": oracle_hash(line)}, sort_keys=True, separators=(",", ":")).encode())  # attacker refreshed the hint
        newest = latest_anchor(world.store)
        assert newest == anchor
        report = verify_chain(world.store, (newest["seq"], newest["line_hash"]))
        assert report["intact"] is False and report["first_broken_seq"] == last_seq
    finally:
        world.close()


def test_p1_62_without_a_hint_or_an_anchor_the_change_is_invisible_which_is_why_the_anchor_exists():
    world = World(START)
    try:
        world.writer.append("source", "raw/puf/2026/a.zip", "a" * 64)
        path = slot(world.root, 0)
        line = json.loads(path.read_bytes())
        line["ref"] = "raw/puf/2026/changed.zip"
        path.write_bytes(json.dumps(line, sort_keys=True, separators=(",", ":")).encode("utf-8"))
        (world.root / HEAD_KEY).unlink()
        assert verify_chain(world.store)["intact"] is True
    finally:
        world.close()


@pytest.mark.slow
@given(start=start_times, count=st.integers(2, 6), data=st.data())
def test_p1_62_an_older_anchor_with_a_correct_hash_leaves_the_chain_intact(start, count, data):
    world = World(start)
    try:
        anchors = []
        for i in range(count):
            world.writer.append("source", f"raw/puf/2026/{i}.zip", f"{i:064x}")
            world.clock.sleep(5)
            if data.draw(st.booleans()) or i == 0:
                anchors.append(world.writer.publish_anchor())
        old = data.draw(st.sampled_from(anchors))
        report = verify_chain(world.store, (old["seq"], old["line_hash"]))
        assert report == {"intact": True, "length": count, "first_broken_seq": None, "reason": None}
    finally:
        world.close()


@given(start=start_times, count=st.integers(2, 6), removed=st.integers(1, 5))
def test_p1_62_an_anchor_beyond_the_chain_reports_the_removed_tail(start, count, removed):
    removed = min(removed, count - 1)  # keep at least line 0
    world = World(start)
    try:
        for i in range(count):
            world.writer.append("source", f"raw/puf/2026/{i}.zip", f"{i:064x}")
            world.clock.sleep(5)
        anchor = world.writer.publish_anchor()
        for seq in range(count - removed, count):
            slot(world.root, seq).unlink()
        (world.root / HEAD_KEY).unlink()
        report = verify_chain(world.store, (anchor["seq"], anchor["line_hash"]))
        assert report["intact"] is False and report["first_broken_seq"] == count - removed
    finally:
        world.close()


def test_p1_62_latest_anchor_is_the_highest_seq_and_a_malformed_newest_one_is_refused():
    world = World(START)
    try:
        for i in range(3):
            world.writer.append("source", f"raw/puf/2026/{i}.zip", f"{i:064x}")
            if i != 1:
                world.writer.publish_anchor()
        assert latest_anchor(world.store)["seq"] == 2
        assert anchor_key(2) == "evidence/anchors/000000000002.json"
        (world.root / "evidence" / "anchors" / "000000000002.json").write_bytes(b'{"seq":2}')
        with pytest.raises(LineMalformed):
            latest_anchor(world.store)
    finally:
        world.close()


def test_p1_62_the_anchor_prefix_holds_nothing_but_anchors_and_no_line_content():
    """The prefix is public (task 17.1): no ref or other chain content may leak into it."""
    world = World(START)
    try:
        world.writer.append("source", "raw/puf/2026/secret-looking-ref.zip", "a" * 64)
        world.writer.publish_anchor()
        for content in anchor_files(world.root).values():
            assert set(json.loads(content)) == ANCHOR_FIELDS and b"secret-looking-ref" not in content
    finally:
        world.close()
