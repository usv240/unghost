"""Properties P2.17 and P2.18, and the replay mode examples (02:13.1 to 02:13.12, 02:13.22, 02:13.23).

Replay directories are written into temporary folders from synthetic values only (`strategies_02.synthetic_case`):
NPIs that start with 3, last names and street lines containing Synthetic, phones ending 555-0100 to 555-0199. The
committed demo set (task 11.4) is not read here. No test touches the network: `no_network` is on for every test
in this file, and the tests that can reach a socket assert that it recorded no call.
"""

from __future__ import annotations

import contextlib
import hashlib
import importlib
import io
import itertools
import json
import os
import re
import tempfile
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from importlib.resources import files
from pathlib import Path

import pytest
from hypothesis import HealthCheck, example, given, settings
from hypothesis import strategies as st
from strategies_02 import (
    DST_INSTANTS,
    MAX_REPLY_BYTES,
    NPPES_PREFIX,
    SYN_NPI,
    SYNTHETIC_CLASSES_CSV,
    SYNTHETIC_KINDS,
    FakeApi,
    FakeTransport,
    aware_instants,
    earlier_run_counts,
    luhn_npi,
    near_miss_urls,
    ok,
    recorded_bodies,
    replay_argv,
    request_urls,
    sha256_bytes,
    utc_instants,
    utc_text,
    write_manifest,
    write_synthetic_case,
    zone_names,
)
from unghost.check import taxonomy as taxonomy_module
from unghost.check.listing import normalize_listing
from unghost.check.nppes import Budget, NppesClient
from unghost.check.replay import ReplayTransport
from unghost.check.taxonomy import Taxonomy
from unghost.cli.main import main
from unghost.common import http_safe
from unghost.common.clock import FakeClock
from unghost.common.hashing import canonical
from unghost.common.storage import LocalBlobStore

cli_module = importlib.import_module("unghost.cli.main")

pytestmark = pytest.mark.usefixtures("no_network")

ROOT = Path(__file__).resolve().parents[2]
START = datetime(2026, 11, 20, 12, 0, 0, tzinfo=UTC)
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
REFUSED = "unghost: the replay directory cannot be used: "
SHARED = "Live and replay results cannot share an --out directory."
NUCC_REFUSAL = "--nucc-dir and --replay cannot be combined: replay mode uses the synthetic taxonomy classes named in the replay manifest."
# A @given test here uses the function-scoped no_network fixture once for all its examples. That is intended: the
# patch stays on for every example and the recorded calls accumulate, so an empty list at the end of each example
# still means no example opened a socket.
GIVEN_HEALTH = [HealthCheck.function_scoped_fixture, HealthCheck.too_slow]


# --- helpers -----------------------------------------------------------------------------------------------


@dataclass
class Run:
    code: int
    out: str
    err: str


def run(argv: list[str], **kwargs) -> Run:
    """`main(argv)` in-process with stdout and stderr captured."""
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = main(argv, **kwargs)
    return Run(code, out.getvalue(), err.getvalue())


def tree_hash(path: Path) -> str | None:
    """SHA-256 over every path and file content under `path`, ignoring `__pycache__`; None when it does not exist."""
    if not path.exists():
        return None
    digest = hashlib.sha256()
    for item in sorted(path.rglob("*"), key=lambda p: p.relative_to(path).as_posix()):
        if "__pycache__" in item.parts:
            continue
        digest.update(item.relative_to(path).as_posix().encode("utf-8") + b"\0")
        digest.update(hashlib.sha256(item.read_bytes()).digest() if item.is_file() else b"<dir>")
    return digest.hexdigest()


def expected_note(as_of: str) -> str:
    """The replay note (02:13.8), with fixed English month abbreviations and no leading zero on the day."""
    moment = datetime.strptime(as_of, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)
    return (f"These NPPES replies are recorded synthetic data, checked as of {MONTHS[moment.month - 1]} {moment.day}, "
            f"{moment.year}; no network was used.")


@contextlib.contextmanager
def process_time_zone(name: str):
    """Set the process time zone through TZ and time.tzset where the platform has it; restore it afterwards."""
    had, old = "TZ" in os.environ, os.environ.get("TZ")
    os.environ["TZ"] = name
    if hasattr(time, "tzset"):
        time.tzset()
    try:
        yield
    finally:
        if had:
            os.environ["TZ"] = old  # type: ignore[assignment]
        else:
            os.environ.pop("TZ", None)
        if hasattr(time, "tzset"):
            time.tzset()


def first_line(r: Run) -> str:
    return r.out.splitlines()[0] if r.out else ""


