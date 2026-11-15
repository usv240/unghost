"""Address keys and phone digits (02:7.1, 02:7.2). Pure.

An address key is `street | city | state | zip5`: upper case, punctuation removed, USPS Publication 28 street
suffixes and directionals abbreviated (data/address-abbreviations.csv), unit designators and their values
dropped, ZIP+4 reduced to ZIP5. Two addresses match when their keys are equal. A text that cannot be split
into street, city, state and ZIP has no key, and the address signal is then not checked.
"""

from __future__ import annotations

import csv
import io
import re
from importlib.resources import files

ABBREVIATIONS: dict[str, str] = {
    row["word"]: row["abbreviation"]
    for row in csv.DictReader(io.StringIO(files("unghost.check").joinpath("data/address-abbreviations.csv").read_text("utf-8")))
}
UNIT_DESIGNATORS = frozenset({"SUITE", "STE", "UNIT", "APT", "APARTMENT", "FL", "FLOOR", "RM", "ROOM", "BLDG", "BUILDING"})
_LAYOUT = re.compile(r"\s*(?P<street>.+?)\s*,\s*(?P<city>[^,]+?)\s*,\s*(?P<state>[A-Za-z]{2})\.?\s+(?P<zip>[0-9]{5})(?:-?[0-9]{4})?\s*")


def _street(text: str) -> str | None:
    tokens = re.sub(r"[^A-Z0-9#]+", " ", text.upper()).split()
    out: list[str] = []
    skip_next = False
    for token in tokens:
        if skip_next:
            skip_next = False
            continue
        if token in UNIT_DESIGNATORS or token == "#":
            skip_next = True
            continue
        if token.startswith("#"):
            continue
        out.append(ABBREVIATIONS.get(token, token))
    return " ".join(out) or None


def _city(text: str) -> str | None:
    return " ".join(re.sub(r"[^A-Z0-9]+", " ", text.upper()).split()) or None


def _key(street: str, city: str, state: str, zip5: str) -> str | None:
    s, c = _street(street), _city(city)
    if not s or not c or not re.fullmatch(r"[A-Z]{2}", state.upper()) or not re.fullmatch(r"[0-9]{5}", zip5):
        return None
    return f"{s}|{c}|{state.upper()}|{zip5}"


def address_key(text: str) -> str | None:
    """The key of a listed address written as `street[, unit], city, ST zip`."""
    if not isinstance(text, str):
        return None
    match = _LAYOUT.fullmatch(text)
    if match is None:
        return None
    return _key(match["street"], match["city"], match["state"], match["zip"])


def record_address_key(address: dict) -> str | None:
    """The key of an NPPES address (`address_1`, `address_2`, `city`, `state`, `postal_code` of 5 or 9 digits)."""
    street = f"{address.get('address_1') or ''} {address.get('address_2') or ''}"
    postal = re.sub(r"[^0-9]", "", str(address.get("postal_code") or ""))
    return _key(street, str(address.get("city") or ""), str(address.get("state") or ""), postal[:5]) if len(postal) in (5, 9) else None


def phone_digits(text: str) -> str | None:
    """The 10 digits of a US phone number, a leading country code 1 dropped; None for anything else."""
    if not isinstance(text, str):
        return None
    digits = "".join(c for c in text if c in "0123456789")
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    return digits if len(digits) == 10 else None
