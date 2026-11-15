"""Property P2.10: the soft signals.

The address and phone parts are written in task 1, because the listing computes its address key and phone
digits; the signal parts follow in task 5.
"""

from __future__ import annotations

from hypothesis import example, given
from hypothesis import strategies as st
from strategies_02 import addresses, phones, render_address
from unghost.check.address import address_key, phone_digits, record_address_key


def canonical(parts) -> str:
    """The key the design defines, built from the parts, not from any rendering."""
    from unghost.check.address import ABBREVIATIONS

    words = [str(parts["number"])]
    if parts["direction"]:
        words.append(ABBREVIATIONS[parts["direction"]])
    words.append(ABBREVIATIONS.get(parts["street"], parts["street"]))  # a street named "STR" is abbreviated like any word
    words.append(ABBREVIATIONS[parts["suffix"]])
    return f"{' '.join(words)}|{parts['city']}|{parts['state']}|{parts['zip5']}"


@given(parts=addresses(), data=st.data())
def test_p2_10_any_rendering_of_an_address_gives_the_same_key(parts, data):
    """P2.10 | Validates: 02:7.1 | Case, punctuation, suffix spellings, unit designators and ZIP+4 do not change the key."""
    a = data.draw(render_address(parts))
    b = data.draw(render_address(parts))
    assert address_key(a) == address_key(b) == canonical(parts)


@given(parts=addresses(), data=st.data())
def test_p2_10_a_record_address_has_the_same_key_as_the_listing(parts, data):
    """P2.10 | Validates: 02:7.1 | NPPES writes address_1, address_2, city, state and a 9-digit postal code."""
    listed = data.draw(render_address(parts))
    street = data.draw(render_address(parts)).split(",")[0]
    record = {"address_1": street.upper(), "address_2": "", "city": parts["city"], "state": parts["state"],
              "postal_code": parts["zip5"] + parts["plus4"]}
    assert record_address_key(record) == address_key(listed)


@given(parts=addresses(), other=st.integers(1, 99999))
def test_p2_10_a_different_street_number_gives_a_different_key(parts, other):
    if other == parts["number"]:
        return
    moved = dict(parts, number=other)
    assert canonical(moved) != canonical(parts)
    assert address_key(f"{other} {parts['street']} Street, {parts['city']}, {parts['state']} {parts['zip5']}") != canonical(parts)


@given(text=st.text(max_size=30))
def test_p2_10_an_address_that_cannot_be_split_has_no_key(text):
    """P2.10 | Validates: 02:7.1 | Without street, city, state and ZIP the signal cannot be checked; never a crash."""
    key = address_key(text)
    assert key is None or key.count("|") == 3


@given(pair=phones())
def test_p2_10_any_rendering_of_a_phone_gives_its_ten_digits(pair):
    """P2.10 | Validates: 02:7.2"""
    digits, rendered = pair
    assert phone_digits(rendered) == digits


@given(text=st.text("0123456789-() +.", max_size=16))
def test_p2_10_a_phone_is_ten_digits_or_nothing(text):
    """P2.10 | Validates: 02:7.2, 02:7.5"""
    value = phone_digits(text)
    digits = "".join(c for c in text if c.isdigit())
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    assert value == (digits if len(digits) == 10 else None)


# --- the soft signals (task 5) -------------------------------------------------------------------------

from datetime import date, timedelta

from strategies_02 import nppes_record
from unghost.check.listing import normalize_listing
from unghost.check.signals import (
    accepting_reason,
    address_reason,
    phone_reason,
    stale_reason,
)

CHECK_DATE = date(2026, 11, 15)
REF = {"key": "raw/nppes/api/a/b.json", "sha256": "e" * 64, "locator": "results[0]"}
LISTING_REF = {"key": "checks/c/listing.json", "sha256": "f" * 64, "locator": None}


@given(age=st.integers(0, 400))
@example(age=90)
@example(age=91)
def test_p2_10_stale_fires_iff_more_than_90_days(age):
    """P2.10 | Validates: 02:7.3"""
    listing = normalize_listing({"last_updated_on": (CHECK_DATE - timedelta(days=age)).isoformat()})
    result = stale_reason(listing, CHECK_DATE, LISTING_REF)
    assert result["status"] == ("fired" if age > 90 else "clear")
    assert result["points"] == (15 if age > 90 else 0)


@given(age=st.integers(900, 1300), accepting=st.sampled_from(["accepting", "not accepting", "accepting in some locations", None]))
@example(age=1096, accepting="accepting")
@example(age=1097, accepting="accepting")
def test_p2_10_accepting_with_an_old_record_fires_iff_accepting_and_more_than_1096_days(age, accepting):
    """P2.10 | Validates: 02:7.6"""
    record = nppes_record("1234567893", first="Ana", last="Lee", last_updated=(CHECK_DATE - timedelta(days=age)).isoformat())
    listing = normalize_listing({"accepting": accepting} if accepting else {})
    result = accepting_reason(listing, record, REF, CHECK_DATE)
    if accepting is None:
        assert (result["status"], result["points"]) == ("not_checked", 0)
    elif accepting == "accepting":
        assert result["status"] == ("fired" if age > 1096 else "clear") and result["points"] == (10 if age > 1096 else 0)
    else:
        assert result["status"] == "not_applicable", "the signal is about a listing that says it accepts new patients"


@given(parts=addresses(), other=addresses(), same=st.booleans(), data=st.data())
def test_p2_10_address_fires_iff_no_location_on_the_record_has_the_same_key(parts, other, same, data):
    """P2.10 | Validates: 02:7.1"""
    listed = data.draw(render_address(parts))
    target = parts if same else other
    record = nppes_record("1234567893", first="Ana", last="Lee",
                          addresses=[(data.draw(render_address(target)).split(",")[0].upper(), target["city"], target["state"],
                                      target["zip5"] + target["plus4"], "205-555-0100")])
    result = address_reason(normalize_listing({"address": listed}), record, REF)
    keys_equal = canonical(parts) == canonical(target)
    assert result["status"] == ("clear" if keys_equal else "fired")


@given(pair=phones(), other=phones(), same=st.booleans())
def test_p2_10_phone_fires_iff_no_phone_on_the_record_has_the_same_digits(pair, other, same):
    """P2.10 | Validates: 02:7.2"""
    digits, rendered = pair
    record_phone = rendered if same else other[1]
    record = nppes_record("1234567893", first="Ana", last="Lee", addresses=[("1 MAIN ST", "X", "TX", "787010000", record_phone)])
    result = phone_reason(normalize_listing({"phone": rendered}), record, REF)
    assert result["status"] == ("clear" if (same or other[0] == digits) else "fired")


def test_p2_10_a_missing_field_or_record_is_not_checked_with_no_points():
    """P2.10 | Validates: 02:7.5"""
    empty = normalize_listing({})
    record = nppes_record("1234567893", first="Ana", last="Lee")
    for result in (stale_reason(empty, CHECK_DATE, LISTING_REF), address_reason(empty, record, REF), phone_reason(empty, record, REF),
                   address_reason(normalize_listing({"address": "1 Main St, Austin, TX 78701"}), None, None),
                   accepting_reason(normalize_listing({"accepting": "accepting"}), None, None, CHECK_DATE)):
        assert (result["status"], result["points"]) == ("not_checked", 0)