# --- P2.17 -------------------------------------------------------------------------------------------------


class RecordingStore:
    """A LocalBlobStore that records every key it is asked to read, test, write or list."""

    def __init__(self, inner: LocalBlobStore) -> None:
        self.inner = inner
        self.keys: list[tuple[str, str]] = []

    def get(self, key):
        self.keys.append(("get", key))
        return self.inner.get(key)

    def exists(self, key):
        self.keys.append(("exists", key))
        return self.inner.exists(key)

    def put_if_absent(self, key, data):
        self.keys.append(("put_if_absent", key))
        return self.inner.put_if_absent(key, data)

    def put_if_match(self, key, data, etag):
        self.keys.append(("put_if_match", key))
        return self.inner.put_if_match(key, data, etag)

    def list(self, prefix):
        self.keys.append(("list", prefix))
        return self.inner.list(prefix)


class CountingTransport:
    def __init__(self, inner) -> None:
        self.inner = inner
        self.urls: list[str] = []

    def fetch(self, url, **kwargs):
        self.urls.append(url)
        return self.inner.fetch(url, **kwargs)


class SleepRecordingClock(FakeClock):
    def __init__(self, start: datetime) -> None:
        super().__init__(start)
        self.sleeps: list[float] = []

    def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        super().sleep(seconds)


def _url_hash(url: str) -> str:
    return hashlib.sha256(url.encode("utf-8")).hexdigest()


def body_key(url: str, body: bytes) -> str:
    """raw/nppes/api/<sha256(request url)>/<body_sha256>.json (design, "Storage layout")."""
    return f"raw/nppes/api/{_url_hash(url)}/{sha256_bytes(body)}.json"


def pointer_key(url: str) -> str:
    return f"sources/nppes/api-cache/{_url_hash(url)}.json"


SEEDS = ("nothing", "same body", "other body and pointer", "dangling pointer")


@st.composite
def replay_worlds(draw):
    """(recorded replies, near-miss URLs, what the store already holds per URL, the request sequence)."""
    recorded = draw(st.dictionaries(request_urls(), recorded_bodies, min_size=1, max_size=4))
    misses = []
    for url in recorded:
        miss = draw(near_miss_urls(url))
        if miss not in recorded and miss not in misses:
            misses.append(miss)
    seeds = {}
    for url in [*recorded, *misses]:
        seed = draw(st.sampled_from(SEEDS if url in recorded else [s for s in SEEDS if s != "same body"]))
        age_s = draw(st.integers(-400 * 86400, 400 * 86400))  # any fetched_at, including within 24 hours and in the future
        seeds[url] = (seed, age_s, draw(st.binary(max_size=64)))
    sequence = draw(st.lists(st.sampled_from([*recorded, *misses]), min_size=1, max_size=8))
    return recorded, misses, seeds, sequence


def _seed(store: LocalBlobStore, url: str, recorded: dict[str, bytes], seed: tuple[str, int, bytes]) -> None:
    kind, age_s, other = seed
    if kind == "nothing":
        return
    if kind == "same body":
        store.put_if_absent(body_key(url, recorded[url]), recorded[url])
        return
    other = b"other:" + other
    if url in recorded and other == recorded[url]:
        other += b"!"
    fetched_at = utc_text(datetime.fromtimestamp(START.timestamp() - age_s, UTC))
    key = body_key(url, other)
    if kind == "other body and pointer":
        store.put_if_absent(key, other)
    else:  # a pointer naming a body that was never stored: reading through it would fail loudly
        key = f"raw/nppes/api/{_url_hash(url)}/{'0' * 64}.json"
    pointer = json.dumps({"body_key": key, "body_sha256": key.rsplit("/", 1)[1][:-5], "fetched_at": fetched_at},
                         sort_keys=True, separators=(",", ":")).encode("utf-8")
    store.put_if_absent(pointer_key(url), pointer)


