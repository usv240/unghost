"""Field normalizers for MR-PUF rows (01:3, 01:4.2). Pure functions.

Every normalizer takes the raw cell and returns (value or None, codes). A cell whose type the
parser already flagged (error, boolean, date) is not validated again: the row carries
UNSUPPORTED_CELL_TYPE@<field> and that is the only code for that field. For the other cell
types the string that is validated is the cell text: trimmed text, or repr of a number.

Codes that make a row invalid: UNSUPPORTED_CELL_TYPE, INVALID_STATE, INVALID_ISSUER_ID,
MISSING_INDEX_URL, INVALID_INDEX_URL. Codes on a row that stays valid: INDEX_URL_NOT_HTTPS,
HYPERLINK_TARGET_DIFFERS, MISSING_TECH_POC_DOMAIN (and DUPLICATE_ISSUER_ROW, added in task 7).
"""

from __future__ import annotations

import ipaddress
import math
import re
import unicodedata
from dataclasses import dataclass
from urllib.parse import urlsplit

from unghost.puf.parse import ParsedRow, RawCell

INVALID_ROW_CODES = ("INVALID_STATE", "INVALID_ISSUER_ID", "MISSING_INDEX_URL", "INVALID_INDEX_URL")
UNSUPPORTED_TYPES = ("error", "boolean", "date")

# USPS codes: the 50 states, DC, and the territories AS, GU, MP, PR and VI.
STATE_CODES = frozenset(
    ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "AS", "GU", "MP", "PR", "VI"]
)
_ISSUER_ID = re.compile(r"[0-9]{5}", re.ASCII)
_DEFAULT_PORT = {"http": 80, "https": 443}


@dataclass(frozen=True)
class NormalizedRow:
    row_number: int
    raw: dict[str, RawCell]
    state: str | None
    issuer_id: str | None
    index_url: str | None
    url_key: str | None
    tech_poc_domain: str | None
    findings: tuple[str, ...]  # sorted; parse codes plus normalizer codes
    row_status: str  # "valid" or "invalid"


def tech_poc_domain(value: str | None) -> str | None:
    """Lower-cased domain from a Tech POC Email cell.

    Reads the text after the last "@", or the whole value when it has no "@" (as in a
    redacted fixture). Valid only if it contains a dot and no whitespace; otherwise None,
    which the parser records as MISSING_TECH_POC_DOMAIN (01:3.8).
    """
    if value is None:
        return None
    candidate = value.rsplit("@", 1)[-1].strip().lower()
    if not candidate or "." not in candidate or any(ch.isspace() for ch in candidate):
        return None
    return candidate


def _text(cell: RawCell) -> str:
    return (cell.text or "").strip()


def normalize_state(cell: RawCell) -> tuple[str | None, list[str]]:
    """A USPS code (50 states, DC, territories) after trimming and upper-casing (01:3.2)."""
    if cell.type == "text":
        code = _text(cell).upper()
        if code in STATE_CODES:
            return code, []
    return None, ["INVALID_STATE"]


def normalize_issuer_id(cell: RawCell) -> tuple[str | None, list[str]]:
    """Exactly five ASCII digits, kept as text (01:3.3, 01:3.4).

    A number cell is accepted only when it is a finite whole number whose decimal digits are
    five characters. The id is never padded, truncated or rounded.
    """
    invalid: tuple[None, list[str]] = (None, ["INVALID_ISSUER_ID"])
    if cell.type == "text":
        text = _text(cell)
    elif cell.type == "number":
        try:
            number = float(cell.text or "")
        except ValueError:
            return invalid
        if not math.isfinite(number) or number < 0 or number != int(number):
            return invalid
        text = str(int(number))
    else:
        return invalid
    if _ISSUER_ID.fullmatch(text):
        return text, []
    return invalid


def _host_ascii(host: str) -> str | None:
    """The IDNA (ASCII) form of a host name, or None when it is not a usable host."""
    if not host:
        return None
    if ":" in host:  # an IPv6 literal, already stripped of its brackets by urlsplit
        try:
            return str(ipaddress.ip_address(host))
        except ValueError:
            return None
    labels = host.split(".")
    if any(label == "" for label in labels):
        return None
    try:
        return host.lower().encode("idna").decode("ascii")
    except UnicodeError:
        return None


