"""Evidence chain, read side: line format, hashing, parsing and verification (01:11).

Anything may import this module. Only coordinators may import `unghost.evidence.writer`,
which appends (01:11.8, enforced by an import-linter contract).

Layout: evidence/chain/<12-digit seq>.json holds one line each, written once. The optional
evidence/head.json is a hint {seq, line_hash} that makes finding the tip cheap and gives
verify() a second witness for the last line.

What verification can and cannot show: each line commits to the one before it, so changing,
removing, swapping or inserting any line breaks a later link. The final line has no later
line, so a change to it is visible only through a witness: the head hint, or an external
anchor such as the head hash published on the status page. With neither, it is invisible.
"""

from __future__ import annotations

import json
import re
from typing import TypedDict

from unghost.common.hashing import canonical_sha256
from unghost.common.storage import BlobStore, NoSuchKey

CHAIN_PREFIX = "evidence/chain/"
HEAD_KEY = "evidence/head.json"
GENESIS = "0" * 64
MAX_SEQ = 10**12 - 1
FIELDS = ("seq", "ts", "kind", "ref", "payload_hash", "prev_hash")

_HEX64 = re.compile(r"[0-9a-f]{64}")
_TS = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ")
_KIND = re.compile(r"[a-z][a-z0-9-]{0,63}")
_REF = re.compile(r"[A-Za-z0-9._=/-]{1,512}")
_SLOT = re.compile(re.escape(CHAIN_PREFIX) + r"(\d{12})\.json")


class EvidenceLine(TypedDict):
    seq: int
    ts: str
    kind: str
    ref: str
    payload_hash: str
    prev_hash: str


class VerifyReport(TypedDict):
    intact: bool
    length: int  # consecutive slots present from 0
    first_broken_seq: int | None
    reason: str | None


class LineMalformed(ValueError):
    pass


class EvidenceChainBroken(Exception):
    """The chain cannot be appended to or trusted at `seq`."""

    def __init__(self, seq: int, reason: str) -> None:
        super().__init__(f"The evidence chain is broken at line {seq}: {reason}")
        self.seq = seq
        self.reason = reason


def slot_key(seq: int) -> str:
    if isinstance(seq, bool) or not isinstance(seq, int) or not 0 <= seq <= MAX_SEQ:
        raise ValueError(f"A sequence number must be an integer from 0 to {MAX_SEQ}.")
    return f"{CHAIN_PREFIX}{seq:012d}.json"


def line_hash(line: EvidenceLine) -> str:
    return canonical_sha256(line)


def validate_fields(kind: str, ref: str, payload_hash: str) -> None:
    """Raise ValueError if kind, ref or payload_hash cannot go into an evidence line.

    A ref is a storage key from a small safe alphabet (letters, digits and . _ = - /), so an
    email address, a query string or a name cannot be written into the chain (01:11.7).
    """
    if not isinstance(kind, str) or not _KIND.fullmatch(kind):
        raise ValueError("The kind must be lower case letters, digits and '-', start with a letter, and be at most 64 characters.")
    if not isinstance(ref, str) or not _REF.fullmatch(ref):
        raise ValueError("The ref must be a storage key of 1 to 512 letters, digits and . _ = - / characters.")
    if any(segment in ("", ".", "..") for segment in ref.split("/")):
        raise ValueError("The ref must not have empty, '.' or '..' segments.")
    if not isinstance(payload_hash, str) or not _HEX64.fullmatch(payload_hash):
        raise ValueError("The payload hash must be 64 lower-case hex characters (SHA-256).")


def parse_line(data: bytes, seq: int) -> EvidenceLine:
    """Parse and check one stored slot; raise LineMalformed with the reason."""
    try:
        value = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError, RecursionError) as exc:
        raise LineMalformed("it is not valid JSON") from exc
    if not isinstance(value, dict):
        raise LineMalformed("it is not a JSON object")
    if set(value) != set(FIELDS):
        raise LineMalformed(f"it must have exactly the fields {', '.join(FIELDS)}")
    if isinstance(value["seq"], bool) or not isinstance(value["seq"], int):
        raise LineMalformed("seq is not an integer")
    if value["seq"] != seq:
        raise LineMalformed(f"seq says {value['seq']} but the slot is {seq}")
    if not isinstance(value["ts"], str) or not _TS.fullmatch(value["ts"]):
        raise LineMalformed("ts is not a UTC ISO 8601 time")
    try:
        validate_fields(value["kind"], value["ref"], value["payload_hash"])
    except ValueError as exc:
        raise LineMalformed(str(exc)) from exc
    if not isinstance(value["prev_hash"], str) or not _HEX64.fullmatch(value["prev_hash"]):
        raise LineMalformed("prev_hash is not 64 lower-case hex characters")
    return EvidenceLine(**{name: value[name] for name in FIELDS})


def read_head(store: BlobStore) -> tuple[dict | None, str | None]:
    """(hint, etag). The hint is None when the object is missing or unreadable; the etag is None only when missing."""
    try:
        data, etag = store.get(HEAD_KEY)
    except NoSuchKey:
        return None, None
    try:
        value = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError, RecursionError):
        return None, etag
    ok = (
        isinstance(value, dict)
        and set(value) == {"seq", "line_hash"}
        and isinstance(value["seq"], int)
        and not isinstance(value["seq"], bool)
        and 0 <= value["seq"] <= MAX_SEQ
        and isinstance(value["line_hash"], str)
        and _HEX64.fullmatch(value["line_hash"]) is not None
    )
    return (value if ok else None), etag


