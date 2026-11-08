"""Retry policy: exponential backoff with full jitter and Retry-After (01:8.1 to 01:8.3)."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RetryDecision:
    retry: bool
    wait_seconds: float
    retry_after_s: int | None


def decide(attempt: int, transient: bool, retry_after: str | None, jitter: float) -> RetryDecision:
    """Decide what follows attempt `attempt` (1-based). `jitter` is a uniform draw in [0, 1)."""
    raise NotImplementedError("task 9.2")
