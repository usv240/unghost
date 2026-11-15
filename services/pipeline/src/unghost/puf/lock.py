"""The per plan year lock (01:13.1, 01:13.2).

AWS uses a DynamoDB conditional put, `attribute_not_exists(pk) OR expires_at < :now`, and a conditional delete on
`run_id = :mine` (task 17.2). `LocalLockStore` gives the same behavior for the CLI and for tests with files: the lock
is created by hard-linking a fully written temporary file, so a reader never sees half a lock; an expired lock is
replaced while holding a short-lived guard file, so two contenders cannot both take it.
"""

from __future__ import annotations

import json
import os
import re
import tempfile
import time
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Protocol

_YEAR = re.compile(r"[0-9]{4}")
_GUARD_STALE_S = 60.0


@dataclass(frozen=True)
class LockResult:
    acquired: bool
    holder_run_id: str | None  # the lock's holder after the call: the caller when acquired, else who holds it


class LockStore(Protocol):
    def acquire(self, plan_year: str, run_id: str, ttl_s: int, now: datetime) -> LockResult: ...

    def release(self, plan_year: str, run_id: str) -> bool: ...


class LocalLockStore:
    def __init__(self, root: str | Path) -> None:
        self.dir = Path(root) / "locks"
        self.dir.mkdir(parents=True, exist_ok=True)

    def _path(self, plan_year: str) -> Path:
        if not _YEAR.fullmatch(plan_year):
            raise ValueError("A lock is kept per plan year, written as four digits.")
        return self.dir / f"LOCK-PUF-{plan_year}.json"

    def _read(self, path: Path) -> dict | None:
        try:
            value = json.loads(path.read_bytes())
        except (OSError, ValueError):
            return None
        ok = isinstance(value, dict) and isinstance(value.get("run_id"), str) and isinstance(value.get("expires_at"), int)
        return value if ok else None

    def _temp(self, plan_year: str, run_id: str, expires_at: int) -> Path:
        body = {"pk": f"LOCK#PUF#{plan_year}", "run_id": run_id, "expires_at": expires_at}
        handle, name = tempfile.mkstemp(dir=self.dir, prefix=".tmp-")
        with os.fdopen(handle, "wb") as out:
            out.write(json.dumps(body, sort_keys=True, separators=(",", ":")).encode("utf-8"))
        return Path(name)

    def _guard(self, path: Path):
        """Hold the takeover guard for `path`; returns the guard path or None if someone else holds it."""
        guard = path.with_suffix(".guard")
        for _ in range(2):
            try:
                os.close(os.open(guard, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
                return guard
            except FileExistsError:
                try:
                    if time.time() - guard.stat().st_mtime > _GUARD_STALE_S:  # left by a process that died
                        guard.unlink(missing_ok=True)
                        continue
                except OSError:
                    pass
                return None
        return None

    def acquire(self, plan_year: str, run_id: str, ttl_s: int, now: datetime) -> LockResult:
        path = self._path(plan_year)
        epoch = int(now.timestamp())
        temp = self._temp(plan_year, run_id, epoch + ttl_s)
        try:
            try:
                os.link(temp, path)
                return LockResult(True, run_id)
            except FileExistsError:
                pass
            holder = self._read(path)
            if holder is not None and holder["expires_at"] >= epoch:
                return LockResult(False, holder["run_id"])
            guard = self._guard(path)
            if guard is None:
                current = self._read(path)
                return LockResult(False, current["run_id"] if current else None)
            try:
                holder = self._read(path)  # look again now that nobody else can change it
                if holder is not None and holder["expires_at"] >= epoch:
                    return LockResult(False, holder["run_id"])
                os.replace(temp, path)
                return LockResult(True, run_id)
            finally:
                guard.unlink(missing_ok=True)
        finally:
            temp.unlink(missing_ok=True)

    def release(self, plan_year: str, run_id: str) -> bool:
        path = self._path(plan_year)
        for _ in range(50):
            guard = self._guard(path)
            if guard is not None:
                break
            time.sleep(0.01)
        else:
            return False
        try:
            holder = self._read(path)
            if holder is None or holder["run_id"] != run_id:
                return False
            path.unlink(missing_ok=True)
            return True
        finally:
            guard.unlink(missing_ok=True)
