"""Property P2.15 and the NPPES_Client examples: retries, the 30 second budget, request spacing and the cache.

A scripted transport stands in for SafeTransport and advances the fake clock by each response's delay,
honoring the total timeout it is given, as the real transport would.
"""

from __future__ import annotations

import json
import tempfile
import threading
import time
from datetime import UTC, datetime

from hypothesis import given
from hypothesis import strategies as st
from strategies_02 import (
    FakeApi,
    FakeTransport,
    api_body,
    error,
    nppes_record,
    ok,
    status,
    valid_npis,
)
from unghost.check.nppes import Budget, NppesClient, lookup_url
from unghost.common.clock import FakeClock
from unghost.common.storage import LocalBlobStore

START = datetime(2026, 11, 15, 17, 0, 0, tzinfo=UTC)
NPI = "1234567893"
URL = "https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1234567893"


def make(script=None, api=None, budget_s=30.0):
    tmp = tempfile.TemporaryDirectory()
    clock = FakeClock(START)
    transport = FakeTransport(api=api, script=script, clock=clock)
    client = NppesClient(LocalBlobStore(tmp.name), transport, clock, Budget(clock, budget_s), rng=lambda: 0.5)
    return tmp, clock, transport, client


responses = st.one_of(
    st.just(("ok", None)),
    st.sampled_from([("status", 503), ("status", 500), ("status", 429), ("status", 404)]),
    st.sampled_from([("error", "ConnectTimeout"), ("error", "ReadTimeout"), ("error", "TlsCertificateExpired")]),
)
retry_afters = st.one_of(st.none(), st.integers(0, 200).map(str))


def build(item, retry_after):
    kind, value = item
    if kind == "ok":
        return ok(URL, api_body([nppes_record(NPI, first="Ana", last="Lee")]))
    if kind == "status":
        return status(URL, value, {"retry-after": retry_after} if retry_after is not None and value in (429, 503) else {})
    return error(URL, value)


@given(items=st.lists(st.tuples(st.floats(0, 45), responses, retry_afters), min_size=1, max_size=4))
def test_p2_15_a_lookup_never_runs_past_the_budget(items):
    """P2.15 | Validates: 02:2.2, 02:11.2, 02:11.3 | Slow responses, transient failures and Retry-After against a fake clock."""
    script = [(delay, build(item, ra)) for delay, item, ra in items]
    tmp, clock, transport, client = make(script)
    try:
        outcome = client.lookup(NPI)
        assert clock.monotonic() <= 30.0 + 1e-9, "the check waited past its budget"
        assert len(transport.urls) <= 3
        assert all(b - a >= 1.0 - 1e-9 for a, b in zip(transport.starts, transport.starts[1:])), "requests closer than 1 second"
        if outcome.status == "failed" and outcome.error_class == "BUDGET" and outcome.retry_after_s is not None:
            used = len(transport.urls)
            delay = script[min(used, len(script)) - 1][0]  # the last scripted answer repeats
            last_end = transport.starts[-1] + delay
            assert clock.monotonic() <= last_end + 1e-9, "a Retry-After beyond the budget must not be waited for"
            assert outcome.retry_after_s > 0
        assert outcome.status in ("active", "empty", "failed")
    finally:
        tmp.cleanup()


def test_p2_15_a_retry_after_longer_than_the_time_left_ends_the_lookup_without_waiting():
    tmp, clock, transport, client = make([(10.0, status(URL, 503, {"retry-after": "25"})), (0.0, status(URL, 200))])
    try:
        outcome = client.lookup(NPI)
        assert (outcome.status, outcome.error_class, outcome.retry_after_s) == ("failed", "BUDGET", 25)
        assert clock.monotonic() == 10.0 and len(transport.urls) == 1
    finally:
        tmp.cleanup()


def test_p2_15_a_retry_after_within_the_budget_is_honored():
    body = api_body([nppes_record(NPI, first="Ana", last="Lee")])
    tmp, _clock, transport, client = make([(0.0, status(URL, 429, {"retry-after": "4"})), (0.0, ok(URL, body))])
    try:
        outcome = client.lookup(NPI)
        assert outcome.status == "active" and transport.starts[1] - transport.starts[0] >= 4.0
    finally:
        tmp.cleanup()


