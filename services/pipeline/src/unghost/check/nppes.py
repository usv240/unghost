"""NPPES_Client: lookups and searches against the NPPES NPI Registry API v2.1 (02:2, 02:5.2, 02:11).

Every request goes through the safe transport from spec 01 with the retry policy in common/retry.py, inside the
check's 30 second budget. A Retry-After longer than the time left ends the request without waiting (02:11.3).
One request is in flight per process, each starting at least 1 second after the previous one (02:2.3). Every
body is stored as received, content-addressed, and a pointer per request URL lets a later check reuse it for
24 hours. The client returns references; it never touches the evidence chain.
"""

from __future__ import annotations

import json
import random
import threading
import weakref
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from urllib.parse import urlencode

from unghost.common.clock import Clock, format_utc
from unghost.common.hashing import canonical, sha256_hex
from unghost.common.http_safe import FetchResult, Limits
from unghost.common.retry import decide, parse_retry_after
from unghost.common.storage import (
    BlobStore,
    NoSuchKey,
    PreconditionFailed,
    SourceVersion,
    put_content_addressed,
)
from unghost.puf.fetch import TRANSIENT_ERRORS

API = "https://npiregistry.cms.hhs.gov/api/?version=2.1"
PAGE_LIMIT = 200
MAX_BODY_BYTES = 5 * 1024 * 1024
_HOST_LOCK = threading.Lock()  # one request in flight to the NPPES host, per process
_LAST_START: weakref.WeakKeyDictionary[object, float] = weakref.WeakKeyDictionary()  # per clock: start of the previous request


@dataclass(frozen=True)
class LookupOutcome:
    status: str  # active, empty, failed or not_sent
    record: dict | None
    ref: dict | None  # RecordRef {key, sha256, locator} of the stored body
    error_class: str | None
    retry_after_s: int | None


@dataclass(frozen=True)
class SearchOutcome:
    status: str  # ok or failed
    results: tuple[dict, ...]
    full: bool  # the page held PAGE_LIMIT results, so there may be more
    ref: dict | None
    error_class: str | None
    url: str


class Budget:
    """The check's time budget on the injected clock's monotonic time (02:11.2)."""

    def __init__(self, clock: Clock, seconds: float) -> None:
        self.clock = clock
        self.deadline = clock.monotonic() + seconds

    def remaining(self) -> float:
        return self.deadline - self.clock.monotonic()

    @property
    def exhausted(self) -> bool:
        return self.remaining() <= 0


def lookup_url(npi: str) -> str:
    return f"{API}&number={npi}"


def search_url(params: dict[str, str]) -> str:
    """A name search; parameters in a fixed order, `limit` 200 and `skip` 0 (the resolver never pages, 02:5.2)."""
    order = ("first_name", "last_name", "state", "taxonomy_description", "city", "postal_code")
    query = [(k, params[k]) for k in order if params.get(k)]
    return f"{API}&{urlencode(query)}&limit={PAGE_LIMIT}&skip=0"


def _judge(result: FetchResult) -> tuple[bool, str | None]:
    if result.error_class is not None:
        return result.error_class in TRANSIENT_ERRORS, None
    code = result.status
    if code is not None and (code == 429 or code >= 500):
        return True, result.headers.get("retry-after") if code in (429, 503) else None
    return False, None


def _shape_ok(body: bytes) -> dict | None:
    try:
        value = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, ValueError, RecursionError):
        return None
    ok = (isinstance(value, dict) and isinstance(value.get("result_count"), int) and not isinstance(value.get("result_count"), bool)
          and isinstance(value.get("results"), list) and all(isinstance(r, dict) for r in value["results"]))
    return value if ok else None


@dataclass(frozen=True)
class _Fetched:
    body: bytes | None
    ref: dict | None
    error_class: str | None
    retry_after_s: int | None


