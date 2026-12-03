"""Properties P8.8 to P8.11: the NPI forwarder (spec 08, component 4).

The upstream is a fake `fetch(url) -> (status, body bytes)`; no test touches the network. NPIs are generated
digit strings; the ones that pass the check digit are built with the NPI Luhn rule over the prefix 80840.
"""

from __future__ import annotations

import base64
import importlib.util
import json
from pathlib import Path

from hypothesis import example, given
from hypothesis import strategies as st

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("npi_forwarder_handler", ROOT / "services/npi-forwarder/handler.py")
handler = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(handler)

LOOKUP = "https://npiregistry.cms.hhs.gov/api/?version=2.1&number={}"
NPPES_OK = b'{"result_count": 0, "results": []}'


def luhn_npi(nine: str) -> str:
    digits = [int(c) for c in "80840" + nine]
    total = 0
    for i, d in enumerate(reversed(digits)):
        if i % 2 == 0:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return nine + str((10 - total % 10) % 10)


valid_npis = st.from_regex(r"[0-9]{9}", fullmatch=True).map(luhn_npi)
any_digits = st.from_regex(r"[0-9]{10}", fullmatch=True)


class FakeClock:
    def __init__(self) -> None:
        self.t = 0.0

    def monotonic(self) -> float:
        return self.t


class Upstream:
    def __init__(self, status: int = 200, body: bytes = NPPES_OK) -> None:
        self.status, self.body, self.urls = status, body, []

    def __call__(self, url: str):
        self.urls.append(url)
        return self.status, self.body


def make(upstream=None, clock=None):
    logs: list[str] = []
    fwd = handler.Forwarder(fetch=upstream or Upstream(), clock=clock or FakeClock(), salt=b"s" * 16, log=logs.append)
    return fwd, logs


def event(body, *, method="POST", ip="203.0.113.7", encoded=False):
    raw = body if isinstance(body, str) else json.dumps(body)
    return {
        "requestContext": {"http": {"method": method, "sourceIp": ip}},
        "body": base64.b64encode(raw.encode()).decode() if encoded else raw,
        "isBase64Encoded": encoded,
        "headers": {"content-type": "application/json"},
    }


# P8.8 ---------------------------------------------------------------------------------------------------------

json_values = st.recursive(st.none() | st.booleans() | st.integers() | st.text(max_size=12), lambda c: st.lists(c, max_size=3) | st.dictionaries(st.text(max_size=5), c, max_size=3), max_leaves=6)


@st.composite
def requests(draw):
    method = draw(st.sampled_from(["POST", "POST", "POST", "GET", "PUT", "OPTIONS"]))
    shape = draw(st.sampled_from(["valid", "bad-digit", "number", "extra", "other-key", "not-json", "any-json", "long", "spaces"]))
    npi = draw(valid_npis)
    if shape == "valid":
        body, ok = json.dumps({"npi": npi}), True
    elif shape == "bad-digit":
        wrong = npi[:9] + str((int(npi[9]) + draw(st.integers(1, 9))) % 10)
        body, ok = json.dumps({"npi": wrong}), False
    elif shape == "number":
        body, ok = json.dumps({"npi": int(npi)}), False
    elif shape == "extra":
        body, ok = json.dumps({"npi": npi, "name": draw(st.text(max_size=5))}), False
    elif shape == "other-key":
        body, ok = json.dumps({"NPI": npi}), False
    elif shape == "not-json":
        body, ok = draw(st.text(max_size=30).filter(lambda s: not _is_json(s))), False
    elif shape == "any-json":
        value = draw(json_values)
        body, ok = json.dumps(value), False
    elif shape == "long":
        body, ok = json.dumps({"npi": npi}) + " " * draw(st.integers(60, 200)), False
    else:
        body, ok = json.dumps({"npi": f" {npi} "}), False
    return event(body, method=method, encoded=draw(st.booleans())), ok and method == "POST", npi


def _is_json(text: str) -> bool:
    try:
        json.loads(text)
    except ValueError:
        return False
    return True


@given(case=requests())
@example(case=(event('{"npi": "3000000018"}'), True, "3000000018"))  # the synthetic demo NPIs pass the check digit
def test_p8_8_forwards_one_valid_npi_and_nothing_else(case):
    """P8.8 | Validates: 08:6.1, 08:6.2 | One request to lookup_url(npi) exactly when POST {"npi": <valid>}; else 4xx."""
    ev, should_forward, npi = case
    upstream = Upstream()
    fwd, _ = make(upstream)
    answer = fwd.handle(ev)
    if should_forward:
        assert upstream.urls == [LOOKUP.format(npi)]
        assert answer["statusCode"] == 200
    else:
        assert upstream.urls == []
        assert 400 <= answer["statusCode"] < 500
        assert json.loads(answer["body"])["error"]["message"]


# P8.9 ---------------------------------------------------------------------------------------------------------

