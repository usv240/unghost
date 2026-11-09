"""Tests for the structured logger (01:14.1). The full-run version is P1.47 in task 14."""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone

import pytest
from hypothesis import given
from hypothesis import strategies as st

from unghost.common.clock import FakeClock
from unghost.common.jsonlog import MAX_VALUE_CHARS, ForbiddenLogField, JsonLogger, scrub

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+")
QUERY = re.compile(r"https?://[^\s\"']*\?")


def logger(lines):
    return JsonLogger("probe", run_id="run-1", plan_year="2026",
                      clock=FakeClock(datetime(2026, 11, 8, 12, tzinfo=timezone.utc)), sink=lines.append)


def test_line_is_one_json_object_with_the_required_fields():
    lines = []
    logger(lines).info("probe_done", outcome="REACHABLE_VALID", attempt=2, duration_ms=1520)
    assert len(lines) == 1 and "\n" not in lines[0]
    record = json.loads(lines[0])
    assert record == {
        "ts": "2026-11-08T12:00:00Z", "level": "info", "event": "probe_done", "component": "probe",
        "run_id": "run-1", "plan_year": "2026", "outcome": "REACHABLE_VALID", "attempt": 2, "duration_ms": 1520,
    }


def test_bind_adds_context_without_changing_the_parent():
    lines = []
    parent = logger(lines)
    child = parent.bind(host="index.issuer-a.com", url_key_hash="ab" * 32)
    child.warning("retry")
    parent.error("failed")
    first, second = (json.loads(line) for line in lines)
    assert first["host"] == "index.issuer-a.com" and first["level"] == "warning"
    assert "host" not in second and second["level"] == "error"


@pytest.mark.parametrize("name", [
    "email", "tech_poc_email", "Email", "body", "response_body", "content", "payload", "query", "query_string",
    "token", "authorization", "cookie", "password", "secret", "api_key", "raw_url",
])
def test_field_names_that_suggest_personal_data_are_refused(name):
    with pytest.raises(ForbiddenLogField):
        logger([]).info("x", **{name: "value"})


@pytest.mark.parametrize("name", ["ts", "level", "component", "run_id"])
def test_reserved_names_cannot_be_overridden(name):
    with pytest.raises((ForbiddenLogField, TypeError)):
        logger([]).info("x", **{name: "other"})


@given(local=st.text("abcdefgh.0123_+-", min_size=1, max_size=10), domain=st.sampled_from(["issuer.org", "plan-a.example.com"]),
       before=st.text(max_size=20), after=st.text(max_size=20))
def test_email_addresses_in_values_are_scrubbed(local, domain, before, after):
    lines = []
    logger(lines).info("seen", detail=f"{before} {local}@{domain} {after}")
    assert not EMAIL.search(lines[0])
    assert local + "@" not in lines[0]


@given(host=st.sampled_from(["a.example.org", "b.example.net"]), path=st.text("abc/", max_size=8),
       query=st.text("abc=&123", min_size=1, max_size=15), fragment=st.text("xyz", max_size=4))
def test_url_query_strings_in_values_are_cut(host, path, query, fragment):
    lines = []
    logger(lines).info("fetched", url=f"https://{host}/{path}?{query}#{fragment}")
    record = json.loads(lines[0])
    assert "?" not in record["url"] and f"?{query}" not in record["url"] and "#" not in record["url"]
    assert record["url"].startswith(f"https://{host}/")


@given(st.text(max_size=3 * MAX_VALUE_CHARS))
def test_long_values_are_truncated(text):
    out = scrub(text)
    assert isinstance(out, str) and len(out) <= MAX_VALUE_CHARS + 20


def test_scrub_handles_nested_values_and_never_raises_on_odd_types():
    out = scrub({"a": ["x@example.org", 3, None, True], "b": object(), "c": b"\xff\xfe", "d": {1, 2}})
    text = json.dumps(out)
    assert "@" not in text
    assert out["a"][1:] == [3, None, True]


def test_unserializable_values_do_not_break_the_line():
    lines = []
    logger(lines).info("odd", thing=object(), data=b"\x00\x01")
    json.loads(lines[0])
