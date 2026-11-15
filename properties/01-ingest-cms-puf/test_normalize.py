"""Properties P1.13, P1.14, P1.15, P1.16, P1.55 and P1.57: normalizing MR-PUF fields.

Valid URLs are built from parts, so their validity is known by construction; invalid ones come
from a fixed corpus. The USPS code list is typed out here, independently of the code under test.
"""

from __future__ import annotations

import io
import re
import string

import pytest
from hypothesis import example, given
from hypothesis import strategies as st
from openpyxl import Workbook
from unghost.puf.normalize import (
    normalize_email_domain,
    normalize_index_url,
    normalize_issuer_id,
    normalize_row,
    normalize_state,
    tech_poc_domain,
    url_key,
)
from unghost.puf.parse import FIELDS, ParsedRow, RawCell, parse_workbook

STATES = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"]
CODES = set(STATES) | {"DC", "AS", "GU", "MP", "PR", "VI"}
assert len(STATES) == 50

pads = st.sampled_from(["", " ", "  ", "\t", " \t ", "\xa0"])
texts = st.text(st.characters(blacklist_categories=("Cs",)), max_size=14)


def text_cell(value: str) -> RawCell:
    return RawCell("text", value)


def number_cell(value: float) -> RawCell:
    return RawCell("number", repr(value))


# --- state ---------------------------------------------------------------------------------


@given(code=st.sampled_from(sorted(CODES)), case=st.sampled_from(["upper", "lower", "title"]), left=pads, right=pads)
def test_p1_14_every_usps_code_is_accepted_in_any_case_with_padding(code, case, left, right):
    """P1.14 | Validates: 01:3.2 | A state, DC or territory code is accepted after trimming and upper-casing."""
    written = {"upper": code, "lower": code.lower(), "title": code.title()}[case]
    assert normalize_state(text_cell(left + written + right)) == (code, [])


@given(text=texts)
def test_p1_14_state_is_valid_iff_the_trimmed_upper_case_text_is_a_code(text):
    """P1.14 | Validates: 01:3.2 | Anything else is INVALID_STATE with no value."""
    value, codes = normalize_state(text_cell(text))
    if text.strip().upper() in CODES:
        assert (value, codes) == (text.strip().upper(), [])
    else:
        assert (value, codes) == (None, ["INVALID_STATE"])


@pytest.mark.parametrize("text", ["", "  ", "Texas", "T X", "T", "TXX", "ZZ", "XX", "12", "tX1", "ÄL"])
def test_p1_14_state_examples_that_are_not_codes(text):
    assert normalize_state(text_cell(text)) == (None, ["INVALID_STATE"])


def test_p1_14_a_number_in_the_state_cell_is_invalid_not_a_crash():
    assert normalize_state(number_cell(12)) == (None, ["INVALID_STATE"])


# --- issuer id: text ---------------------------------------------------------------------------

five_digits = st.text("0123456789", min_size=5, max_size=5)
other_script_digits = st.sampled_from(["\u0661\u0662\u0663\u0664\u0665", "\uff11\uff12\uff13\uff14\uff15", "\u09e7\u09e8\u09e9\u09ea\u09eb"])


@given(digits=five_digits, left=pads, right=pads)
@example(digits="00123", left="", right="")
@example(digits="01234", left=" ", right="\t")
def test_p1_14_a_five_digit_text_id_is_kept_exactly_including_leading_zeros(digits, left, right):
    """P1.14 | Validates: 01:3.3 | Five ASCII digits, trimmed, are the identifier; nothing is padded, truncated or parsed as a number."""
    value, codes = normalize_issuer_id(text_cell(left + digits + right))
    assert (value, codes) == (digits, [])
    assert isinstance(value, str)


@given(text=st.one_of(
    texts,
    st.text("0123456789", max_size=9),
    st.sampled_from(["12345.0", "1.2345E4", "1.2345e+4", "+12345", "-12345", "12 345", "12,345", "1234", "123456", "0x1F2E3", "１２３４５", "١٢٣٤٥"]),
    other_script_digits,
))
def test_p1_14_any_other_text_id_is_invalid_and_leaves_no_value(text):
    """P1.14 | Validates: 01:3.4 | Not exactly five ASCII digits after trimming: INVALID_ISSUER_ID, value None."""
    if re.fullmatch(r"[0-9]{5}", text.strip()):
        return
    assert normalize_issuer_id(text_cell(text)) == (None, ["INVALID_ISSUER_ID"])


