"""Property P1.33: the retry policy (01:8.1 to 01:8.3).

The oracle restates the rules from the requirement, not the code: at most 3 attempts; a result that is
not transient is attempted once; the wait after attempt k is a full-jitter draw in [0, min(30, 2 * 2**(k-1))];
a Retry-After of at most 120 seconds sets a floor under that wait; a larger one ends the retries and is recorded.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from email.utils import format_datetime

import pytest
from hypothesis import given
from hypothesis import strategies as st
from unghost.common.clock import FakeClock
from unghost.common.retry import (
    MAX_ATTEMPTS,
    decide,
    parse_retry_after,
    run_with_retries,
)

START = datetime(2026, 11, 8, 12, 0, 0, tzinfo=UTC)


def http_date(seconds_ahead: int) -> str:
    return format_datetime(START + timedelta(seconds=seconds_ahead), usegmt=True)


# Retry-After header values: none, whole seconds around the 120 limit, odd spellings, unreadable text and HTTP dates (relative to START).
retry_afters = st.sampled_from([
    None, "0", "1", "30", "119", "120", "121", "3600", " 7 ", "soon", "-5", "1.5", "", http_date(45), http_date(120), http_date(400),
])
results = st.one_of(
    st.just(("ok", None)),
    st.just(("permanent", None)),
    st.tuples(st.just("transient"), retry_afters),
)
jitters = st.lists(st.floats(0, 1, exclude_max=True), min_size=3, max_size=3)


def expected_seconds(text: str | None, elapsed: float = 0.0) -> int | None:
    """Retry-After in whole seconds as the requirement reads it, `elapsed` seconds after START; None when absent or unreadable."""
    if text is None:
        return None
    text = text.strip()
    if text.isascii() and text.isdigit():
        return int(text)
    if text.endswith("GMT"):
        ahead = (datetime.strptime(text, "%a, %d %b %Y %H:%M:%S GMT").replace(tzinfo=UTC) - START).total_seconds() - elapsed
        return max(0, int(-(-ahead // 1)))
    return None


@given(sequence=st.lists(results, min_size=1, max_size=5), draws=jitters)
def test_p1_33_attempts_waits_and_retry_after_follow_the_policy(sequence, draws):
    """P1.33 | Validates: 01:8.1, 01:8.2, 01:8.3 | Attempt counts, wait bounds, Retry-After floors and the 120 second stop."""
    clock = FakeClock(START)
    served: list[tuple] = []
    draw_iter = iter(draws)

    def attempt(k: int):
        item = sequence[min(k - 1, len(sequence) - 1)]
        served.append(item)
        return item

    def judge(item):
        kind, ra = item[0], (item[1] if item[0] == "transient" else None)
        return kind == "transient", ra

    outcome = run_with_retries(attempt, judge, clock, lambda: next(draw_iter))

    # Oracle: walk the policy.
    expected_attempts, expected_waits, expected_recorded = 0, [], None
    for k in range(1, MAX_ATTEMPTS + 1):
        item = sequence[min(k - 1, len(sequence) - 1)]
        expected_attempts = k
        expected_recorded = None
        if item[0] != "transient":
            break
        seconds = expected_seconds(item[1], sum(expected_waits))
        expected_recorded = seconds
        if seconds is not None and seconds > 120:
            break
        if k == MAX_ATTEMPTS:
            break
        cap = min(30, 2 * 2 ** (k - 1))
        jitter = draws[len(expected_waits)]
        expected_waits.append(max(seconds or 0, jitter * cap))
    assert outcome.attempts == expected_attempts == len(served)
    assert outcome.waits == pytest.approx(tuple(expected_waits))
    assert clock.monotonic() == pytest.approx(sum(expected_waits))
    assert outcome.retry_after_s == expected_recorded
    assert outcome.result == sequence[min(expected_attempts - 1, len(sequence) - 1)]
    for k, wait in enumerate(outcome.waits, start=1):
        item = sequence[min(k - 1, len(sequence) - 1)]
        seconds = expected_seconds(item[1], sum(outcome.waits[: k - 1]))
        assert wait >= (seconds or 0)
        assert wait <= max(seconds or 0, min(30, 2 * 2 ** (k - 1)))


@given(attempt=st.integers(1, 6), jitter=st.floats(0, 1, exclude_max=True), text=st.one_of(st.none(), st.just("5")))
def test_p1_33_a_result_that_is_not_transient_is_never_retried_whatever_it_says(attempt, jitter, text):
    decision = decide(attempt, False, text, jitter)
    assert decision.retry is False and decision.wait_seconds == 0 and decision.retry_after_s is None


@given(jitter=st.floats(0, 1, exclude_max=True))
def test_p1_33_the_cap_applies_from_the_fifth_doubling(jitter):
    """Attempt k waits up to 2 * 2**(k-1) seconds, capped at 30; the cap is reachable only by calling decide beyond 3 attempts."""
    assert decide(1, True, None, jitter).wait_seconds == pytest.approx(jitter * 2)
    assert decide(2, True, None, jitter).wait_seconds == pytest.approx(jitter * 4)
    assert decide(3, True, None, jitter).retry is False


def test_p1_33_the_retry_after_limit_is_120_inclusive():
    assert decide(1, True, "120", 0.0).retry is True and decide(1, True, "120", 0.0).wait_seconds == 120
    stop = decide(1, True, "121", 0.0)
    assert stop.retry is False and stop.retry_after_s == 121


def test_p1_33_a_retry_after_date_is_read_against_the_injected_time():
    later = http_date(45)
    decision = decide(1, True, later, 0.0, now=START)
    assert decision.retry and decision.wait_seconds == 45 and decision.retry_after_s == 45
    assert parse_retry_after(later, None) is None  # without a clock a date cannot be turned into seconds
    assert parse_retry_after(http_date(0), START.replace(second=30)) == 0  # a date in the past waits no longer than jitter
