"""Field normalizers for MR-PUF rows (01:3, 01:4.2). Pure functions."""

from __future__ import annotations


def tech_poc_domain(value: str | None) -> str | None:
    """Lower-cased domain from a Tech POC Email cell.

    Reads the text after the last "@", or the whole value when it has no "@" (as in a
    redacted fixture). Valid only if it contains a dot and no whitespace; otherwise None,
    which the parser records as MISSING_TECH_POC_DOMAIN (01:3.8).
    """
    if value is None:
        return None
    candidate = value.rsplit("@", 1)[-1].strip().lower()
    if not candidate or "." not in candidate or any(ch.isspace() for ch in candidate):
        return None
    return candidate


def normalize_state(value: str | None) -> tuple[str | None, list[str]]:
    raise NotImplementedError("task 6.2")


def normalize_issuer_id(raw_text: str | None, raw_type: str) -> tuple[str | None, list[str]]:
    raise NotImplementedError("task 6.2")


def normalize_index_url(value: str | None) -> tuple[str | None, list[str]]:
    raise NotImplementedError("task 6.2")


def url_key(url: str) -> str:
    raise NotImplementedError("task 6.2")
