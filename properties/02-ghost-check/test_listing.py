"""Properties P2.1 (listing part) and P2.2: the NPI check digit and listing normalization.

The Luhn oracle is written in strategies_02.py, independently of the code under test. The request half
of P2.1 (a refused NPI sends no request) is in test_check.py, because it needs a whole check.
"""

from __future__ import annotations

import pytest
from hypothesis import example, given
from hypothesis import strategies as st
from strategies_02 import STATES, luhn_npi, nine_digits, valid_npis
from unghost.check.listing import (
    FIELDS,
    NOTE_CHECK_DIGIT,
    NOTE_NOT_TEN_DIGITS,
    NOTE_NOT_TEXT,
    NOTE_ONE_DIGIT,
    NOTE_SWAPPED,
    normalize_listing,
    npi_is_valid,
    npi_note,
    npi_typing_note,
)


@given(first9=nine_digits)
@example(first9="123456789")  # CMS's published example NPI is 1234567893
def test_p2_1_a_correct_check_digit_is_accepted(first9):
    """P2.1 | Validates: 02:1.2 | 9 digits plus the Luhn check digit over 80840 + those digits is a valid NPI."""
    npi = luhn_npi(first9)
    assert npi_is_valid(npi)
    field = normalize_listing({"npi": npi}).npi
    assert (field.value, field.reason) == (npi, None)


def test_p2_1_the_cms_example():
    assert npi_is_valid("1234567893") and not npi_is_valid("1234567890")


@given(npi=valid_npis, position=st.integers(0, 9), data=st.data())
def test_p2_1_changing_any_one_digit_is_refused(npi, position, data):
    """P2.1 | Validates: 02:1.2, 02:1.3 | Luhn catches every single-digit change; the NPI is kept as given with reason NPI_CHECK_DIGIT."""
    other = data.draw(st.sampled_from([d for d in "0123456789" if d != npi[position]]))
    changed = npi[:position] + other + npi[position + 1:]
    assert not npi_is_valid(changed)
    field = normalize_listing({"npi": changed}).npi
    assert field.value is None and field.reason == "NPI_CHECK_DIGIT" and field.raw == changed


@given(text=st.one_of(
    st.text("0123456789", max_size=9), st.text("0123456789", min_size=11, max_size=14),
    st.text(min_size=1, max_size=12).filter(lambda s: not (s.isascii() and s.isdigit())),
    st.sampled_from(["１２３４５６７８９３", "١٢٣٤٥٦٧٨٩٣", "123456789 3", "12345-67893"]),
))
def test_p2_1_anything_but_ten_ascii_digits_is_not_an_npi(text):
    """P2.1 | Validates: 02:1.2 | Not ten ASCII digits after trimming: NOT_TEN_DIGITS, never the check-digit reason."""
    if text.strip().isascii() and text.strip().isdigit() and len(text.strip()) == 10:
        return
    assert not npi_is_valid(text)
    field = normalize_listing({"npi": text}).npi
    assert field.value is None
    assert field.reason in ("NOT_TEN_DIGITS", "MISSING")


def test_p2_1_a_number_is_not_an_npi_because_identifiers_are_text():
    field = normalize_listing({"npi": 1234567893}).npi
    assert field.value is None and field.reason == "NOT_TEXT" and field.raw == 1234567893


def _swap(text: str, i: int) -> str:
    return text[:i] + text[i + 1] + text[i] + text[i + 2:]


@given(npi=valid_npis, data=st.data())
def test_p2_1_the_typing_error_comparison(npi, data):
    """P2.1 | Validates: 02:1.3 | One digit apart, or two adjacent different digits swapped, is a typing error; anything else is not. Symmetric."""
    position = data.draw(st.integers(0, 9))
    other = data.draw(st.sampled_from([d for d in "0123456789" if d != npi[position]]))
    one = npi[:position] + other + npi[position + 1:]
    assert npi_typing_note(one, npi) == npi_typing_note(npi, one) == NOTE_ONE_DIGIT
    swappable = [i for i in range(9) if npi[i] != npi[i + 1]]
    if swappable:
        swapped = _swap(npi, data.draw(st.sampled_from(swappable)))
        assert npi_typing_note(swapped, npi) == npi_typing_note(npi, swapped) == NOTE_SWAPPED
    assert npi_typing_note(npi, npi) is None
    changed = data.draw(st.text("0123456789", min_size=10, max_size=10))
    diff = [i for i in range(10) if changed[i] != npi[i]]
    is_swap = len(diff) == 2 and diff[1] == diff[0] + 1 and changed[diff[0]] == npi[diff[1]] and changed[diff[1]] == npi[diff[0]]
    expected = NOTE_ONE_DIGIT if len(diff) == 1 else NOTE_SWAPPED if is_swap else None
    assert npi_typing_note(changed, npi) == npi_typing_note(npi, changed) == expected


