"""Example tests for the injected clock (testing.md: pure code never calls the system clock)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from unghost.common.clock import FakeClock, SystemClock, format_utc

START = datetime(2026, 11, 8, 12, 0, 0, tzinfo=timezone.utc)


def test_fake_clock_sleep_advances_time_without_waiting():
    clock = FakeClock(START)
    clock.sleep(90)
    assert clock.now() == START + timedelta(seconds=90)
    assert clock.monotonic() == 90.0


def test_fake_clock_advance_and_sleep_agree():
    clock = FakeClock(START)
    clock.advance(10)
    clock.sleep(5.5)
    assert clock.monotonic() == 15.5
    assert clock.now() == START + timedelta(seconds=15.5)


def test_fake_clock_refuses_negative_sleep_and_naive_start():
    with pytest.raises(ValueError):
        FakeClock(START).sleep(-1)
    with pytest.raises(ValueError):
        FakeClock(datetime(2026, 1, 1))


def test_system_clock_is_utc_aware_and_monotonic():
    clock = SystemClock()
    assert clock.now().utcoffset() == timedelta(0)
    first = clock.monotonic()
    clock.sleep(0)
    assert clock.monotonic() >= first


def test_format_utc_converts_and_truncates():
    eastern = timezone(timedelta(hours=-5))
    assert format_utc(datetime(2026, 11, 8, 7, 0, 0, 999999, tzinfo=eastern)) == "2026-11-08T12:00:00Z"
    with pytest.raises(ValueError):
        format_utc(datetime(2026, 11, 8, 7, 0, 0))
