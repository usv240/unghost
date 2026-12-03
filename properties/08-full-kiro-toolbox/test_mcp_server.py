"""Properties P8.1 to P8.5: the unghost-mcp server (spec 08, component 1).

No test touches the network: replay checks read fixtures/check-demo, and the live path gets an injected transport
or a guard that fails on any SafeTransport construction.
"""

from __future__ import annotations

import contextlib
import io
import itertools
import json
import re
from pathlib import Path

import pytest
from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st
from unghost.check.score import score
from unghost.check.signals import SIGNALS, reason
from unghost.cli.main import main as cli_main
from unghost_mcp.server import LIVE_NPI_MARK, Server, explain

ROOT = Path(__file__).resolve().parents[2]
DEMO = json.loads((ROOT / "fixtures/check-demo/demo-synthetic.json").read_text(encoding="utf-8"))
DEMO_IDS = [entry["id"] for entry in DEMO["listings"]]
TOOL_NAMES = {"list_demo_listings", "check_listing", "explain_score"}
_counter = itertools.count()

# Each test function makes its own temporary folder; Hypothesis reruns share it, so every run takes a new subfolder.
FIXTURE_OK = settings(suppress_health_check=[HealthCheck.function_scoped_fixture])


def _server(tmp: Path, **kwargs) -> Server:
    return Server(ROOT, out_root=tmp / f"out-{next(_counter)}", **kwargs)


def _call(server: Server, name: str, arguments: dict, request_id: int = 1) -> dict:
    line = json.dumps({"jsonrpc": "2.0", "id": request_id, "method": "tools/call", "params": {"name": name, "arguments": arguments}})
    answer = server.handle_line(line)
    assert answer is not None
    message = json.loads(answer)
    assert message["id"] == request_id
    return message["result"]


def _cli_json(argv: list[str]) -> str:
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
        assert cli_main(argv) == 0
    return out.getvalue().rstrip("\n")


# P8.1 ---------------------------------------------------------------------------------------------------------

ids = st.one_of(st.integers(min_value=-10**6, max_value=10**6), st.text(min_size=1, max_size=8))
methods = st.sampled_from(["initialize", "ping", "tools/list", "no/such/method", "resources/list"])


@st.composite
def lines(draw):
    kind = draw(st.sampled_from(["request", "notification", "garbage", "not-object", "bad-shape"]))
    if kind == "request":
        request_id = draw(ids)
        method = draw(methods)
        params = {"protocolVersion": draw(st.sampled_from(["2025-06-18", "2024-11-05", "1999-01-01"])), "capabilities": {},
                  "clientInfo": {"name": "t", "version": "0"}} if method == "initialize" else {}
        return kind, request_id, json.dumps({"jsonrpc": "2.0", "id": request_id, "method": method, "params": params})
    if kind == "notification":
        method = draw(st.sampled_from(["notifications/initialized", "notifications/cancelled", "notifications/whatever"]))
        return kind, None, json.dumps({"jsonrpc": "2.0", "method": method})
    if kind == "garbage":
        text = draw(st.text(max_size=30).filter(lambda s: not _is_json(s)))
        return kind, None, text
    if kind == "not-object":
        return kind, None, json.dumps(draw(st.one_of(st.lists(st.integers(), max_size=3), st.integers(), st.text(max_size=5), st.none())))
    request_id = draw(ids)
    broken = draw(st.sampled_from([
        {"jsonrpc": "1.0", "id": request_id, "method": "ping"},
        {"id": request_id, "method": "ping"},
        {"jsonrpc": "2.0", "id": request_id},
        {"jsonrpc": "2.0", "id": request_id, "method": 7},
        {"jsonrpc": "2.0", "id": request_id, "method": "tools/call", "params": {"arguments": {}}},
        {"jsonrpc": "2.0", "id": request_id, "method": "tools/call", "params": {"name": "rm", "arguments": {}}},
    ]))
    return kind, request_id, json.dumps(broken)


