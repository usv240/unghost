"""Hypothesis strategies and fakes for spec 02 (ghost-check).

Nothing here reads the real NUCC code set or the network. Taxonomy codes are generated in the NUCC shape
(ten characters ending in X), and NPPES records follow the API v2.1 response layout.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
import string
import zipfile
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, quote, quote_plus, urlsplit
from zoneinfo import ZoneInfo

from hypothesis import strategies as st
from openpyxl import Workbook
from unghost.common.http_safe import FetchResult, Hop

STATES = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "AS", "GU", "MP", "PR", "VI"]
API_PREFIX = "https://npiregistry.cms.hhs.gov/api/"


def luhn_npi(first9: str) -> str:
    """The NPI check digit, written here independently of the code under test (CMS: Luhn over 80840 + 9 digits)."""
    digits = [int(c) for c in "80840" + first9]
    total = 0
    for i, d in enumerate(reversed(digits)):
        if i % 2 == 0:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return first9 + str((10 - total % 10) % 10)


nine_digits = st.text("0123456789", min_size=9, max_size=9)
valid_npis = nine_digits.map(luhn_npi)

# --- names --------------------------------------------------------------------------------------

CREDENTIALS = ["MD", "M.D.", "DO", "PhD", "Ph.D.", "PsyD", "LCSW", "LPC", "LMFT", "NP", "PMHNP", "PMHNP-BC", "Jr", "Jr.", "III", "II", "Sr"]
name_token = st.text(string.ascii_lowercase, min_size=2, max_size=9).map(str.title)
accented = st.sampled_from(["JosÃ©", "ZoÃ«", "RenÃ©e", "BjÃ¶rk", "Ã‘uÃ±ez", "Ã˜ster", "Ana-MarÃ­a", "O'Neil"])
given_names = st.one_of(name_token, accented)
last_names = st.one_of(name_token, accented, st.tuples(name_token, name_token).map(" ".join))

# --- addresses and phones -------------------------------------------------------------------------

SUFFIXES = {"STREET": ["Street", "St", "St.", "STR"], "AVENUE": ["Avenue", "Ave", "Ave.", "AV"], "BOULEVARD": ["Boulevard", "Blvd"],
            "DRIVE": ["Drive", "Dr", "Dr."], "ROAD": ["Road", "Rd"], "SUITE": ["Suite", "Ste", "Ste."]}
DIRECTIONS = {"NORTH": ["North", "N", "N."], "SOUTH": ["South", "S"], "EAST": ["East", "E"], "WEST": ["West", "W"]}
UNIT_WORDS = {"SUITE", "STE", "UNIT", "APT", "APARTMENT", "FL", "FLOOR", "RM", "ROOM", "BLDG", "BUILDING"}  # a street is never named one


@st.composite
def addresses(draw):
    """(canonical parts, a dict of renderings) for one street address."""
    number = draw(st.integers(1, 99999))
    direction = draw(st.sampled_from([None, *DIRECTIONS]))
    street = draw(st.text(string.ascii_uppercase, min_size=3, max_size=10).filter(lambda s: s not in UNIT_WORDS))
    suffix = draw(st.sampled_from(["STREET", "AVENUE", "BOULEVARD", "DRIVE", "ROAD"]))
    unit = draw(st.one_of(st.none(), st.integers(1, 999).map(str)))
    city = draw(st.text(string.ascii_uppercase, min_size=3, max_size=12))
    state = draw(st.sampled_from(STATES))
    zip5 = draw(st.text("0123456789", min_size=5, max_size=5))
    plus4 = draw(st.text("0123456789", min_size=4, max_size=4))
    return {"number": number, "direction": direction, "street": street, "suffix": suffix, "unit": unit,
            "city": city, "state": state, "zip5": zip5, "plus4": plus4}


@st.composite
def render_address(draw, parts):
    """One way a directory might write the address."""
    case = draw(st.sampled_from([str.upper, str.lower, str.title, lambda s: s]))
    words = [str(parts["number"])]
    if parts["direction"]:
        words.append(draw(st.sampled_from(DIRECTIONS[parts["direction"]])))
    words.append(parts["street"])
    words.append(draw(st.sampled_from(SUFFIXES[parts["suffix"]])))
    street = " ".join(words)
    if parts["unit"]:
        designator = draw(st.sampled_from(["Suite", "Ste", "Ste.", "#", "Unit", "Apt"]))
        joiner = draw(st.sampled_from([" ", ", "]))
        street += joiner + (f"#{parts['unit']}" if designator == "#" else f"{designator} {parts['unit']}")
    zip_text = parts["zip5"] + draw(st.sampled_from(["", "-" + parts["plus4"], parts["plus4"]]))
    return case(f"{street}, {parts['city']}, {parts['state']}") + f" {zip_text}"


@st.composite
def phones(draw):
    """(10 digits, a rendering)."""
    digits = draw(st.text("23456789", min_size=1, max_size=1)) + draw(st.text("0123456789", min_size=2, max_size=2)) \
        + draw(st.text("23456789", min_size=1, max_size=1)) + draw(st.text("0123456789", min_size=6, max_size=6))
    a, b, c = digits[:3], digits[3:6], digits[6:]
    rendered = draw(st.sampled_from([f"{a}-{b}-{c}", f"({a}) {b}-{c}", f"{a}.{b}.{c}", f"+1 {a} {b} {c}", f"1-{a}-{b}-{c}", digits]))
    return digits, rendered


# --- taxonomy codes and classes --------------------------------------------------------------------

code_body = st.text(string.digits + string.ascii_uppercase, min_size=9, max_size=9).map(lambda s: s + "X")
CLASSES = ("mental_health", "not_mental_health", "unclear")


@st.composite
def taxonomy_tables(draw, min_size=3):
    """A generated classes table: {code: class}, with every class present."""
    codes = draw(st.lists(code_body, min_size=min_size, max_size=12, unique=True))
    classes = {code: CLASSES[i % 3] if i < 3 else draw(st.sampled_from(CLASSES)) for i, code in enumerate(codes)}
    return classes


def nppes_record(npi, *, first, last, other_names=(), addresses=(), taxonomies=(), last_updated="2026-01-15", organization=None):
    """An NPPES API v2.1 result in the documented layout. `addresses` are (address_1, city, state, postal_code, phone)."""
    basic = {"status": "A", "last_updated": last_updated, "enumeration_date": "2010-05-01"}
    if organization:
        basic["organization_name"] = organization
    else:
        basic.update({"first_name": first.upper(), "last_name": last.upper()})
    return {
        "number": npi,
        "enumeration_type": "NPI-2" if organization else "NPI-1",
        "basic": basic,
        "other_names": [{"type": "Former Name", "first_name": f.upper(), "last_name": l.upper()} for f, l in other_names],
        "addresses": [
            {"address_purpose": purpose, "address_1": a1, "address_2": "", "city": city, "state": state,
             "postal_code": postal, "telephone_number": phone, "country_code": "US"}
            for (a1, city, state, postal, phone) in addresses for purpose in ("LOCATION",)
        ],
        "practiceLocations": [],
        "taxonomies": [{"code": code, "desc": desc, "primary": i == 0, "state": "TX", "license": "X"} for i, (code, desc) in enumerate(taxonomies)],
    }


def api_body(results: list[dict]) -> bytes:
    return json.dumps({"result_count": len(results), "results": results}, sort_keys=True).encode("utf-8")


class FakeApi:
    """A pure stand-in for the NPPES API over a population of records.

    Like the real API: at most 200 results per request, `skip` above 1,000 serves the page at 1,000 again,
    and a query never reaches more than 1,200 records. `repeat` duplicates records inside a page, as a
    repeated page would.
    """

    def __init__(self, records: list[dict], *, repeat: bool = False) -> None:
        self.records = sorted(records, key=lambda r: r["number"])
        self.repeat = repeat
        self.requests: list[dict] = []

    def answer(self, url: str) -> bytes:
        query = {k: v[0] for k, v in parse_qs(urlsplit(url).query).items()}
        self.requests.append(query)
        if "number" in query:
            return api_body([r for r in self.records if r["number"] == query["number"]])
        limit = min(int(query.get("limit", 10)), 200)
        skip = min(int(query.get("skip", 0)), 1000)
        hits = [r for r in self.records if self._matches(r, query)][:1200]
        page = hits[skip:skip + limit]
        if self.repeat and page:
            page = page + page[: max(1, len(page) // 3)]
            page = page[:limit]
        return api_body(page)

    @staticmethod
    def _matches(record: dict, query: dict) -> bool:
        basic = record["basic"]
        def eq(a, b):
            return (a or "").casefold() == (b or "").casefold()
        if "first_name" in query and not eq(basic.get("first_name"), query["first_name"]):
            return False
        if "last_name" in query and not eq(basic.get("last_name"), query["last_name"]):
            return False
        locations = [a for a in record["addresses"] if a["address_purpose"] == "LOCATION"]
        if "state" in query and not any(eq(a["state"], query["state"]) for a in locations):
            return False
        if "city" in query and not any(eq(a["city"], query["city"]) for a in locations):
            return False
        if "postal_code" in query and not any(a["postal_code"][:5] == query["postal_code"][:5] for a in locations):
            return False
        if "taxonomy_description" in query and not any(query["taxonomy_description"].casefold() in t["desc"].casefold() for t in record["taxonomies"]):
            return False
        return True


class FakeTransport:
    """Serves FakeApi answers, or scripted results, as SafeTransport would. Records every request URL."""

    def __init__(self, api: FakeApi | None = None, script: list | None = None, clock=None) -> None:
        self.api = api
        self.script = list(script or [])
        self.clock = clock
        self.urls: list[str] = []
        self.in_flight = 0
        self.max_in_flight = 0
        self.starts: list[float] = []

    def fetch(self, url, *, accept="application/json", limits=None):
        self.in_flight += 1
        self.max_in_flight = max(self.max_in_flight, self.in_flight)
        try:
            self.urls.append(url)
            if self.clock is not None:
                self.starts.append(self.clock.monotonic())
            if self.script:
                item = self.script.pop(0) if len(self.script) > 1 else self.script[0]  # the last scripted answer repeats
                delay, result = item if isinstance(item, tuple) else (0.0, item)
                if self.clock is not None and delay:
                    total = limits.total_timeout if limits is not None else 60.0
                    if delay > total:
                        self.clock.sleep(total)
                        return FetchResult(hops=(Hop(url=url, error_class="TotalTimeout"),), body=None)
                    self.clock.sleep(delay)
                return result
            body = self.api.answer(url)
            return ok(url, body)
        finally:
            self.in_flight -= 1


def ok(url: str, body: bytes, headers: dict | None = None) -> FetchResult:
    return FetchResult(hops=(Hop(url=url, resolved_ip="203.0.113.20", status=200),), body=body,
                       headers=headers or {"content-type": "application/json"}, bytes_read=len(body))


def status(url: str, code: int, headers: dict | None = None) -> FetchResult:
    return FetchResult(hops=(Hop(url=url, resolved_ip="203.0.113.20", status=code),), body=b"", headers=headers or {})


def error(url: str, error_class: str) -> FetchResult:
    return FetchResult(hops=(Hop(url=url, error_class=error_class),), body=None)


# --- Deactivation Files ---------------------------------------------------------------------------

def deactivation_zip(rows: list[tuple[object, object]], *, title: str | None = "NPPES Deactivated Records as of Nov 09 2026",
                     header: tuple[str, str] = ("NPI", "NPPES Deactivation Date"), entry: str = "NPPES Deactivated NPI Report 20261109.xlsx") -> bytes:
    """A Deactivation File in the layout recorded in docs/sources/nppes-verified.md."""
    wb = Workbook()
    ws = wb.active
    ws.title = "DeactivatedNPIs"
    if title is not None:
        ws.append([title, None])
    ws.append(list(header))
    for row in rows:
        ws.append(list(row))
    buffer = io.BytesIO()
    wb.save(buffer)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(entry, buffer.getvalue())
    return out.getvalue()


def us_date(d: date) -> str:
    return d.strftime("%m/%d/%Y")


deactivation_dates = st.dates(min_value=date(2005, 5, 23), max_value=date(2026, 11, 8))
late_dates = st.dates(min_value=date(2006, 1, 1), max_value=date(2026, 11, 8))
ONE_DAY = timedelta(days=1)


# --- replay mode (02:13, design revision 6, "Testing replay mode") -----------------------------------------

NPPES_PREFIX = "https://npiregistry.cms.hhs.gov/api/?version=2.1&"
MAX_REPLY_BYTES = 5 * 1024 * 1024  # MAX_BODY_BYTES in check/nppes.py, written here independently
REPLAY_MANIFEST = "replay-synthetic.json"

_PARAM_NAMES = ["number", "first_name", "last_name", "state", "city", "postal_code", "taxonomy_description", "limit", "skip",
                "organization_name", "address_purpose"]
_value_text = st.text(
    st.one_of(st.sampled_from(string.ascii_letters + string.digits + " -_.~'&=+/%#?"),
              st.sampled_from("Ã©Ã±Ã¼Ã¸Ã§ÃŸÃ…Ã‰ÃŽÃ•ÃœÅ¼Å‚Ä‘æ±äº¬Î©")),
    max_size=12,
)


@st.composite
def request_urls(draw):
    """An NPPES API request URL with odd but legal query text: percent- and plus-encoded values, non-ASCII letters,
    repeated and reordered parameters. Always the documented prefix, so only the query text varies."""
    names = draw(st.lists(st.one_of(st.sampled_from(_PARAM_NAMES), st.text(string.ascii_lowercase + "_", min_size=1, max_size=8)),
                          min_size=1, max_size=5))
    if draw(st.booleans()) and names:
        names.append(draw(st.sampled_from(names)))  # a repeated parameter
    parts = []
    for name in names:
        value = draw(_value_text)
        encode = draw(st.sampled_from([
            lambda v: quote(v, safe=""),  # percent-encoded, %20 for a space
            lambda v: quote_plus(v, safe=""),  # plus-encoded
            lambda v: re.sub(r"%[0-9A-F]{2}", lambda m: m.group(0).lower(), quote(v, safe="")),  # lower-case hex
        ]))
        parts.append(f"{name}={encode(value)}")
    return NPPES_PREFIX + "&".join(draw(st.permutations(parts)))


def _letter_positions(text: str) -> list[int]:
    return [i for i, c in enumerate(text) if c.isascii() and c.isalpha()]


@st.composite
def near_miss_urls(draw, url: str):
    """A URL that differs from `url` only in case, parameter order, encoding or a trailing `&`, never equal to it."""
    query = url[len(NPPES_PREFIX):]
    params = query.split("&")
    candidates = [url + "&", url.replace("npiregistry", "NPIREGISTRY", 1)]
    letters = _letter_positions(query)
    if letters:
        i = len(NPPES_PREFIX) + draw(st.sampled_from(letters))
        candidates.append(url[:i] + url[i].swapcase() + url[i + 1:])  # case
        candidates.append(url[:i] + f"%{ord(url[i]):02X}" + url[i + 1:])  # encoding: a letter written as %XX
    candidates.append(url.replace("version=2.1", "version=%32.1", 1))  # encoding of the fixed prefix
    if "%20" in url:
        candidates.append(url.replace("%20", "+", 1))
    if "+" in query:
        candidates.append(url[:len(NPPES_PREFIX)] + query.replace("+", "%20", 1))
    if len(set(params)) > 1:
        candidates.append(NPPES_PREFIX + "&".join(reversed(params)))  # order
    return draw(st.sampled_from([c for c in candidates if c != url]))


class LargeBody(bytes):
    """Bytes with a short repr, so a failing example with a body of several MiB is reported in one line."""

    def __repr__(self) -> str:
        return f"LargeBody({len(self)} bytes starting {bytes(self[:32])!r})"


_LARGE_PREFIX = b'{"result_count":0,"results":['


def _truncated_json(results: int) -> bytes:
    body = api_body([{"number": "3000000018", "basic": {}, "addresses": [], "taxonomies": []}] * results)
    return body[: max(0, len(body) - 7)]


recorded_bodies = st.one_of(
    st.binary(max_size=256),
    st.just(b""),
    st.just(b"<!DOCTYPE html><html><head><title>Service unavailable</title></head><body>Try later</body></html>"),
    st.binary(min_size=1, max_size=64).map(lambda b: b"\xff\xfe" + b + b"\xc3\x28"),  # invalid UTF-8
    st.integers(0, 3).map(_truncated_json),
    st.integers(0, 3).map(lambda n: api_body([{"number": f"300000{i:03d}0", "basic": {}, "addresses": [], "taxonomies": []}
                                              for i in range(n)])),
    st.one_of(st.just(MAX_REPLY_BYTES), st.just(MAX_REPLY_BYTES - 1), st.integers(64 * 1024, MAX_REPLY_BYTES))
      .map(lambda n: LargeBody(_LARGE_PREFIX + b" " * (n - len(_LARGE_PREFIX)))),  # large, up to and including the 5 MiB cap
)

# Instants across zones and DST transitions, written as UTC whole seconds (testing.md, Time).
# st.datetimes takes naive bounds and attaches the drawn zone itself.
aware_instants = st.datetimes(min_value=datetime(2020, 1, 1), max_value=datetime(2035, 12, 31), timezones=st.timezones())  # noqa: DTZ001
utc_instants = aware_instants.map(lambda d: d.astimezone(UTC).replace(microsecond=0))
NEW_YORK = ZoneInfo("America/New_York")
LOS_ANGELES = ZoneInfo("America/Los_Angeles")
# The 2026 US DST transitions and UTC midnight, as aware instants (for @example).
DST_INSTANTS = [
    datetime(2026, 3, 8, 1, 59, 59, tzinfo=NEW_YORK), datetime(2026, 3, 8, 3, 0, 0, tzinfo=NEW_YORK),
    datetime(2026, 11, 1, 1, 30, 0, tzinfo=NEW_YORK), datetime(2026, 11, 1, 1, 30, 0, fold=1, tzinfo=NEW_YORK),
    datetime(2026, 3, 8, 1, 59, 59, tzinfo=LOS_ANGELES), datetime(2026, 3, 8, 3, 0, 0, tzinfo=LOS_ANGELES),
    datetime(2026, 11, 1, 1, 30, 0, tzinfo=LOS_ANGELES), datetime(2026, 11, 1, 1, 30, 0, fold=1, tzinfo=LOS_ANGELES),
    datetime(2026, 11, 20, 0, 0, 0, tzinfo=UTC),
]
zone_names = st.sampled_from(["UTC", "America/New_York", "America/Los_Angeles", "Pacific/Kiritimati", "Pacific/Pago_Pago",
                              "Asia/Kolkata", "Australia/Lord_Howe", "Europe/London", "America/St_Johns"])
earlier_run_counts = st.integers(0, 3)


def utc_text(moment: datetime) -> str:
    """UTC ISO 8601 with Z, whole seconds; written here independently of common/clock.py."""
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


# Synthetic demo values (design "The demo set" and "Demo listings"): NPIs start with 3, last names and street lines
# contain Synthetic, phones end 555-0100 to 555-0199. Built in the tests; the committed demo set is task 11.4.
SYNTHETIC_AS_OF = "2026-11-20T12:00:00Z"
SYNTHETIC_CLASSES_CSV = (b"code,class,rule\n"
                         b"SYNMH0001X,mental_health,synthetic demo code\n"
                         b"SYNNM0001X,not_mental_health,synthetic demo code\n"
                         b"SYNUC0001X,unclear,synthetic demo code\n")
SYN_NPI = {name: luhn_npi(first9) for name, first9 in {
    "deactivated": "300000001", "no_such_provider": "300000002", "specialty_mismatch": "300000003", "likely_ghost": "300000004",
    "records_match": "300000005", "candidate_a": "300000006", "candidate_b": "300000007", "old_deactivation": "300000008"}.items()}
SYNTHETIC_DEACTIVATION_ROWS = [(SYN_NPI["deactivated"], "03/14/2025"), (SYN_NPI["old_deactivation"], "06/01/2005")]
SYNTHETIC_DEACTIVATION_TITLE = "Synthetic NPPES Deactivated Records as of Nov 09 2026"
EMPTY_REPLY = b'{"result_count":0,"results":[]}'
SYNTHETIC_KINDS = ("ghost-deactivated", "ghost-no-such-provider", "ghost-specialty-mismatch", "likely-ghost", "records-match",
                   "unknown-two-candidates")
JORDAN_SEARCH_URL = NPPES_PREFIX + "first_name=jordan&last_name=synthetic&state=OR&limit=200&skip=0"


def _syn_listing(name, npi, street, city_state_zip, phone, updated, accepting=None):
    listing = {"name": name, "specialty": "Psychologist", "address": f"{street}, {city_state_zip}", "phone": phone,
               "state": "OR", "last_updated_on": updated}
    if npi is not None:
        listing["npi"] = npi
    if accepting is not None:
        listing["accepting"] = accepting
    return listing


def synthetic_case(kind: str) -> dict:
    """One of the six outcome kinds: the listing, the recorded replies by request URL, whether the Deactivation File
    is given, and the expected label and score from the design's "Demo listings" table."""
    lookup = NPPES_PREFIX + "number={}"
    if kind == "ghost-deactivated":
        npi = SYN_NPI["deactivated"]
        listing = _syn_listing("Riley Synthetic", npi, "101 Synthetic Ave", "Portland, OR 97201", "(503) 555-0101", "2026-10-01")
        return {"kind": kind, "listing": listing, "replies": {lookup.format(npi): EMPTY_REPLY}, "deactivation": True,
                "label": "GHOST", "score": 90}
    if kind == "ghost-no-such-provider":
        npi = SYN_NPI["no_such_provider"]
        listing = _syn_listing("Casey Synthetic", npi, "202 Synthetic Ave", "Portland, OR 97201", "(503) 555-0102", "2026-10-01")
        return {"kind": kind, "listing": listing, "replies": {lookup.format(npi): EMPTY_REPLY}, "deactivation": True,
                "label": "GHOST", "score": 90}
    if kind == "ghost-specialty-mismatch":
        npi = SYN_NPI["specialty_mismatch"]
        listing = _syn_listing("Taylor Synthetic", npi, "303 Synthetic Rd", "Salem, OR 97301", "(503) 555-0103", "2026-10-01")
        listing["specialty"] = "Psychiatrist"
        record = nppes_record(npi, first="Taylor", last="Synthetic", taxonomies=[("SYNNM0001X", "Synthetic Dermatology")],
                              addresses=[("303 SYNTHETIC RD", "SALEM", "OR", "973010000", "503-555-0103")], last_updated="2026-06-15")
        return {"kind": kind, "listing": listing, "replies": {lookup.format(npi): api_body([record])}, "deactivation": False,
                "label": "GHOST", "score": 90}
    if kind == "likely-ghost":
        npi = SYN_NPI["likely_ghost"]
        listing = _syn_listing("Morgan Synthetic", npi, "404 Synthetic Blvd", "Salem, OR 97301", "(503) 555-0104", "2026-05-01",
                               accepting="accepting")
        record = nppes_record(npi, first="Morgan", last="Synthetic", taxonomies=[("SYNMH0001X", "Synthetic Psychology")],
                              addresses=[("9 SYNTHETIC RIDGE RD", "EUGENE", "OR", "974010000", "541-555-0144")], last_updated="2021-06-01")
        return {"kind": kind, "listing": listing, "replies": {lookup.format(npi): api_body([record])}, "deactivation": False,
                "label": "LIKELY_GHOST", "score": 60}
    if kind == "records-match":
        npi = SYN_NPI["records_match"]
        listing = _syn_listing("Jamie Synthetic", npi, "505 Synthetic St", "Portland, OR 97205", "(503) 555-0105", "2026-11-01",
                               accepting="accepting")
        record = nppes_record(npi, first="Jamie", last="Synthetic", taxonomies=[("SYNMH0001X", "Synthetic Psychology")],
                              addresses=[("505 SYNTHETIC ST", "PORTLAND", "OR", "972050000", "503-555-0105")], last_updated="2026-06-15")
        return {"kind": kind, "listing": listing, "replies": {lookup.format(npi): api_body([record])}, "deactivation": False,
                "label": "RECORDS_MATCH", "score": 0}
    if kind == "unknown-two-candidates":
        listing = _syn_listing("Jordan Synthetic", None, "606 Synthetic Ln", "Bend, OR 97701", "(541) 555-0106", "2026-10-15")
        records = [
            nppes_record(SYN_NPI["candidate_a"], first="Jordan", last="Synthetic", taxonomies=[("SYNMH0001X", "Synthetic Psychology")],
                         addresses=[("707 SYNTHETIC WAY", "BEND", "OR", "977010000", "541-555-0107")], last_updated="2026-06-15"),
            nppes_record(SYN_NPI["candidate_b"], first="Jordan", last="Synthetic", taxonomies=[("SYNUC0001X", "Synthetic Counseling")],
                         addresses=[("808 SYNTHETIC WAY", "BEND", "OR", "977010000", "541-555-0108")], last_updated="2026-06-15"),
        ]
        return {"kind": kind, "listing": listing, "replies": {JORDAN_SEARCH_URL: api_body(records)}, "deactivation": False,
                "label": "UNKNOWN", "score": 0}
    raise ValueError(f"unknown synthetic kind {kind!r}")


