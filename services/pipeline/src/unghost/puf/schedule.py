"""Pure planner: one request in flight per host, at most 20 hosts active (01:8.4)."""

from __future__ import annotations


def plan(urls_by_host: dict[str, list[str]], *, max_active_hosts: int) -> object:
    raise NotImplementedError("task 11.2")