@settings(deadline=None, suppress_health_check=GIVEN_HEALTH)
@given(world=replay_worlds())
def test_p2_17_replay_answers_only_from_the_recording(no_network, world):
    """P2.17 | Validates: 02:13.1, 02:13.2, 02:13.3, 02:13.4, 02:13.5, 02:13.6 | Through NppesClient._get, the one path every
    lookup and search takes, because URLs with repeated and reordered parameters cannot be built by lookup_url or
    search_url. A recorded URL gets exactly its bytes, stored content-addressed; any other URL, including a near miss,
    fails once with NOT_RECORDED; no api-cache pointer is read or written; no sleep; no socket."""
    recorded, _misses, seeds, sequence = world
    with tempfile.TemporaryDirectory() as root:
        inner = LocalBlobStore(root)
        for url, seed in seeds.items():
            _seed(inner, url, recorded, seed)
        pointers_before = {k: inner.get(k)[0] for k in inner.list("sources/nppes/api-cache/")}
        store = RecordingStore(inner)
        clock = SleepRecordingClock(START)
        transport = CountingTransport(ReplayTransport(dict(recorded)))
        client = NppesClient(store, transport, clock, Budget(clock, 30.0), rng=lambda: 0.5, min_interval_s=0.0, reuse_stored=False)
        for url in sequence:
            calls_before, new_before = len(transport.urls), len(client.new_bodies)
            key = body_key(url, recorded[url]) if url in recorded else None
            existed = key is not None and inner.exists(key)
            fetched = client._get(url)
            assert transport.urls[calls_before:] == [url], "exactly one transport call per request, never a stored reply"
            if url in recorded:
                body = recorded[url]
                assert fetched.error_class is None and fetched.body == body
                assert fetched.ref["key"] == key and fetched.ref["sha256"] == sha256_bytes(body)
                assert inner.get(key)[0] == body
                assert client.new_bodies[new_before:] == ([] if existed else [fetched.ref]), "new only when this request stored it first"
            else:
                assert fetched.body is None and fetched.error_class == "NOT_RECORDED"
                assert client.new_bodies[new_before:] == []
        touched = [k for _, k in store.keys if k.startswith("sources/nppes/api-cache")]
        assert touched == [], f"api-cache pointers were read or written: {touched}"
        assert {k: inner.get(k)[0] for k in inner.list("sources/nppes/api-cache/")} == pointers_before
        assert clock.sleeps == [], "a replayed request never waits"
        assert no_network == []


# --- P2.18 -------------------------------------------------------------------------------------------------


def dst_examples(test):
    """The 2026 US DST transitions (America/New_York and America/Los_Angeles) and UTC midnight, as `as_of` and wall clocks."""
    for i, instant in enumerate(DST_INSTANTS):
        test = example(kind=SYNTHETIC_KINDS[i % len(SYNTHETIC_KINDS)], as_of=instant.astimezone(UTC).replace(microsecond=0),
                       wall_a=instant, wall_b=DST_INSTANTS[-1 - i], zone_a="America/New_York", zone_b="America/Los_Angeles",
                       earlier=i % 4)(test)
    return test


# Each example runs full checks in-process, so P2.18 sets its own small example count (design, "Testing replay mode"):
# 10 under the ci profile and 5 under dev. This is a cost choice; the law is unchanged. At the ci default of 200
# examples it took 153.8 s alone on Nov 22, 2026 (task 11.2). It stays in the slow CI job (-m slow).
P2_18_EXAMPLES = 10 if os.environ.get("HYPOTHESIS_PROFILE", "dev") == "ci" else 5


@pytest.mark.slow
@settings(max_examples=P2_18_EXAMPLES, deadline=None, suppress_health_check=GIVEN_HEALTH)
@given(kind=st.sampled_from(SYNTHETIC_KINDS), as_of=utc_instants, wall_a=aware_instants, wall_b=aware_instants,
       zone_a=zone_names, zone_b=zone_names, earlier=earlier_run_counts)