_SYNTHETIC_ZIP: list[bytes] = []


def synthetic_deactivation_zip() -> bytes:
    """One set of bytes per process: openpyxl stamps the save time, and a real file has fixed bytes."""
    if not _SYNTHETIC_ZIP:
        _SYNTHETIC_ZIP.append(deactivation_zip(SYNTHETIC_DEACTIVATION_ROWS, title=SYNTHETIC_DEACTIVATION_TITLE,
                                               entry="deactivation-synthetic.xlsx"))
    return _SYNTHETIC_ZIP[0]


def replay_manifest(directory: Path, *, as_of: str, replies: dict[str, bytes], classes_csv: bytes = SYNTHETIC_CLASSES_CSV) -> dict:
    """Write the classes file and one reply file per distinct body under `directory`; return the manifest as a dict.

    Entries whose bodies are equal name the same reply file, as the design allows.
    """
    (directory / "replies").mkdir(parents=True, exist_ok=True)
    (directory / "taxonomy-classes-synthetic.csv").write_bytes(classes_csv)
    files: dict[bytes, str] = {}
    requests = []
    for url, body in replies.items():
        if body not in files:
            files[body] = f"replies/reply-{len(files)}-synthetic.json"
            (directory / files[body]).write_bytes(body)
        requests.append({"url": url, "reply": files[body], "sha256": sha256_bytes(body)})
    return {"as_of": as_of, "classes": {"file": "taxonomy-classes-synthetic.csv", "sha256": sha256_bytes(classes_csv)},
            "requests": requests}


