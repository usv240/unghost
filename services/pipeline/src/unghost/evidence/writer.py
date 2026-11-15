"""Evidence_Writer: append-only, hash-linked lines in write-once slots (01:11).

Only coordinators import this module (01:11.8). Readers use `unghost.evidence.chain`.

Append, per the design (Evidence append):
1. Read the head hint and probe forward from it to the real tip, so a stale hint costs
   extra reads but never a wrong answer. A hint naming a missing slot is ignored.
2. Build the next line from the tip: seq = tip + 1, prev_hash = hash of the tip line.
3. Write it to its own slot with put_if_absent. If another writer took the slot, start over.
   After MAX_CONFLICTS lost races, give up. Nothing is written by a failed attempt.
4. Move the head hint forward, best effort. A failure here never fails the append.

publish_anchor (01:11.9): after a run's last append, write the tip's {seq, line_hash, utc_date, published_at} to
evidence/anchors/<seq>.json with put_if_absent. If that anchor exists the tip has not moved since it was published,
and nothing is written.
"""

from __future__ import annotations

from unghost.common.clock import Clock, format_utc
from unghost.common.hashing import canonical
from unghost.common.storage import BlobStore, NoSuchKey, PreconditionFailed
from unghost.evidence.chain import (
    GENESIS,
    Anchor,
    anchor_key,
    HEAD_KEY,
    EvidenceChainBroken,
    EvidenceLine,
    LineMalformed,
    VerifyReport,
    line_hash,
    parse_line,
    read_head,
    slot_key,
    validate_fields,
    verify_chain,
)

MAX_CONFLICTS = 10


class EvidenceAppendFailed(Exception):
    """The line could not be appended after MAX_CONFLICTS lost races. No line was written."""


class EvidenceWriter:
    def __init__(self, store: BlobStore, clock: Clock) -> None:
        self.store = store
        self.clock = clock
        self.last_hint_error: Exception | None = None

    def append(self, kind: str, ref: str, payload_hash: str) -> EvidenceLine:
        validate_fields(kind, ref, payload_hash)
        self.last_hint_error = None
        conflicts = 0
        while True:
            tip = self._find_tip()
            seq = 0 if tip is None else tip["seq"] + 1
            line = EvidenceLine(
                seq=seq,
                ts=format_utc(self.clock.now()),
                kind=kind,
                ref=ref,
                payload_hash=payload_hash,
                prev_hash=GENESIS if tip is None else line_hash(tip),
            )
            try:
                self.store.put_if_absent(slot_key(seq), canonical(line))
            except PreconditionFailed:
                conflicts += 1
                if conflicts >= MAX_CONFLICTS:
                    raise EvidenceAppendFailed(
                        f"Lost {conflicts} races for the next evidence slot. Nothing was written; try again."
                    ) from None
                continue
            self._advance_head(line)
            return line

    def publish_anchor(self) -> Anchor | None:
        """Publish the tip as an anchor; None when the chain is empty or the tip is already anchored."""
        tip = self._find_tip()
        if tip is None:
            return None
        anchor = Anchor(
            seq=tip["seq"],
            line_hash=line_hash(tip),
            utc_date=tip["ts"][:10],
            published_at=format_utc(self.clock.now()),
        )
        try:
            self.store.put_if_absent(anchor_key(tip["seq"]), canonical(anchor))
        except PreconditionFailed:
            return None
        return anchor

    def verify(self, anchor: tuple[int, str] | None = None) -> VerifyReport:
        return verify_chain(self.store, anchor)

    # -- internals -----------------------------------------------------------------------------
    def _find_tip(self) -> EvidenceLine | None:
        hint, _ = read_head(self.store)
        found: tuple[int, bytes] | None = None
        for start in ([hint["seq"]] if hint is not None else []) + [0]:
            try:
                found = (start, self.store.get(slot_key(start))[0])
                break
            except NoSuchKey:
                continue
        if found is None:
            return None
        seq, data = found
        while True:
            try:
                data_next = self.store.get(slot_key(seq + 1))[0]
            except NoSuchKey:
                break
            seq, data = seq + 1, data_next
        try:
            return parse_line(data, seq)
        except LineMalformed as exc:
            raise EvidenceChainBroken(seq, str(exc)) from exc

    def _advance_head(self, line: EvidenceLine) -> None:
        try:
            hint, etag = read_head(self.store)
            if hint is not None and hint["seq"] >= line["seq"]:
                return
            self.store.put_if_match(HEAD_KEY, canonical({"seq": line["seq"], "line_hash": line_hash(line)}), etag)
        except Exception as exc:  # noqa: BLE001 - the hint is best effort; the line is already written
            self.last_hint_error = exc