@dst_examples
def test_p2_18_a_replay_result_does_not_depend_on_when_where_or_how_often_it_runs(no_network, kind, as_of, wall_a, wall_b,
                                                                                zone_a, zone_b, earlier):
    """P2.18 | Validates: 02:13.7, 02:13.8, 02:13.21 | Same exit code and stdout bytes for two wall clocks, two process time
    zones and 0 to 3 earlier runs into the same --out; as_of everywhere the result shows a time; wall clock times on
    every evidence line, anchor and log line."""
    as_of_text = utc_text(as_of)
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        case = write_synthetic_case(root, kind, as_of=as_of_text)
        out_a, out_b = root / "out-a", root / "out-b"
        clock_a, clock_b = FakeClock(wall_a), FakeClock(wall_b)
        runs: list[Run] = []
        with process_time_zone(zone_a):
            for _ in range(earlier + 1):
                runs.append(run(replay_argv(case, out_a, "--json"), clock=clock_a))
        with process_time_zone(zone_b):
            runs.append(run(replay_argv(case, out_b, "--json"), clock=clock_b))
        assert [r.code for r in runs] == [0] * len(runs), [r.err for r in runs]
        assert len({r.out for r in runs}) == 1, "stdout differs between runs"
        result = json.loads(runs[-1].out)
        assert result["checked_at"] == as_of_text
        nppes = [v for v in result["source_versions"] if v["url"].startswith(NPPES_PREFIX)]
        assert nppes, "every demo listing sends at least one NPPES request"
        for version in result["source_versions"]:
            assert version["fetched_at"] == as_of_text, version
        if case["deactivation"]:
            assert any(not v["url"].startswith(NPPES_PREFIX) for v in result["source_versions"]), "the Deactivation File version is listed"
        assert result["replay"] == {"recorded": True, "manifest_sha256": sha256_bytes(case["manifest_bytes"]), "as_of": as_of_text}
        assert result["notes"][-1] == expected_note(as_of_text)
        for out, clock, outputs in ((out_a, clock_a, runs[:-1]), (out_b, clock_b, runs[-1:])):
            wall = utc_text(clock.now())
            store = LocalBlobStore(str(out))
            lines = [json.loads(store.get(k)[0]) for k in store.list("evidence/chain/")]
            anchors = [json.loads(store.get(k)[0]) for k in store.list("evidence/anchors/")]
            assert lines and all(line["ts"] == wall for line in lines), (wall, [line["ts"] for line in lines])
            assert anchors and all(a["published_at"] == wall for a in anchors)
            logs = [json.loads(line) for r in outputs for line in r.err.splitlines() if line.startswith("{")]
            assert logs and all(entry["ts"] == wall for entry in logs)
    assert no_network == []


# --- 02:13.12 manifest validation, one example per row -------------------------------------------------------

_OUT_NUMBERS = itertools.count()


def assert_refused(case: dict, *entry_parts: str, extra: tuple[str, ...] = ()) -> Run:
    """Exit 2 with the refusal naming the entry; a new --out is never created and an existing one is unchanged."""
    base = case["listing_path"].parent
    n = next(_OUT_NUMBERS)
    fresh = base / f"out-fresh-{n}"
    refused = run(replay_argv(case, fresh, *extra))
    assert refused.code == 2, refused
    assert REFUSED in refused.err, refused.err
    for part in entry_parts:
        assert part in refused.err, (part, refused.err)
    assert refused.out == ""
    assert not fresh.exists(), "--out was created by a refused replay"
    existing = base / f"out-existing-{n}"
    existing.mkdir()
    (existing / "kept.txt").write_text("kept", encoding="utf-8")
    before = tree_hash(existing)
    again = run(replay_argv(case, existing, *extra))
    assert again.code == 2 and tree_hash(existing) == before
    return refused


def rewrite(case: dict, change) -> dict:
    """Apply `change` to a copy of the case's manifest and write it; the other files stay as they are."""
    manifest = json.loads(json.dumps(case["manifest"]))
    change(manifest)
    write_manifest(case["replay_dir"], manifest)
    return case


def test_a_missing_replay_directory_or_manifest_is_refused(tmp_path: Path):
    """02:13.12 | The directory does not exist, or holds no replay-synthetic.json: the directory is named."""
    case = write_synthetic_case(tmp_path, "records-match")
    assert_refused({**case, "replay_dir": tmp_path / "replay-missing"}, "replay-missing")
    (case["replay_dir"] / "replay-synthetic.json").unlink()
    assert_refused(case, case["replay_dir"].name)


def test_a_manifest_that_is_not_a_utf8_json_object_or_is_over_1_mib_is_refused(tmp_path: Path):
    """02:13.12 | Not UTF-8, not JSON, not an object, or over 1 MiB: the manifest is named."""
    case = write_synthetic_case(tmp_path, "records-match")
    valid = case["manifest_bytes"]
    for data in (b"\xff\xfe" + valid, b"{not json", b"[]", b'"a string"', valid.rstrip(b"\n") + b" " * (1024 * 1024) + b"\n"):
        write_manifest(case["replay_dir"], data)
        assert_refused(case, "replay-synthetic.json")


def _del(path: list):
    def change(manifest):
        *parents, last = path
        target = manifest
        for p in parents:
            target = target[p]
        del target[last]
    return change


def _set(path: list, value):
    def change(manifest):
        *parents, last = path
        target = manifest
        for p in parents:
            target = target[p]
        target[last] = value
    return change


