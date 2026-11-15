"""NPI_Resolver: find the NPI of a listing that shows none, or say why not (02:5).

For each name split, queries run from broad to narrow and stop at the first page that is not full: name and
state; then the listed specialty as taxonomy description; then the city; then the 5-digit ZIP. `skip` is always
0: the resolver narrows instead of paging, so it never meets the API's repeated pages past `skip=1000`. A split
whose narrowest query still fills a page is too broad. Candidates from both splits are pooled, deduplicated by
NPI, and, when the listing claims mental health, kept only if a taxonomy is mental_health or unclear (or unknown
to the classes). Exactly one candidate resolves the listing; anything else is UNKNOWN with the candidates.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass, field

from unghost.check.names import split_name

MAX_QUERIES = 8
MAX_CANDIDATES_SHOWN = 10
_LAYOUT = re.compile(r".+?,\s*(?P<city>[^,]+?)\s*,\s*[A-Za-z]{2}\.?\s+(?P<zip>[0-9]{5})(?:-?[0-9]{4})?\s*")


@dataclass
class Resolution:
    status: str  # resolved, ambiguous, none, too_broad, failed or no_name
    npi: str | None = None
    record: dict | None = None
    ref: dict | None = None  # stored search body the record came from
    candidates: list[dict] = field(default_factory=list)  # up to 10 {npi, name}, sorted by NPI
    total: int = 0
    queries: list[str] = field(default_factory=list)
    error_class: str | None = None


def _display_name(record: dict) -> str:
    basic = record.get("basic") or {}
    return " ".join(p for p in (basic.get("first_name"), basic.get("last_name")) if p) or basic.get("organization_name") or ""


def _steps(first: str, last: str, listing, claims) -> list[dict[str, str]]:
    base = {"first_name": first, "last_name": last, "state": listing.state.value}
    steps = [dict(base)]
    if claims is not None and listing.specialty.value:
        base = {**base, "taxonomy_description": listing.specialty.value}
        steps.append(dict(base))
    match = _LAYOUT.fullmatch(listing.address.value or "")
    if match:
        base = {**base, "city": " ".join(match["city"].split())}
        steps.append(dict(base))
        base = {**base, "postal_code": match["zip"]}
        steps.append(dict(base))
    return steps


def _kept(record: dict, claims, code_class: Callable[[str], str | None] | None) -> bool:
    if claims is not True or code_class is None:
        return True
    return any((code_class(t.get("code", "")) or "unclear") in ("mental_health", "unclear") for t in record.get("taxonomies") or [])


def resolve(listing, client, *, claims_mental_health: bool | None, code_class: Callable[[str], str | None] | None) -> Resolution:
    splits = split_name(listing.name.value or "")
    if not splits or not listing.state.value:
        return Resolution("no_name")
    pool: dict[str, tuple[dict, dict]] = {}
    queries: list[str] = []
    too_broad = False
    for first, last in splits:
        for params in _steps(first, last, listing, claims_mental_health):
            if len(queries) >= MAX_QUERIES:
                too_broad = True
                break
            outcome = client.search(params)
            queries.append(outcome.url)
            if outcome.status != "ok":
                return Resolution("failed", queries=queries, error_class=outcome.error_class)
            if not outcome.full:
                for i, record in enumerate(outcome.results):
                    npi = record.get("number")
                    if isinstance(npi, str) and npi not in pool and _kept(record, claims_mental_health, code_class):
                        pool[npi] = (record, {**outcome.ref, "locator": f"results[{i}]"})
                break
        else:
            too_broad = True
    total = len(pool)
    candidates = [{"npi": npi, "name": _display_name(pool[npi][0])} for npi in sorted(pool)][:MAX_CANDIDATES_SHOWN]
    if total == 1 and not too_broad:
        npi = next(iter(pool))
        record, ref = pool[npi]
        return Resolution("resolved", npi, record, ref, candidates, 1, queries)
    status = "too_broad" if too_broad and total <= 1 else "ambiguous" if total > 1 else "none"
    return Resolution(status, candidates=candidates, total=total, queries=queries)