@given(npi=valid_npis, hours=st.floats(0, 48))
def test_p2_15_a_stored_answer_younger_than_24_hours_is_reused(npi, hours):
    """P2.15 | Validates: 02:2.3"""
    api = FakeApi([nppes_record(npi, first="Ana", last="Lee")])
    tmp, clock, transport, client = make(api=api, budget_s=10**6)
    try:
        first = client.lookup(npi)
        clock.sleep(hours * 3600)
        second = NppesClient(client.store, transport, clock, Budget(clock, 30), rng=lambda: 0.5).lookup(npi)
        assert len(transport.urls) == (1 if hours * 3600 < 86400 else 2)
        assert first.status == second.status == "active"
        if hours * 3600 < 86400:
            assert second.ref == first.ref
    finally:
        tmp.cleanup()


def test_p2_15_one_request_in_flight_across_threads():
    """P2.15 | Validates: 02:2.3"""
    records = [nppes_record(f"{i:09d}0", first="A", last="B") for i in range(6)]

    class SlowTransport(FakeTransport):
        def fetch(self, url, *, accept="application/json", limits=None):
            self.in_flight += 1
            self.max_in_flight = max(self.max_in_flight, self.in_flight)
            try:
                time.sleep(0.01)
                self.urls.append(url)
                return ok(url, self.api.answer(url))
            finally:
                self.in_flight -= 1

    tmp = tempfile.TemporaryDirectory()
    try:
        clock = FakeClock(START)
        transport = SlowTransport(api=FakeApi(records))
        client = NppesClient(LocalBlobStore(tmp.name), transport, clock, Budget(clock, 10**6), rng=lambda: 0.5)
        threads = [threading.Thread(target=client.lookup, args=(r["number"],)) for r in records]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        assert transport.max_in_flight == 1 and len(transport.urls) == 6
    finally:
        tmp.cleanup()


# --- examples for the client -------------------------------------------------------------------------


def test_the_lookup_request_url_is_the_documented_form():
    """02:2.1"""
    assert lookup_url(NPI) == URL
    tmp, _clock, transport, client = make(api=FakeApi([]))
    try:
        assert client.lookup(NPI).status == "empty" and transport.urls == [URL]
    finally:
        tmp.cleanup()


def test_an_unexpected_body_is_a_failed_lookup_but_is_still_stored():
    """02:2.4, 02:2.5"""
    for body in (b"<html>busy</html>", json.dumps({"Errors": [{"description": "x"}]}).encode(), b'{"result_count": "1", "results": []}'):
        tmp, _clock, _transport, client = make([(0.0, ok(URL, body))])
        try:
            outcome = client.lookup(NPI)
            assert (outcome.status, outcome.error_class) == ("failed", "UNEXPECTED_RESPONSE")
            assert outcome.ref is not None and client.store.get(outcome.ref["key"])[0] == body
        finally:
            tmp.cleanup()


def test_a_body_is_stored_content_addressed_and_listed_as_new():
    """02:2.5"""
    body = api_body([nppes_record(NPI, first="Ana", last="Lee")])
    tmp, _clock, _transport, client = make([(0.0, ok(URL, body))])
    try:
        outcome = client.lookup(NPI)
        assert outcome.ref["sha256"] in outcome.ref["key"] and client.store.get(outcome.ref["key"])[0] == body
        assert [ref["key"] for ref in client.new_bodies] == [outcome.ref["key"]]
        assert client.versions[0]["url"] == URL and client.versions[0]["bytes"] == len(body)
    finally:
        tmp.cleanup()


def test_p2_15_two_different_requests_start_at_least_a_second_apart():
    """P2.15 | Validates: 02:2.3 | The spacing holds between requests, not only between retries."""
    api = FakeApi([nppes_record(NPI, first="Ana", last="Lee"), nppes_record("1234567801", first="Bo", last="Park")])
    tmp, _clock, transport, client = make(api=api)
    try:
        client.lookup(NPI)
        client.lookup("1234567801")
        client.search({"first_name": "ana", "last_name": "lee", "state": "TX"})
        assert len(transport.starts) == 3
        assert all(b - a >= 1.0 for a, b in zip(transport.starts, transport.starts[1:]))
    finally:
        tmp.cleanup()