def test_a_missing_or_wrongly_typed_manifest_field_is_refused(tmp_path: Path):
    """02:13.12 | A field of the manifest table missing or of the wrong type: the field is named."""
    case = write_synthetic_case(tmp_path, "records-match")
    changes = [
        (_del(["as_of"]), "as_of"),
        (_set(["as_of"], 20261120), "as_of"),
        (_del(["classes"]), "classes"),
        (_set(["classes"], "taxonomy-classes-synthetic.csv"), "classes"),
        (_del(["classes", "sha256"]), "classes.sha256"),
        (_set(["classes", "file"], 5), "classes.file"),
        (_del(["requests"]), "requests"),
        (_set(["requests"], []), "requests"),
        (_set(["requests"], {"url": NPPES_PREFIX + "number=3000000059"}), "requests"),
        (_del(["requests", 0, "sha256"]), "requests[0].sha256"),
        (_del(["requests", 0, "reply"]), "requests[0].reply"),
        (_set(["requests", 0, "url"], 7), "requests[0].url"),
        (_set(["requests", 0, "url"], "http://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000059"), "requests[0].url"),
        (_set(["requests", 0, "reply"], None), "requests[0].reply"),
        (_set(["requests", 0, "sha256"], 12), "requests[0].sha256"),
    ]
    for change, field in changes:
        assert_refused(rewrite(case, change), field)


def test_an_as_of_that_is_not_a_utc_iso_8601_date_and_time_is_refused(tmp_path: Path):
    """02:13.12 | `as_of` must be YYYY-MM-DDTHH:MM:SSZ and a real UTC date and time: `as_of` is named."""
    case = write_synthetic_case(tmp_path, "records-match")
    for value in ("2026-11-20T12:00:00", "2026-11-20T12:00:00+00:00", "2026-11-20T12:00:00.000Z", "2026-02-30T12:00:00Z",
                  "2026-11-20T24:00:00Z", "2026-11-20 12:00:00Z", "20261120T120000Z", "2026-11-20t12:00:00z", ""):
        assert_refused(rewrite(case, _set(["as_of"], value)), "as_of")


def test_a_repeated_request_url_is_refused(tmp_path: Path):
    """02:13.12 | The same url twice: both indexes are named."""
    case = write_synthetic_case(tmp_path, "records-match")
    assert_refused(rewrite(case, lambda m: m["requests"].append(dict(m["requests"][0]))), "requests[0]", "requests[1]")


def test_a_named_file_that_is_missing_not_regular_absolute_backslashed_or_outside_is_refused(tmp_path: Path):
    """02:13.12 | A reply or classes file that does not exist, is not a regular file, is absolute, holds a backslash or
    resolves outside the replay directory (after following links): the entry is named."""
    case = write_synthetic_case(tmp_path, "records-match")
    replay_dir = case["replay_dir"]
    reply = case["manifest"]["requests"][0]["reply"]
    body = (replay_dir / reply).read_bytes()
    outside = tmp_path / "outside-synthetic.json"
    outside.write_bytes(body)
    (tmp_path / "classes-outside-synthetic.csv").write_bytes(SYNTHETIC_CLASSES_CSV)
    replies = [
        "replies/missing-synthetic.json",
        "replies",
        str((replay_dir / reply).resolve()),
        reply.replace("/", "\\"),
        "../outside-synthetic.json",
        "replies/../../outside-synthetic.json",
    ]
    link = replay_dir / "replies" / "link-synthetic.json"
    with contextlib.suppress(OSError, NotImplementedError):  # creating a link needs a privilege on some Windows setups
        link.symlink_to(outside)
    if link.is_symlink():
        replies.append("replies/link-synthetic.json")
    for name in replies:
        assert_refused(rewrite(case, _set(["requests", 0, "reply"], name)), "requests[0]")
    for name in ("missing-synthetic.csv", "replies", "../classes-outside-synthetic.csv",
                 str((replay_dir / "taxonomy-classes-synthetic.csv").resolve())):
        assert_refused(rewrite(case, _set(["classes", "file"], name)), "classes")


def test_a_named_file_whose_sha256_does_not_match_is_refused(tmp_path: Path):
    """02:13.12 | A reply or the classes file whose bytes do not match the recorded SHA-256: the entry is named."""
    case = write_synthetic_case(tmp_path, "records-match")
    wrong = sha256_bytes(b"other bytes")
    assert_refused(rewrite(case, _set(["requests", 0, "sha256"], wrong)), "requests[0]")
    assert_refused(rewrite(case, _set(["classes", "sha256"], wrong)), "classes")


def test_a_reply_over_5_mib_is_refused(tmp_path: Path):
    """02:13.12 | A reply file larger than 5 MiB, with its SHA-256 recorded correctly: the entry is named."""
    case = write_synthetic_case(tmp_path, "records-match")
    big = b" " * (MAX_REPLY_BYTES + 1)
    (case["replay_dir"] / "replies" / "big-synthetic.json").write_bytes(big)

    def change(manifest):
        manifest["requests"][0]["reply"] = "replies/big-synthetic.json"
        manifest["requests"][0]["sha256"] = sha256_bytes(big)
    assert_refused(rewrite(case, change), "requests[0]")


