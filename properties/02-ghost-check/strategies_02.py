"""Hypothesis strategies and fakes for spec 02 (ghost-check).

Nothing here reads the real NUCC code set or the network. Taxonomy codes are generated in the NUCC shape
(ten characters ending in X), and NPPES records follow the API v2.1 response layout.
"""

from __future__ import annotations

import io
import json
import string
import zipfile
from datetime import date, timedelta
from urllib.parse import parse_qs, urlsplit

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
accented = st.sampled_from(["José", "Zoë", "Renée", "Björk", "Ñuñez", "Øster", "Ana-María", "O'Neil"])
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
