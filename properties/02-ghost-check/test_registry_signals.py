"""Property P2.3: the registry table (npi_deactivated and no_such_provider).

The oracle is the table in the design, written out here row by row. The live record always wins: a hard
signal never fires on a fact the live registry contradicts.
"""

from __future__ import annotations

from datetime import date

from hypothesis import given
from hypothesis import strategies as st
from strategies_02 import luhn_npi, nine_digits
from unghost.check.deactivation import DeactivationIndex, Entry, LoadedDeactivation
from unghost.check.listing import Field, normalize_listing
from unghost.check.nppes import LookupOutcome
from unghost.check.signals import registry_reasons

LISTING_REF = {"key": "checks/c1/listing.json", "sha256": "a" * 64, "locator": "npi"}
BODY_REF = {"key": "raw/nppes/api/x/y.json", "sha256": "b" * 64, "locator": None}


def deactivation(state: str, npi: str, entry: bool, when: str = "2024-02-01"):
    if state == "not_loaded":
        return None
    earliest = "2005-05-23" if state == "loaded" else "2011-03-01"
    npis, entries = ((npi,), (Entry(when, 7),)) if entry else ((), ())
    index = DeactivationIndex(npis, entries, len(npis), 0, earliest, "2026-11-08", "2026-11-09")
    return LoadedDeactivation(index, {"url": "file:d.zip", "fetched_at": "2026-11-15T00:00:00Z", "sha256": "c" * 64, "bytes": 1},
                              "raw/nppes/deactivation/" + "c" * 64 + ".zip", "sources/nppes/deactivation/version=" + "c" * 64 + "/index.json",
                              "d" * 64, False)


def lookup(kind: str, npi: str):
    if kind == "active":
        return LookupOutcome("active", {"number": npi, "basic": {}, "taxonomies": []}, BODY_REF, None, None)
    if kind == "empty":
        return LookupOutcome("empty", None, BODY_REF, None, None)
    if kind == "failed":
        return LookupOutcome("failed", None, None, "ConnectTimeout", None)
    return LookupOutcome("not_sent", None, None, None, None)


def oracle(check_digit: str, kind: str, state: str, entry: bool) -> tuple[str, str]:
    # Design revision 3: a failed check digit is not a row. The NPI is never sent; the listing is resolved by name,
    # so it arrives here as "passes, active" with the resolved record, or as "not sent" (the last row).
    if kind == "not_sent":
        return "not_checked", "not_checked"
    if kind == "active":
        return "clear", "clear"
    if kind == "failed":
        return "not_checked", "not_checked"
    if state == "not_loaded":
        return "not_checked", "not_checked"
    if state == "not_cumulative":
        return ("fired" if entry else "clear"), "not_checked"
    return ("fired", "clear") if entry else ("clear", "fired")


@given(first9=nine_digits, check_digit=st.sampled_from(["passes", "fails", "malformed", "absent"]),
       kind=st.sampled_from(["active", "empty", "failed"]), resolved=st.booleans(),
       state=st.sampled_from(["loaded", "not_cumulative", "not_loaded"]), entry=st.booleans(),
       day=st.dates(min_value=date(2005, 6, 1), max_value=date(2026, 11, 8)))
def test_p2_3_the_registry_signals_follow_the_table(first9, check_digit, kind, resolved, state, entry, day):
    """P2.3 | Validates: 02:2.4, 02:3.2, 02:3.3, 02:3.4, 02:3.6, 02:3.7, 02:4.1, 02:4.2, 02:4.3, 02:11.1 | Every row of the registry table."""
    when = day.isoformat()
    npi = luhn_npi(first9)
    given_npi = {"passes": npi, "fails": npi[:9] + str((int(npi[9]) + 1) % 10), "malformed": npi[:7], "absent": None}[check_digit]
    field = normalize_listing({"npi": given_npi} if given_npi else {}).npi
    if check_digit == "passes":
        outcome = lookup(kind, npi)
    elif resolved:  # name resolution found the record: the coordinator passes the resolved NPI and the search record
        field, outcome = Field(None, npi, None), lookup("active", npi)
    else:
        outcome = lookup("not_sent", npi)
    deactivated, missing = registry_reasons(field, outcome, deactivation(state, npi, entry, when), LISTING_REF)
    if check_digit == "fails":
        assert missing["status"] != "fired", "no_such_provider never fires from a failed check digit"
    assert (deactivated["signal"], missing["signal"]) == ("npi_deactivated", "no_such_provider")
    assert (deactivated["status"], missing["status"]) == oracle(check_digit, outcome.status, state, entry)
    for reason in (deactivated, missing):
        assert reason["kind"] == "hard" and reason["points"] == 0
        if reason["status"] in ("fired", "clear"):
            assert reason["source_record_ref"], "a decided signal cites a record"
    if outcome.status == "active" and entry and state != "not_loaded":
        keys = {ref["key"] for ref in deactivated["source_record_ref"]}
        assert BODY_REF["key"] in keys and any(k.startswith("sources/nppes/deactivation/") for k in keys), "02:3.6 cites both records"
    if deactivated["status"] == "fired":
        assert when in deactivated["detail"]
    # Revision 8, 02:3.7: the date as a field, only on a fired npi_deactivated reason.
    assert ("deactivated_on" in deactivated) == (deactivated["status"] == "fired")
    if deactivated["status"] == "fired":
        assert deactivated["deactivated_on"] == when
    assert "deactivated_on" not in missing
    if outcome.status == "failed":
        assert "ConnectTimeout" in deactivated["detail"] and "ConnectTimeout" in missing["detail"]


@given(first9=nine_digits, state=st.sampled_from(["loaded", "not_cumulative", "not_loaded"]), entry=st.booleans())
def test_p2_3_a_live_active_record_is_never_contradicted_by_a_hard_signal(first9, state, entry):
    """P2.3 | Validates: 02:3.6 | Reactivated NPI: the live API wins."""
    npi = luhn_npi(first9)
    reasons = registry_reasons(normalize_listing({"npi": npi}).npi, lookup("active", npi), deactivation(state, npi, entry), LISTING_REF)
    assert all(r["status"] == "clear" for r in reasons)
