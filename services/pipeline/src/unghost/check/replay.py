"""Replay mode (02:13, design revision 6, "Replay mode and the demo set").

`load_replay` validates a replay directory's manifest (`replay-synthetic.json`) and reads every file it names
once. `ReplayTransport` answers NPPES requests from those recorded bytes by exact URL and answers any other URL
with the error class `NOT_RECORDED`, without waiting and without the network. `ReplayClock` gives the manifest's
`as_of` as the check time while monotonic time stays the wall clock's. Nothing here appends to the evidence chain.

The replay directory is untrusted input (security.md): the manifest is capped at 1 MiB and checked against the
design's field table; every named file must be a relative POSIX path that resolves, after following links, to a
regular file inside the directory; reply files are capped at 5 MiB; every file's bytes must match the SHA-256 the
manifest records. The first problem raises `ReplayRejected` naming the entry.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import re
import stat
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path, PurePosixPath, PureWindowsPath
from urllib.parse import parse_qsl

from unghost.common.clock import Clock
from unghost.common.http_safe import FetchResult, Hop, Limits

MANIFEST_FILE = "replay-synthetic.json"
MAX_MANIFEST_BYTES = 1024 * 1024
MAX_REPLY_BYTES = 5 * 1024 * 1024  # MAX_BODY_BYTES of check/nppes.py: a live body is capped at the same size
MAX_CLASSES_BYTES = 5 * 1024 * 1024  # not set by the design; the same cap as a reply
NOT_RECORDED = "NOT_RECORDED"
URL_PREFIX = "https://npiregistry.cms.hhs.gov/api/?version=2.1&"
CLASSES_HEADER = ["code", "class", "rule"]
CLASS_VALUES = ("mental_health", "not_mental_health", "unclear")
SYNTHETIC_CODE_PREFIX = "SYN"
ISSUED_NPI_FIRST_DIGITS = ("1", "2")  # the only first digits NPPES issues; a synthetic NPI has neither (02:13.12)
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

_AS_OF = re.compile(r"([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})Z")
_SHA256 = re.compile(r"[0-9a-f]{64}")
_NOTHING = "Nothing was checked and nothing was written."


class ReplayRejected(Exception):
    """The replay directory cannot be used. `entry` names the directory, the manifest or the manifest entry."""

    def __init__(self, message: str, entry: str) -> None:
        super().__init__(message)
        self.message = message
        self.entry = entry


@dataclass(frozen=True)
class ReplayInfo:
    """What a replay result records about its recording (02:13.8)."""

    manifest_sha256: str
    as_of: str  # UTC ISO 8601 with Z, whole seconds


@dataclass(frozen=True)
class LoadedReplay:
    """A validated replay directory: every named file already read once."""

    directory: Path
    as_of: datetime
    info: ReplayInfo
    replies: Mapping[str, bytes]  # request URL, exactly as recorded, to the recorded bytes
    classes_path: Path
    classes_sha256: str


def parse_as_of(text: str) -> datetime | None:
    """`YYYY-MM-DDTHH:MM:SSZ` as an aware UTC datetime, or None when it is not that form or not a real date and time."""
    match = _AS_OF.fullmatch(text)
    if match is None:
        return None
    try:
        return datetime(*(int(part) for part in match.groups()), tzinfo=UTC)
    except ValueError:
        return None


def _reject(entry: str, problem: str) -> ReplayRejected:
    return ReplayRejected(f"{entry}: {problem}. {_NOTHING}", entry)


def _field(container: dict, name: str, kind: type, entry: str, what: str) -> object:
    if name not in container:
        raise _reject(entry, f"the field is missing; it must be {what}")
    value = container[name]
    if not isinstance(value, kind) or isinstance(value, bool):
        raise _reject(entry, f"the field has the wrong type ({type(value).__name__}); it must be {what}")
    return value


def _sha_field(container: dict, entry: str) -> str:
    value = _field(container, "sha256", str, entry, "a SHA-256 as 64 lower-case hex characters")
    if not _SHA256.fullmatch(value):  # type: ignore[arg-type]
        raise _reject(entry, "the field is not a SHA-256 as 64 lower-case hex characters")
    return value  # type: ignore[return-value]


def _read_manifest(directory: Path) -> bytes:
    entry = str(directory)
    try:
        if not directory.is_dir():
            raise _reject(entry, "the replay directory does not exist or is not a directory")
        path = directory / MANIFEST_FILE
        if not path.is_file():
            raise _reject(entry, f"the replay directory holds no {MANIFEST_FILE}")
        base = directory.resolve(strict=True)
        resolved = path.resolve(strict=True)
    except OSError as exc:
        raise _reject(entry, f"the replay directory cannot be read ({type(exc).__name__})") from exc
    if not resolved.is_relative_to(base):
        raise _reject(MANIFEST_FILE, "the manifest resolves outside the replay directory")
    data = _read_capped(resolved, MAX_MANIFEST_BYTES, MANIFEST_FILE)
    if data is None:
        raise _reject(MANIFEST_FILE, f"the manifest is larger than {MAX_MANIFEST_BYTES} bytes (1 MiB)")
    return data


def _read_capped(path: Path, cap: int, entry: str) -> bytes | None:
    """At most `cap` bytes of a regular file, or None when it holds more."""
    try:
        with path.open("rb") as handle:
            if not stat.S_ISREG(os.fstat(handle.fileno()).st_mode):
                raise _reject(entry, "the named file is not a regular file")
            data = handle.read(cap + 1)
    except OSError as exc:
        raise _reject(entry, f"the named file cannot be read ({type(exc).__name__})") from exc
    return None if len(data) > cap else data


def _named_file(base: Path, directory: Path, name: str, entry: str) -> Path:
    """The resolved path of a file the manifest names, by the rules of "Manifest validation"."""
    if "\\" in name:
        raise _reject(entry, "the path holds a backslash; use a relative path with forward slashes")
    if name == "" or "\0" in name:
        raise _reject(entry, "the path is empty or holds a NUL character")
    if PurePosixPath(name).is_absolute() or PureWindowsPath(name).is_absolute() or PureWindowsPath(name).drive:
        raise _reject(entry, "the path is absolute; it must be relative to the replay directory")
    try:
        resolved = (directory / name).resolve(strict=True)
    except (OSError, ValueError) as exc:
        raise _reject(entry, "the named file does not exist") from exc
    if not resolved.is_relative_to(base):
        raise _reject(entry, "the named file resolves outside the replay directory")
    if not resolved.is_file():
        raise _reject(entry, "the named file is not a regular file")
    return resolved


def _check_classes(data: bytes, entry: str) -> None:
    """Header `code,class,rule`, every code beginning with SYN, every class one of the three (02:13.11)."""
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise _reject(entry, "the classes file is not UTF-8") from exc
    rows = csv.reader(io.StringIO(text, newline=""))
    try:
        header = next(rows, None)
        if header != CLASSES_HEADER:
            raise _reject(entry, f"row 1: the header is {','.join(header or [])!r}; it must be code,class,rule")
        for number, row in enumerate(rows, start=2):
            if len(row) != len(CLASSES_HEADER):
                raise _reject(entry, f"row {number}: {len(row)} fields; it must have 3 (code,class,rule)")
            code, value = row[0], row[1]
            if not code.startswith(SYNTHETIC_CODE_PREFIX):
                raise _reject(entry, f"row {number}: the code {code!r} does not begin with {SYNTHETIC_CODE_PREFIX}; "
                                     "replay mode accepts synthetic codes only")
            if value not in CLASS_VALUES:
                raise _reject(entry, f"row {number}: the class {value!r} is not one of {', '.join(CLASS_VALUES)}")
    except csv.Error as exc:
        raise _reject(entry, f"the classes file is not valid CSV ({exc})") from exc


def _refuse_issued_npi(url: str, entry: str) -> None:
    """Replay mode is synthetic only: a number= value starting with 1 or 2 could be a real provider's NPI (02:13.12).

    The value itself is not echoed, so a real NPI given by mistake does not reach the terminal or a log.
    """
    for name, value in parse_qsl(url[len(URL_PREFIX):], keep_blank_values=True):
        if name == "number" and value.startswith(ISSUED_NPI_FIRST_DIGITS):
            raise _reject(entry, f"the number= value starts with {value[0]}, a first digit NPPES issues; replay mode "
                                 "accepts synthetic NPIs only, whose first digit is neither 1 nor 2")


def load_replay(directory: Path) -> LoadedReplay:
    """Validate the manifest by the rules of "Manifest validation" (02:13.12); raise ReplayRejected on the first problem."""
    directory = Path(directory)
    data = _read_manifest(directory)
    try:
        manifest = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, ValueError, RecursionError) as exc:
        raise _reject(MANIFEST_FILE, "the manifest is not UTF-8 JSON") from exc
    if not isinstance(manifest, dict):
        raise _reject(MANIFEST_FILE, "the manifest is not a JSON object")

    as_of_text = _field(manifest, "as_of", str, "as_of", "a UTC date and time in the form YYYY-MM-DDTHH:MM:SSZ")
    as_of = parse_as_of(as_of_text)  # type: ignore[arg-type]
    if as_of is None:
        raise _reject("as_of", f"{as_of_text!r} is not a real UTC date and time in the form YYYY-MM-DDTHH:MM:SSZ")

    classes = _field(manifest, "classes", dict, "classes", "an object with file and sha256")
    classes_file = _field(classes, "file", str, "classes.file", "a relative path inside the replay directory")  # type: ignore[arg-type]
    classes_sha = _sha_field(classes, "classes.sha256")  # type: ignore[arg-type]

    requests = _field(manifest, "requests", list, "requests", "a non-empty array of {url, reply, sha256}")
    if not requests:
        raise _reject("requests", "the array is empty; it must name at least one recorded request")
    entries: list[tuple[str, str, str]] = []
    for i, item in enumerate(requests):  # type: ignore[arg-type]
        where = f"requests[{i}]"
        if not isinstance(item, dict):
            raise _reject(where, "the entry is not an object with url, reply and sha256")
        url = _field(item, "url", str, f"{where}.url", f"a URL starting with {URL_PREFIX}")
        if not url.startswith(URL_PREFIX):  # type: ignore[union-attr]
            raise _reject(f"{where}.url", f"the URL does not start with {URL_PREFIX}")
        _refuse_issued_npi(url, f"{where}.url")  # type: ignore[arg-type]
        reply = _field(item, "reply", str, f"{where}.reply", "a relative path inside the replay directory")
        entries.append((url, reply, _sha_field(item, f"{where}.sha256")))  # type: ignore[arg-type]

    first_index: dict[str, int] = {}
    for i, (url, _, _) in enumerate(entries):
        if url in first_index:
            raise _reject(f"requests[{first_index[url]}] and requests[{i}]", "the same url appears twice")
        first_index[url] = i

    base = directory.resolve(strict=True)
    read: dict[Path, bytes] = {}  # each named file is read once, even when two entries name it
    replies: dict[str, bytes] = {}
    for i, (url, reply, sha) in enumerate(entries):
        entry = f"requests[{i}] (reply {reply})"
        path = _named_file(base, directory, reply, entry)
        if path not in read:
            body = _read_capped(path, MAX_REPLY_BYTES, entry)
            if body is None:
                raise _reject(entry, f"the reply file is larger than {MAX_REPLY_BYTES} bytes (5 MiB)")
            read[path] = body
        actual = hashlib.sha256(read[path]).hexdigest()
        if actual != sha:
            raise _reject(entry, f"the file's SHA-256 is {actual}, the manifest records {sha}")
        replies[url] = read[path]

    entry = f"classes (file {classes_file})"
    classes_path = _named_file(base, directory, classes_file, entry)  # type: ignore[arg-type]
    classes_bytes = _read_capped(classes_path, MAX_CLASSES_BYTES, entry)
    if classes_bytes is None:
        raise _reject(entry, f"the classes file is larger than {MAX_CLASSES_BYTES} bytes")
    actual = hashlib.sha256(classes_bytes).hexdigest()
    if actual != classes_sha:
        raise _reject(entry, f"the file's SHA-256 is {actual}, the manifest records {classes_sha}")
    _check_classes(classes_bytes, entry)

    info = ReplayInfo(manifest_sha256=hashlib.sha256(data).hexdigest(), as_of=as_of_text)  # type: ignore[arg-type]
    return LoadedReplay(directory=directory, as_of=as_of, info=info, replies=replies, classes_path=classes_path,
                        classes_sha256=classes_sha)


class ReplayTransport:
    """The `fetch` of SafeTransport, answered from recorded bytes (02:13.1, 02:13.3).

    A dictionary lookup by the exact request URL: no normalization of case, order or encoding, no file read, no
    wait and no network. `accept` and `limits` are ignored, because nothing is waited for and load_replay already
    capped every reply at the live body limit.
    """

    def __init__(self, replies: Mapping[str, bytes]) -> None:
        snapshot: dict[str, bytes] = {}
        for url, body in replies.items():
            if not isinstance(url, str) or not isinstance(body, bytes | bytearray):
                raise TypeError("ReplayTransport needs a mapping of URL strings to bytes")
            snapshot[url] = bytes(body)
        self._replies = snapshot

    def fetch(self, url: str, *, accept: str = "application/json", limits: Limits | None = None) -> FetchResult:
        body = self._replies.get(url) if type(url) is str else None
        if body is None:
            return FetchResult(hops=(Hop(url=url, error_class=NOT_RECORDED),), body=None)
        return FetchResult(hops=(Hop(url=url, status=200),), body=body, headers={"content-type": "application/json"},
                           bytes_read=len(body))


class ReplayClock:
    """`now()` is `as_of`; `monotonic()` and `sleep()` are the wall clock's (02:13.7)."""

    def __init__(self, as_of: datetime, wall: Clock) -> None:
        if as_of.tzinfo is None or as_of.utcoffset() is None:
            raise ValueError("ReplayClock needs a timezone-aware as_of.")
        self.as_of = as_of.astimezone(UTC)
        self.wall = wall

    def now(self) -> datetime:
        return self.as_of

    def monotonic(self) -> float:
        return self.wall.monotonic()

    def sleep(self, seconds: float) -> None:
        self.wall.sleep(seconds)


def replay_note(as_of: str) -> str:
    """The note that ends `notes` in a replay result, with `as_of` as "Nov 9, 2026" (02:13.8).

    Fixed English month abbreviations, never the locale.
    """
    moment = parse_as_of(as_of)
    if moment is None:
        raise ValueError(f"as_of {as_of!r} is not in the form YYYY-MM-DDTHH:MM:SSZ")
    return (f"These NPPES replies are recorded synthetic data, checked as of {MONTHS[moment.month - 1]} {moment.day}, "
            f"{moment.year}; no network was used.")
