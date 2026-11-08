"""Finding_Builder: one issuer file finding per row, and the run summary (01:9). Pure."""

from __future__ import annotations


def build_findings(rows: list[dict], probes: list[dict], *, source_evidence_seq: int,
                   previous_summary: dict | None) -> tuple[list[dict], dict]:
    raise NotImplementedError("task 12.2")
