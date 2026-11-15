"""Spec 01 configuration: sources per plan year, header aliases, limits (design, Configuration).

The verified URLs and hashes come from docs/sources/mr-puf-verified.md (Nov 7, 2026).
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Source:
    plan_year: str
    url: str
    verified_sha256: str
    verified_bytes: int
    posted: str


SOURCES: dict[str, Source] = {
    "2026": Source(
        plan_year="2026",
        url="https://download.cms.gov/marketplace-puf/2026/machine-readable-url-puf.zip",
        verified_sha256="0e4defdf96866d41e9ddb76221ac726bb80dff95750754302271338548ec3dad",
        verified_bytes=18858,
        posted="2026-05-20",
    ),
    "2027": Source(
        plan_year="2027",
        url="https://download.cms.gov/marketplace-puf/2027/machine-readable-url-puf.zip",
        verified_sha256="5ea57d9db198f82f8d7cd8ec7d748e7a7a180d276d6c94591786056d353ff4de",
        verified_bytes=17791,
        posted="2026-10-30",
    ),
}

DEFAULT_PLAN_YEAR = "2026"

# Limits from the spec 01 design (Configuration). "MB" in the design is 1024 * 1024 bytes, as elsewhere in the code.
MIB = 1024 * 1024
ARCHIVE_MAX_BYTES = 10 * MIB  # the MR-PUF zip (01:1.7)
ARCHIVE_EXPANDED_MAX_BYTES = 50 * MIB  # the workbook entry once expanded (01:1.7)
WORKBOOK_PARTS_MAX_BYTES = 20 * MIB  # all XML parts of the workbook together (01:1.8)
WORKBOOK_MAX_ROWS = 10_000  # first worksheet (01:1.8)
WORKBOOK_MAX_COLUMNS = 50  # first worksheet (01:1.8)

HEADERS: dict[str, tuple[str, ...]] = {
    "state": ("State",),
    "issuer_id": ("Issuer ID",),
    "index_url": ("URL Submitted",),
    "tech_poc_email": ("Tech POC Email", "Technical POC Email"),
}

# data-rules.md asks for "(+https://<site>/about-our-crawler)". The site does not exist yet;
# replace the comment part with that URL when it does.
USER_AGENT = "Unghost/0.1.0 (provider directory accuracy research)"


@dataclass(frozen=True)
class IngestLimits:
    """The archive and workbook limits one ingest run applies (01:1.7, 01:1.8). Tests narrow them; the defaults are the spec's."""

    archive_max_bytes: int = ARCHIVE_MAX_BYTES
    expanded_max_bytes: int = ARCHIVE_EXPANDED_MAX_BYTES
    parts_max_bytes: int = WORKBOOK_PARTS_MAX_BYTES
    max_rows: int = WORKBOOK_MAX_ROWS
    max_columns: int = WORKBOOK_MAX_COLUMNS


LOCK_TTL_S = 3 * 60 * 60  # longer than the state machine's 2.5 hour timeout (01:13.1)
MANIFEST_ATTEMPTS = 3  # compare-and-swap attempts before the run fails without a partial update (01:5.5)
