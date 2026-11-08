"""Properties P1.24 to P1.27 for SafeTransport, against a fake resolver and socket layer.

The fakes record every lookup and every connection, so the tests can check what the
transport actually did rather than what it returned. Blocked and public addresses come
from fixed lists (not from the `ipaddress` predicates the implementation uses), so the
oracle is independent of the code under test.
"""

from __future__ import annotations

import string
from dataclasses import dataclass, field

from hypothesis import given
from hypothesis import strategies as st

from unghost.common.http_safe import (
    BLOCKED_ADDRESS,
    BLOCKED_PORT,
    CHUNK_SIZE,
    INSECURE_REDIRECT,
    RESPONSE_TOO_LARGE,
    TOO_MANY_REDIRECTS,
    Limits,
    RawResponse,
    SafeTransport,
)

UA = "Unghost/test"
PUBLIC = ["8.8.8.8", "1.1.1.1", "151.101.1.69", "23.32.0.1", "2606:4700:4700::1111", "2001:4860:4860::8888"]
BLOCKED = [
    "10.0.0.1", "10.255.255.254", "172.16.0.1", "172.31.255.1", "192.168.1.1", "127.0.0.1", "127.8.9.10",
    "169.254.169.254", "100.64.0.1", "100.127.255.254", "0.0.0.0", "224.0.0.1", "239.255.255.250",
    "240.0.0.1", "255.255.255.255", "::1", "::", "fc00::1", "fd12:3456::1", "fe80::1", "ff02::1",
    "::ffff:10.0.0.1", "::ffff:127.0.0.1", "::ffff:169.254.169.254",
]
HOSTS = ["index.issuer-a.com", "files.example-health.org", "cdn.plan-b.net", "api.carrier-c.us"]
REDIRECT_CODES = [301, 302, 303, 307, 308]


class FakeBody:
    def __init__(self, size: int, chunk_pattern: list[int]) -> None:
        self.remaining = size
        self.pattern = chunk_pattern or [CHUNK_SIZE]
        self.calls = 0
        self.delivered = 0

    def read(self, amount: int) -> bytes:
        if self.remaining <= 0:
            return b""
        cap = self.pattern[self.calls % len(self.pattern)]
        self.calls += 1
        n = max(1, min(amount, cap, self.remaining))
        self.remaining -= n
        self.delivered += n
        return b"x" * n

    def close(self) -> None:
        pass


@dataclass
class Scripted:
    status: int
    headers: dict[str, str] = field(default_factory=dict)
    size: int = 0
    chunks: list[int] = field(default_factory=list)


@dataclass
class FakeNet:
    answers: dict[str, list[list[str]]]  # host -> successive DNS answers (last one repeats)
    responses: list[Scripted]  # one per connection, in order
    lookups: list[tuple[str, list[str]]] = field(default_factory=list)
    connections: list[dict] = field(default_factory=list)
    bodies: list[FakeBody] = field(default_factory=list)

    def resolve(self, host: str, port: int) -> list[str]:
        queue = self.answers.get(host, [[PUBLIC[0]]])
        answer = queue.pop(0) if len(queue) > 1 else queue[0]
        self.lookups.append((host, list(answer)))
        return list(answer)

    def request(self, **kwargs) -> RawResponse:
        self.connections.append(kwargs)
        scripted = self.responses[min(len(self.connections) - 1, len(self.responses) - 1)]
        body = FakeBody(scripted.size, scripted.chunks)
        self.bodies.append(body)
        return RawResponse(status=scripted.status, headers=dict(scripted.headers), body=body)


def transport(net: FakeNet, limits: Limits | None = None) -> SafeTransport:
    class Connector:
        def request(self, **kwargs):
            return net.request(**kwargs)

    clock = iter(range(0, 10**9))
    return SafeTransport(user_agent=UA, limits=limits, resolver=net.resolve, connector=Connector(),
                         monotonic=lambda: float(next(clock)) * 0.001)


def lowered(headers) -> dict[str, str]:
    return {k.lower(): v for k, v in headers.items()}


paths = st.text(string.ascii_lowercase + string.digits + "-_/.", max_size=20).map(lambda p: "/" + p.lstrip("/"))
queries = st.one_of(st.just(""), st.text("abcdefghij=&0123456789", min_size=1, max_size=12).map(lambda q: "?" + q))


