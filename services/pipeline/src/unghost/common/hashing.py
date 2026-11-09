"""Hashing helpers. `canonical` uses the JSON Canonicalization Scheme, RFC 8785 (01:11.3)."""

from __future__ import annotations

import hashlib

import rfc8785


def sha256_hex(data: bytes) -> str:
    """Lower-case hex SHA-256 of `data`."""
    return hashlib.sha256(data).hexdigest()


def canonical(value: object) -> bytes:
    """RFC 8785 canonical JSON bytes of `value`.

    Raises rfc8785.CanonicalizationError for values JCS cannot represent: NaN, infinities,
    and integers beyond +/- (2**53 - 1). Numbers are never rounded silently.
    """
    return rfc8785.dumps(value)


def canonical_sha256(value: object) -> str:
    """Lower-case hex SHA-256 of the RFC 8785 canonical bytes of `value`."""
    return sha256_hex(canonical(value))
