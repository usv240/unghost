"""The Build_Panel extractor (spec 04 task 8, design "Build panel"). Task 8.1 stub; task 8.2 implements it.

Validates: 04:19.2, 04:19.3, 04:19.4, 04:19.5, 04:19.7, 04:19.8, 04:19.10, 04:19.11, 04:19.12.
"""

from __future__ import annotations

from pathlib import Path


class ShipRefused(Exception):
    """The shipped text holds a finding; nothing is written."""

    def __init__(self, findings: list[tuple[str, str]]) -> None:
        super().__init__("; ".join(f"{row}: {kind}" for row, kind in findings))
        self.findings = findings


def parse_rows(text: str) -> list[dict[str, str]]:
    raise NotImplementedError


def revision_count(text: str) -> int | None:
    raise NotImplementedError


def extract(evidence: str, spec_files: dict[str, str], commit: str) -> dict:
    raise NotImplementedError


def main(argv: list[str] | None = None, env: dict[str, str] | None = None, repo: Path | None = None) -> int:
    raise NotImplementedError
