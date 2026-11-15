"""Property P2.5: resolving a listing without an NPI by name, state and taxonomy.

The fake API behaves like the real one where it matters: 200 results per request at most, `skip` above
1,000 serves the same page again, 1,200 records per query at most, and pages may repeat records.
"""

from __future__ import annotations

import tempfile
from datetime import UTC, datetime
from urllib.parse import parse_qs, urlsplit

from hypothesis import given, settings
from hypothesis import strategies as st
from strategies_02 import STATES, FakeApi, FakeTransport, luhn_npi, nppes_record
from unghost.check.listing import normalize_listing
from unghost.check.names import normalize_name, split_name
from unghost.check.nppes import Budget, NppesClient
from unghost.check.resolve import MAX_QUERIES, resolve
from unghost.common.clock import FakeClock
from unghost.common.storage import LocalBlobStore

START = datetime(2026, 11, 15, 17, 0, 0, tzinfo=UTC)
FIRSTS = ["Ana", "Ben", "Cara"]
LASTS = ["Lee", "Moreno", "Garcia Lopez"]
CODES = {"2084P0800X": "mental_health", "104100000X": "unclear", "207N00000X": "not_mental_health", "122300000X": "not_mental_health"}
DESCS = {"2084P0800X": "Psychiatry & Neurology, Psychiatry", "104100000X": "Social Worker", "207N00000X": "Dermatology",
         "122300000X": "Dentist"}


@st.composite
def populations(draw):
    size = draw(st.integers(0, 40))
    crowd = draw(st.sampled_from([0, 0, 0, 230, 450]))  # a crowd of one name in one state, to make pages fill up
    records = []
    for i in range(size + crowd):
        first, last = (draw(st.sampled_from(FIRSTS)), draw(st.sampled_from(LASTS))) if i < size else ("Ana", "Lee")
        state = draw(st.sampled_from(STATES[:3])) if i < size else "AL"
        city = draw(st.sampled_from(["SPRINGFIELD", "RIVERTON", "LAKEVIEW"])) if i < size else ["SPRINGFIELD", "RIVERTON", "LAKEVIEW"][i % 3]
        postal = draw(st.sampled_from(["35004", "35005"])) + "0000" if i < size else ("35004" if i % 2 else "35005") + "0000"
        codes = draw(st.lists(st.sampled_from(sorted(CODES)), min_size=1, max_size=2, unique=True))
        records.append(nppes_record(luhn_npi(f"{i:09d}"), first=first, last=last, taxonomies=[(c, DESCS[c]) for c in codes],
                                    addresses=[("1 MAIN ST", city, state, postal, "205-555-0100")]))
    return records


def run(records, listing_raw, claims, repeat):
    tmp = tempfile.TemporaryDirectory()
    clock = FakeClock(START)
    api = FakeApi(records, repeat=repeat)
    transport = FakeTransport(api=api)
    client = NppesClient(LocalBlobStore(tmp.name), transport, clock, Budget(clock, 10**6), rng=lambda: 0.5)
    try:
        resolution = resolve(normalize_listing(listing_raw), client, claims_mental_health=claims, code_class=CODES.get)
        return resolution, transport.urls
    finally:
        tmp.cleanup()


def matches_split(record, splits, state):
    basic = record["basic"]
    name = (normalize_name(basic["first_name"]), normalize_name(basic["last_name"]))
    return name in splits and any(a["state"] == state for a in record["addresses"])


def keeps(record, claims):
    return claims is not True or any(CODES.get(t["code"], "unclear") in ("mental_health", "unclear") for t in record["taxonomies"])


@settings(deadline=None)
@given(records=populations(), first=st.sampled_from(FIRSTS), last=st.sampled_from(LASTS), state=st.sampled_from(STATES[:3]),
       claims=st.sampled_from([True, False, None]), repeat=st.booleans(), form=st.sampled_from(["first_last", "last_first"]),
       city=st.sampled_from([None, "Springfield", "Riverton"]), postal=st.sampled_from([None, "35004", "35005"]))
def test_p2_5_the_resolver_narrows_instead_of_paging_and_never_guesses(records, first, last, state, claims, repeat, form, city, postal):
    """P2.5 | Validates: 02:5.1, 02:5.2, 02:5.3, 02:5.4, 02:5.5, 02:5.6"""
    name = f"{first} {last}" if form == "first_last" else f"{last}, {first}"
    address = f"1 Main St, {city}, {state} {postal}" if city and postal else None
    raw = {"name": name, "state": state, "specialty": "psychiatry" if claims else "dermatology", **({"address": address} if address else {})}
    resolution, urls = run(records, raw, claims, repeat)

    queries = [{k: v[0] for k, v in parse_qs(urlsplit(u).query).items()} for u in urls]
    assert len(queries) <= MAX_QUERIES
    assert all(int(q["limit"]) <= 200 and int(q.get("skip", "0")) == 0 for q in queries), "02:5.2: no paging, never skip above 1,000"
    assert all(q["state"] == state for q in queries)

    splits = split_name(name)
    universe = {r["number"]: r for r in records if matches_split(r, splits, state) and keeps(r, claims)}
    if resolution.status == "resolved":
        assert resolution.total == 1 and resolution.npi in universe, "the chosen NPI must match the query"
        assert resolution.record["number"] == resolution.npi
    else:
        assert resolution.npi is None and resolution.record is None
        assert len(resolution.candidates) <= 10
        assert [c["npi"] for c in resolution.candidates] == sorted({c["npi"] for c in resolution.candidates}), "distinct, sorted by NPI"
        assert all(c["npi"] in universe for c in resolution.candidates)
    no_full_page = all(sum(1 for r in records if FakeApi._matches(r, q)) < 200 for q in queries)
    if no_full_page:
        assert resolution.total == len(universe), "with no full page every matching record is a candidate, counted once"
        assert resolution.status == ("resolved" if len(universe) == 1 else "none" if not universe else "ambiguous")
    if resolution.status == "too_broad":
        assert resolution.total >= 0 and not resolution.npi


def test_p2_5_a_crowd_that_fills_every_narrowing_step_is_too_broad():
    records = [nppes_record(luhn_npi(f"{i:09d}"), first="Ana", last="Lee", taxonomies=[("2084P0800X", DESCS["2084P0800X"])],
                            addresses=[("1 MAIN ST", "SPRINGFIELD", "AL", "350040000", "205-555-0100")]) for i in range(300)]
    resolution, urls = run(records, {"name": "Ana Lee", "state": "AL", "specialty": "psychiatry",
                                     "address": "1 Main St, Springfield, AL 35004"}, True, False)
    assert resolution.status == "too_broad" and len(urls) == 4
    assert [sorted(parse_qs(urlsplit(u).query)) for u in urls][-1] == sorted(
        ["version", "first_name", "last_name", "state", "taxonomy_description", "city", "postal_code", "limit", "skip"])


def test_p2_5_one_matching_record_is_resolved_with_its_query():
    record = nppes_record(luhn_npi("000000007"), first="Cara", last="Moreno", taxonomies=[("2084P0800X", DESCS["2084P0800X"])],
                          addresses=[("1 MAIN ST", "RIVERTON", "AK", "350040000", "205-555-0100")])
    resolution, urls = run([record], {"name": "Cara Moreno, MD", "state": "AK", "specialty": "psychiatry"}, True, False)
    assert (resolution.status, resolution.npi) == ("resolved", record["number"]) and resolution.queries == urls
    assert resolution.ref is not None
