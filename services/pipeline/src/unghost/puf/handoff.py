"""Handoff_Publisher: provider and plan file messages for spec 02 (01:10)."""

from __future__ import annotations


def idempotency_key(plan_year: str, issuer_id: str, kind: str, url: str, index_sha256: str) -> str:
    raise NotImplementedError("task 13.2")


def build_messages(findings: list[dict], probes: list[dict], *, run_id: str) -> list[dict]:
    raise NotImplementedError("task 13.2")


def publish(messages: list[dict], *, store: object, queue: object, run_prefix: str) -> list[str]:
    raise NotImplementedError("task 13.2")