def _is_json(text: str) -> bool:
    try:
        json.loads(text)
    except ValueError:
        return False
    return True


@FIXTURE_OK
@given(batch=st.lists(lines(), min_size=1, max_size=12))
def test_p8_1_answers_are_json_rpc_and_only_json_rpc(batch, tmp_path):
    """P8.1 | Validates: 08:2.1, 08:2.5 | One response per request, none per notification, never a crash."""
    server = _server(tmp_path)
    stdout = io.StringIO()
    with contextlib.redirect_stdout(stdout):
        answers = [server.handle_line(line) for _, _, line in batch]
    assert stdout.getvalue() == "", "handle_line writes nothing to standard output itself"
    for (kind, request_id, _), answer in zip(batch, answers, strict=True):
        if kind == "notification":
            assert answer is None
            continue
        assert answer is not None and "\n" not in answer
        message = json.loads(answer)
        assert message["jsonrpc"] == "2.0"
        assert ("result" in message) != ("error" in message)
        if kind == "garbage":
            assert message["error"]["code"] == -32700 and message["id"] is None
        elif kind == "not-object":
            assert message["error"]["code"] == -32600 and message["id"] is None
        elif kind == "bad-shape":
            assert "error" in message and message["error"]["code"] in (-32600, -32601, -32602)
            assert message["id"] == request_id
        else:
            assert message["id"] == request_id


def test_p8_1_tools_list_names_three_read_only_tools(tmp_path):
    """P8.1 | Validates: 08:2.1 | tools/list holds exactly the three tools, each read only, each with an input schema."""
    server = _server(tmp_path)
    message = json.loads(server.handle_line(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/list"})))
    tools = message["result"]["tools"]
    assert {t["name"] for t in tools} == TOOL_NAMES
    for tool in tools:
        assert tool["annotations"]["readOnlyHint"] is True
        assert tool["inputSchema"]["type"] == "object"
        assert tool["description"]


def test_p8_1_serve_writes_one_line_per_request(tmp_path):
    """P8.1 | Validates: 08:2.5 | The stdio loop writes only JSON-RPC lines, even when the checker prints."""
    from unghost_mcp.server import serve

    requests = [
        {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "t", "version": "0"}}},
        {"jsonrpc": "2.0", "method": "notifications/initialized"},
        {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "check_listing", "arguments": {"listing_id": "ghost-deactivated"}}},
        {"jsonrpc": "2.0", "id": 3, "method": "ping"},
    ]
    stdin = io.StringIO("".join(json.dumps(r) + "\n" for r in requests) + "not json\n")
    stdout = io.StringIO()
    serve(_server(tmp_path), stdin, stdout)
    out_lines = stdout.getvalue().splitlines()
    assert len(out_lines) == 4
    assert [json.loads(line).get("id") for line in out_lines] == [1, 2, 3, None]


# P8.2 ---------------------------------------------------------------------------------------------------------

@pytest.mark.parametrize("demo_id", DEMO_IDS)
def test_p8_2_a_demo_check_over_mcp_is_the_cli_check(demo_id, tmp_path):
    """P8.2 | Validates: 08:2.1, 08:2.2 | check_listing returns the bytes unghost check --json prints."""
    entry = next(e for e in DEMO["listings"] if e["id"] == demo_id)
    argv = entry["command"].split()[3:]  # drop "uv run unghost"
    out_at = argv.index("--out")
    argv[out_at + 1] = str(tmp_path / "cli")
    expected = _cli_json([*(str(ROOT / a) if a.startswith("fixtures/") else a for a in argv), "--json"])
    result = _call(_server(tmp_path), "check_listing", {"listing_id": demo_id})
    assert result["isError"] is False
    assert result["content"][0]["text"] == expected
    assert json.loads(expected)["label"] == entry["expected_label"]