@st.composite
def locations(draw, scheme: str = "https") -> str:
    host = draw(st.sampled_from(HOSTS))
    userinfo = draw(st.sampled_from(["", "user:secret@", "admin@"]))
    if draw(st.booleans()):
        return f"{scheme}://{userinfo}{host}{draw(paths)}{draw(queries)}"
    return draw(paths) + draw(queries)  # relative Location


# --- P1.24 -----------------------------------------------------------------------------


@given(
    start=st.builds(lambda h, p, q: f"https://{h}{p}{q}", st.sampled_from(HOSTS), paths, queries),
    hops=st.lists(st.tuples(st.sampled_from(REDIRECT_CODES), locations()), max_size=4),
    accept=st.sampled_from(["application/json", "application/zip"]),
    set_cookie=st.booleans(),
)
def test_p1_24_request_hygiene(start, hops, accept, set_cookie):
    """P1.24 | Validates: 01:6.2 | Every request is a GET with Accept and User-Agent, and never sends Cookie or Authorization."""
    responses = [
        Scripted(code, {"Location": loc, **({"Set-Cookie": "session=abc; Path=/"} if set_cookie else {})})
        for code, loc in hops
    ] + [Scripted(200, {"Content-Type": "application/json", "Set-Cookie": "t=1"}, size=10)]
    net = FakeNet(answers={h: [[PUBLIC[0]]] for h in HOSTS}, responses=responses)
    result = transport(net).fetch(start, accept=accept)

    assert result.error_class is None
    assert len(net.connections) == len(hops) + 1
    for request in net.connections:
        assert request["method"] == "GET"
        headers = lowered(request["headers"])
        assert headers["accept"] == accept
        assert headers["user-agent"] == UA
        assert "cookie" not in headers
        assert "authorization" not in headers
        default_port = 443 if request["scheme"] == "https" else 80
        expected_host = request["host"] if request["port"] == default_port else f"{request['host']}:{request['port']}"
        assert headers["host"] == expected_host


# --- P1.25 -----------------------------------------------------------------------------

address_sets = st.lists(st.sampled_from(PUBLIC + BLOCKED), min_size=1, max_size=4, unique=True)


@given(
    chain=st.lists(
        st.tuples(st.sampled_from(HOSTS), address_sets, address_sets, st.sampled_from([443, 443, 443, 80, 8443, 22, 6379])),
        min_size=1,
        max_size=4,
    )
)
def test_p1_25_never_connects_to_a_blocked_address_or_port(chain):
    """P1.25 | Validates: 01:6.6, 01:6.7 | No connection to a blocked address or port; connections go to the address that was checked."""
    urls = []
    answers: dict[str, list[list[str]]] = {}
    for host, first, second, port in chain:
        answers.setdefault(host, []).append(first)
        scheme = "http" if port == 80 else "https"
        default = 80 if scheme == "http" else 443
        urls.append(f"{scheme}://{host}{'' if port == default else f':{port}'}/index.json")
    # Each hop's lookup gets that hop's `first` answer. Any extra lookup (a second resolution
    # of the same name, as in DNS rebinding) gets the last hop's `second` answer instead.
    answers[chain[-1][0]].append(chain[-1][2])
    responses = [Scripted(302, {"Location": u}) for u in urls[1:]] + [Scripted(200, size=5)]
    net = FakeNet(answers=answers, responses=responses)
    result = transport(net).fetch(urls[0])

    # Replay the chain in the order a hop is checked: downgrade, then port, then addresses.
    expected_stop = None
    for i, (host, first, second, port) in enumerate(chain):
        if i > 0 and urls[i - 1].startswith("https://") and urls[i].startswith("http://"):
            expected_stop = (i, INSECURE_REDIRECT)
            break
        if port not in (80, 443):
            expected_stop = (i, BLOCKED_PORT)
            break
        if any(a in BLOCKED for a in first):
            expected_stop = (i, BLOCKED_ADDRESS)
            break

    for request in net.connections:
        assert request["ip"] not in BLOCKED
        assert request["port"] in (80, 443)
    # Every connection's address came from the lookup made for that hop.
    for request, (host, answer) in zip(net.connections, [lk for lk in net.lookups]):
        assert request["host"] == host
        assert request["ip"] in answer
    assert len(net.lookups) == len(net.connections) + (1 if expected_stop and expected_stop[1] == BLOCKED_ADDRESS else 0)

    if expected_stop is None:
        assert result.error_class is None and result.status == 200
        assert len(net.connections) == len(chain)
    else:
        index, error = expected_stop
        assert result.error_class == error
        assert len(net.connections) == index


# --- P1.26 -----------------------------------------------------------------------------