def test_a_request_npi_that_starts_with_1_or_2_is_refused(tmp_path: Path):
    """02:13.12 | A request URL whose number= value starts with 1 or 2, the only first digits NPPES issues, is refused
    with the entry named, so replay mode runs on synthetic NPIs only. The numbers are made up and pass the check digit."""
    case = write_synthetic_case(tmp_path, "records-match")
    for first9 in ("100000000", "200000000"):
        npi = luhn_npi(first9)
        assert_refused(rewrite(case, _set(["requests", 0, "url"], NPPES_PREFIX + "number=" + npi)), "requests[0]")


def _with_classes(case: dict, data: bytes) -> dict:
    (case["replay_dir"] / "taxonomy-classes-synthetic.csv").write_bytes(data)
    return rewrite(case, _set(["classes", "sha256"], sha256_bytes(data)))


def test_an_unusable_classes_file_is_refused(tmp_path: Path):
    """02:13.12, 02:13.11 | A classes file without the header code,class,rule, with a code that does not begin with SYN, or
    with a class outside the three: `classes` and the row number are named."""
    case = write_synthetic_case(tmp_path, "records-match")
    for data in (b"code,class\nSYNMH0001X,mental_health\n",
                 b"code,klass,rule\nSYNMH0001X,mental_health,synthetic demo code\n",
                 SYNTHETIC_CLASSES_CSV + b"2084P0800X,mental_health,synthetic demo code\n",
                 SYNTHETIC_CLASSES_CSV + b"SYNXX0001X,maybe,synthetic demo code\n"):
        refused = assert_refused(_with_classes(case, data), "classes")
        if data.startswith(b"code,class,rule\n"):
            assert re.search(r"row \d+", refused.err), refused.err


# --- 02:13.1, 02:13.9, 02:13.10, 02:13.11 -------------------------------------------------------------------


def test_replay_mode_never_builds_the_safe_transport(tmp_path: Path, monkeypatch, no_network):
    """02:13.1 | With --replay, SafeTransport is never constructed; a transport keyword together with --replay is a ValueError."""

    class Refused:
        def __init__(self, *args, **kwargs):
            raise AssertionError("SafeTransport was built in replay mode")

    monkeypatch.setattr(http_safe, "SafeTransport", Refused)
    case = write_synthetic_case(tmp_path, "records-match")
    r = run(replay_argv(case, tmp_path / "out"))
    assert r.code == 0, r.err
    assert first_line(r) == "Ghost Score 0 (RECORDS_MATCH). 10 reasons; see below."
    with pytest.raises(ValueError):
        main(replay_argv(case, tmp_path / "out-2"), transport=FakeTransport(api=FakeApi([])))
    assert no_network == []


def _live_argv(case: dict, out: Path, nucc: Path, *extra: str) -> list[str]:
    argv = ["check", "--listing", str(case["listing_path"]), "--out", str(out), "--nucc-dir", str(nucc)]
    return argv + list(extra)


def _nucc_with_synthetic_classes(tmp_path: Path) -> Path:
    nucc = tmp_path / "nucc"
    nucc.mkdir(exist_ok=True)
    (nucc / taxonomy_module.CLASSES_FILE).write_bytes(SYNTHETIC_CLASSES_CSV)
    return nucc


def _live_transport(case: dict) -> FakeTransport:
    (url, body), = case["replies"].items()
    return FakeTransport(script=[ok(url, body)])


def test_a_check_without_replay_builds_the_safe_transport_and_has_no_replay_object(tmp_path: Path, monkeypatch, no_network):
    """02:13.9 | Without --replay the CLI builds SafeTransport and uses the system clock; the result has no `replay` key;
    the live run writes the live marker (design, "Cache separation and the run-kind marker")."""
    case = write_synthetic_case(tmp_path, "records-match")
    built: list[dict] = []

    class LiveStandIn:  # stands in for SafeTransport so the live path runs with no network
        def __init__(self, *args, **kwargs):
            built.append(kwargs)
            self.inner = _live_transport(case)

        def fetch(self, url, **kwargs):
            return self.inner.fetch(url, **kwargs)

    monkeypatch.setattr(http_safe, "SafeTransport", LiveStandIn)
    out = tmp_path / "out"
    r = run(_live_argv(case, out, _nucc_with_synthetic_classes(tmp_path), "--json"))
    assert r.code == 0, r.err
    assert len(built) == 1, "the live path builds SafeTransport once"
    assert "replay" not in json.loads(r.out)
    marker = out / "run-kind.json"
    assert marker.is_file(), "the live run wrote no run-kind.json marker"
    assert marker.read_bytes() == canonical({"kind": "live"})
    assert no_network == []


