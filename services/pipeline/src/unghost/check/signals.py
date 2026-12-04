"""The rubric signals as reasons (02:3 to 02:7, 02:9.1). Pure: no network, no clock, no storage.

Each signal yields one reason `{signal, kind, status, points, source, source_record_ref, detail}`. A reason that
fired or is clear cites the records it was decided from. Hard signals carry 0 points; the Scorer turns them
into the score.
"""

from __future__ import annotations

from datetime import date

SIGNALS = (
    ("npi_deactivated", "hard", 0),
    ("no_such_provider", "hard", 0),
    ("specialty_mismatch", "hard", 0),
    ("licence_expired", "hard", 0),
    ("address_mismatch", "soft", 25),
    ("phone_mismatch", "soft", 10),
    ("listing_stale", "soft", 15),
    ("many_addresses", "soft", 20),
    ("accepting_old_record", "soft", 10),
    ("name_mismatch", "soft", 15),
)
KIND = {name: kind for name, kind, _ in SIGNALS}
POINTS = {name: points for name, _, points in SIGNALS}
STALE_DAYS = 90
OLD_RECORD_DAYS = 1096


def reason(signal: str, status: str, source: str, refs: list[dict], detail: str) -> dict:
    points = POINTS[signal] if (status == "fired" and KIND[signal] == "soft") else 0
    return {"signal": signal, "kind": KIND[signal], "status": status, "points": points, "source": source,
            "source_record_ref": [dict(r) for r in refs if r], "detail": detail}


def _deactivation_ref(deactivation, entry) -> dict:
    return {"key": deactivation.index_key, "sha256": deactivation.index_sha256, "locator": f"row {entry.row}" if entry else None}


def registry_reasons(npi_field, lookup, deactivation, listing_ref: dict) -> tuple[dict, dict]:
    """(npi_deactivated, no_such_provider) by the registry table in the design.

    A failed check digit is not a row (design revision 3): that NPI is never sent, and the listing arrives here
    with the NPI and record found by name, or with nothing sent (the last row). It never fires a signal.
    """
    if lookup.status == "not_sent":
        why = "The listing has no NPI that could be checked."
        return reason("npi_deactivated", "not_checked", "nppes-api", [], why), reason("no_such_provider", "not_checked", "nppes-api", [], why)
    if lookup.status == "failed":
        why = f"The NPPES lookup failed ({lookup.error_class}), so this was not checked."
        return reason("npi_deactivated", "not_checked", "nppes-api", [], why), reason("no_such_provider", "not_checked", "nppes-api", [], why)

    npi = npi_field.value
    entry = deactivation.index.lookup(npi) if (deactivation is not None and npi) else None
    if lookup.status == "active":
        refs = [lookup.ref] + ([_deactivation_ref(deactivation, entry)] if entry else [])
        detail = "NPPES returns an active record for this NPI."
        if entry:
            detail += f" The Deactivation File lists it as deactivated on {entry.date}; the live record wins."
        return (reason("npi_deactivated", "clear", "nppes-api", refs, detail),
                reason("no_such_provider", "clear", "nppes-api", [lookup.ref], "NPPES returns an active record for this NPI."))

    # lookup.status == "empty": NPPES returns nothing, as it does for a deactivated NPI and for one never issued
    if deactivation is None:
        why = "NPPES returns no record and no Deactivation File was loaded, so this was not checked."
        return reason("npi_deactivated", "not_checked", "nppes-deactivation", [], why), reason("no_such_provider", "not_checked", "nppes-api", [], why)
    file_ref = _deactivation_ref(deactivation, entry)
    if entry:
        deactivated = reason("npi_deactivated", "fired", "nppes-deactivation", [file_ref, lookup.ref],
                             f"NPPES returns no record, and the Deactivation File lists this NPI as deactivated on {entry.date}.")
        deactivated["deactivated_on"] = entry.date  # 02:3.7: the cited row's date, YYYY-MM-DD, only on this fired reason
    else:
        deactivated = reason("npi_deactivated", "clear", "nppes-deactivation", [file_ref],
                             "The Deactivation File does not list this NPI.")
    if not deactivation.index.cumulative:
        missing = reason("no_such_provider", "not_checked", "nppes-deactivation", [file_ref],
                         "The Deactivation File does not reach back to 2005, so an empty NPPES answer cannot rule out an old deactivation.")
    elif entry:
        missing = reason("no_such_provider", "clear", "nppes-deactivation", [file_ref], "The NPI was issued and later deactivated.")
    else:
        missing = reason("no_such_provider", "fired", "nppes-api", [lookup.ref, file_ref],
                         "NPPES returns no record for this NPI and the cumulative Deactivation File does not list it.")
    return deactivated, missing


