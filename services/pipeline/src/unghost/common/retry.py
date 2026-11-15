"""Retry policy: exponential backoff with full jitter and Retry-After (01:8.1 to 01:8.3). Pure; time comes from the caller.

Attempt k (1-based) that ends transient waits uniform(0, min(30, 2 * 2**(k-1))) seconds. A Retry-After on the result
(seconds or an HTTP date) is a floor under that wait when it is at most 120 seconds; above 120 seconds there is no
further attempt and the value is recorded. At most 3 attempts. A result that is not transient is attempted once.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from typing import Generic, TypeVar

from unghost.common.clock import Clock

MAX_ATTEMPTS = 3
BACKOFF_BASE_S = 2
BACKOFF_CAP_S = 30
RETRY_AFTER_CAP_S = 120

T = TypeVar("T")


@dataclass(frozen=True)
class RetryDecision:
    retry: bool
    wait_seconds: float
    retry_after_s: int | None  # the Retry-After value read from the result, recorded whether or not it was honored


def parse_retry_after(value: str | None, now: datetime | None) -> int | None:
    """Whole seconds from a Retry-After value: digits, or an HTTP date read against `now`. None if absent or unreadable."""
    if value is None:
        return None
    text = value.strip()
    if text.isascii() and text.isdigit():
        return int(text)
    if now is None or not text:
        return None
    try:
        moment = parsedate_to_datetime(text)
    except (TypeError, ValueError, IndexError):
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return max(0, math.ceil((moment - now).total_seconds()))


def decide(
    attempt: int, transient: bool, retry_after: str | None, jitter: float, *, now: datetime | None = None
) -> RetryDecision:
    """Decide what follows attempt `attempt` (1-based). `jitter` is a uniform draw in [0, 1)."""
    if not transient:
        return RetryDecision(False, 0.0, None)
    seconds = parse_retry_after(retry_after, now)
    if seconds is not None and seconds > RETRY_AFTER_CAP_S:
        return RetryDecision(False, 0.0, seconds)
    if attempt >= MAX_ATTEMPTS:
        return RetryDecision(False, 0.0, seconds)
    backoff = jitter * min(BACKOFF_CAP_S, BACKOFF_BASE_S * 2 ** (attempt - 1))
    return RetryDecision(True, max(float(seconds or 0), backoff), seconds)


@dataclass(frozen=True)
class RetryRun(Generic[T]):
    result: T  # the last attempt's result
    attempts: int
    waits: tuple[float, ...]  # the waits taken between attempts, in order
    retry_after_s: int | None  # from the last transient result, when it carried a readable Retry-After


def run_with_retries(
    attempt: Callable[[int], T],
    judge: Callable[[T], tuple[bool, str | None]],
    clock: Clock,
    rng: Callable[[], float],
) -> RetryRun[T]:
    """Call `attempt(k)` until the policy stops. `judge(result)` returns (transient, Retry-After text or None)."""
    waits: list[float] = []
    k = 0
    while True:
        k += 1
        result = attempt(k)
        transient, retry_after = judge(result)
        decision = decide(k, transient, retry_after, rng() if transient else 0.0, now=clock.now())
        if not decision.retry:
            return RetryRun(result, k, tuple(waits), decision.retry_after_s)
        waits.append(decision.wait_seconds)
        clock.sleep(decision.wait_seconds)
