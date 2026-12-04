"""Example tests for the guarded function template. No network, no AWS: the clock and the log are injected."""

import json

import handler


def event(body: str, ip: str = "198.51.100.7", method: str = "POST") -> dict:
    return {"requestContext": {"http": {"method": method, "sourceIp": ip}}, "body": body}


def make(now: list[float], lines: list[str]) -> handler.Guard:
    return handler.Guard(work=handler.work, clock=lambda: now[0], salt=b"test-salt", log=lines.append)


def test_ok_answer_and_counts_only_log():
    now, lines = [0.0], []
    answer = make(now, lines).handle(event('{"secret": "value"}'))
    assert answer["statusCode"] == 200
    assert json.loads(answer["body"]) == {"received_keys": ["secret"]}
    assert all("value" not in line and "198.51.100.7" not in line for line in lines)


def test_body_over_cap_is_refused_before_parsing():
    now, lines = [0.0], []
    answer = make(now, lines).handle(event("x" * (handler.MAX_REQUEST_BYTES + 1)))
    assert answer["statusCode"] == 413


def test_get_is_refused():
    now, lines = [0.0], []
    assert make(now, lines).handle(event("{}", method="GET"))["statusCode"] == 405


def test_per_client_limit_then_window_resets():
    now, lines = [0.0], []
    guard = make(now, lines)
    for _ in range(handler.PER_CLIENT):
        assert guard.handle(event("{}"))["statusCode"] == 200
    limited = guard.handle(event("{}"))
    assert limited["statusCode"] == 429
    assert int(limited["headers"]["retry-after"]) >= 1
    assert guard.handle(event("{}", ip="203.0.113.9"))["statusCode"] == 200
    now[0] = 61.0
    assert guard.handle(event("{}"))["statusCode"] == 200


def test_per_instance_limit_across_clients():
    now, lines = [0.0], []
    guard = make(now, lines)
    for i in range(handler.PER_INSTANCE):
        assert guard.handle(event("{}", ip=f"192.0.2.{i % 250}"))["statusCode"] in (200, 429)
    assert guard.handle(event("{}", ip="192.0.2.251"))["statusCode"] == 429


def test_not_an_object_is_refused():
    now, lines = [0.0], []
    assert make(now, lines).handle(event("[1, 2]"))["statusCode"] == 400
    assert make(now, lines).handle(event("not json"))["statusCode"] == 400
