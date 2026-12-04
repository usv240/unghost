"""Properties P9.1 to P9.3: the field study script (spec 09, component 1).

No test touches the network: transports, the clock and sleep are fakes. Every NPI-like value here is generated.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from dataclasses import dataclass, field
from pathlib import Path

from hypothesis import example, given
from hypothesis import strategies as st

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("field_study", ROOT / "scripts/field_study.py")
field_study = importlib.util.module_from_spec(_spec)
sys.modules["field_study"] = field_study
_spec.loader.exec_module(field_study)

SOURCES = {"https://npiregistry.cms.hhs.gov/api/?version=2.1",
           "https://download.cms.gov/nppes/NPPES_Deactivated_NPI_Report_110926_V2.zip"}
hex64 = st.text("0123456789abcdef", min_size=64, max_size=64)
counts = st.dictionaries(st.from_regex(r"[a-z_]{1,12}", fullmatch=True), st.integers(0, 999_999_999), max_size=6)


@given(counts, st.lists(hex64, max_size=3), st.sampled_from(sorted(SOURCES)))
def test_p9_1_summary_of_counts_is_safe(numbers, hashes, url):
    """P9.1 | Validates: 09:1.4, 09:1.5 | Counts, SHA-256 values and the source URLs pass."""
    text = json.dumps({"counts": numbers, "sha256": hashes, "url": url}, indent=2)
    assert field_study.summary_is_safe(text, SOURCES)


@given(counts, st.from_regex(r"[0-9]{10,12}", fullmatch=True), st.sampled_from(["prefix ", "", "npi:", "x"]))
@example({}, "1234567893", "")
def test_p9_1_ten_digits_are_refused(numbers, digits, before):
    """P9.1 | Validates: 09:1.4, 09:1.5 | A run of 10 or more digits outside a SHA-256 is refused."""
    text = json.dumps({"counts": numbers, "note": before + digits})
    assert not field_study.summary_is_safe(text, SOURCES)


@given(st.from_regex(r"https://[a-z]{1,10}\.example/[a-z0-9]{0,10}", fullmatch=True),
       st.from_regex(r"[a-z]{1,8}@[a-z]{1,8}\.example", fullmatch=True))
def test_p9_1_other_urls_and_addresses_are_refused(url, mail):
    """P9.1 | Validates: 09:1.4, 09:1.5 | A URL that is not a source, or an @, is refused."""
    assert not field_study.summary_is_safe(json.dumps({"page": url}), SOURCES)
    assert not field_study.summary_is_safe(json.dumps({"contact": mail}), SOURCES)


json_values = st.recursive(st.none() | st.booleans() | st.integers() | st.text(max_size=8),
                           lambda inner: st.lists(inner, max_size=3) | st.dictionaries(st.text(max_size=5), inner, max_size=3),
                           max_leaves=8)
objects = st.dictionaries(st.text(max_size=6), json_values, max_size=4)


@given(st.lists(objects, max_size=6), st.sampled_from(["", " ", "\n ", "\r\n  "]), st.booleans(), st.data())
@example([{"a": 1}], "", False, None)
def test_p9_2_a_cut_file_gives_its_complete_objects(items, space, ascii_only, data):
    """P9.2 | Validates: 09:1.1 | The prefix of a JSON array yields exactly the objects that end before the cut."""
    raw, ends = b"[" + space.encode(), []
    for i, item in enumerate(items):
        if i:
            raw += b"," + space.encode()
        raw += json.dumps(item, ensure_ascii=ascii_only).encode("utf-8")
        ends.append(len(raw))
    raw += space.encode() + b"]"
    cut = len(raw) if data is None else data.draw(st.integers(0, len(raw)))
    got = list(field_study.iter_json_array(raw[:cut]))
    complete = [item for item, end in zip(items, ends) if end <= cut]
    # an object cut exactly at its end can still parse when its last byte closes it; it is then complete
    assert got == complete

@dataclass
class Result:
    status: int | None
    body: bytes | None
    error_class: str | None = None


@dataclass
class FakeTransport:
    robots: dict[str, Result]
    clock: list[float]
    fetched: list[tuple[str, float]] = field(default_factory=list)

    def fetch(self, url: str, *, accept: str = "application/json", limits=None):
        self.fetched.append((url, self.clock[0]))
        if url.endswith("/robots.txt"):
            return self.robots[url.rsplit("/", 1)[0]]
        return Result(200, b"[]")


robots_answers = st.one_of(
    st.builds(lambda rules: Result(200, rules.encode()), st.sampled_from([
        "User-agent: *\nDisallow: /private\n", "User-agent: *\nDisallow: /\n", "User-agent: *\nAllow: /\n", ""])),
    st.builds(lambda s: Result(s, b""), st.sampled_from([401, 403, 404, 410, 500, 503])),
    st.just(Result(None, None, "dns_name_not_found")),
)


@given(st.lists(st.tuples(st.sampled_from(["https://a.example", "https://b.example"]),
                          st.sampled_from(["/", "/private/x", "/public/y"])), min_size=1, max_size=8),
       robots_answers, robots_answers, st.floats(1.0, 3.0), st.lists(st.floats(0, 2), min_size=8, max_size=8))
def test_p9_3_robots_and_spacing_hold(paths, robots_a, robots_b, interval, steps):
    """P9.3 | Validates: 09:1.3 | No disallowed URL is fetched, and requests are at least the interval apart."""
    clock = [0.0]

    def sleep(seconds):
        clock[0] += seconds

    transport = FakeTransport({"https://a.example": robots_a, "https://b.example": robots_b}, clock)
    polite = field_study.Polite(interval, whole=transport, prefix=transport, monotonic=lambda: clock[0], sleep=sleep)
    for (origin, path), step in zip(paths, steps):
        polite.get(origin + path)
        clock[0] += step
    times = [t for _, t in transport.fetched]
    assert all(b - a >= interval - 1e-9 for a, b in zip(times, times[1:]))
    for url, _ in transport.fetched:
        if url.endswith("/robots.txt"):
            continue
        origin = url.rsplit("/", 2)[0] if url.count("/") > 3 else url
        answer = robots_a if url.startswith("https://a.example") else robots_b
        if answer.status is None or answer.status in (401, 403) or (answer.status or 0) >= 500:
            raise AssertionError(f"{url} was fetched though robots.txt was unavailable ({answer.status})")
        if answer.status == 200:
            rules = answer.body.decode()
            assert not ("Disallow: /\n" in rules and "Disallow: /p" not in rules), url
            assert not ("Disallow: /private" in rules and "/private" in url), url
