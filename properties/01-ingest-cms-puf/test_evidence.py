"""Properties P1.43 and P1.45 (and the writer-level part of P1.47) for the evidence chain.

The oracles are computed here with hashlib and json, not with the code under test.

Chain rules the oracle relies on (design: Evidence append, verify):
- line i is stored at evidence/chain/<i as 12 digits>.json and holds seq == i;
- line 0 has prev_hash 64 zeros, line i > 0 has prev_hash == sha256(canonical(line i-1));
- evidence/head.json is a hint {seq, line_hash} written after each append;
- verify() reports the smallest sequence number at which any check fails.

Tamper oracle for a chain of n lines, tampered at index k (derivation in each test):
  mutate seq or prev_hash of line k           -> k
  mutate ts, kind, ref or payload_hash of k   -> k + 1 (the next line's prev_hash no longer matches),
                                                 or k when k is the last line (the head hint catches it)
  delete line k                               -> k
  swap lines i < j                            -> i
  insert a forged line at k (later lines shift up one slot) -> k + 1, or k when k is the last line
"""

from __future__ import annotations

import hashlib
import json
import re
import string
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import pytest
from hypothesis import example, given, settings
from hypothesis import strategies as st

from unghost.common.clock import FakeClock
from unghost.common.storage import LocalBlobStore, PreconditionFailed
from unghost.evidence.chain import (
    EvidenceChainBroken,
    GENESIS,
    HEAD_KEY,
    LineMalformed,
    parse_line,
    slot_key,
    validate_fields,
    verify_chain,
)
from unghost.evidence.writer import MAX_CONFLICTS, EvidenceAppendFailed, EvidenceWriter

START = datetime(2026, 11, 8, 12, 0, 0, tzinfo=timezone.utc)
TS = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ")
hex64 = st.text("0123456789abcdef", min_size=64, max_size=64)
kinds = st.sampled_from(["source", "normalized", "findings", "handoff", "source-fetch-failed", "scores", "letter-bundle"])
ref_chars = string.ascii_lowercase + string.digits + "._=-"
refs = st.builds(
    lambda parts: "/".join(parts),
    st.lists(st.text(ref_chars, min_size=1, max_size=12).filter(lambda s: s not in (".", "..")), min_size=1, max_size=4),
)
entries = st.tuples(kinds, refs, hex64)
timestamps = st.datetimes(min_value=datetime(2026, 1, 1), max_value=datetime(2030, 1, 1)).map(
    lambda d: d.strftime("%Y-%m-%dT%H:%M:%SZ")
)


