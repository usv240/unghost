"""Blob storage with write-once and compare-and-swap writes (spec 01 design, Storage layout)."""

from __future__ import annotations

from typing import Protocol


class PreconditionFailed(Exception):
    """A conditional write lost: the key existed (put_if_absent) or the ETag changed (put_if_match)."""


class BlobStore(Protocol):
    def get(self, key: str) -> tuple[bytes, str]: ...  # (bytes, etag)
    def exists(self, key: str) -> bool: ...
    def put_if_absent(self, key: str, data: bytes) -> str: ...  # returns etag
    def put_if_match(self, key: str, data: bytes, etag: str | None) -> str: ...
    def list(self, prefix: str) -> list[str]: ...


class LocalBlobStore:
    def __init__(self, root: str) -> None:
        self.root = root

    def get(self, key: str) -> tuple[bytes, str]:
        raise NotImplementedError("task 2.3")

    def exists(self, key: str) -> bool:
        raise NotImplementedError("task 2.3")

    def put_if_absent(self, key: str, data: bytes) -> str:
        raise NotImplementedError("task 2.3")

    def put_if_match(self, key: str, data: bytes, etag: str | None) -> str:
        raise NotImplementedError("task 2.3")

    def list(self, prefix: str) -> list[str]:
        raise NotImplementedError("task 2.3")


class S3BlobStore:
    def __init__(self, bucket: str, client: object | None = None) -> None:
        self.bucket = bucket
        self.client = client

    def get(self, key: str) -> tuple[bytes, str]:
        raise NotImplementedError("task 2.3")

    def exists(self, key: str) -> bool:
        raise NotImplementedError("task 2.3")

    def put_if_absent(self, key: str, data: bytes) -> str:
        raise NotImplementedError("task 2.3")

    def put_if_match(self, key: str, data: bytes, etag: str | None) -> str:
        raise NotImplementedError("task 2.3")

    def list(self, prefix: str) -> list[str]:
        raise NotImplementedError("task 2.3")