def _has_space_or_control(text: str) -> bool:
    return any(ch.isspace() or unicodedata.category(ch) == "Cc" for ch in text)


def _valid_url_parts(url: str):
    """urlsplit result when the URL is an absolute http(s) URL we accept, else None."""
    if _has_space_or_control(url):  # urlsplit silently deletes tabs and newlines, so check first
        return None
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        return None
    if parts.scheme.lower() not in _DEFAULT_PORT or not parts.netloc or "@" in parts.netloc:
        return None
    if not url[len(parts.scheme):].startswith("://"):
        return None
    if port == 0 or _host_ascii(parts.hostname or "") is None:
        return None
    return parts


def normalize_index_url(cell: RawCell, link: str | None = None) -> tuple[str | None, list[str]]:
    """The trimmed URL text, unchanged, when it is an absolute http or https URL (01:3.5 to 01:3.7, 01:3.10)."""
    text = _text(cell)
    if text == "":
        return None, ["MISSING_INDEX_URL"]
    parts = _valid_url_parts(text)
    if parts is None:
        return None, ["INVALID_INDEX_URL"]
    codes: list[str] = []
    if parts.scheme.lower() == "http":
        codes.append("INDEX_URL_NOT_HTTPS")
    if link is not None and link.strip() != text:
        codes.append("HYPERLINK_TARGET_DIFFERS")
    return text, sorted(codes)


def normalize_email_domain(cell: RawCell) -> tuple[str | None, list[str]]:
    """Only the domain of the Tech POC email is read; the local part is dropped at once (01:3.8)."""
    domain = tech_poc_domain(cell.text) if cell.type == "text" else None
    return (domain, []) if domain is not None else (None, ["MISSING_TECH_POC_DOMAIN"])


def url_key(url: str) -> str:
    """Comparison key for a valid index URL (01:4.2).

    Lower-case scheme and host, ASCII (IDNA) host, no default port, no fragment, an empty path
    as "/". Path and query are kept exactly, including case and an empty query ("?").
    """
    scheme = url.split(":", 1)[0].lower()
    parts = urlsplit(url)
    host = _host_ascii(parts.hostname or "") or ""
    if ":" in host:
        host = f"[{host}]"
    port = parts.port
    authority = host if port is None or port == _DEFAULT_PORT[scheme] else f"{host}:{port}"
    rest = url.split("://", 1)[1]
    cut = min((i for i in (rest.find(c) for c in "/?#") if i != -1), default=len(rest))
    tail = rest[cut:].split("#", 1)[0]
    path, question, query = tail.partition("?")
    return f"{scheme}://{authority}{path or '/'}{question}{query}"


def normalize_row(row: ParsedRow) -> NormalizedRow:
    raw = row.raw
    findings = set(row.findings)
    unsupported = {field for field, cell in raw.items() if cell.type in UNSUPPORTED_TYPES}

    state = issuer_id = index_url = domain = None
    if "state" not in unsupported:
        state, codes = normalize_state(raw["state"])
        findings.update(codes)
    if "issuer_id" not in unsupported:
        issuer_id, codes = normalize_issuer_id(raw["issuer_id"])
        findings.update(codes)
    if "index_url" not in unsupported:
        index_url, codes = normalize_index_url(raw["index_url"], row.index_url_link)
        findings.update(codes)
    if "tech_poc_email" not in unsupported:
        domain, codes = normalize_email_domain(raw["tech_poc_email"])
        findings.update(codes)

    invalid = bool(unsupported) or any(code in findings for code in INVALID_ROW_CODES)
    return NormalizedRow(
        row_number=row.row_number,
        raw=raw,
        state=state,
        issuer_id=issuer_id,
        index_url=index_url,
        url_key=url_key(index_url) if index_url is not None else None,
        tech_poc_domain=domain,
        findings=tuple(sorted(findings)),
        row_status="invalid" if invalid else "valid",
    )
