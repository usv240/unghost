"""Index_Prober: retries, budgets and the worker pool around SafeTransport (01:6, 01:8)."""

from __future__ import annotations


def probe_all(rows: list[dict], *, transport: object, store: object, clock: object, run_id: str,
              issuer_filter: set[str] | None = None) -> list[dict]:
    raise NotImplementedError("task 11.2")
