"""Blob storage with write-once and compare-and-swap writes (spec 01 design, Storage layout).

Two kinds of write exist. `put_if_absent` creates an object that is never changed again
(raw archives, index bodies, evidence slots). `put_if_match` replaces a mutable object
(the manifest, the evidence head hint) only if its ETag is still the one the caller read;
an ETag of None means "the object must not exist yet". ETags are opaque strings.

`LocalBlobStore` and `S3BlobStore` follow the same contract (tested in
services/pipeline/tests/test_blobstore_contract.py).

LocalBlobStore notes (it backs `unghost ... --out <dir>` and the tests):
- put_if_absent writes a temporary file, then hard-links it to the final name. The link
  fails if the name exists, so creation is atomic and readers never see partial data.
- put_if_match replaces atomically with os.replace under a lock held by the store object.
  Two processes could race on one mutable key, but the per-plan-year run lock (task 9)
  already allows only one run per manifest, so that case does not arise.
- The ETag is the SHA-256 of the content. Rewriting identical bytes keeps the same ETag,
  which is harmless for the manifest and the head hint (a no-op replace).
- It is not crash-durable (no fsync); local mode is for reruns, not for authoritative state.
- On case-insensitive file systems (Windows, macOS default) keys that differ only by case,
  such as 'A' and 'a/z', collide. S3 keeps them apart. Every key the pipeline writes is lower case.
"""

from __future__ import annotations

import hashlib
import os
import re
import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Protocol, TypedDict

from unghost.common.clock import format_utc
from unghost.common.hashing import sha256_hex

KEY_MAX_BYTES = 1024
TMP_DIR = ".unghost-tmp"
_FORBIDDEN_CHARS = set('\\:*?"<>|')
_WINDOWS_RESERVED = {"con", "prn", "aux", "nul", *(f"com{i}" for i in range(1, 10)), *(f"lpt{i}" for i in range(1, 10))}
_HEX64 = re.compile(r"[0-9a-f]{64}")


class StorageError(Exception):
    pass


class PreconditionFailed(StorageError):
    """A conditional write lost: the key existed (put_if_absent) or the ETag changed (put_if_match)."""


class NoSuchKey(StorageError, KeyError):
    pass


class InvalidKey(StorageError, ValueError):
    pass


class ContentMismatch(StorageError):
    """An object stored under a content-addressed key holds different bytes than its key says."""


class BlobStore(Protocol):
    def get(self, key: str) -> tuple[bytes, str]: ...  # (bytes, etag)
    def exists(self, key: str) -> bool: ...
    def put_if_absent(self, key: str, data: bytes) -> str: ...  # returns etag
    def put_if_match(self, key: str, data: bytes, etag: str | None) -> str: ...
    def list(self, prefix: str) -> list[str]: ...


def _check_segments(path: str, *, whole_key: bool) -> None:
    segments = path.split("/")
    if whole_key and path.endswith("/"):
        raise InvalidKey(f"A key must not end with '/': {path!r}")
    for segment in segments:
        if segment in ("", ".", ".."):
            raise InvalidKey(f"Empty, '.' and '..' path segments are not allowed: {path!r}")
        if segment == TMP_DIR:
            raise InvalidKey(f"{TMP_DIR!r} is reserved: {path!r}")
        if segment.endswith((".", " ")):
            raise InvalidKey(f"Segments must not end with '.' or a space (Windows): {path!r}")
        if segment.split(".", 1)[0].rstrip().lower() in _WINDOWS_RESERVED:
            raise InvalidKey(f"Segment names a Windows device: {path!r}")


def validate_key(key: str) -> str:
    """Return `key` if it is safe for both stores, else raise InvalidKey.

    Keys are '/'-separated, at most 1024 UTF-8 bytes, relative, and free of control
    characters and of \\ : * ? " < > |, so the same key is valid on S3 and on any local
    file system and can never point outside the store.
    """
    if not isinstance(key, str) or not key:
        raise InvalidKey("A key must be a non-empty string.")
    try:
        encoded = key.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise InvalidKey("A key must be valid Unicode.") from exc
    if len(encoded) > KEY_MAX_BYTES:
        raise InvalidKey(f"A key must be at most {KEY_MAX_BYTES} bytes in UTF-8.")
    if key.startswith("/"):
        raise InvalidKey(f"A key must be relative: {key!r}")
    for ch in key:
        if ord(ch) < 32 or ord(ch) == 127 or ch in _FORBIDDEN_CHARS:
            raise InvalidKey(f"A key must not contain control characters or any of \\ : * ? \" < > |: {key!r}")
    _check_segments(key, whole_key=True)
    return key