def iso_days(later: date, earlier: str) -> int:
    return (later - date.fromisoformat(earlier)).days



# --- specialty (02:6) -----------------------------------------------------------------------------------

NO_RECORD = "There is no NPPES record to compare with."
NO_CLAIM = "The listed specialty is not a mental health specialty, so it was not compared with the record."
BUILD_COMMAND = "python scripts/nucc_classes.py"


def specialty_reason(listing, record: dict | None, ref: dict | None, taxonomy) -> dict:
    claims = taxonomy.claims_mental_health(listing.specialty.value)
    if claims is None:
        return reason("specialty_mismatch", "not_checked", "listing", [],
                      "The listed specialty is not on the specialty synonyms list, so it was not compared.")
    if claims is False:
        return reason("specialty_mismatch", "not_applicable", "listing", [], NO_CLAIM)
    if record is None:
        return reason("specialty_mismatch", "not_checked", "nppes-api", [], NO_RECORD)
    if taxonomy.classes is None:
        where = f" in {taxonomy.nucc_dir}" if getattr(taxonomy, "nucc_dir", None) else ""
        return reason("specialty_mismatch", "not_checked", "nucc-taxonomy", [],
                      f"The NUCC taxonomy classes are not built{where}; run {BUILD_COMMAND}.")
    taxonomies = [t for t in record.get("taxonomies") or [] if isinstance(t, dict)]
    listed = "; ".join(f"{t.get('code')} ({t.get('desc') or 'no description'})" for t in taxonomies)
    classes = {t.get("code"): taxonomy.code_class(t.get("code") or "") for t in taxonomies}
    if not taxonomies:
        return reason("specialty_mismatch", "not_checked", "nppes-api", [ref], "The NPPES record lists no taxonomy.")
    if "mental_health" in classes.values():
        return reason("specialty_mismatch", "clear", "nppes-api", [ref], f"The NPPES record has a mental health taxonomy: {listed}.")
    doubtful = sorted(code for code, cls in classes.items() if cls in (None, "unclear"))
    if doubtful:
        return reason("specialty_mismatch", "not_checked", "nucc-taxonomy", [ref],
                      f"The NPPES record's taxonomies {', '.join(doubtful)} may cover mental health care, so this was not decided. Record: {listed}.")
    return reason("specialty_mismatch", "fired", "nppes-api", [ref],
                  f"The listing claims a mental health specialty, but every taxonomy on the NPPES record is outside mental health: {listed}.")


# --- signals outside this spec ---------------------------------------------------------------------------


def licence_reason() -> dict:
    return reason("licence_expired", "not_checked", "state-licence", [], "Unghost does not read state license records yet.")


def many_addresses_reason() -> dict:
    return reason("many_addresses", "not_checked", "directory", [], "This needs the insurer's whole directory, and one listing is not enough.")


# --- soft signals (02:7) ---------------------------------------------------------------------------------


def _locations(record: dict) -> list[dict]:
    addresses = [a for a in record.get("addresses") or [] if isinstance(a, dict) and a.get("address_purpose") == "LOCATION"]
    return addresses + [a for a in record.get("practiceLocations") or [] if isinstance(a, dict)]


def address_reason(listing, record: dict | None, ref: dict | None) -> dict:
    from unghost.check.address import record_address_key

    if listing.address.value is None:
        return reason("address_mismatch", "not_checked", "listing", [], "The listing has no address.")
    if listing.address_key is None:
        return reason("address_mismatch", "not_checked", "listing", [], "The listed address could not be read as street, city, state and ZIP.")
    if record is None:
        return reason("address_mismatch", "not_checked", "nppes-api", [], NO_RECORD)
    keys = {record_address_key(a) for a in _locations(record)} - {None}
    if listing.address_key in keys:
        return reason("address_mismatch", "clear", "nppes-api", [ref], "The listed address is a practice location on the NPPES record.")
    return reason("address_mismatch", "fired", "nppes-api", [ref],
                  f"The listed address matches none of the {len(keys)} practice locations on the NPPES record.")


