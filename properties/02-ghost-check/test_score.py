"""Properties P2.11 and P2.12: score and label.

The oracle restates the requirements: a hard signal gives max(90, soft sum) capped at 100 and GHOST; otherwise
the soft sum, LIKELY_GHOST at 50 or more; RECORDS_MATCH exactly when nothing fired and the six signals of 02:8.4
are clear (decision 0003); UNKNOWN otherwise.
"""

from __future__ import annotations

from hypothesis import given
from hypothesis import strategies as st
from unghost.check.score import LABELS, score
from unghost.check.signals import SIGNALS, reason

STATUSES = ("fired", "clear", "not_checked", "not_applicable")
SIX = ("npi_deactivated", "specialty_mismatch", "address_mismatch", "phone_mismatch", "listing_stale", "name_mismatch")


@st.composite
def reason_sets(draw):
    statuses = draw(st.fixed_dictionaries({name: st.sampled_from(STATUSES) for name, _, _ in SIGNALS}))
    return [reason(name, statuses[name], "test", [{"key": "k", "sha256": "0" * 64, "locator": None}], "detail") for name, _, _ in SIGNALS]


def oracle(reasons):
    soft = sum(p for _, kind, p in SIGNALS if kind == "soft" for r in reasons if r["signal"] == _ and r["status"] == "fired")
    hard = any(r["kind"] == "hard" and r["status"] == "fired" for r in reasons)
    if hard:
        return min(100, max(90, soft)), "GHOST"
    if soft >= 50:
        return min(100, soft), "LIKELY_GHOST"
    status = {r["signal"]: r["status"] for r in reasons}
    if soft == 0 and not any(r["status"] == "fired" for r in reasons) and all(status[s] == "clear" for s in SIX):
        return 0, "RECORDS_MATCH"
    return min(100, soft), "UNKNOWN"


@given(reasons=reason_sets())
def test_p2_11_score_and_label_follow_the_formula(reasons):
    """P2.11 | Validates: 02:8.2, 02:8.3, 02:8.4, 02:8.5, 02:9.3"""
    value, label = score(reasons)
    assert (value, label) == oracle(reasons)
    assert label in LABELS and 0 <= value <= 100
    fired_points = sum(r["points"] for r in reasons if r["status"] == "fired")
    if label != "GHOST":
        assert value == min(100, fired_points), "the fired points are the score's soft total"
    if label == "RECORDS_MATCH":
        assert value == 0 and all(r["status"] != "fired" for r in reasons)
    assert "verif" not in label.lower(), "no records-only result is called verified (decision 0003)"


def test_p2_11_the_labels_are_the_four_of_02_8():
    assert set(LABELS) == {"GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN"}


@given(reasons=reason_sets(), data=st.data())
def test_p2_12_the_score_is_monotone(reasons, data):
    """P2.12 | Validates: 02:8.6 | Firing a signal never lowers the score; deciding a not-checked signal as clear never raises it."""
    i = data.draw(st.integers(0, len(reasons) - 1))
    before, _ = score(reasons)
    changed = list(reasons)
    if reasons[i]["status"] in ("clear", "not_checked"):
        changed[i] = reason(reasons[i]["signal"], "fired", "test", reasons[i]["source_record_ref"], "detail")
        assert score(changed)[0] >= before
    if reasons[i]["status"] == "not_checked":
        changed[i] = reason(reasons[i]["signal"], "clear", "test", reasons[i]["source_record_ref"], "detail")
        assert score(changed)[0] <= before


def test_p2_11_records_match_needs_every_one_of_the_six_signals_clear():
    """P2.11 | Validates: 02:8.4 | Decision 0003: with the name not checked, the listing is unknown, not a records match."""
    for missing in SIX:
        reasons = [reason(name, "not_checked" if name in (missing, "licence_expired", "many_addresses") else
                          ("not_applicable" if name == "accepting_old_record" else "clear"),
                          "test", [{"key": "k", "sha256": "0" * 64, "locator": None}], "detail") for name, _, _ in SIGNALS]
        assert score(reasons) == (0, "UNKNOWN"), missing
    everything = [reason(name, "not_checked" if name in ("licence_expired", "many_addresses") else "clear", "test",
                         [{"key": "k", "sha256": "0" * 64, "locator": None}], "detail") for name, _, _ in SIGNALS]
    assert score(everything) == (0, "RECORDS_MATCH")
