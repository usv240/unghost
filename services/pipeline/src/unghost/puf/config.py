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

HEADERS: dict[str, tuple[str, ...]] = {
    "state": ("State",),
    "issuer_id": ("Issuer ID",),
    "index_url": ("URL Submitted",),
    "tech_poc_email": ("Tech POC Email", "Technical POC Email"),
}

# data-rules.md asks for "(+https://<site>/about-our-crawler)". The site does not exist yet;
# replace the comment part with that URL when it does.
USER_AGENT = "Unghost/0.1.0 (provider directory accuracy research)"
