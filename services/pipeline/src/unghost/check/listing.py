"""The listing a check starts from (02:1). Pure: raw JSON values in, normalized fields out.

Every field keeps its raw value. A value that is absent or cannot be read is None with a reason, never an
empty string (data-rules.md). Normalizing a normalized listing changes nothing.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date

from unghost.check.address import address_key, phone_digits
from unghost.puf.normalize import STATE_CODES

FIELDS = ("name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting")
ACCEPTING_VALUES = ("accepting", "not accepting", "accepting in some locations")
_ISO_DATE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
_TEN_DIGITS = re.compile(r"[0-9]{10}")


@dataclass(frozen=True)
class Field:
    raw: object  # exactly as given in the listing JSON; None when absent
    value: str | None  # normalized; None when absent or unreadable
    reason: str | None  # why value is None


@dataclass(frozen=True)
class Listing:
    name: Field
    specialty: Field
    address: Field
    phone: Field
    state: Field
    npi: Field
    last_updated_on: Field
    accepting: Field
    address_key: str | None  # the normalized street | city | state | zip5 compared in 02:7.1
    phone_digits: str | None  # 10 digits


def _luhn_check_digit(first9: str) -> str:
    """CMS NPI rule: Luhn over the prefix 80840 and the first 9 digits."""
    total = 0
    for i, ch in enumerate(reversed("80840" + first9)):
        d = int(ch)
        if i % 2 == 0:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return str((10 - total % 10) % 10)


def npi_is_valid(text: object) -> bool:
    """Exactly 10 ASCII digits whose last digit is the check digit (02:1.2)."""
    if not isinstance(text, str):
        return False
    text = text.strip()
    return bool(_TEN_DIGITS.fullmatch(text)) and _luhn_check_digit(text[:9]) == text[9]


NOTE_CHECK_DIGIT = "The NPI shown fails the NPI check digit, so we searched by name."
NOTE_NOT_TEN_DIGITS = "The NPI shown is not a 10-digit NPI, so we searched by name."
NOTE_NOT_TEXT = "The NPI shown is not written as text, so we searched by name."
NOTE_ONE_DIGIT = "The NPI found by name differs from the one shown in one digit, which looks like a typing error."
NOTE_SWAPPED = "The NPI found by name differs from the one shown by two swapped adjacent digits, which looks like a typing error."


_NPI_NOTES = {"NPI_CHECK_DIGIT": NOTE_CHECK_DIGIT, "NOT_TEN_DIGITS": NOTE_NOT_TEN_DIGITS, "NOT_TEXT": NOTE_NOT_TEXT}


def npi_note(field: Field) -> str | None:
    """The note for a listed NPI that cannot be used (design revision 3); None when it was used or not given."""
    return _NPI_NOTES.get(field.reason or "")


def npi_typing_note(shown: str, found: str) -> str | None:
    """Compare a listed NPI with the one found by name: one digit apart, two adjacent digits swapped, or no note.

    Adds no points and changes no signal. Symmetric in its two arguments.
    """
    if len(shown) != len(found):
        return None
    diff = [i for i, (a, b) in enumerate(zip(shown, found)) if a != b]
    if len(diff) == 1:
        return NOTE_ONE_DIGIT
    if len(diff) == 2 and diff[1] == diff[0] + 1 and shown[diff[0]] == found[diff[1]] and shown[diff[1]] == found[diff[0]]:
        return NOTE_SWAPPED
    return None


def _text(raw: object) -> tuple[str | None, str | None]:
    """(collapsed text, None) or (None, reason)."""
    if raw is None:
        return None, "MISSING"
    if not isinstance(raw, str):
        return None, "NOT_TEXT"
    text = " ".join(raw.split())
    return (text, None) if text else (None, "MISSING")


def _npi(raw: object) -> Field:
    text, reason = _text(raw)
    if text is None:
        return Field(raw, None, reason)
    if not _TEN_DIGITS.fullmatch(text):
        return Field(raw, None, "NOT_TEN_DIGITS")
    if _luhn_check_digit(text[:9]) != text[9]:
        return Field(raw, None, "NPI_CHECK_DIGIT")
    return Field(raw, text, None)


def _state(raw: object) -> Field:
    text, reason = _text(raw)
    if text is None:
        return Field(raw, None, reason)
    code = text.upper()
    return Field(raw, code, None) if code in STATE_CODES else Field(raw, None, "NOT_A_USPS_CODE")


def _date(raw: object) -> Field:
    text, reason = _text(raw)
    if text is None:
        return Field(raw, None, reason)
    if not _ISO_DATE.fullmatch(text):
        return Field(raw, None, "NOT_A_DATE")
    try:
        date.fromisoformat(text)
    except ValueError:
        return Field(raw, None, "NOT_A_DATE")
    return Field(raw, text, None)


def _accepting(raw: object) -> Field:
    text, reason = _text(raw)
    if text is None:
        return Field(raw, None, reason)
    value = text.casefold()
    return Field(raw, value, None) if value in ACCEPTING_VALUES else Field(raw, None, "NOT_AN_ACCEPTING_VALUE")


def _plain(raw: object) -> Field:
    text, reason = _text(raw)
    return Field(raw, text, reason)


def normalize_listing(raw: dict) -> Listing:
    """Normalize one listing (02:1.1, 02:1.2, 02:1.4, 02:1.5). Unknown keys are ignored, so nothing else is kept."""
    get = raw.get if isinstance(raw, dict) else (lambda _name: None)
    address = _plain(get("address"))
    phone = _plain(get("phone"))
    return Listing(
        name=_plain(get("name")),
        specialty=_plain(get("specialty")),
        address=address,
        phone=phone,
        state=_state(get("state")),
        npi=_npi(get("npi")),
        last_updated_on=_date(get("last_updated_on")),
        accepting=_accepting(get("accepting")),
        address_key=address_key(address.value) if address.value else None,
        phone_digits=phone_digits(phone.value) if phone.value else None,
    )