def test_p1_14_empty_issuer_id_is_invalid():
    assert normalize_issuer_id(RawCell("empty", None)) == (None, ["INVALID_ISSUER_ID"])
    assert normalize_issuer_id(RawCell("empty", "  ")) == (None, ["INVALID_ISSUER_ID"])


# --- issuer id: Excel numbers (P1.55) ----------------------------------------------------------


@given(n=st.integers(10000, 99999), as_float=st.booleans())
def test_p1_55_a_five_digit_number_is_rendered_as_its_digits(n, as_float):
    """P1.55 | Validates: 01:3.3 | An integer or whole float from 10000 to 99999 renders as str(n)."""
    cell = number_cell(float(n) if as_float else n)
    assert normalize_issuer_id(cell) == (str(n), [])


@given(n=st.one_of(
    st.integers(0, 9999), st.integers(100000, 10**9), st.integers(-10**6, -1),
    st.floats(min_value=-1e7, max_value=1e7, allow_nan=False, allow_infinity=False).filter(lambda f: f != int(f)),
))
def test_p1_55_any_other_number_is_invalid_and_is_never_padded_or_rounded(n):
    """P1.55 | Validates: 01:3.4 | Short, long, negative and fractional numbers are INVALID_ISSUER_ID; 1234 is never repaired to 01234."""
    for cell in (number_cell(n), number_cell(float(n))):
        assert normalize_issuer_id(cell) == (None, ["INVALID_ISSUER_ID"])


@pytest.mark.parametrize("raw", ["1e22", "inf", "nan", "-0.0", "0", "12345.5", "99999.9999", "100000.0"])
def test_p1_55_odd_number_texts(raw):
    assert normalize_issuer_id(RawCell("number", raw)) == (None, ["INVALID_ISSUER_ID"])


def test_p1_55_the_workbook_path_renders_integers_written_by_a_spreadsheet():
    """An end-to-end check: numbers written to a real worksheet reach the normalizer as rendered digits."""
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email"])
    for n in (10000, 12345, 99999, 1234, 100000):
        ws.append(["TX", n, "https://a.example.org/i", "a.example.org"])
    buffer = io.BytesIO()
    wb.save(buffer)
    rows = [normalize_row(r) for r in parse_workbook(buffer.getvalue()).rows]
    assert [r.issuer_id for r in rows] == ["10000", "12345", "99999", None, None]
    assert [("INVALID_ISSUER_ID" in r.findings) for r in rows] == [False, False, False, True, True]
    assert "01234" not in repr(rows) and "001234" not in repr(rows)


# --- index URLs --------------------------------------------------------------------------------

host_label = st.text(string.ascii_lowercase + string.digits, min_size=1, max_size=10)
hosts = st.builds(lambda labels: ".".join(labels), st.lists(host_label, min_size=2, max_size=4))
path_chars = string.ascii_letters + string.digits + "-._~%/"
paths = st.one_of(st.just(""), st.just("/"), st.text(path_chars, max_size=18).map(lambda p: "/" + p.lstrip("/")))
queries = st.one_of(st.just(""), st.text(path_chars + "=&+", min_size=0, max_size=14).map(lambda q: "?" + q))
fragments = st.one_of(st.just(""), st.text(string.ascii_letters + string.digits, min_size=1, max_size=6).map(lambda f: "#" + f))
ports = st.one_of(st.none(), st.integers(1, 65535))


@st.composite
def valid_urls(draw, scheme=None):
    scheme_text = scheme or draw(st.sampled_from(["https", "http", "HTTPS", "Http", "hTTps"]))
    host = draw(hosts)
    host_text = draw(st.sampled_from([host, host.upper(), host.title()]))
    port = draw(ports)
    return f"{scheme_text}://{host_text}{'' if port is None else f':{port}'}{draw(paths)}{draw(queries)}{draw(fragments)}"


INVALID_URLS = [
    "ftp://files.example.org/x", "//host.example.org/x", "host.example.org/x", "mailto:a@example.org", "https://", "https:///x",
    "https://user:pw@example.org/", "https://user@example.org/", "https://host.example.org:abc/", "https://host.example.org:99999/",
    "https://ho st.example.org/", "https://host.example.org/a b", "https://a..example.org/", "https://[::1/x", "javascript:alert(1)",
    "https:host.example.org/x", "http:/host.example.org", "HTTP", "www.example.org", "https://host.example.org/\tx", "https://host.example.org/x\ny",
    "https://.", "https://..", "file:///etc/passwd",
]