synthetic_listings = st.fixed_dictionaries(
    {"name": st.sampled_from(["Riley Synthetic", "Morgan Synthetic", "Synthetic, Avery", "Jordan Q Synthetic"])},
    optional={
        "npi": st.one_of(st.none(), st.from_regex(r"3[0-9]{9}", fullmatch=True)),
        "specialty": st.sampled_from(["Psychologist", "Counselor", "Clinical Social Worker", "Dentist", "Synthetic Specialty"]),
        "address": st.sampled_from(["101 Synthetic Ave, Portland, OR 97201", "202 Synthetic St Suite 4, Salem, OR 97301"]),
        "phone": st.integers(min_value=100, max_value=199).map(lambda n: f"(503) 555-0{n}"),
        "state": st.sampled_from(["OR", "WA"]),
        "last_updated_on": st.dates().map(lambda d: d.isoformat()),
        "accepting": st.sampled_from(["accepting", "not_accepting", None]),
    },
)


@FIXTURE_OK
@given(listing=synthetic_listings)
def test_p8_2_a_listing_object_is_checked_as_the_cli_checks_it(listing, tmp_path):
    """P8.2 | Validates: 08:2.2 | A listing object is checked in replay mode with the synthetic Deactivation File."""
    n = next(_counter)
    path = tmp_path / f"listing-{n}.json"
    path.write_text(json.dumps(listing), encoding="utf-8")
    expected = _cli_json(["check", "--listing", str(path), "--replay", str(ROOT / "fixtures/check-demo"),
                          "--deactivation-file", str(ROOT / "fixtures/check-demo/deactivation-synthetic.zip"),
                          "--out", str(tmp_path / f"cli-{n}"), "--json"])
    result = _call(_server(tmp_path), "check_listing", {"listing": listing})
    assert result["isError"] is False
    assert result["content"][0]["text"] == expected


def test_p8_2_list_demo_listings_names_the_six(tmp_path):
    """P8.2 | Validates: 08:2.1 | The demo ids and labels come from demo-synthetic.json."""
    result = _call(_server(tmp_path), "list_demo_listings", {})
    listed = json.loads(result["content"][0]["text"])
    assert [(x["id"], x["expected_label"]) for x in listed] == [(e["id"], e["expected_label"]) for e in DEMO["listings"]]


# P8.3 ---------------------------------------------------------------------------------------------------------

class _Refused(Exception):
    pass


def _refuse_network(monkeypatch):
    from unghost.common import http_safe

    def boom(*args, **kwargs):
        raise _Refused("a SafeTransport was built")

    monkeypatch.setattr(http_safe.SafeTransport, "__init__", boom)


not_true = st.one_of(st.none(), st.just(False), st.integers(), st.text(max_size=5), st.just("true"), st.just(1), st.lists(st.booleans(), max_size=1))


@FIXTURE_OK
@given(live=not_true, demo_id=st.sampled_from(DEMO_IDS))
def test_p8_3_no_network_without_live_true(live, demo_id, tmp_path, monkeypatch):
    """P8.3 | Validates: 08:2.3 | Any live value other than true builds no network transport."""
    _refuse_network(monkeypatch)
    built: list[int] = []
    server = _server(tmp_path, transport_factory=lambda: built.append(1))
    result = _call(server, "check_listing", {"listing_id": demo_id, "live": live})
    assert built == []
    text = result["content"][0]["text"]
    if live is None or live is False:
        assert result["isError"] is False, text
    else:
        assert result["isError"] is True, "a live value that is not a boolean is refused"
        assert json.loads(text)["error"]["code"] == "LIVE_NOT_BOOLEAN"


class _FakeTransport:
    def __init__(self, body: bytes) -> None:
        self.body = body
        self.urls: list[str] = []

    def fetch(self, url, *, accept="application/json", limits=None):
        from unghost.common.http_safe import FetchResult, Hop

        self.urls.append(url)
        return FetchResult(hops=(Hop(url=url, status=200),), body=self.body, headers={"content-type": "application/json"},
                           bytes_read=len(self.body))