def write_manifest(directory: Path, manifest: dict | bytes) -> bytes:
    """Write `replay-synthetic.json` and return its bytes (the replay object's manifest_sha256 is their SHA-256)."""
    data = manifest if isinstance(manifest, bytes) else (json.dumps(manifest, indent=2, sort_keys=True, ensure_ascii=False) + "\n").encode("utf-8")
    directory.mkdir(parents=True, exist_ok=True)
    (directory / REPLAY_MANIFEST).write_bytes(data)
    return data


def write_synthetic_case(root: Path, kind: str, *, as_of: str = SYNTHETIC_AS_OF, name: str = "replay") -> dict:
    """A replay directory, the listing file and (when the kind needs it) the Deactivation File, all under `root`.

    Returns the case with the paths, the manifest dict and the manifest bytes added.
    """
    case = synthetic_case(kind)
    replay_dir = root / name
    manifest = replay_manifest(replay_dir, as_of=as_of, replies=case["replies"])
    manifest_bytes = write_manifest(replay_dir, manifest)
    listing_path = root / f"listing-{kind}-synthetic.json"
    listing_path.write_text(json.dumps(case["listing"]), encoding="utf-8")
    deactivation_path = None
    if case["deactivation"]:
        deactivation_path = root / "deactivation-synthetic.zip"
        deactivation_path.write_bytes(synthetic_deactivation_zip())
    return {**case, "replay_dir": replay_dir, "manifest": manifest, "manifest_bytes": manifest_bytes,
            "listing_path": listing_path, "deactivation_path": deactivation_path}


def replay_argv(case: dict, out: Path, *extra: str) -> list[str]:
    argv = ["check", "--listing", str(case["listing_path"]), "--replay", str(case["replay_dir"]), "--out", str(out)]
    if case["deactivation_path"] is not None:
        argv += ["--deactivation-file", str(case["deactivation_path"])]
    return argv + list(extra)