@given(url=valid_urls(), left=pads, right=pads)
def test_p1_15_a_valid_url_is_stored_exactly_as_written_after_trimming(url, left, right):
    """P1.15 | Validates: 01:3.5 | The stored index_url equals the trimmed text byte for byte."""
    value, codes = normalize_index_url(text_cell(left + url + right))
    assert value == url
    assert [c for c in codes if c not in ("INDEX_URL_NOT_HTTPS",)] == []
    assert ("INDEX_URL_NOT_HTTPS" in codes) == url.lower().startswith("http:")


@given(url=valid_urls(scheme="http"))
def test_p1_15_http_gets_a_finding_and_stays_usable(url):
    """P1.15 | Validates: 01:3.7 | INDEX_URL_NOT_HTTPS is a finding on a valid row; the URL is kept and eligible."""
    cell = text_cell(url)
    assert normalize_index_url(cell) == (url, ["INDEX_URL_NOT_HTTPS"])


@pytest.mark.parametrize("url", INVALID_URLS)
def test_p1_15_invalid_urls_are_refused(url):
    """P1.15 | Validates: 01:3.6 | Anything that is not an absolute http or https URL with a host and no credentials."""
    assert normalize_index_url(text_cell(url)) == (None, ["INVALID_INDEX_URL"])


@pytest.mark.parametrize("cell", [RawCell("empty", None), RawCell("empty", "   "), text_cell(""), text_cell("  \t ")])
def test_p1_15_an_empty_url_is_missing_not_invalid(cell):
    """P1.15 | Validates: 01:3.6"""
    assert normalize_index_url(cell) == (None, ["MISSING_INDEX_URL"])


@given(text=texts)
def test_p1_15_the_url_decision_is_total(text):
    """P1.15 | Validates: 01:3.5, 01:3.6 | Any text gives a value or a code, never an exception."""
    value, codes = normalize_index_url(text_cell(text))
    assert (value is None) == bool({"MISSING_INDEX_URL", "INVALID_INDEX_URL"} & set(codes))
    if value is not None:
        assert value == text.strip()


# --- url_key (P1.16) -----------------------------------------------------------------------------


@given(host=hosts, path=paths, query=queries, frag_a=fragments, frag_b=fragments, port=st.sampled_from([None, 443]),
       scheme_a=st.sampled_from(["https", "HTTPS", "Https"]), scheme_b=st.sampled_from(["https", "hTTPs"]), data=st.data())
def test_p1_16_urls_that_differ_only_in_the_allowed_ways_share_a_key(host, path, query, frag_a, frag_b, port, scheme_a, scheme_b, data):
    """P1.16 | Validates: 01:4.2 | Scheme case, host case, an explicit default port, '' versus '/' and a fragment do not change the key."""
    host_a, host_b = data.draw(st.sampled_from([(host, host.upper()), (host.upper(), host.title()), (host, host)]))
    explicit = ":443" if port == 443 else ""
    a = f"{scheme_a}://{host_a}{path}{query}{frag_a}"
    b = f"{scheme_b}://{host_b}{explicit}{path}{query}{frag_b}"
    if path == "" and not query:
        b = b.replace(f"{host_b}{explicit}", f"{host_b}{explicit}/", 1) if data.draw(st.booleans()) else b
    assert url_key(a) == url_key(b)


@given(url=valid_urls(scheme="https"))
def test_p1_16_the_key_is_lower_case_scheme_and_host_with_no_fragment_and_a_path(url):
    key = url_key(url)
    assert "#" not in key
    assert re.match(r"https://[a-z0-9.\-\[\]:]+(:\d+)?/", key), key
    assert key.startswith("https://")


@given(host=hosts, path=st.text(path_chars, min_size=1, max_size=12).map(lambda p: "/" + p.lstrip("/") + "x"),
       query=st.text(path_chars, min_size=1, max_size=8), data=st.data())
