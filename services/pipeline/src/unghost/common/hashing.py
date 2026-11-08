"""Hashing helpers. `canonical` uses the JSON Canonicalization Scheme, RFC 8785 (01:11.3)."""

from __future__ import annotations

import hashlib


def sha256_hex(data: bytes) -> str:
    """Lower-case hex SHA-256 of `data`."""
    return hashlib.sha256(data).hexdigest()


def canonical(value: object) -> bytes:
    """RFC 8785 canonical JSON bytes of `value`."""
    raise NotImplementedError("task 2.3")
