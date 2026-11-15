"""PUF_Fetcher: download or read the archive, check it and record source versions (01:1). No evidence, no manifest.

The coordinator decides what is stored and appended; this module returns artifacts and raises named errors.
A download goes through the transport with the retry policy of Requirement 8: timeouts, connection failures,
HTTP 429 and HTTP 5xx are transient and are attempted up to 3 times; anything else is attempted once.
"""

from __future__ import annotations

import random
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from pathlib import Path

from unghost.common.clock import Clock
from unghost.common.http_safe import (
    CONNECT_TIMEOUT,
    CONNECTION_FAILURE,
    DNS_TEMPORARY_FAILURE,
    READ_TIMEOUT,
    TOTAL_TIMEOUT,
    FetchResult,
    Limits,
)
from unghost.common.retry import run_with_retries
from unghost.common.storage import SourceVersion, make_source_version
from unghost.puf.archive import ExtractedWorkbook, extract_workbook
from unghost.puf.config import SOURCES, IngestLimits, Source
from unghost.puf.workbook import check_workbook

TRANSIENT_ERRORS = frozenset({CONNECT_TIMEOUT, READ_TIMEOUT, TOTAL_TIMEOUT, CONNECTION_FAILURE, DNS_TEMPORARY_FAILURE})
DOWNLOAD_LIMITS = Limits(connect_timeout=10.0, read_timeout=30.0, total_timeout=300.0)


class UnknownPlanYear(Exception):
    """No source is configured for the plan year. Raised before any request or file read (01:1.3)."""

    def __init__(self, plan_year: str, configured: tuple[str, ...]) -> None:
        listed = ", ".join(configured) if configured else "none"
        super().__init__(f"No source is configured for plan year {plan_year!r}. Configured plan years: {listed}. Nothing was changed.")
        self.plan_year = plan_year
        self.configured = configured


class SourceFetchFailed(Exception):
    """The archive could not be read or downloaded after the retry policy ran out (01:1.5)."""

    def __init__(self, error_class: str, attempts: int, status: int | None = None, retry_after_s: int | None = None) -> None:
        super().__init__(f"The CMS file could not be downloaded ({error_class}) after {attempts} attempt(s). Nothing was changed.")
        self.error_class = error_class
        self.attempts = attempts
        self.status = status
        self.retry_after_s = retry_after_s


@dataclass(frozen=True)
class FetchedArchive:
    plan_year: str
    data: bytes
    version: SourceVersion  # url is the source URL, or file:<name> for a local file
    verified_sha256: str
    matches_verified: bool


@dataclass(frozen=True)
class ArchiveContents:
    workbook: bytes
    workbook_version: SourceVersion
    entry_name: str
    extra_entries: tuple[str, ...]


def configured_years(sources: Mapping[str, Source]) -> tuple[str, ...]:
    return tuple(sorted(sources))


def require_source(plan_year: str, sources: Mapping[str, Source] | None = None) -> Source:
    table = SOURCES if sources is None else sources
    if plan_year not in table:
        raise UnknownPlanYear(plan_year, configured_years(table))
    return table[plan_year]


def _judge(result: FetchResult) -> tuple[bool, str | None]:
    if result.error_class is not None:
        return result.error_class in TRANSIENT_ERRORS, None
    status = result.status
    if status is not None and (status == 429 or status >= 500):
        return True, result.headers.get("retry-after") if status in (429, 503) else None
    return False, None


def fetch_archive(
    plan_year: str,
    *,
    transport: object,
    clock: Clock,
    sources: Mapping[str, Source] | None = None,
    local_path: str | None = None,
    rng: Callable[[], float] = random.random,
) -> FetchedArchive:
    """The archive bytes and their source version. Raises UnknownPlanYear or SourceFetchFailed."""
    source = require_source(plan_year, sources)
    if local_path is not None:
        data = Path(local_path).read_bytes()
        url = f"file:{Path(local_path).name}"
    else:
        outcome = run_with_retries(
            lambda _: transport.fetch(source.url, accept="application/zip", limits=DOWNLOAD_LIMITS),  # type: ignore[attr-defined]
            _judge,
            clock,
            rng,
        )
        result: FetchResult = outcome.result
        if result.error_class is not None or result.status != 200 or result.body is None:
            raise SourceFetchFailed(result.error_class or f"Http{result.status}", outcome.attempts, result.status, outcome.retry_after_s)
        data, url = result.body, source.url
    version = make_source_version(url, clock.now(), data)
    return FetchedArchive(plan_year, data, version, source.verified_sha256, version["sha256"] == source.verified_sha256)


def open_archive(fetched: FetchedArchive, clock: Clock, limits: IngestLimits | None = None) -> ArchiveContents:
    """Archive and workbook safety checks (01:1.7, 01:1.8). Raises ArchiveRejected or WorkbookRejected."""
    limits = limits or IngestLimits()
    extracted: ExtractedWorkbook = extract_workbook(
        fetched.data, max_archive_bytes=limits.archive_max_bytes, max_expanded_bytes=limits.expanded_max_bytes
    )
    check_workbook(
        extracted.data, max_parts_bytes=limits.parts_max_bytes, max_rows=limits.max_rows, max_columns=limits.max_columns
    )
    version = make_source_version(fetched.version["url"], clock.now(), extracted.data)
    return ArchiveContents(extracted.data, version, extracted.entry_name, extracted.extra_entries)