def test_p8_3_live_true_uses_exactly_the_injected_transport(tmp_path, monkeypatch):
    """P8.3 | Validates: 08:2.3 | With live true, the check runs live through the transport the server was given."""
    _refuse_network(monkeypatch)
    fake = _FakeTransport(b'{"result_count": 0, "results": []}')
    server = _server(tmp_path, transport_factory=lambda: fake)
    result = _call(server, "check_listing", {"listing": {"name": "Riley Synthetic", "npi": "3000000018"}, "live": True})
    assert result["isError"] is False, result["content"][0]["text"]
    assert fake.urls == ["https://npiregistry.cms.hhs.gov/api/?version=2.1&number=3000000018"]
    body = json.loads(result["content"][0]["text"])
    assert "replay" not in body


# P8.4 ---------------------------------------------------------------------------------------------------------

STATUSES = ("fired", "clear", "not_checked", "not_applicable")


@st.composite
def reason_sets(draw):
    statuses = draw(st.fixed_dictionaries({name: st.sampled_from(STATUSES) for name, _, _ in SIGNALS}))
    return [reason(name, statuses[name], "test", [], "detail") for name, _, _ in SIGNALS]


@given(reasons=reason_sets())
def test_p8_4_explain_score_agrees_with_the_scorer(reasons):
    """P8.4 | Validates: 08:2.4 | The score and label explain derives equal score(), and every fired reason is named."""
    lines_, value, label = explain(reasons)
    assert (value, label) == score(reasons)
    text = "\n".join(lines_)
    for r in reasons:
        if r["status"] == "fired":
            assert r["signal"] in text
            if r["kind"] == "soft":
                assert f"{r['points']} points" in text
    assert f"{value}" in lines_[-1] and label in lines_[-1]


def test_p8_4_explain_score_over_mcp_for_a_demo_listing(tmp_path):
    """P8.4 | Validates: 08:2.4 | explain_score by listing id ends with the checker's score and label."""
    result = _call(_server(tmp_path), "explain_score", {"listing_id": "likely-ghost"})
    text = result["content"][0]["text"]
    assert result["isError"] is False
    assert text.splitlines()[-1].endswith("Ghost Score 60, label LIKELY_GHOST.")


# P8.5 ---------------------------------------------------------------------------------------------------------

@FIXTURE_OK
@given(npis=st.lists(st.from_regex(r"[0-9]{10}", fullmatch=True), min_size=1, max_size=3), extra=st.text(max_size=10))
def test_p8_5_the_call_log_holds_no_live_npi(npis, extra, tmp_path, monkeypatch):
    """P8.5 | Validates: 08:2.6, 08:6.8 | A live call's log line has no 10-digit value and no result."""
    _refuse_network(monkeypatch)
    log = tmp_path / f"calls-{next(_counter)}.jsonl"
    fake = _FakeTransport(b'{"result_count": 0, "results": []}')
    server = _server(tmp_path, call_log=log, transport_factory=lambda: fake)
    listing = {"name": f"Synthetic {extra}", "npi": npis[0], "phone": "".join(npis[1:]) or None}
    _call(server, "check_listing", {"listing": listing, "live": True})
    text = log.read_text(encoding="utf-8")
    for npi in npis:
        assert npi not in text
    line = json.loads(text.splitlines()[-1])
    assert line["tool"] == "check_listing" and LIVE_NPI_MARK in json.dumps(line["arguments"])
    assert "result" not in line and line["label"] is None and line["score"] is None
    assert not re.search(r"\d{10}", text)


def test_p8_5_a_replay_call_is_logged_with_its_label(tmp_path):
    """P8.5 | Validates: 08:2.6 | A replay call's log line holds the arguments, the label and the score."""
    log = tmp_path / "calls.jsonl"
    _call(_server(tmp_path, call_log=log), "check_listing", {"listing_id": "ghost-deactivated"})
    line = json.loads(log.read_text(encoding="utf-8").splitlines()[-1])
    assert line["arguments"] == {"listing_id": "ghost-deactivated"}
    assert (line["label"], line["score"], line["is_error"]) == ("GHOST", 90, False)