def _validate_prefix(prefix: str) -> None:
    if not isinstance(prefix, str):
        raise InvalidKey("A prefix must be a string.")
    directory = prefix.rsplit("/", 1)[0] if "/" in prefix else ""
    if directory:
        validate_key(directory)


class LocalBlobStore:
    def __init__(self, root: str) -> None:
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    # -- helpers --------------------------------------------------------------------------
    def _path(self, key: str) -> Path:
        validate_key(key)
        return self.root.joinpath(*key.split("/"))

    def _write_temp(self, data: bytes) -> Path:
        tmp_dir = self.root / TMP_DIR
        tmp_dir.mkdir(exist_ok=True)
        tmp = tmp_dir / uuid.uuid4().hex
        with open(tmp, "xb") as handle:
            handle.write(data)
        return tmp

    @staticmethod
    def _etag(data: bytes) -> str:
        return hashlib.sha256(data).hexdigest()

    def _read(self, path: Path) -> bytes | None:
        try:
            return path.read_bytes()
        except (FileNotFoundError, NotADirectoryError, IsADirectoryError):
            return None

    # -- BlobStore ------------------------------------------------------------------------
    def get(self, key: str) -> tuple[bytes, str]:
        data = self._read(self._path(key))
        if data is None:
            raise NoSuchKey(key)
        return data, self._etag(data)

    def exists(self, key: str) -> bool:
        return self._path(key).is_file()

    def put_if_absent(self, key: str, data: bytes) -> str:
        path = self._path(key)
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
        except (FileExistsError, NotADirectoryError) as exc:
            raise InvalidKey(f"{key!r} needs a prefix that is already an object") from exc
        tmp = self._write_temp(data)
        try:
            os.link(tmp, path)
        except FileExistsError as exc:
            raise PreconditionFailed(f"{key} already exists") from exc
        except PermissionError as exc:
            if path.is_dir():
                raise InvalidKey(f"{key!r} is already a prefix of other objects") from exc
            raise
        finally:
            tmp.unlink(missing_ok=True)
        return self._etag(data)

    def put_if_match(self, key: str, data: bytes, etag: str | None) -> str:
        path = self._path(key)
        if etag is None:
            return self.put_if_absent(key, data)
        with self._lock:
            current = self._read(path)
            if current is None or self._etag(current) != etag:
                raise PreconditionFailed(f"{key} changed or does not exist")
            tmp = self._write_temp(data)
            try:
                for attempt in range(10):
                    try:
                        os.replace(tmp, path)
                        break
                    except PermissionError:
                        # Windows refuses to replace a file another handle has open; wait and retry.
                        if attempt == 9:
                            raise
                        time.sleep(0.02)
            finally:
                tmp.unlink(missing_ok=True)
        return self._etag(data)

    def list(self, prefix: str) -> list[str]:
        _validate_prefix(prefix)
        base_dir = prefix.rsplit("/", 1)[0] if "/" in prefix else ""
        start = self.root.joinpath(*base_dir.split("/")) if base_dir else self.root
        keys: list[str] = []
        for dirpath, dirnames, filenames in os.walk(start):
            here = Path(dirpath)
            if here == self.root and TMP_DIR in dirnames:
                dirnames.remove(TMP_DIR)
            for name in filenames:
                key = (here / name).relative_to(self.root).as_posix()
                if key.startswith(prefix):
                    keys.append(key)
        return sorted(keys, key=lambda k: k.encode("utf-8"))


_CONDITIONAL_FAILURES = {"PreconditionFailed", "ConditionalRequestConflict", "412", "409"}