def oracle_hash(line: dict) -> str:
    """sha256 of the canonical form. These lines hold only ASCII strings and small ints, for which
    compact JSON with sorted keys is the RFC 8785 form."""
    return hashlib.sha256(json.dumps(line, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()


def slot_path(root: Path, seq: int) -> Path:
    return root / "evidence" / "chain" / f"{seq:012d}.json"


def write_raw(root: Path, seq: int, line: dict) -> None:
    """What an attacker with file access can do: overwrite a slot."""
    slot_path(root, seq).write_bytes(json.dumps(line, sort_keys=True, separators=(",", ":")).encode("utf-8"))


def read_raw(root: Path, seq: int) -> dict:
    return json.loads(slot_path(root, seq).read_bytes())


class Chain:
    def __init__(self, items):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.store = LocalBlobStore(self.tmp.name)
        self.clock = FakeClock(START)
        self.writer = EvidenceWriter(self.store, self.clock)
        self.lines = []
        for kind, ref, payload in items:
            self.lines.append(self.writer.append(kind, ref, payload))
            self.clock.sleep(1)
        self.n = len(self.lines)

    def close(self):
        self.tmp.cleanup()

    def report(self, anchor=None):
        return self.writer.verify(anchor)


# --- P1.43: intact chains --------------------------------------------------------------------


@pytest.mark.slow
@given(st.lists(entries, max_size=12))
def test_p1_43_sequential_appends_form_an_intact_chain(items):
    """P1.43 | Validates: 01:11.1, 01:11.2, 01:11.5 | Appends are linked by prev_hash and verify() reports intact with the right length."""
    chain = Chain(items)
    try:
        previous_hash = GENESIS
        for i, (line, (kind, ref, payload)) in enumerate(zip(chain.lines, items)):
            assert line == {"seq": i, "ts": line["ts"], "kind": kind, "ref": ref, "payload_hash": payload, "prev_hash": previous_hash}
            assert TS.fullmatch(line["ts"])
            stored = read_raw(chain.root, i)
            assert stored == line
            previous_hash = oracle_hash(stored)
        files = sorted(p.name for p in (chain.root / "evidence" / "chain").glob("*")) if chain.n else []
        assert files == [f"{i:012d}.json" for i in range(chain.n)]
        assert chain.report() == {"intact": True, "length": chain.n, "first_broken_seq": None, "reason": None}
        if chain.n:
            head = json.loads((chain.root / HEAD_KEY).read_bytes())
            assert head == {"seq": chain.n - 1, "line_hash": previous_hash}
    finally:
        chain.close()


def test_p1_43_stored_bytes_are_the_canonical_form():
    chain = Chain([("source", "raw/puf/2026/x.zip", "a" * 64)])
    try:
        raw = slot_path(chain.root, 0).read_bytes()
        assert raw == json.dumps(chain.lines[0], sort_keys=True, separators=(",", ":")).encode("utf-8")
    finally:
        chain.close()


def test_p1_43_an_empty_chain_is_intact():
    chain = Chain([])
    try:
        assert chain.report() == {"intact": True, "length": 0, "first_broken_seq": None, "reason": None}
    finally:
        chain.close()


# --- P1.43: tampering ----------------------------------------------------------------------------

TAMPER_FIELDS = ["seq", "prev_hash", "ts", "kind", "ref", "payload_hash"]


@st.composite
def tampering(draw):
    n = draw(st.integers(1, 8))
    items = draw(st.lists(entries, min_size=n, max_size=n))
    kind = draw(st.sampled_from(["mutate", "delete", "swap", "insert"]) if n >= 2 else st.sampled_from(["mutate", "delete", "insert"]))
    if kind == "mutate":
        k = draw(st.integers(0, n - 1))
        field = draw(st.sampled_from(TAMPER_FIELDS))
        return items, ("mutate", k, field, draw(hex64), draw(kinds), draw(refs), draw(timestamps), draw(st.integers(0, 10**6)))
    if kind == "delete":
        return items, ("delete", draw(st.integers(0, n - 1)))
    if kind == "swap":
        i = draw(st.integers(0, n - 2))
        j = draw(st.integers(i + 1, n - 1))
        return items, ("swap", i, j)
    return items, ("insert", draw(st.integers(0, n - 1)), draw(entries))


def different(old, candidate, fallback):
    return candidate if candidate != old else fallback


@pytest.mark.slow
@given(tampering())
@example(  # Found by Hypothesis on Nov 8, 2026: the oracle forgot that a forged line can equal the genuine one.
    ([("source", "0", "0" * 64)], ("insert", 0, ("source", "0", "0" * 64)))
)
def test_p1_43_single_tampering_is_detected_at_the_earliest_affected_seq(case):
    """P1.43 | Validates: 01:11.5, 01:11.2 | Any one change, deletion, swap or insertion is reported at the oracle's sequence number."""
    items, tamper = case
    chain = Chain(items)
    n, root = chain.n, chain.root
    try:
        action = tamper[0]
        if action == "mutate":
            _, k, field, new_hex, new_kind, new_ref, new_ts, new_int = tamper
            line = read_raw(root, k)
            replacement = {
                "seq": different(line["seq"], new_int, new_int + 1),
                "prev_hash": different(line["prev_hash"], new_hex, "f" * 64 if new_hex != "f" * 64 else "e" * 64),
                "payload_hash": different(line["payload_hash"], new_hex, "f" * 64 if new_hex != "f" * 64 else "e" * 64),
                "kind": different(line["kind"], new_kind, "other-kind"),
                "ref": different(line["ref"], new_ref, line["ref"] + "x"),
                "ts": different(line["ts"], new_ts, "2031-01-01T00:00:00Z"),
            }[field]
            line[field] = replacement
            write_raw(root, k, line)
            expected = k if field in ("seq", "prev_hash") else (k + 1 if k < n - 1 else k)
        elif action == "delete":
            k = tamper[1]
            slot_path(root, k).unlink()
            expected = k
        elif action == "swap":
            _, i, j = tamper
            a, b = read_raw(root, i), read_raw(root, j)
            write_raw(root, i, b)
            write_raw(root, j, a)
            expected = i
        else:
            _, k, (kind, ref, payload) = tamper
            for slot in range(n - 1, k - 1, -1):  # shift slots k..n-1 up by one, seq fields untouched
                slot_path(root, slot).rename(slot_path(root, slot + 1))
            before = read_raw(root, k - 1) if k > 0 else None
            forged = {"seq": k, "ts": "2026-11-08T12:00:00Z", "kind": kind, "ref": ref, "payload_hash": payload,
                      "prev_hash": oracle_hash(before) if before else GENESIS}
            write_raw(root, k, forged)
            # A forged line identical to the genuine line k leaves slot k unchanged; only the shifted copy shows.
            expected = k + 1 if (k < n - 1 or forged == chain.lines[k]) else k
        report = chain.report()
        assert report["intact"] is False
        assert report["first_broken_seq"] == expected, (tamper[0], tamper[1:3], report)
        assert report["reason"]
    finally:
        chain.close()


# --- P1.43: the last line needs a witness -------------------------------------------------------


def test_p1_43_changing_the_last_line_is_invisible_to_the_chain_alone_but_not_to_a_witness():
    """The chain cannot show a change to its final line without a later line, the head hint or an external anchor."""
    chain = Chain([("source", "raw/puf/2026/a.zip", "1" * 64), ("normalized", "sources/p/puf.parquet", "2" * 64),
                   ("findings", "sources/p/findings.parquet", "3" * 64)])
    try:
        genuine_hash = oracle_hash(read_raw(chain.root, 2))
        last = read_raw(chain.root, 2)
        last["payload_hash"] = "9" * 64
        write_raw(chain.root, 2, last)

        assert chain.report()["first_broken_seq"] == 2  # the head hint is a witness
        (chain.root / HEAD_KEY).unlink()
        assert chain.report()["intact"] is True  # no hint, no anchor: undetectable by design
        assert chain.report(anchor=(2, genuine_hash))["first_broken_seq"] == 2  # the published head is the witness
        assert chain.report(anchor=(1, oracle_hash(read_raw(chain.root, 1))))["intact"] is True
        assert chain.report(anchor=(7, "a" * 64))["first_broken_seq"] == 3  # anchor beyond the chain: lines removed
    finally:
        chain.close()


@pytest.mark.slow
@given(st.lists(entries, min_size=2, max_size=8), st.data())
def test_p1_43_stale_hints_do_not_change_the_verdict(items, data):
    """P1.43 | Validates: 01:11.5 | A hint that is behind but correct for its line, or a missing hint, leaves the chain intact."""
    chain = Chain(items)
    try:
        stale = data.draw(st.integers(0, chain.n - 2))
        (chain.root / HEAD_KEY).write_bytes(json.dumps({"seq": stale, "line_hash": oracle_hash(read_raw(chain.root, stale))}).encode())
        assert chain.report()["intact"] is True
        (chain.root / HEAD_KEY).unlink()
        assert chain.report() == {"intact": True, "length": chain.n, "first_broken_seq": None, "reason": None}
        (chain.root / HEAD_KEY).write_bytes(b"not json")
        assert chain.report()["intact"] is True
    finally:
        chain.close()


@pytest.mark.slow
@given(st.lists(entries, min_size=1, max_size=6), st.data())
def test_p1_43_a_hint_that_disagrees_with_its_line_is_reported(items, data):
    chain = Chain(items)
    try:
        seq = data.draw(st.integers(0, chain.n - 1))
        wrong = data.draw(hex64.filter(lambda h: h != oracle_hash(read_raw(chain.root, seq))))
        (chain.root / HEAD_KEY).write_bytes(json.dumps({"seq": seq, "line_hash": wrong}).encode())
        report = chain.report()
        assert report["intact"] is False and report["first_broken_seq"] == seq
    finally:
        chain.close()


MALFORMED = {
    "not json": b"{{{",
    "not an object": b"[1,2]",
    "missing field": json.dumps({"seq": 1, "ts": "2026-11-08T12:00:00Z", "kind": "source", "ref": "a", "payload_hash": "1" * 64}).encode(),
    "extra field": json.dumps({"seq": 1, "ts": "2026-11-08T12:00:00Z", "kind": "source", "ref": "a", "payload_hash": "1" * 64, "prev_hash": "0" * 64, "note": "x"}).encode(),
    "bool seq": json.dumps({"seq": True, "ts": "2026-11-08T12:00:00Z", "kind": "source", "ref": "a", "payload_hash": "1" * 64, "prev_hash": "0" * 64}).encode(),
    "bad hash": json.dumps({"seq": 1, "ts": "2026-11-08T12:00:00Z", "kind": "source", "ref": "a", "payload_hash": "XYZ", "prev_hash": "0" * 64}).encode(),
    "bad ts": json.dumps({"seq": 1, "ts": "yesterday", "kind": "source", "ref": "a", "payload_hash": "1" * 64, "prev_hash": "0" * 64}).encode(),
    "email in ref": json.dumps({"seq": 1, "ts": "2026-11-08T12:00:00Z", "kind": "source", "ref": "jane@example.org", "payload_hash": "1" * 64, "prev_hash": "0" * 64}).encode(),
}


@pytest.mark.parametrize("name", list(MALFORMED))
def test_p1_43_a_malformed_line_is_reported_at_its_own_slot(name):
    chain = Chain([("source", "a", "1" * 64), ("normalized", "b", "2" * 64), ("findings", "c", "3" * 64)])
    try:
        slot_path(chain.root, 1).write_bytes(MALFORMED[name])
        report = chain.report()
        assert report["intact"] is False and report["first_broken_seq"] == 1
        with pytest.raises(LineMalformed):
            parse_line(MALFORMED[name], 1)
    finally:
        chain.close()


# --- P1.47 (writer level): no personal data in lines. The full-run property is task 14.1. --------


@pytest.mark.parametrize("ref", [
    "jane.doe@example.org", "raw/index/x@example.com/z.json", "https://host/path?token=abc", "sources/x?query=1",
    "a b", "", "x" * 513, "a/../b", "C:\\x", "line\nbreak", "ünicode/ref",
])
def test_p1_47_writer_refuses_refs_that_could_carry_personal_data(ref):
    """P1.47 | Validates: 01:11.7 | Evidence refs are storage keys from a small safe alphabet; emails and query strings are refused."""
    with pytest.raises(ValueError):
        validate_fields("source", ref, "a" * 64)
    chain = Chain([])
    try:
        with pytest.raises(ValueError):
            chain.writer.append("source", ref, "a" * 64)
        assert not (chain.root / "evidence").exists() or not list((chain.root / "evidence").rglob("*.json"))
    finally:
        chain.close()


@pytest.mark.parametrize("kind", ["", "Source", "has space", "a@b", "x" * 65, "1abc", "snake_case"])
def test_p1_47_writer_refuses_odd_kinds(kind):
    with pytest.raises(ValueError):
        validate_fields(kind, "raw/x", "a" * 64)


@pytest.mark.parametrize("payload_hash", ["", "A" * 64, "g" * 64, "a" * 63, "a" * 65, "jane@example.org"])
def test_p1_47_writer_refuses_payload_hashes_that_are_not_sha256_hex(payload_hash):
    with pytest.raises(ValueError):
        validate_fields("source", "raw/x", payload_hash)


# --- P1.45: concurrent appends (stateful) --------------------------------------------------------
#
# Up to 8 writers append through one store. Each writer runs in its own thread, but a gate in
# front of every store call lets Hypothesis decide which writer takes the next step, so each
# interleaving is deterministic and replayable. Conflicts happen naturally (two writers aim at
# the same slot) and hint writes go stale. Extra rules overwrite the head hint with an older
# value, remove it, or point it beyond the chain.

import queue
import threading

from hypothesis.stateful import RuleBasedStateMachine, invariant, rule

WRITERS = 8


class Controller:
    def __init__(self):
        self.go = queue.Queue()
        self.events = queue.Queue()

    def gate(self):
        self.events.put(("waiting", None))
        self.go.get()


class GatedStore:
    """Wraps a store; calls made from a writer thread wait at a gate until the test releases one."""

    def __init__(self, inner):
        self.inner = inner
        self.local = threading.local()

    def _gate(self):
        controller = getattr(self.local, "controller", None)
        if controller is not None:
            controller.gate()

    def get(self, key):
        self._gate()
        return self.inner.get(key)

    def exists(self, key):
        self._gate()
        return self.inner.exists(key)

    def put_if_absent(self, key, data):
        self._gate()
        return self.inner.put_if_absent(key, data)

    def put_if_match(self, key, data, etag):
        self._gate()
        return self.inner.put_if_match(key, data, etag)

    def list(self, prefix):
        self._gate()
        return self.inner.list(prefix)


class RunningAppend:
    def __init__(self, store, writer, kind, ref, payload):
        self.payload = payload
        self.controller = Controller()
        self.outcome = None  # ("ok", line) or ("failed", exception)
        self.done = False

        def run():
            store.local.controller = self.controller
            try:
                self.controller.events.put(("done", ("ok", writer.append(kind, ref, payload))))
            except BaseException as exc:  # noqa: BLE001 - recorded and checked by the machine
                self.controller.events.put(("done", ("failed", exc)))

        self.thread = threading.Thread(target=run, daemon=True)
        self.thread.start()
        self._wait()

    def _wait(self):
        kind, value = self.controller.events.get(timeout=30)
        if kind == "done":
            self.done, self.outcome = True, value

    def step(self):
        self.controller.go.put(None)
        self._wait()


class ConcurrentAppends(RuleBasedStateMachine):
    def __init__(self):
        super().__init__()
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.inner = LocalBlobStore(self.tmp.name)
        self.store = GatedStore(self.inner)
        self.clock = FakeClock(START)
        self.running: dict[int, RunningAppend] = {}
        self.finished: list[RunningAppend] = []
        self.counter = 0
        self.verified = 0
        self.last_hash = GENESIS

    def teardown(self):
        try:
            self.drain()
            self.check_accounting()
        finally:
            self.tmp.cleanup()

    # -- rules ---------------------------------------------------------------------------------
    @rule(wid=st.integers(0, WRITERS - 1), kind=kinds)
    def start_append(self, wid, kind):
        if wid in self.running:
            return
        self.counter += 1
        payload = hashlib.sha256(f"payload-{self.counter}".encode()).hexdigest()
        writer = EvidenceWriter(self.store, self.clock)
        append = RunningAppend(self.store, writer, kind, f"sources/run={wid}/obj-{self.counter}", payload)
        self.running[wid] = append
        self.retire_if_done(wid)

    @rule(wid=st.integers(0, WRITERS - 1))
    def step_writer(self, wid):
        if wid in self.running:
            self.running[wid].step()
            self.retire_if_done(wid)

    @rule(back=st.integers(0, 6))
    def stale_hint(self, back):
        slots = sorted((self.root / "evidence" / "chain").glob("*.json")) if (self.root / "evidence" / "chain").exists() else []
        if slots:
            seq = max(0, len(slots) - 1 - back)
            (self.root / "evidence").mkdir(exist_ok=True)
            (self.root / HEAD_KEY).write_bytes(json.dumps({"seq": seq, "line_hash": oracle_hash(read_raw(self.root, seq))}).encode())

    @rule()
    def drop_hint(self):
        (self.root / HEAD_KEY).unlink(missing_ok=True)

    @rule(ahead=st.integers(1, 5))
    def hint_beyond_the_chain(self, ahead):
        slots = list((self.root / "evidence" / "chain").glob("*.json")) if (self.root / "evidence" / "chain").exists() else []
        (self.root / "evidence").mkdir(exist_ok=True)
        (self.root / HEAD_KEY).write_bytes(json.dumps({"seq": len(slots) + ahead, "line_hash": "a" * 64}).encode())

    @rule()
    def garbage_hint(self):
        (self.root / "evidence").mkdir(exist_ok=True)
        (self.root / HEAD_KEY).write_bytes(b"\x00garbage")

    # -- checks --------------------------------------------------------------------------------
    def retire_if_done(self, wid):
        if self.running[wid].done:
            self.finished.append(self.running.pop(wid))

    def drain(self):
        while self.running:
            for wid in list(self.running):
                self.running[wid].step()
                self.retire_if_done(wid)

    def slots(self):
        directory = self.root / "evidence" / "chain"
        return sorted(directory.glob("*.json")) if directory.exists() else []

    @invariant()
    def chain_is_linear_and_linked(self):
        slots = self.slots()
        assert [p.name for p in slots] == [f"{i:012d}.json" for i in range(len(slots))], "a sequence number is missing or doubled"
        for seq in range(self.verified, len(slots)):
            line = read_raw(self.root, seq)
            assert line["seq"] == seq
            assert line["prev_hash"] == self.last_hash
            self.last_hash = oracle_hash(line)
        self.verified = len(slots)

    def check_accounting(self):
        slots = self.slots()
        in_chain = [read_raw(self.root, i)["payload_hash"] for i in range(len(slots))]
        assert len(in_chain) == len(set(in_chain)), "a payload appears twice"
        succeeded = {a.payload: a.outcome[1] for a in self.finished if a.outcome[0] == "ok"}
        failed = [a for a in self.finished if a.outcome[0] == "failed"]
        for a in failed:
            assert isinstance(a.outcome[1], EvidenceAppendFailed), a.outcome[1]
            assert a.payload not in in_chain, "a failed append left a line behind"
        assert sorted(in_chain) == sorted(succeeded), "every acknowledged append appears exactly once, and nothing else does"
        for payload, line in succeeded.items():
            assert read_raw(self.root, line["seq"]) == line
        if failed:  # losing ten races takes at least ten lines written by others
            assert len(slots) >= MAX_CONFLICTS, "an append gave up without losing ten races"
        (self.root / HEAD_KEY).unlink(missing_ok=True)
        report = verify_chain(self.inner)
        assert report == {"intact": True, "length": len(slots), "first_broken_seq": None, "reason": None}
        # Liveness: whatever hints were left behind, an uncontended append now succeeds at the next slot.
        line = EvidenceWriter(self.inner, self.clock).append("handoff", "sources/final", "f" * 64)
        assert line["seq"] == len(slots)
        assert verify_chain(self.inner)["length"] == len(slots) + 1


TestP1_45ConcurrentAppends = pytest.mark.slow(ConcurrentAppends.TestCase)
TestP1_45ConcurrentAppends.settings = settings(deadline=None)


# --- P1.45: bounded retries and bad tips ---------------------------------------------------------


class AlwaysLosesSlots:
    """A store where every write to a chain slot loses the race."""

    def __init__(self, inner):
        self.inner, self.attempts = inner, 0

    def put_if_absent(self, key, data):
        if key.startswith("evidence/chain/"):
            self.attempts += 1
            raise PreconditionFailed(key)
        return self.inner.put_if_absent(key, data)

    def __getattr__(self, name):
        return getattr(self.inner, name)


def test_p1_45_gives_up_after_ten_lost_races_and_writes_nothing():
    """P1.45 | Validates: 01:11.4 | After 10 conflicts the append fails and leaves no line (design: give up after 10)."""
    with tempfile.TemporaryDirectory() as tmp:
        store = AlwaysLosesSlots(LocalBlobStore(tmp))
        with pytest.raises(EvidenceAppendFailed):
            EvidenceWriter(store, FakeClock(START)).append("source", "raw/x", "a" * 64)
        assert store.attempts == MAX_CONFLICTS == 10
        assert not list(Path(tmp).rglob("*.json"))


@pytest.mark.slow
@given(st.lists(entries, min_size=1, max_size=5), st.integers(1, 9))
def test_p1_45_a_hint_beyond_the_chain_is_ignored_when_appending(items, ahead):
    """P1.45 | Validates: 01:11.4 | A stale or bogus head hint never creates a gap or a second line for a sequence number."""
    chain = Chain(items)
    try:
        (chain.root / HEAD_KEY).write_bytes(json.dumps({"seq": chain.n + ahead, "line_hash": "a" * 64}).encode())
        line = chain.writer.append("handoff", "sources/x", "b" * 64)
        assert line["seq"] == chain.n and line["prev_hash"] == oracle_hash(read_raw(chain.root, chain.n - 1))
    finally:
        chain.close()


@pytest.mark.slow
@given(st.lists(entries, min_size=1, max_size=5), st.data())
def test_p1_45_a_stale_hint_still_finds_the_true_tip(items, data):
    chain = Chain(items)
    try:
        stale = data.draw(st.integers(0, chain.n - 1))
        (chain.root / HEAD_KEY).write_bytes(json.dumps({"seq": stale, "line_hash": oracle_hash(read_raw(chain.root, stale))}).encode())
        line = chain.writer.append("handoff", "sources/x", "b" * 64)
        assert line["seq"] == chain.n
        assert chain.report()["intact"] is True
    finally:
        chain.close()


def test_p1_45_refuses_to_append_after_a_corrupt_tip():
    chain = Chain([("source", "a", "1" * 64), ("normalized", "b", "2" * 64)])
    try:
        slot_path(chain.root, 1).write_bytes(b"corrupt")
        (chain.root / HEAD_KEY).unlink()
        with pytest.raises(EvidenceChainBroken) as caught:
            chain.writer.append("findings", "c", "3" * 64)
        assert caught.value.seq == 1
        assert not slot_path(chain.root, 2).exists()
    finally:
        chain.close()


class HintWriteFails:
    def __init__(self, inner):
        self.inner = inner

    def put_if_match(self, key, data, etag):
        raise ConnectionError("network down")

    def __getattr__(self, name):
        return getattr(self.inner, name)


def test_p1_45_a_failed_hint_write_does_not_fail_the_append():
    """The head hint is best effort (design: Evidence append, step 4)."""
    with tempfile.TemporaryDirectory() as tmp:
        writer = EvidenceWriter(HintWriteFails(LocalBlobStore(tmp)), FakeClock(START))
        line = writer.append("source", "raw/x", "a" * 64)
        assert line["seq"] == 0 and isinstance(writer.last_hint_error, ConnectionError)
        assert verify_chain(LocalBlobStore(tmp))["intact"] is True