def phone_reason(listing, record: dict | None, ref: dict | None) -> dict:
    from unghost.check.address import phone_digits

    if listing.phone_digits is None:
        return reason("phone_mismatch", "not_checked", "listing", [], "The listing has no 10-digit phone number.")
    if record is None:
        return reason("phone_mismatch", "not_checked", "nppes-api", [], NO_RECORD)
    phones = {phone_digits(a.get("telephone_number") or "") for a in record.get("addresses") or [] if isinstance(a, dict)}
    phones |= {phone_digits(a.get("telephone_number") or "") for a in record.get("practiceLocations") or [] if isinstance(a, dict)}
    phones.discard(None)
    if listing.phone_digits in phones:
        return reason("phone_mismatch", "clear", "nppes-api", [ref], "The listed phone is on the NPPES record.")
    return reason("phone_mismatch", "fired", "nppes-api", [ref], "The listed phone matches no phone on the NPPES record.")


def stale_reason(listing, check_date: date, listing_ref: dict) -> dict:
    if listing.last_updated_on.value is None:
        return reason("listing_stale", "not_checked", "listing", [], "The listing does not say when it was last updated.")
    age = iso_days(check_date, listing.last_updated_on.value)
    if age > STALE_DAYS:
        return reason("listing_stale", "fired", "listing", [listing_ref],
                      f"The listing was last updated {age} days before this check, more than the 90-day verification window.")
    return reason("listing_stale", "clear", "listing", [listing_ref], f"The listing was updated {age} days before this check.")


RECORD_SIGNALS = ("npi_deactivated", "no_such_provider", "specialty_mismatch", "address_mismatch", "phone_mismatch",
                  "accepting_old_record", "name_mismatch")


def unresolved_reasons(listing, listing_ref: dict, why: str, check_time: date) -> list[dict]:
    """The reasons when no NPI is resolved (02:5.6, 02:5.8, design revision 4), in the signal table's order.

    `listing_stale` reads only the listing, so it is computed as for a resolved listing; `licence_expired` and
    `many_addresses` keep their usual reasons; the signals that need the NPPES record carry the resolution reason.
    `check_time` is the check's date (a datetime is reduced to its date).
    """
    check_date = check_time.date() if hasattr(check_time, "date") and callable(check_time.date) else check_time
    own = {"listing_stale": stale_reason(listing, check_date, listing_ref),
           "licence_expired": licence_reason(),
           "many_addresses": many_addresses_reason()}
    own.update({name: reason(name, "not_checked", "nppes-api", [], why) for name in RECORD_SIGNALS})
    return [own[name] for name, _, _ in SIGNALS]


def accepting_reason(listing, record: dict | None, ref: dict | None, check_date: date) -> dict:
    if listing.accepting.value is None:
        return reason("accepting_old_record", "not_checked", "listing", [], "The listing does not say whether it accepts new patients.")
    if listing.accepting.value != "accepting":
        return reason("accepting_old_record", "not_applicable", "listing", [], "The listing does not say it accepts new patients.")
    updated = ((record or {}).get("basic") or {}).get("last_updated")
    if record is None or not isinstance(updated, str):
        return reason("accepting_old_record", "not_checked", "nppes-api", [], NO_RECORD if record is None else "The NPPES record has no update date.")
    try:
        age = iso_days(check_date, updated[:10])
    except ValueError:
        return reason("accepting_old_record", "not_checked", "nppes-api", [ref], "The NPPES record's update date could not be read.")
    if age > OLD_RECORD_DAYS:
        return reason("accepting_old_record", "fired", "nppes-api", [ref],
                      f"The listing says it accepts new patients, but the NPPES record was last updated {age} days ago, more than 3 years.")
    return reason("accepting_old_record", "clear", "nppes-api", [ref], f"The NPPES record was updated {age} days before this check.")


def name_reason(listing, record: dict | None, ref: dict | None) -> dict:
    from unghost.check.names import name_matches

    if listing.name.value is None:
        return reason("name_mismatch", "not_checked", "listing", [], "The listing has no name.")
    if record is None:
        return reason("name_mismatch", "not_checked", "nppes-api", [], NO_RECORD)
    match = name_matches(listing.name.value, record)
    if match is None:
        return reason("name_mismatch", "not_checked", "nppes-api", [ref], "The name could not be split into first and last names, so it was not compared.")
    if match:
        return reason("name_mismatch", "clear", "nppes-api", [ref], "The listed name matches a name on the NPPES record.")
    return reason("name_mismatch", "fired", "nppes-api", [ref], "The listed name matches no name on the NPPES record, including former names.")