def _committed_synonyms_version() -> str:
    data = files("unghost.check").joinpath("data/specialty-synonyms.csv").read_bytes()
    return hashlib.sha256(data).hexdigest()[:12]


def test_replay_mode_reads_no_nucc_files(tmp_path: Path, monkeypatch):
    """02:13.10 | Taxonomy.load and default_nucc_dir are never called; the synonyms version is the committed-only one; the
    output is the same whether or not a NUCC folder holds built files; --nucc-dir with --replay exits 2 and writes nothing."""
    case = write_synthetic_case(tmp_path, "records-match")

    def refuse(*args, **kwargs):
        raise AssertionError("replay mode read the NUCC taxonomy")

    with monkeypatch.context() as m:
        m.setattr(Taxonomy, "load", classmethod(refuse))
        m.setattr(cli_module, "default_nucc_dir", refuse)
        m.setattr(taxonomy_module, "default_nucc_dir", refuse)
        refused_reads = run(replay_argv(case, tmp_path / "out-1", "--json"))
    assert refused_reads.code == 0, refused_reads.err
    assert json.loads(refused_reads.out)["versions"]["synonyms"] == _committed_synonyms_version()

    empty, built = tmp_path / "nucc-empty", tmp_path / "nucc-built"
    empty.mkdir()
    built.mkdir()
    (built / taxonomy_module.CLASSES_FILE).write_bytes(b"code,class,rule\nSYNMH0001X,not_mental_health,built\n")
    (built / taxonomy_module.NUCC_SYNONYMS_FILE).write_bytes(b"normalized_text,claims_mental_health\nsynthetic psychology,yes\n")
    outputs = []
    for n, folder in enumerate((empty, built)):
        with monkeypatch.context() as m:
            m.setattr(cli_module, "default_nucc_dir", lambda folder=folder: folder)
            m.setattr(taxonomy_module, "default_nucc_dir", lambda folder=folder: folder)
            outputs.append(run(replay_argv(case, tmp_path / f"out-{n + 2}", "--json")))
    assert [r.code for r in outputs] == [0, 0]
    assert outputs[0].out == outputs[1].out == refused_reads.out

    combined = run(replay_argv(case, tmp_path / "out-nucc", "--nucc-dir", str(built)))
    assert combined.code == 2
    assert NUCC_REFUSAL in combined.err
    assert not (tmp_path / "out-nucc").exists()


def test_synthetic_classes_carry_the_synthetic_prefix_and_only_syn_codes_are_accepted(tmp_path: Path):
    """02:13.11 | versions.classes is synthetic/<12 hex>; a classes file with a code that does not begin with SYN exits 2."""
    case = write_synthetic_case(tmp_path, "records-match")
    r = run(replay_argv(case, tmp_path / "out", "--json"))
    assert r.code == 0, r.err
    classes = json.loads(r.out)["versions"]["classes"]
    assert classes.startswith("synthetic/")
    assert classes == "synthetic/" + sha256_bytes(SYNTHETIC_CLASSES_CSV)[:12]
    assert_refused(_with_classes(case, SYNTHETIC_CLASSES_CSV + b"2084P0800X,mental_health,a NUCC code\n"), "classes")


# --- 02:13.22 ------------------------------------------------------------------------------------------------


def test_a_replay_run_needs_no_aws_credentials(tmp_path: Path, monkeypatch, no_network):
    """02:13.22 | With every AWS_ variable removed and HOME and USERPROFILE pointed at an empty folder, so no credentials
    file can be found, a replay check succeeds and records no socket call. No repository tree hash is taken: a hook
    writing a file during the run would make it flake (design revision 6)."""
    for key in [k for k in os.environ if k.upper().startswith("AWS_")]:
        monkeypatch.delenv(key)
    home = tmp_path / "home-empty"
    home.mkdir()
    monkeypatch.setenv("HOME", str(home))
    monkeypatch.setenv("USERPROFILE", str(home))
    case = write_synthetic_case(tmp_path, "ghost-deactivated")
    r = run(replay_argv(case, tmp_path / "out"))
    assert r.code == 0, r.err
    assert first_line(r).startswith("Ghost Score 90 (GHOST).")
    assert list(home.iterdir()) == [], "the replay run wrote into the home folder"
    assert no_network == []


