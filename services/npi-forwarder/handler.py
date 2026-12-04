"""The NPI forwarder: a Lambda function URL that forwards one NPI to the NPPES API v2.1 (spec 08, component 4).

The NPPES API sends no CORS header, so the Haunted Directory page cannot read it. This function takes
POST {"npi": "<10 digits>"}, checks the NPI check digit, sends one GET to
https://npiregistry.cms.hhs.gov/api/?version=2.1&number=<npi>, and returns the NPPES JSON body unchanged.
The page then runs the same Python check in Pyodide on that body.

It stores nothing. It logs one line per request with an outcome and this instance's running counts: no NPI,
no IP address, no body, no header (08:6.3). Standard library only, Python 3.12.

Guards (08:6.4, the What Haunts This House pattern): a fixed-window rate limit per client (10 a minute, keyed by
a salted SHA-256 of the source IP that is never logged) and per instance (60 a minute); reserved concurrency 2,
CORS from https://usv240.github.io only and 1-day logs are set in infra/npi-forwarder/template.json.
"""

from __future__ import annotations

import base64
import bisect
import hashlib
import io
import json
import os
import re
import time
import xml.etree.ElementTree as ET
import zipfile
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable

NPPES_API = "https://npiregistry.cms.hhs.gov/api/?version=2.1"
VERSION = "0.1.0"
USER_AGENT = f"Unghost/{VERSION} (+https://usv240.github.io/unghost/)"
MAX_REQUEST_BYTES = 64
MAX_UPSTREAM_BYTES = 1024 * 1024
UPSTREAM_TIMEOUT_S = 8
WINDOW_S = 60
PER_CLIENT = 10
PER_INSTANCE = 60
_TEN_DIGITS = re.compile(r"[0-9]{10}")

# Spec 09 (decision 0007): the current NPPES Monthly NPI Deactivation File, held in memory only.
DEACTIVATION_PAGE = "https://download.cms.gov/nppes/NPI_Files.html"
DEACTIVATION_MAX_BYTES = 20 * 1024 * 1024
DEACTIVATION_REFRESH_S = 24 * 3600
_DEACTIVATION_LINK = re.compile(r"""href=["']([^"']*NPPES_Deactivated_NPI_Report_[0-9]+_V2\.zip)["']""")
_US_DATE = re.compile(r"([0-9]{2})/([0-9]{2})/([0-9]{4})")
_NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"

NOT_POST = ("METHOD_NOT_POST", "This address takes POST only.", "Send POST with a JSON body.")
BAD_BODY = ("BODY_NOT_ONE_NPI", 'Send one NPI as {"npi": "<10 digits>"}.', "The body must be that object and nothing else.")
BAD_NPI = ("NPI_INVALID", "That is not a valid NPI: it needs 10 digits that pass the NPI check digit.",
           "Check the number against the directory listing.")
UPSTREAM = ("UPSTREAM_UNEXPECTED", "The federal registry did not answer as expected. Nothing was stored.",
            "Try again in a minute.")


def npi_ok(npi: str) -> bool:
    """10 ASCII digits whose last digit is the Luhn check digit over 80840 and the first nine (02:1.2)."""
    if not isinstance(npi, str) or not _TEN_DIGITS.fullmatch(npi):
        return False
    total = 0
    for i, ch in enumerate(reversed("80840" + npi[:9])):
        d = int(ch)
        if i % 2 == 0:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return npi[9] == str((10 - total % 10) % 10)


def lookup_url(npi: str) -> str:
    return f"{NPPES_API}&number={npi}"