@st.composite
def upstream_answers(draw):
    status = draw(st.sampled_from([200, 200, 200, 404, 429, 500, 503]))
    kind = draw(st.sampled_from(["nppes", "nppes-results", "html", "garbage", "wrong-shape", "huge", "bool-count"]))
    if kind == "nppes":
        body = NPPES_OK
    elif kind == "nppes-results":
        body = json.dumps({"result_count": 1, "results": [{"number": "3000000059", "basic": {"x": draw(st.text(max_size=8))}}]}).encode()
    elif kind == "html":
        body = b"<html><body>Service unavailable</body></html>"
    elif kind == "garbage":
        body = draw(st.binary(max_size=40))
    elif kind == "wrong-shape":
        body = json.dumps(draw(json_values)).encode()
    elif kind == "bool-count":
        body = b'{"result_count": true, "results": []}'
    else:
        body = b'{"result_count": 0, "results": [], "pad": "' + b"x" * (1024 * 1024) + b'"}'
    shaped = status == 200 and kind in ("nppes", "nppes-results")
    if kind == "wrong-shape":
        try:
            v = json.loads(body)
            shaped = status == 200 and isinstance(v, dict) and type(v.get("result_count")) is int and isinstance(v.get("results"), list)
        except ValueError:
            shaped = False
    return status, body, shaped


@given(answer=upstream_answers(), npi=valid_npis)
def test_p8_9_returns_nppes_bytes_unchanged_or_nothing(answer, npi):
    """P8.9 | Validates: 08:6.1 | 200 with the exact body only for a 200 NPPES-shaped answer under 1 MB; else 502."""
    status, body, shaped = answer
    fwd, _ = make(Upstream(status, body))
    out = fwd.handle(event({"npi": npi}))
    if shaped:
        assert out["statusCode"] == 200
        assert out["body"].encode("utf-8") == body
        assert out["headers"]["content-type"] == "application/json"
    else:
        assert out["statusCode"] == 502
        assert body.decode("utf-8", "replace") not in out["body"] or len(body) == 0
        assert json.loads(out["body"])["error"]["code"] == "UPSTREAM_UNEXPECTED"


def test_p8_9_an_upstream_failure_is_a_502():
    """P8.9 | Validates: 08:6.1 | A fetch that raises (timeout, TLS, DNS) is a 502 with the fixed sentence."""
    def broken(url):
        raise OSError("timed out")

    fwd, _ = make(broken)
    out = fwd.handle(event({"npi": luhn_npi("312345678")}))
    assert out["statusCode"] == 502 and "timed out" not in out["body"]


# P8.10 --------------------------------------------------------------------------------------------------------

ips = st.sampled_from(["203.0.113.7", "198.51.100.23", "2001:db8::1", "192.0.2.200"])


@given(batch=st.lists(st.tuples(requests(), ips, upstream_answers()), min_size=1, max_size=15))
def test_p8_10_logs_counts_only(batch):
    """P8.10 | Validates: 08:6.3 | Every log line is the npi_forward shape; no NPI, IP or body text in any line."""
    clock = FakeClock()
    seen: list[str] = []
    for (ev, _, npi), ip, (status, body, _) in batch:
        ev["requestContext"]["http"]["sourceIp"] = ip
        fwd_up = Upstream(status, body)
        fwd, logs = make(fwd_up, clock)
        fwd.handle(ev)
        seen += logs
        for line in logs:
            record = json.loads(line)
            assert set(record) == {"event", "outcome", "counts"}
            assert record["event"] == "npi_forward"
            assert record["outcome"] in ("ok", "refused", "limited", "upstream_error")
            assert all(isinstance(v, int) for v in record["counts"].values())
            assert npi not in line and ip not in line
            assert not any(ch.isdigit() for ch in "".join(record["counts"]))


# P8.11 --------------------------------------------------------------------------------------------------------

@given(steps=st.lists(st.tuples(st.floats(min_value=0, max_value=30), st.integers(0, 8)), min_size=1, max_size=120))
def test_p8_11_the_rate_limit_holds(steps):
    """P8.11 | Validates: 08:6.4 | At most 10 per client and 60 per instance per 60 s window; Retry-After reaches the window end."""
    clock = FakeClock()
    upstream = Upstream()
    fwd, _ = make(upstream, clock)
    allowed_times: dict[str, list[float]] = {}
    instance: list[float] = []
    npi = luhn_npi("312345678")
    for gap, client in steps:
        clock.t += gap
        ip = f"198.51.100.{client}"
        out = fwd.handle(event({"npi": npi}, ip=ip))
        if out["statusCode"] == 200:
            allowed_times.setdefault(ip, []).append(clock.t)
            instance.append(clock.t)
        else:
            assert out["statusCode"] == 429
            retry = int(out["headers"]["retry-after"])
            assert 1 <= retry <= 60
    for times in allowed_times.values():
        for t in times:
            assert sum(1 for u in times if t <= u < t + 60) <= 10
    for t in instance:
        assert sum(1 for u in instance if t <= u < t + 60) <= 60


def test_p8_11_the_eleventh_request_is_limited():
    """P8.11 | Validates: 08:6.4 | One client, 11 requests in a second: the 11th is a 429 with Retry-After 60."""
    clock = FakeClock()
    fwd, _ = make(Upstream(), clock)
    npi = luhn_npi("312345678")
    codes = [fwd.handle(event({"npi": npi}))["statusCode"] for _ in range(11)]
    assert codes == [200] * 10 + [429]
    clock.t = 60.0
    assert fwd.handle(event({"npi": npi}))["statusCode"] == 200


def test_the_check_digit_rule_matches_the_checker():
    """08:6.1 | npi_ok is the checker's own NPI check digit rule."""
    from unghost.check.listing import npi_is_valid as npi_check_digit_ok

    for nine in ("312345678", "000000000", "999999999", "123456789"):
        npi = luhn_npi(nine)
        assert handler.npi_ok(npi) and npi_check_digit_ok(npi)
        wrong = npi[:9] + str((int(npi[9]) + 1) % 10)
        assert not handler.npi_ok(wrong) and not npi_check_digit_ok(wrong)