@given(n=st.integers(0, 9), codes=st.lists(st.sampled_from(REDIRECT_CODES), min_size=9, max_size=9))
def test_p1_26_redirect_limit(n, codes):
    """P1.26 | Validates: 01:6.4 | Up to 5 redirects are followed; a sixth stops with TOO_MANY_REDIRECTS after at most 6 requests."""
    urls = [f"https://{HOSTS[i % len(HOSTS)]}/hop{i}" for i in range(n + 1)]
    responses = [Scripted(codes[i], {"Location": urls[i + 1]}) for i in range(n)] + [Scripted(200, size=3)]
    net = FakeNet(answers={h: [[PUBLIC[1]]] for h in HOSTS}, responses=responses)
    result = transport(net).fetch(urls[0])
    if n <= 5:
        assert result.error_class is None
        assert result.status == 200
        assert len(net.connections) == n + 1
        assert [h.url for h in result.hops] == urls
    else:
        assert result.error_class == TOO_MANY_REDIRECTS
        assert len(net.connections) <= 6


@given(
    before=st.integers(0, 3),
    downgrade=locations(scheme="http").filter(lambda u: u.startswith("http://")),
)
def test_p1_26_never_follows_https_to_http(before, downgrade):
    """P1.26 | Validates: 01:6.5 | An https hop redirecting to http stops with INSECURE_REDIRECT; the http URL is never requested."""
    urls = [f"https://{HOSTS[i % len(HOSTS)]}/hop{i}" for i in range(before + 1)]
    responses = [Scripted(302, {"Location": urls[i + 1]}) for i in range(before)]
    responses.append(Scripted(301, {"Location": downgrade}))
    responses.append(Scripted(200, size=3))
    net = FakeNet(answers={h: [[PUBLIC[2]]] for h in HOSTS}, responses=responses)
    result = transport(net).fetch(urls[0])
    assert result.error_class == INSECURE_REDIRECT
    assert len(net.connections) == before + 1
    assert all(request["scheme"] == "https" for request in net.connections)


@given(hops=st.lists(st.tuples(st.sampled_from(REDIRECT_CODES), locations(scheme="http")), max_size=3))
def test_p1_26_plain_http_start_may_redirect_within_http(hops):
    """P1.26 | Validates: 01:6.4, 01:6.5 | Starting on http (INDEX_URL_NOT_HTTPS), http to http redirects are followed."""
    responses = [Scripted(code, {"Location": loc}) for code, loc in hops] + [Scripted(200, size=1)]
    net = FakeNet(answers={h: [[PUBLIC[3]]] for h in HOSTS}, responses=responses)
    result = transport(net).fetch(f"http://{HOSTS[0]}/cms-data-index.json")
    assert result.error_class is None
    assert len(net.connections) == len(hops) + 1


# --- P1.27 -----------------------------------------------------------------------------


@given(
    limit=st.integers(1, 20_000),
    ratio=st.floats(0, 3),
    chunks=st.lists(st.integers(1, 9_000), min_size=1, max_size=5),
)
def test_p1_27_body_cap(limit, ratio, chunks):
    """P1.27 | Validates: 01:6.8 | A body over the cap stops with RESPONSE_TOO_LARGE after at most cap plus one chunk."""
    size = int(limit * ratio)
    net = FakeNet(answers={HOSTS[0]: [[PUBLIC[0]]]}, responses=[Scripted(200, size=size, chunks=chunks)])
    result = transport(net, Limits(max_body_bytes=limit)).fetch(f"https://{HOSTS[0]}/index.json")
    delivered = net.bodies[0].delivered
    if size <= limit:
        assert result.error_class is None
        assert result.body is not None and len(result.body) == size
    else:
        assert result.error_class == RESPONSE_TOO_LARGE
        assert result.body is None
    assert delivered <= limit + CHUNK_SIZE
    assert result.bytes_read == delivered


def test_p1_27_default_cap_is_5_mb():
    """P1.27 | Validates: 01:6.8 | With the default limits a 6 MB body is cut off near 5 MB."""
    six_mb = 6 * 1024 * 1024
    net = FakeNet(answers={HOSTS[0]: [[PUBLIC[0]]]}, responses=[Scripted(200, size=six_mb)])
    result = transport(net).fetch(f"https://{HOSTS[0]}/index.json")
    assert result.error_class == RESPONSE_TOO_LARGE
    assert net.bodies[0].delivered <= 5 * 1024 * 1024 + CHUNK_SIZE