class _Window:
    def __init__(self, limit: int) -> None:
        self.limit = limit
        self.windows: dict[str, tuple[float, int]] = {}

    def hit(self, key: str, now: float) -> int | None:
        """None when allowed, else the seconds until the window ends (at least 1)."""
        for k, (start, _) in list(self.windows.items()):
            if now >= start + WINDOW_S:
                del self.windows[k]
        start, count = self.windows.get(key, (now, 0))
        count += 1
        self.windows[key] = (start, count)
        if count <= self.limit:
            return None
        return max(1, int(-(-(start + WINDOW_S - now) // 1)))


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, "redirect refused", headers, fp)


_OPENER = urllib.request.build_opener(_NoRedirect)  # TLS verification stays on: the default HTTPS context


def fetch_nppes(url: str) -> tuple[int, bytes]:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    try:
        with _OPENER.open(request, timeout=UPSTREAM_TIMEOUT_S) as response:
            return response.status, response.read(MAX_UPSTREAM_BYTES + 1)
    except urllib.error.HTTPError as exc:
        return exc.code, b""


class DeactivationTable:
    """The Deactivation File as two sorted lists: NPIs and their ISO dates. Never written anywhere."""

    def __init__(self, npis: list[str], dates: list[str], name: str, sha256: str) -> None:
        self.npis, self.dates, self.name, self.sha256 = npis, dates, name, sha256

    def lookup(self, npi: str) -> str | None:
        i = bisect.bisect_left(self.npis, npi)
        return self.dates[i] if i < len(self.npis) and self.npis[i] == npi else None


def _cell_text(cell, shared: list[str]) -> str:
    kind = cell.get("t")
    if kind == "s":
        v = cell.find(f"{_NS}v")
        return shared[int(v.text)] if v is not None and v.text and v.text.isdigit() and int(v.text) < len(shared) else ""
    if kind == "inlineStr":
        return "".join(t.text or "" for t in cell.iter(f"{_NS}t"))
    v = cell.find(f"{_NS}v")
    return v.text or "" if v is not None else ""


def parse_deactivation(data: bytes, name: str) -> DeactivationTable:
    """P9.5: every row with a 10-digit NPI and a MM/DD/YYYY date, sorted by NPI; a repeated NPI keeps its
    latest date. Rows of any other shape (the title row, the header) are skipped."""
    sha256 = hashlib.sha256(data).hexdigest()
    with zipfile.ZipFile(io.BytesIO(data)) as outer:  # the CMS zip holds one .xlsx, itself a zip
        inner = [n for n in outer.namelist() if n.lower().endswith(".xlsx")]
        if inner:
            data = outer.read(inner[0])
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        names = archive.namelist()
        shared: list[str] = []
        if "xl/sharedStrings.xml" in names:
            with archive.open("xl/sharedStrings.xml") as f:
                for _, el in ET.iterparse(f):
                    if el.tag == f"{_NS}si":
                        shared.append("".join(t.text or "" for t in el.iter(f"{_NS}t")))
                        el.clear()
        sheet = next(n for n in sorted(names) if n.startswith("xl/worksheets/sheet") and n.endswith(".xml"))
        found: dict[str, str] = {}
        with archive.open(sheet) as f:
            for _, el in ET.iterparse(f):
                if el.tag != f"{_NS}row":
                    continue
                cells = [_cell_text(c, shared).strip() for c in el.findall(f"{_NS}c")]
                el.clear()
                if len(cells) < 2 or not _TEN_DIGITS.fullmatch(cells[0]):
                    continue
                m = _US_DATE.fullmatch(cells[1])
                if not m:
                    continue
                iso = f"{m.group(3)}-{m.group(1)}-{m.group(2)}"
                if cells[0] not in found or iso > found[cells[0]]:
                    found[cells[0]] = iso
    npis = sorted(found)
    return DeactivationTable(npis, [found[n] for n in npis], name, sha256)


def fetch_bytes(url: str, cap: int) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with _OPENER.open(request, timeout=20) as response:
        if response.status != 200:
            raise OSError(f"HTTP {response.status}")
        body = response.read(cap + 1)
    if len(body) > cap:
        raise OSError("too large")
    return body


class DeactivationSource:
    """Loads the current file at the first request and again after DEACTIVATION_REFRESH_S; a failed load gives
    None until the next attempt, one minute later."""

    def __init__(self, *, fetch: Callable[[str, int], bytes], clock) -> None:
        self.fetch, self.clock = fetch, clock
        self.table: DeactivationTable | None = None
        self.loaded_at: float | None = None
        self.failed_at: float | None = None

    def current(self) -> DeactivationTable | None:
        now = self.clock.monotonic()
        fresh = self.loaded_at is not None and now - self.loaded_at < DEACTIVATION_REFRESH_S
        if fresh or (self.failed_at is not None and now - self.failed_at < 60):
            return self.table
        try:
            page = self.fetch(DEACTIVATION_PAGE, 1024 * 1024).decode("utf-8", "replace")
            link = _DEACTIVATION_LINK.search(page)
            if not link:
                raise OSError("no link")
            url = urllib.parse.urljoin(DEACTIVATION_PAGE, link.group(1))
            self.table = parse_deactivation(self.fetch(url, DEACTIVATION_MAX_BYTES), url.rsplit("/", 1)[-1])
            self.loaded_at, self.failed_at = now, None
        except Exception:  # noqa: BLE001 - no file is an answer ("unavailable"), never a failed request
            self.failed_at = now
        return self.table


class Forwarder:
    def __init__(self, *, fetch: Callable[[str], tuple[int, bytes]], clock, salt: bytes, log: Callable[[str], None],
                 deactivation: Callable[[], DeactivationTable | None] | None = None) -> None:
        self.fetch, self.clock, self.salt, self.log = fetch, clock, salt, log
        self.deactivation = deactivation or (lambda: None)
        self.client = _Window(PER_CLIENT)
        self.instance = _Window(PER_INSTANCE)
        self.counts = {"ok": 0, "refused": 0, "limited": 0, "upstream_error": 0}

    def _answer(self, outcome: str, status: int, body: str, headers: dict | None = None) -> dict:
        self.counts[outcome] += 1
        self.log(json.dumps({"event": "npi_forward", "outcome": outcome, "counts": dict(self.counts)}))
        return {"statusCode": status, "headers": {"content-type": "application/json", "cache-control": "no-store",
                                                   **(headers or {})}, "body": body}

    def _error(self, outcome: str, status: int, what: tuple[str, str, str], headers: dict | None = None) -> dict:
        code, message, hint = what
        return self._answer(outcome, status, json.dumps({"error": {"code": code, "message": message, "hint": hint}}), headers)

    def handle(self, event: dict) -> dict:
        http = (event.get("requestContext") or {}).get("http") or {}
        if http.get("method") != "POST":
            return self._error("refused", 405, NOT_POST, {"allow": "POST"})
        raw = event.get("body") or ""
        try:
            data = base64.b64decode(raw, validate=True) if event.get("isBase64Encoded") else raw.encode("utf-8")
        except (ValueError, UnicodeError):
            return self._error("refused", 400, BAD_BODY)
        if len(data) > MAX_REQUEST_BYTES:
            return self._error("refused", 413, BAD_BODY)
        try:
            body = json.loads(data.decode("utf-8"))
        except (UnicodeDecodeError, ValueError, RecursionError):
            return self._error("refused", 400, BAD_BODY)
        if not isinstance(body, dict) or list(body) != ["npi"] or not isinstance(body["npi"], str):
            return self._error("refused", 400, BAD_BODY)
        npi = body["npi"]
        if not npi_ok(npi):
            return self._error("refused", 400, BAD_NPI)
        now = self.clock.monotonic()
        key = hashlib.sha256(self.salt + str(http.get("sourceIp", "none")).encode("utf-8")).hexdigest()
        wait = self.client.hit(key, now)
        wait_instance = self.instance.hit("instance", now) if wait is None else None
        wait = wait or wait_instance
        if wait is not None:
            limited = ("RATE_LIMITED", f"Too many checks from here. Try again in {wait} seconds.", "Wait, then press the button again.")
            return self._error("limited", 429, limited, {"retry-after": str(wait)})
        try:
            status, upstream = self.fetch(lookup_url(npi))
        except Exception:  # noqa: BLE001 - timeouts, TLS and DNS failures are all the same answer, with nothing logged
            return self._error("upstream_error", 502, UPSTREAM)
        if status != 200 or len(upstream) > MAX_UPSTREAM_BYTES:
            return self._error("upstream_error", 502, UPSTREAM)
        try:
            text = upstream.decode("utf-8")
            value = json.loads(text)
        except (UnicodeDecodeError, ValueError, RecursionError):
            return self._error("upstream_error", 502, UPSTREAM)
        if not (isinstance(value, dict) and type(value.get("result_count")) is int and isinstance(value.get("results"), list)):
            return self._error("upstream_error", 502, UPSTREAM)
        # Spec 09 (P9.4): the Deactivation File's answer for this NPI, in headers; the body stays the NPPES body.
        try:
            table = self.deactivation()
        except Exception:  # noqa: BLE001
            table = None
        if table is None:
            extra = {"x-unghost-deactivated-on": "unavailable"}
        else:
            extra = {"x-unghost-deactivated-on": table.lookup(npi) or "none",
                     "x-unghost-deactivation-file": f"{table.name}; sha256={table.sha256}"}
        return self._answer("ok", 200, text, extra)


class _Monotonic:
    @staticmethod
    def monotonic() -> float:
        return time.monotonic()


_DEACTIVATION = DeactivationSource(fetch=fetch_bytes, clock=_Monotonic())
_FORWARDER = Forwarder(fetch=fetch_nppes, clock=_Monotonic(), salt=os.urandom(16), log=print, deactivation=_DEACTIVATION.current)


def lambda_handler(event, context):
    return _FORWARDER.handle(event)