class NppesClient:
    def __init__(self, store: BlobStore, transport: object, clock: Clock, budget: Budget, *,
                 rng: Callable[[], float] | None = None, min_interval_s: float = 1.0, ttl_s: int = 86400,
                 reuse_stored: bool = True) -> None:
        self.reuse_stored = reuse_stored  # False in replay mode (02:13.5): no api-cache pointer read or written
        self.store = store
        self.transport = transport
        self.clock = clock
        self.budget = budget
        self.rng = rng or random.random
        self.min_interval_s = min_interval_s
        self.ttl = timedelta(seconds=ttl_s)
        self.new_bodies: list[dict] = []  # refs of bodies this client stored for the first time
        self.versions: list[SourceVersion] = []  # source versions of every body used, in order of use

    # -- public -----------------------------------------------------------------------------------
    def lookup(self, npi: str) -> LookupOutcome:
        fetched = self._get(lookup_url(npi))
        if fetched.body is None:
            return LookupOutcome("failed", None, fetched.ref, fetched.error_class, fetched.retry_after_s)
        value = _shape_ok(fetched.body)
        if value is None:
            return LookupOutcome("failed", None, fetched.ref, "UNEXPECTED_RESPONSE", None)
        matches = [r for r in value["results"] if r.get("number") == npi]
        if value["result_count"] == 0 and not value["results"]:
            return LookupOutcome("empty", None, fetched.ref, None, None)
        if len(matches) != 1:
            return LookupOutcome("failed", None, fetched.ref, "UNEXPECTED_RESPONSE", None)
        return LookupOutcome("active", matches[0], {**fetched.ref, "locator": f"results[{value['results'].index(matches[0])}]"}, None, None)

    def search(self, params: dict[str, str]) -> SearchOutcome:
        url = search_url(params)
        fetched = self._get(url)
        if fetched.body is None:
            return SearchOutcome("failed", (), False, fetched.ref, fetched.error_class, url)
        value = _shape_ok(fetched.body)
        if value is None:
            return SearchOutcome("failed", (), False, fetched.ref, "UNEXPECTED_RESPONSE", url)
        results = tuple(value["results"])
        return SearchOutcome("ok", results, len(results) >= PAGE_LIMIT, fetched.ref, None, url)

    # -- internals --------------------------------------------------------------------------------
    def _pointer_key(self, url: str) -> str:
        return f"sources/nppes/api-cache/{sha256_hex(url.encode('utf-8'))}.json"

    def _cached(self, url: str) -> tuple[_Fetched | None, str | None]:
        try:
            data, etag = self.store.get(self._pointer_key(url))
        except NoSuchKey:
            return None, None
        pointer = json.loads(data)
        fetched_at = datetime.fromisoformat(pointer["fetched_at"].replace("Z", "+00:00"))
        if self.clock.now() - fetched_at >= self.ttl:
            return None, etag
        body = self.store.get(pointer["body_key"])[0]
        self.versions.append(SourceVersion(url=url, fetched_at=pointer["fetched_at"], sha256=pointer["body_sha256"], bytes=len(body)))
        return _Fetched(body, {"key": pointer["body_key"], "sha256": pointer["body_sha256"], "locator": None}, None, None), etag

    def _get(self, url: str) -> _Fetched:
        cached, etag = self._cached(url) if self.reuse_stored else (None, None)
        if cached is not None:
            return cached
        with _HOST_LOCK:
            result, attempts_error, retry_after = self._fetch_with_retries(url)
        if result is None:
            return _Fetched(None, None, attempts_error, retry_after)
        if result.status != 200 or result.body is None or result.error_class is not None:
            return _Fetched(None, None, result.error_class or f"Http{result.status}", retry_after)
        body = result.body
        stored = put_content_addressed(self.store, body, lambda d: f"raw/nppes/api/{sha256_hex(url.encode('utf-8'))}/{d}.json")
        ref = {"key": stored.key, "sha256": stored.sha256, "locator": None}
        if stored.created:
            self.new_bodies.append(ref)
        fetched_at = format_utc(self.clock.now())
        self.versions.append(SourceVersion(url=url, fetched_at=fetched_at, sha256=stored.sha256, bytes=len(body)))
        if not self.reuse_stored:
            return _Fetched(body, ref, None, None)
        pointer = canonical({"body_key": stored.key, "body_sha256": stored.sha256, "fetched_at": fetched_at})
        try:
            self.store.put_if_match(self._pointer_key(url), pointer, etag)
        except PreconditionFailed:
            pass  # another check moved the pointer first; our body is stored either way
        return _Fetched(body, ref, None, None)

    def _fetch_with_retries(self, url: str) -> tuple[FetchResult | None, str | None, int | None]:
        attempt = 0
        result: FetchResult | None = None
        while True:
            last = _LAST_START.get(self.clock)
            if last is not None:
                wait = last + self.min_interval_s - self.clock.monotonic()
                if wait > 0:
                    if wait >= self.budget.remaining():
                        return None, "BUDGET", None
                    self.clock.sleep(wait)
            remaining = self.budget.remaining()
            if remaining <= 0:
                return None, "BUDGET", None
            attempt += 1
            _LAST_START[self.clock] = self.clock.monotonic()
            limits = Limits(connect_timeout=min(10.0, remaining), read_timeout=min(30.0, remaining),
                            total_timeout=min(60.0, remaining), max_body_bytes=MAX_BODY_BYTES)
            result = self.transport.fetch(url, accept="application/json", limits=limits)  # type: ignore[attr-defined]
            transient, retry_after = _judge(result)
            if not transient:
                return result, None, None
            seconds = parse_retry_after(retry_after, self.clock.now())
            if seconds is not None and seconds > self.budget.remaining():
                return None, "BUDGET", seconds
            decision = decide(attempt, transient, retry_after, self.rng(), now=self.clock.now())
            if not decision.retry:
                return result, None, decision.retry_after_s
            if decision.wait_seconds >= self.budget.remaining():
                return None, "BUDGET", decision.retry_after_s
            self.clock.sleep(decision.wait_seconds)
