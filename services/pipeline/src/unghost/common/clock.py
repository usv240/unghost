"""Injected time. Pure code never calls the system clock (testing.md)."""

from __future__ import annotations

from datetime import datetime
from typing import Protocol


class Clock(Protocol):
    def now(self) -> datetime: ...  # timezone-aware UTC
    def monotonic(self) -> float: ...
    def sleep(self, seconds: float) -> None: ...


class SystemClock:
    def now(self) -> datetime:
        raise NotImplementedError("task 2.3")

    def monotonic(self) -> float:
        raise NotImplementedError("task 2.3")

    def sleep(self, seconds: float) -> None:
        raise NotImplementedError("task 2.3")


class FakeClock:
    def __init__(self, start: datetime) -> None:
        self.start = start

    def now(self) -> datetime:
        raise NotImplementedError("task 2.3")

    def monotonic(self) -> float:
        raise NotImplementedError("task 2.3")

    def sleep(self, seconds: float) -> None:
        raise NotImplementedError("task 2.3")