def test_p1_16_a_different_path_or_query_character_gives_a_different_key(host, path, query, data):
    """P1.16 | Validates: 01:4.2 | Path and query are compared exactly, including case."""
    base = f"https://{host}{path}?{query}"
    where = data.draw(st.sampled_from(["path", "query"]))
    target = path if where == "path" else query
    index = data.draw(st.integers(1 if where == "path" else 0, len(target) - 1))  # not the leading "/", which would move the host
    char = target[index]
    swapped = char.swapcase() if char.swapcase() != char else ("a" if char != "a" else "b")
    changed_part = target[:index] + swapped + target[index + 1:]
    other = f"https://{host}{changed_part}?{query}" if where == "path" else f"https://{host}{path}?{changed_part}"
    assert url_key(base) != url_key(other)


@pytest.mark.parametrize("a,b", [
    ("https://Example.ORG/A", "https://example.org/A"),
    ("HTTPS://example.org:443/x?y=1#top", "https://example.org/x?y=1"),
    ("http://example.org:80/x", "http://example.org/x"),
    ("https://example.org", "https://example.org/"),
    ("https://example.org?x=1", "https://example.org/?x=1"),
])
def test_p1_16_examples_that_share_a_key(a, b):
    assert url_key(a) == url_key(b)


@pytest.mark.parametrize("a,b", [
    ("https://example.org/A", "https://example.org/a"),
    ("https://example.org/x", "https://example.org/x?"),
    ("https://example.org:8443/x", "https://example.org/x"),
    ("http://example.org/x", "https://example.org/x"),
    ("https://example.org:80/x", "https://example.org/x"),
    ("https://example.org/x?A=1", "https://example.org/x?a=1"),
])
def test_p1_16_examples_that_do_not_share_a_key(a, b):
    assert url_key(a) != url_key(b)


def test_p1_16_internationalized_hosts_get_their_ascii_form():
    assert url_key("https://B\u00fccher.example/x") == "https://xn--bcher-kva.example/x"


# --- idempotence (P1.13) -------------------------------------------------------------------------


@given(text=texts, pad=pads)
def test_p1_13_state_issuer_and_url_normalizers_are_idempotent(text, pad):
    """P1.13 | Validates: 01:3.9 | Normalizing an already normalized value changes nothing."""
    for normalize in (normalize_state, normalize_issuer_id, normalize_index_url):
        value, _ = normalize(text_cell(pad + text + pad))
        if value is not None:
            assert normalize(text_cell(value))[0] == value


@given(url=valid_urls(), n=st.integers(10000, 99999), code=st.sampled_from(sorted(CODES)))
def test_p1_13_valid_values_are_fixed_points(url, n, code):
    assert normalize_state(text_cell(normalize_state(text_cell(code.lower()))[0]))[0] == code
    assert normalize_issuer_id(text_cell(normalize_issuer_id(number_cell(n))[0]))[0] == str(n)
    assert url_key(url_key(url)) == url_key(url)
    kept = normalize_index_url(text_cell(url))[0]
    assert normalize_index_url(text_cell(kept))[0] == kept


@given(value=st.one_of(st.none(), texts, st.builds(lambda a, b: f"{a}@{b}", texts, hosts)))
def test_p1_13_the_email_domain_is_a_fixed_point(value):
    domain = tech_poc_domain(value)
    if domain is not None:
        assert tech_poc_domain(domain) == domain


@given(url=valid_urls(), n=st.integers(10000, 99999), code=st.sampled_from(sorted(CODES)), email=hosts)
def test_p1_13_a_row_built_from_normalized_values_normalizes_to_itself(url, n, code, email):
    first = normalize_row(row(code.lower(), n, "  " + url + " ", f"someone@{email.upper()}"))
    again = normalize_row(row(first.state, first.issuer_id, first.index_url, first.tech_poc_domain))
    assert (again.state, again.issuer_id, again.index_url, again.url_key, again.tech_poc_domain) == (
        first.state, first.issuer_id, first.index_url, first.url_key, first.tech_poc_domain)


def row(state, issuer, url, email, *, link=None, number=1) -> ParsedRow:
    def cell(value):
        if value is None:
            return RawCell("empty", None)
        return RawCell("number", repr(value)) if isinstance(value, (int, float)) and not isinstance(value, bool) else RawCell("text", value)

    return ParsedRow(number, {"state": cell(state), "issuer_id": cell(issuer), "index_url": cell(url), "tech_poc_email": cell(email)}, (), link)


# --- row status and email (P1.17 part two) --------------------------------------------------------