# --- 02:13.23 ------------------------------------------------------------------------------------------------


def _assert_shared_refusal(r: Run, out: Path, suggestion: str, before: str | None) -> None:
    assert r.code == 2, r
    assert SHARED in r.err, r.err
    assert f"--out {suggestion}" in r.err, r.err
    assert not Path(suggestion).exists(), "the suggested directory is a new one"
    assert tree_hash(out) == before, "a refused run changed --out"


def test_a_replay_run_is_refused_in_a_live_out_directory(tmp_path: Path):
    """02:13.23 | Live then replay: exit 2, a new directory named, --out unchanged."""
    case = write_synthetic_case(tmp_path, "records-match")
    out = tmp_path / "out"
    live = run(_live_argv(case, out, _nucc_with_synthetic_classes(tmp_path)), transport=_live_transport(case), clock=FakeClock(START))
    assert live.code == 0, live.err
    before = tree_hash(out)
    _assert_shared_refusal(run(replay_argv(case, out)), out, f"{out}-replay", before)


def test_a_live_run_is_refused_in_a_replay_out_directory(tmp_path: Path):
    """02:13.23 | Replay then live: exit 2, a new directory named, --out unchanged."""
    case = write_synthetic_case(tmp_path, "records-match")
    out = tmp_path / "out"
    assert run(replay_argv(case, out)).code == 0
    before = tree_hash(out)
    live = run(_live_argv(case, out, _nucc_with_synthetic_classes(tmp_path)), transport=_live_transport(case), clock=FakeClock(START))
    _assert_shared_refusal(live, out, f"{out}-live", before)


def test_a_replay_run_is_refused_in_an_out_directory_of_another_replay_manifest(tmp_path: Path):
    """02:13.23 | Replay with manifest A then manifest B: exit 2, a new directory named, --out unchanged."""
    case_a = write_synthetic_case(tmp_path, "records-match", name="replay-a")
    case_b = write_synthetic_case(tmp_path, "records-match", name="replay-b", as_of="2026-11-21T12:00:00Z")
    assert sha256_bytes(case_a["manifest_bytes"]) != sha256_bytes(case_b["manifest_bytes"])
    out = tmp_path / "out"
    assert run(replay_argv(case_a, out)).code == 0
    before = tree_hash(out)
    _assert_shared_refusal(run(replay_argv(case_b, out)), out, f"{out}-replay", before)


def test_a_replay_run_is_refused_in_an_out_directory_from_before_revision_6(tmp_path: Path):
    """02:13.23 | A directory holding raw/nppes/ and no run-kind.json is treated as live; with {out}-replay taken, the
    suggestion is {out}-replay-2."""
    case = write_synthetic_case(tmp_path, "records-match")
    out = tmp_path / "out"
    old = out / "raw" / "nppes" / "api" / ("a" * 64)
    old.mkdir(parents=True)
    (old / ("b" * 64 + ".json")).write_bytes(b'{"result_count":0,"results":[]}')
    Path(f"{out}-replay").mkdir()
    before = tree_hash(out)
    _assert_shared_refusal(run(replay_argv(case, out)), out, f"{out}-replay-2", before)


def test_same_kind_reruns_share_an_out_directory(tmp_path: Path):
    """02:13.23 | A replay run again with the same manifest, and a live run again, are both allowed into their own --out."""
    case = write_synthetic_case(tmp_path, "records-match")
    replay_out, live_out = tmp_path / "out-replay", tmp_path / "out-live"
    first, second = run(replay_argv(case, replay_out, "--json")), run(replay_argv(case, replay_out, "--json"))
    assert (first.code, second.code) == (0, 0) and first.out == second.out
    nucc = _nucc_with_synthetic_classes(tmp_path)
    for _ in range(2):
        live = run(_live_argv(case, live_out, nucc), transport=_live_transport(case), clock=FakeClock(START))
        assert live.code == 0, live.err


# --- synthetic NPIs ------------------------------------------------------------------------------------------


def test_every_synthetic_npi_passes_the_check_digit_and_starts_with_3():
    """02:13.15 | Every NPI the replay tests use (strategies_02.SYN_NPI) is accepted by normalize_listing, so it passes
    the check digit, and starts with 3, a first digit NPPES never issues."""
    for name, npi in SYN_NPI.items():
        listing = normalize_listing({"name": "Riley Synthetic", "specialty": "Psychologist", "address": "1 Synthetic Ave",
                                     "phone": "503-555-0101", "state": "OR", "npi": npi})
        assert listing.npi.value == npi, (name, npi, listing.npi)
        assert npi.startswith("3"), (name, npi)