class S3BlobStore:
    """S3 with conditional writes. The ETag is whatever S3 returns, quotes included."""

    def __init__(self, bucket: str, client: object | None = None, page_size: int = 1000) -> None:
        import boto3

        self.bucket = bucket
        self.client = client or boto3.client("s3")
        self.page_size = page_size  # keys per ListObjectsV2 request; S3's maximum is 1000

    @staticmethod
    def _code(exc: Exception) -> str:
        return str(getattr(exc, "response", {}).get("Error", {}).get("Code", ""))

    def get(self, key: str) -> tuple[bytes, str]:
        from botocore.exceptions import ClientError

        validate_key(key)
        try:
            response = self.client.get_object(Bucket=self.bucket, Key=key)
        except ClientError as exc:
            if self._code(exc) in ("NoSuchKey", "404"):
                raise NoSuchKey(key) from exc
            raise
        return response["Body"].read(), response["ETag"]

    def exists(self, key: str) -> bool:
        from botocore.exceptions import ClientError

        validate_key(key)
        try:
            self.client.head_object(Bucket=self.bucket, Key=key)
        except ClientError as exc:
            if self._code(exc) in ("404", "NoSuchKey", "NotFound"):
                return False
            raise
        return True

    def _put(self, key: str, data: bytes, **condition: str) -> str:
        from botocore.exceptions import ClientError

        validate_key(key)
        try:
            response = self.client.put_object(Bucket=self.bucket, Key=key, Body=data, **condition)
        except ClientError as exc:
            code = self._code(exc)
            # 404 NoSuchKey is how S3 answers If-Match on a key that does not exist.
            if code in _CONDITIONAL_FAILURES or (code in ("NoSuchKey", "404") and "IfMatch" in condition):
                raise PreconditionFailed(f"{key}: {code}") from exc
            raise
        return response["ETag"]

    def put_if_absent(self, key: str, data: bytes) -> str:
        return self._put(key, data, IfNoneMatch="*")

    def put_if_match(self, key: str, data: bytes, etag: str | None) -> str:
        if etag is None:
            return self.put_if_absent(key, data)
        return self._put(key, data, IfMatch=etag)

    def list(self, prefix: str) -> list[str]:
        _validate_prefix(prefix)
        keys: list[str] = []
        pages = self.client.get_paginator("list_objects_v2").paginate(
            Bucket=self.bucket, Prefix=prefix, PaginationConfig={"PageSize": self.page_size}
        )
        for page in pages:
            keys.extend(item["Key"] for item in page.get("Contents", []))
        return sorted(keys, key=lambda k: k.encode("utf-8"))


# --- content-addressed objects and source versions ---------------------------------------


class SourceVersion(TypedDict):
    url: str
    fetched_at: str  # UTC ISO 8601 with Z
    sha256: str
    bytes: int


@dataclass(frozen=True)
class StoredBlob:
    key: str
    sha256: str
    size: int
    created: bool  # False when identical bytes were already stored under that key


def archive_key(plan_year: str, sha256: str) -> str:
    """raw/puf/<plan_year>/<sha256>.zip"""
    return f"raw/puf/{plan_year}/{sha256}.zip"


def index_body_key(url_key: str, body_sha256: str) -> str:
    """raw/index/<sha256(url_key)>/<body_sha256>.json"""
    return f"raw/index/{sha256_hex(url_key.encode('utf-8'))}/{body_sha256}.json"


def put_content_addressed(store: BlobStore, data: bytes, key_for: Callable[[str], str]) -> StoredBlob:
    """Store `data` under `key_for(sha256(data))`, once. Identical bytes already there are a no-op."""
    digest = sha256_hex(data)
    key = key_for(digest)
    if digest not in key:
        raise ValueError(f"The key {key!r} does not contain the SHA-256 of the data.")
    try:
        store.put_if_absent(key, data)
        created = True
    except PreconditionFailed:
        existing, _ = store.get(key)
        if existing != data:
            raise ContentMismatch(f"{key} holds different bytes than its SHA-256 says; it was left unchanged.")
        created = False
    return StoredBlob(key=key, sha256=digest, size=len(data), created=created)


def make_source_version(url: str, fetched_at: datetime, data: bytes) -> SourceVersion:
    return SourceVersion(url=url, fetched_at=format_utc(fetched_at), sha256=sha256_hex(data), bytes=len(data))