def status_of(email_cell: RawCell, **overrides):
    base = dict(state="TX", issuer=12345, url="https://a.example.org/index.json")
    base.update(overrides)
    parsed = row(base["state"], base["issuer"], base["url"], None)
    parsed = ParsedRow(parsed.row_number, {**parsed.raw, "tech_poc_email": email_cell}, parsed.findings, parsed.index_url_link)
    return normalize_row(parsed)


email_texts = st.one_of(
    st.builds(lambda local, domain: f"{local}@{domain}", st.text(string.ascii_lowercase, min_size=1, max_size=8), hosts),
    hosts,
    st.sampled_from(["n/a", "", "   ", "none", "a b@c d", "x@", "@", "user@localhost"]),
    texts,
)


@given(email=email_texts, state=st.sampled_from(["TX", "tx", "ZZ", ""]), issuer=st.sampled_from([12345, 1234, "12345", "x"]),
       url=st.sampled_from(["https://a.example.org/i", "http://a.example.org/i", "", "ftp://x"]))
def test_p1_17_an_unreadable_or_missing_email_never_changes_the_row_status(email, state, issuer, url):
    """P1.17 | Validates: 01:3.8 | The email decides MISSING_TECH_POC_DOMAIN and nothing else about the row."""
    with_email = status_of(text_cell(email), state=state, issuer=issuer, url=url)
    with_valid = status_of(text_cell("someone@example.org"), state=state, issuer=issuer, url=url)
    with_none = status_of(RawCell("empty", None), state=state, issuer=issuer, url=url)
    assert with_email.row_status == with_valid.row_status == with_none.row_status
    others = lambda r: tuple(c for c in r.findings if c != "MISSING_TECH_POC_DOMAIN")
    assert others(with_email) == others(with_valid) == others(with_none)
    assert ("MISSING_TECH_POC_DOMAIN" in with_email.findings) == (tech_poc_domain(email) is None)
    assert with_email.tech_poc_domain == tech_poc_domain(email)
    assert "MISSING_TECH_POC_DOMAIN" not in with_valid.findings and "MISSING_TECH_POC_DOMAIN" in with_none.findings


def test_p1_17_no_local_part_reaches_any_normalized_field():
    normalized = normalize_row(row("TX", 12345, "https://a.example.org/i", "jane.doe@example.org".title()))
    assert normalized.tech_poc_domain == "example.org"
    assert "jane" not in repr((normalized.state, normalized.issuer_id, normalized.index_url, normalized.url_key,
                               normalized.tech_poc_domain, normalized.findings)).lower()


def test_an_unsupported_email_cell_is_the_one_case_that_does_flag_the_row():
    """Not P1.17: a boolean, error or date cell is flagged by the parser as UNSUPPORTED_CELL_TYPE@tech_poc_email."""
    flagged = ParsedRow(1, row("TX", 12345, "https://a.example.org/i", None).raw | {"tech_poc_email": RawCell("boolean", "True")},
                        ("UNSUPPORTED_CELL_TYPE@tech_poc_email",), None)
    result = normalize_row(flagged)
    assert result.row_status == "invalid" and result.tech_poc_domain is None
    assert result.findings == ("UNSUPPORTED_CELL_TYPE@tech_poc_email",)


# --- row status ----------------------------------------------------------------------------------


@given(state=st.sampled_from(["TX", "ZZ"]), issuer=st.sampled_from([12345, 1234]), url=st.sampled_from(["https://a.example.org/i", "", "ftp://x", "http://a.example.org/i"]))
def test_row_status_is_invalid_exactly_when_an_invalidating_code_is_present(state, issuer, url):
    result = normalize_row(row(state, issuer, url, "a@example.org"))
    invalidating = {"INVALID_STATE", "INVALID_ISSUER_ID", "MISSING_INDEX_URL", "INVALID_INDEX_URL"}
    assert (result.row_status == "invalid") == bool(invalidating & set(result.findings))
    assert result.findings == tuple(sorted(result.findings))
    assert (result.state is None) == ("INVALID_STATE" in result.findings)
    assert (result.url_key is None) == (result.index_url is None)


