"""Evidence_Writer: append-only, hash-linked lines in write-once slots (01:11)."""

from __future__ import annotations


class EvidenceWriter:
    def __init__(self, store: object, clock: object) -> None:
        self.store = store
        self.clock = clock

    def append(self, kind: str, ref: str, payload_hash: str) -> dict:
        raise NotImplementedError("task 3.2")

    def verify(self) -> dict:
        raise NotImplementedError("task 3.2")