@pytest.mark.parametrize("shown,found", [
    ("1234567893", "1934567823"),  # two far digits swapped is two digits changed: no note
    ("1234567893", "1234567"),  # different lengths: no note
    ("1234567893", "0987654321"),
])
def test_p2_1_other_differences_give_no_typing_note(shown, found):
    assert npi_typing_note(shown, found) is None and npi_typing_note(found, shown) is None


@pytest.mark.parametrize("raw,note", [
    ("1234567890", NOTE_CHECK_DIGIT), ("12345", NOTE_NOT_TEN_DIGITS), ("NPI 1234567893", NOTE_NOT_TEN_DIGITS),
    (1234567893, NOTE_NOT_TEXT), ("1234567893", None), (None, None), ("   ", None),
])
def test_p2_1_every_listed_npi_that_cannot_be_used_gets_a_note(raw, note):
    """Review answer of Nov 15, 2026: a note for every unusable listed NPI; none for a usable or absent one."""
    assert npi_note(normalize_listing({} if raw is None else {"npi": raw}).npi) == note


# --- P2.2 -------------------------------------------------------------------------------------------

values = st.one_of(st.none(), st.text(max_size=20), st.sampled_from(["", "  ", "\t"]), st.integers(), st.booleans())
listings = st.fixed_dictionaries({}, optional={name: values for name in FIELDS})


@given(raw=listings)
def test_p2_2_every_field_keeps_its_raw_value_and_a_missing_value_has_a_reason(raw):
    """P2.2 | Validates: 02:1.1, 02:1.5 | Raw kept as given; value None exactly with a reason; never an empty string."""
    listing = normalize_listing(raw)
    for name in FIELDS:
        field = getattr(listing, name)
        assert field.raw == raw.get(name)
        assert (field.value is None) == (field.reason is not None)
        assert field.value != ""
        if name not in raw or raw[name] is None or (isinstance(raw[name], str) and raw[name].strip() == ""):
            assert field.reason == "MISSING"


@given(code=st.sampled_from(STATES), pad=st.sampled_from(["", " ", "\t"]), case=st.sampled_from([str.upper, str.lower, str.title]))
def test_p2_2_a_usps_code_is_accepted_in_any_case(code, pad, case):
    """P2.2 | Validates: 02:1.4"""
    assert normalize_listing({"state": pad + case(code) + pad}).state.value == code


@given(text=st.text(max_size=6))
def test_p2_2_anything_else_is_not_a_state(text):
    """P2.2 | Validates: 02:1.4"""
    field = normalize_listing({"state": text}).state
    if text.strip().upper() in STATES:
        assert field.value == text.strip().upper()
    else:
        assert field.value is None and field.reason in ("MISSING", "NOT_A_USPS_CODE")


@pytest.mark.parametrize("raw,value,reason", [
    ("accepting", "accepting", None), (" Accepting ", "accepting", None), ("not accepting", "not accepting", None),
    ("accepting in some locations", "accepting in some locations", None), ("yes", None, "NOT_AN_ACCEPTING_VALUE"),
    ("2026-11-01", None, "NOT_AN_ACCEPTING_VALUE"),
])
def test_p2_2_accepting_takes_the_schema_values_only(raw, value, reason):
    field = normalize_listing({"accepting": raw}).accepting
    assert (field.value, field.reason) == (value, reason)


@pytest.mark.parametrize("raw,value,reason", [
    ("2026-08-17", "2026-08-17", None), (" 2026-08-17 ", "2026-08-17", None), ("2026-02-30", None, "NOT_A_DATE"),
    ("08/17/2026", None, "NOT_A_DATE"), ("2026-8-17", None, "NOT_A_DATE"),
])
def test_p2_2_last_updated_on_is_an_iso_date(raw, value, reason):
    field = normalize_listing({"last_updated_on": raw}).last_updated_on
    assert (field.value, field.reason) == (value, reason)


@given(raw=listings)
def test_p2_2_normalizing_a_normalized_listing_changes_nothing(raw):
    """P2.2 | Validates: 02:1.5"""
    first = normalize_listing(raw)
    again = normalize_listing({name: getattr(first, name).value for name in FIELDS if getattr(first, name).value is not None})
    for name in FIELDS:
        assert getattr(again, name).value == getattr(first, name).value
    assert (again.address_key, again.phone_digits) == (first.address_key, first.phone_digits)