@given(mixed=st.lists(st.sampled_from(["boolean", "error", "date"]), min_size=4, max_size=4))
def test_an_unsupported_cell_gets_only_the_unsupported_code_for_its_field(mixed):
    cells = {f: RawCell(kind, "x") for f, kind in zip(FIELDS, mixed)}
    findings = tuple(sorted(f"UNSUPPORTED_CELL_TYPE@{f}" for f in FIELDS))
    result = normalize_row(ParsedRow(5, cells, findings, None))
    assert result.findings == findings and result.row_status == "invalid"
    assert (result.state, result.issuer_id, result.index_url, result.url_key, result.tech_poc_domain) == (None,) * 5


# --- hyperlinks (P1.57) --------------------------------------------------------------------------

link_targets = st.one_of(valid_urls(), st.sampled_from(["mailto:someone@example.org", "https://tracker.example.net/redirect?to=1", "ftp://x/y"]))


@given(url=valid_urls(), target=st.one_of(st.none(), link_targets), left=pads, right=pads)
@example(url="https://0.0.0.0:1", target="https://0.0.0.0:1/", left="", right="")  # Nov 15, 2026: the target equals the url_key
def test_p1_57_the_cell_text_wins_and_a_different_target_is_a_finding(url, target, left, right):
    """P1.57 | Validates: 01:3.10 | index_url is the cell text; HYPERLINK_TARGET_DIFFERS iff a different target exists; the target is never stored."""
    result = normalize_row(row("TX", 12345, left + url + right, "a@example.org", link=target))
    differs = target is not None and target.strip() != url
    assert result.index_url == url
    assert ("HYPERLINK_TARGET_DIFFERS" in result.findings) == differs
    assert result.row_status == "valid"
    # Differential oracle: the target may only change the findings. Comparing with the same row without a link avoids
    # a substring check, which reports a leak whenever the target happens to equal a value derived from the cell text.
    without = normalize_row(row("TX", 12345, left + url + right, "a@example.org", link=None))
    stored = lambda r: (r.row_number, r.raw, r.state, r.issuer_id, r.index_url, r.url_key, r.tech_poc_domain, r.row_status)
    assert stored(result) == stored(without), "the hyperlink target changed a stored field"
    assert set(result.findings) - set(without.findings) == ({"HYPERLINK_TARGET_DIFFERS"} if differs else set())


@pytest.mark.parametrize("target", ["https://a.example.org/i", " https://a.example.org/i", "https://a.example.org/i \t"])
def test_p1_57_padding_around_a_target_that_matches_is_not_a_difference(target):
    """P1.57 | Validates: 01:3.10 | The target is trimmed before it is compared with the cell text."""
    result = normalize_row(row("TX", 12345, "https://a.example.org/i", "a@example.org", link=target))
    assert "HYPERLINK_TARGET_DIFFERS" not in result.findings


def test_p1_57_through_a_real_workbook_with_hyperlinks():
    wb = Workbook()
    ws = wb.active
    ws.append(["State", "Issuer ID", "URL Submitted", "Tech POC Email"])
    for i, (text, target) in enumerate([("https://a.example.org/i", "https://a.example.org/i"),
                                        ("https://b.example.org/i", "https://tracker.example.net/r?to=b"),
                                        ("https://c.example.org/i", None)], start=2):
        ws.append(["TX", 10000 + i, text, "c.example.org"])
        if target:
            ws.cell(row=i, column=3).hyperlink = target
    buffer = io.BytesIO()
    wb.save(buffer)
    results = [normalize_row(r) for r in parse_workbook(buffer.getvalue()).rows]
    assert [r.index_url for r in results] == ["https://a.example.org/i", "https://b.example.org/i", "https://c.example.org/i"]
    assert ["HYPERLINK_TARGET_DIFFERS" in r.findings for r in results] == [False, True, False]
    assert "tracker.example.net" not in repr(results)


# --- email cell types ----------------------------------------------------------------------------


@pytest.mark.parametrize("cell,expected", [
    (RawCell("text", "jane@example.org".swapcase()), ("example.org", [])),
    (RawCell("text", "example.org"), ("example.org", [])),
    (RawCell("text", "n/a"), (None, ["MISSING_TECH_POC_DOMAIN"])),
    (RawCell("empty", None), (None, ["MISSING_TECH_POC_DOMAIN"])),
    (RawCell("number", "12345"), (None, ["MISSING_TECH_POC_DOMAIN"])),
    (RawCell("number", "1.5"), (None, ["MISSING_TECH_POC_DOMAIN"])),  # a number is never an address, even one that looks like a host
])
def test_email_domain_cells(cell, expected):
    assert normalize_email_domain(cell) == expected