def verify_chain(store: BlobStore, anchor: tuple[int, str] | None = None) -> VerifyReport:
    """Recompute every link and report the smallest sequence number at which a check fails.

    Checks, each of which can name a sequence number:
    - every slot parses and holds the sequence number of its slot;
    - every prev_hash equals the hash of the line before it (zeros for line 0);
    - no slot is missing while later slots exist;
    - the head hint, if readable, matches the line it names, and does not name a line that is gone;
    - the same two checks for `anchor`, an externally published (seq, line_hash).
    """
    if anchor is not None:
        anchor_seq, anchor_hash = anchor
        if isinstance(anchor_seq, bool) or not isinstance(anchor_seq, int) or anchor_seq < 0 or not _HEX64.fullmatch(anchor_hash):
            raise ValueError("An anchor is (seq, line_hash) with a non-negative seq and a 64 character hex hash.")

    breaks: list[tuple[int, str]] = []
    hashes: dict[int, str] = {}
    length = 0
    while True:
        try:
            data, _ = store.get(slot_key(length))
        except NoSuchKey:
            break
        try:
            line = parse_line(data, length)
        except LineMalformed as exc:
            breaks.append((length, f"line {length} is malformed: {exc}"))
        else:
            expected_prev = GENESIS if length == 0 else hashes.get(length - 1)
            if expected_prev is not None and line["prev_hash"] != expected_prev:
                breaks.append((length, f"line {length} does not follow line {length - 1}: its prev_hash is not the hash of that line"))
            hashes[length] = line_hash(line)
        length += 1

    later = [int(m.group(1)) for key in store.list(CHAIN_PREFIX) if (m := _SLOT.fullmatch(key))]
    if any(i > length for i in later) and not store.exists(slot_key(length)):
        breaks.append((length, f"line {length} is missing but later lines exist"))

    def witness(name: str, seq: int, expected_hash: str) -> None:
        if seq < length:
            if seq in hashes and hashes[seq] != expected_hash:
                breaks.append((seq, f"line {seq} does not match the {name}"))
        elif not store.exists(slot_key(seq)):  # a line appended since the walk is not an error
            breaks.append((length, f"the {name} names line {seq} but the chain ends at {length}: lines were removed"))

    hint, _ = read_head(store)
    if hint is not None:
        witness("head hint", hint["seq"], hint["line_hash"])
    if anchor is not None:
        witness("published anchor", anchor[0], anchor[1])

    if not breaks:
        return VerifyReport(intact=True, length=length, first_broken_seq=None, reason=None)
    seq, reason = min(breaks, key=lambda item: item[0])
    return VerifyReport(intact=False, length=length, first_broken_seq=seq, reason=reason)


# --- anchors (01:11.9) ---------------------------------------------------------------------------
# An anchor is the chain's tip published where the writer cannot rewrite it: evidence/anchors/<seq>.json,
# written once. It is the witness for the final line that does not sit next to the chain's own head hint.

ANCHOR_PREFIX = "evidence/anchors/"
ANCHOR_FIELDS = ("seq", "line_hash", "utc_date", "published_at")
_ANCHOR_SLOT = re.compile(re.escape(ANCHOR_PREFIX) + r"(\d{12})\.json")
_DATE = re.compile(r"\d{4}-\d\d-\d\d")


class Anchor(TypedDict):
    seq: int  # the chain's last line when the anchor was published
    line_hash: str  # sha256 of that line's canonical form
    utc_date: str  # YYYY-MM-DD, the UTC date of that line's ts (the day the chain grew)
    published_at: str  # UTC ISO 8601 with Z, when the anchor was written


def anchor_key(seq: int) -> str:
    if isinstance(seq, bool) or not isinstance(seq, int) or not 0 <= seq <= MAX_SEQ:
        raise ValueError(f"A sequence number must be an integer from 0 to {MAX_SEQ}.")
    return f"{ANCHOR_PREFIX}{seq:012d}.json"


def parse_anchor(data: bytes, seq: int) -> Anchor:
    """Parse and check one stored anchor; raise LineMalformed with the reason."""
    try:
        value = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError, RecursionError) as exc:
        raise LineMalformed("the anchor is not valid JSON") from exc
    if not isinstance(value, dict) or set(value) != set(ANCHOR_FIELDS):
        raise LineMalformed(f"an anchor must be an object with exactly the fields {', '.join(ANCHOR_FIELDS)}")
    if isinstance(value["seq"], bool) or value["seq"] != seq:
        raise LineMalformed(f"the anchor's seq says {value['seq']} but its object is for {seq}")
    ok = (
        isinstance(value["line_hash"], str) and _HEX64.fullmatch(value["line_hash"])
        and isinstance(value["utc_date"], str) and _DATE.fullmatch(value["utc_date"])
        and isinstance(value["published_at"], str) and _TS.fullmatch(value["published_at"])
    )
    if not ok:
        raise LineMalformed("an anchor field is not in its expected form")
    return Anchor(**{name: value[name] for name in ANCHOR_FIELDS})


def latest_anchor(store: BlobStore) -> Anchor | None:
    """The anchor with the highest seq, or None. A malformed newest anchor raises LineMalformed."""
    seqs = [int(m.group(1)) for key in store.list(ANCHOR_PREFIX) if (m := _ANCHOR_SLOT.fullmatch(key))]
    if not seqs:
        return None
    newest = max(seqs)
    return parse_anchor(store.get(anchor_key(newest))[0], newest)
