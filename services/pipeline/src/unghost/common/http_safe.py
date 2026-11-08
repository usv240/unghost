"""SafeTransport: the only HTTP client in the pipeline (spec 01 design, Security).

It resolves each hop's host itself, refuses blocked addresses and ports, connects to the
address it checked (with SNI and certificate checks for the host name), follows redirects
by hand, refuses https-to-http downgrades and caps the body. Network problems never raise
out of `fetch`; they are recorded as an `error_class` on the last hop so classification
(task 10) can turn them into outcomes.

Requirements: 01:6.2 to 01:6.9.
"""

from __future__ import annotations

import ipaddress
import socket
import ssl
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Protocol
from urllib.parse import SplitResult, urljoin, urlsplit, urlunsplit

import urllib3
from urllib3 import exceptions as u3

# error_class values recorded on a hop. Classification maps them to outcomes in task 10.
BLOCKED_PORT = "BlockedPort"
BLOCKED_ADDRESS = "BlockedAddress"
BLOCKED_SCHEME = "BlockedScheme"
INVALID_URL = "InvalidUrl"
DNS_NAME_NOT_FOUND = "DnsNameNotFound"
DNS_TEMPORARY_FAILURE = "DnsTemporaryFailure"
CONNECTION_FAILURE = "ConnectionFailure"
CONTENT_DECODE_FAILURE = "ContentDecodeFailure"
CONNECT_TIMEOUT = "ConnectTimeout"
READ_TIMEOUT = "ReadTimeout"
TOTAL_TIMEOUT = "TotalTimeout"
INSECURE_REDIRECT = "InsecureRedirect"
TOO_MANY_REDIRECTS = "TooManyRedirects"
RESPONSE_TOO_LARGE = "ResponseTooLarge"
TLS_PREFIX = "Tls"  # TLS failures are "Tls<Reason>", e.g. "TlsCertificateExpired"
TLS_CERTIFICATE_EXPIRED = "TlsCertificateExpired"
TLS_HOSTNAME_MISMATCH = "TlsHostnameMismatch"
TLS_UNTRUSTED_CERTIFICATE = "TlsUntrustedCertificate"
TLS_HANDSHAKE_FAILURE = "TlsHandshakeFailure"

REDIRECT_STATUSES = frozenset({301, 302, 303, 307, 308})
ALLOWED_PORTS = frozenset({80, 443})
DEFAULT_PORTS = {"http": 80, "https": 443}
CHUNK_SIZE = 64 * 1024
CGNAT = ipaddress.ip_network("100.64.0.0/10")
NAT64 = ipaddress.ip_network("64:ff9b::/96")


@dataclass(frozen=True)
class Limits:
    connect_timeout: float = 10.0
    read_timeout: float = 30.0
    total_timeout: float = 60.0
    max_redirects: int = 5
    max_body_bytes: int = 5 * 1024 * 1024


@dataclass(frozen=True)
class Hop:
    url: str
    resolved_ip: str | None = None
    status: int | None = None
    location: str | None = None
    error_class: str | None = None


@dataclass(frozen=True)
class FetchResult:
    hops: tuple[Hop, ...]
    body: bytes | None
    headers: Mapping[str, str] = field(default_factory=dict)  # final response, lower-case names
    bytes_read: int = 0

    @property
    def error_class(self) -> str | None:
        return self.hops[-1].error_class if self.hops else None

    @property
    def status(self) -> int | None:
        return self.hops[-1].status if self.hops else None

    @property
    def final_url(self) -> str | None:
        return self.hops[-1].url if self.hops else None


class TransportError(Exception):
    """Raised by a resolver, connector or body; carries the error_class to record."""

    def __init__(self, error_class: str, detail: str = "") -> None:
        super().__init__(f"{error_class}: {detail}" if detail else error_class)
        self.error_class = error_class


class Body(Protocol):
    def read(self, amount: int) -> bytes: ...
    def close(self) -> None: ...


@dataclass
class RawResponse:
    status: int
    headers: Mapping[str, str]
    body: Body


class Connector(Protocol):
    def request(
        self,
        *,
        method: str,
        scheme: str,
        host: str,
        port: int,
        ip: str,
        target: str,
        headers: Mapping[str, str],
        connect_timeout: float,
        read_timeout: float,
    ) -> RawResponse: ...


Resolver = Callable[[str, int], list[str]]


def _embedded_ipv4(ip: ipaddress.IPv6Address) -> ipaddress.IPv4Address | None:
    if ip.ipv4_mapped is not None:
        return ip.ipv4_mapped
    if ip.sixtofour is not None:
        return ip.sixtofour
    if ip.teredo is not None:
        return ip.teredo[1]
    if ip in NAT64:
        return ipaddress.IPv4Address(int(ip) & 0xFFFFFFFF)
    return None


def is_blocked_ip(address: str) -> bool:
    """True for private, loopback, link-local, multicast, unspecified, reserved and CGNAT addresses.

    IPv6 addresses that embed an IPv4 address (mapped, 6to4, Teredo, NAT64) are checked
    as that IPv4 address too. Anything that does not parse is blocked.
    """
    try:
        ip = ipaddress.ip_address(address.split("%", 1)[0])
    except ValueError:
        return True
    candidates: list[ipaddress.IPv4Address | ipaddress.IPv6Address] = [ip]
    if isinstance(ip, ipaddress.IPv6Address):
        embedded = _embedded_ipv4(ip)
        if embedded is not None:
            candidates.append(embedded)
    for candidate in candidates:
        if (
            candidate.is_private
            or candidate.is_loopback
            or candidate.is_link_local
            or candidate.is_multicast
            or candidate.is_unspecified
            or candidate.is_reserved
            or (isinstance(candidate, ipaddress.IPv4Address) and candidate in CGNAT)
        ):
            return True
    return False


def system_resolver(host: str, port: int) -> list[str]:
    """All addresses for `host`, in resolver order, without duplicates."""
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        not_found = {getattr(socket, name) for name in ("EAI_NONAME", "EAI_NODATA") if hasattr(socket, name)}
        if exc.errno in not_found:
            raise TransportError(DNS_NAME_NOT_FOUND, host) from exc
        raise TransportError(DNS_TEMPORARY_FAILURE, host) from exc
    except UnicodeError as exc:
        raise TransportError(INVALID_URL, host) from exc
    seen: list[str] = []
    for info in infos:
        address = str(info[4][0]).split("%", 1)[0]
        if address not in seen:
            seen.append(address)
    if not seen:
        raise TransportError(DNS_NAME_NOT_FOUND, host)
    return seen


def _tls_error_class(exc: BaseException) -> str:
    chain: list[BaseException] = []
    current: BaseException | None = exc
    while current is not None and current not in chain:
        chain.append(current)
        current = current.__cause__ or current.__context__ or getattr(current, "reason", None)
    for item in chain:
        message = str(getattr(item, "verify_message", None) or item).lower()
        if isinstance(item, ssl.SSLCertVerificationError):
            if "expired" in message:
                return TLS_CERTIFICATE_EXPIRED
            if "hostname" in message or "ip address mismatch" in message:
                return TLS_HOSTNAME_MISMATCH
            return TLS_UNTRUSTED_CERTIFICATE
        if "hostname" in message and "match" in message:
            return TLS_HOSTNAME_MISMATCH
    return TLS_HANDSHAKE_FAILURE


def _map_urllib3_error(exc: BaseException) -> TransportError:
    if isinstance(exc, u3.MaxRetryError) and exc.reason is not None:
        exc = exc.reason
    if isinstance(exc, u3.ConnectTimeoutError):
        return TransportError(CONNECT_TIMEOUT)
    if isinstance(exc, (u3.ReadTimeoutError, TimeoutError, socket.timeout)):
        return TransportError(READ_TIMEOUT)
    if isinstance(exc, (u3.SSLError, ssl.SSLError)):
        return TransportError(_tls_error_class(exc))
    if isinstance(exc, u3.DecodeError):
        return TransportError(CONTENT_DECODE_FAILURE)
    return TransportError(CONNECTION_FAILURE, exc.__class__.__name__)


class _Urllib3Body:
    def __init__(self, response: urllib3.BaseHTTPResponse, pool: urllib3.HTTPConnectionPool) -> None:
        self.response = response
        self.pool = pool

    def read(self, amount: int) -> bytes:
        try:
            return self.response.read(amount, decode_content=True)
        except Exception as exc:  # noqa: BLE001 - every failure becomes an error_class
            raise _map_urllib3_error(exc) from exc

    def close(self) -> None:
        try:
            self.response.release_conn()
            self.response.close()
        finally:
            self.pool.close()


class Urllib3Connector:
    """Connects to the checked IP while sending SNI and verifying the certificate for `host`."""

    def request(
        self,
        *,
        method: str,
        scheme: str,
        host: str,
        port: int,
        ip: str,
        target: str,
        headers: Mapping[str, str],
        connect_timeout: float,
        read_timeout: float,
    ) -> RawResponse:
        timeout = urllib3.Timeout(connect=max(connect_timeout, 0.001), read=max(read_timeout, 0.001))
        if scheme == "https":
            context = ssl.create_default_context()
            context.check_hostname = True
            context.verify_mode = ssl.CERT_REQUIRED
            pool: urllib3.HTTPConnectionPool = urllib3.HTTPSConnectionPool(
                ip, port, timeout=timeout, retries=False, maxsize=1, block=False,
                ssl_context=context, server_hostname=host, assert_hostname=host,
            )
        else:
            pool = urllib3.HTTPConnectionPool(ip, port, timeout=timeout, retries=False, maxsize=1, block=False)
        try:
            response = pool.urlopen(
                method, target, headers=dict(headers), redirect=False, retries=False,
                preload_content=False, assert_same_host=False, decode_content=True,
            )
        except Exception as exc:  # noqa: BLE001 - every failure becomes an error_class
            pool.close()
            raise _map_urllib3_error(exc) from exc
        return RawResponse(status=response.status, headers=dict(response.headers), body=_Urllib3Body(response, pool))


def _without_userinfo(parts: SplitResult) -> str:
    """The URL with any user name and password removed; they are never sent or stored."""
    host = parts.hostname or ""
    if ":" in host:
        host = f"[{host}]"
    try:
        port = parts.port
    except ValueError:
        port = None
    netloc = host if port is None else f"{host}:{port}"
    return urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment))


class SafeTransport:
    def __init__(
        self,
        *,
        user_agent: str,
        limits: Limits | None = None,
        resolver: Resolver | None = None,
        connector: Connector | None = None,
        monotonic: Callable[[], float] | None = None,
    ) -> None:
        self.user_agent = user_agent
        self.limits = limits or Limits()
        self.resolver = resolver or system_resolver
        self.connector = connector or Urllib3Connector()
        self.monotonic = monotonic or time.monotonic

    def fetch(self, url: str, *, accept: str = "application/json", limits: Limits | None = None) -> FetchResult:
        limits = limits or self.limits
        deadline = self.monotonic() + limits.total_timeout
        hops: list[Hop] = []
        current = url.strip()
        previous_scheme: str | None = None
        redirects = 0

        def stop(error_class: str, *, ip: str | None = None, status: int | None = None, read: int = 0) -> FetchResult:
            hops.append(Hop(url=shown, resolved_ip=ip, status=status, error_class=error_class))
            return FetchResult(hops=tuple(hops), body=None, headers={}, bytes_read=read)

        while True:
            try:
                parts = urlsplit(current)
                scheme = parts.scheme.lower()
                host = (parts.hostname or "").rstrip(".")
                port = parts.port
            except ValueError:
                shown = current
                return stop(INVALID_URL)
            shown = _without_userinfo(parts)

            if previous_scheme == "https" and scheme == "http":
                return stop(INSECURE_REDIRECT)
            if scheme not in DEFAULT_PORTS:
                return stop(BLOCKED_SCHEME)
            if not host:
                return stop(INVALID_URL)
            port = port or DEFAULT_PORTS[scheme]
            if port not in ALLOWED_PORTS:
                return stop(BLOCKED_PORT)
            if self.monotonic() >= deadline:
                return stop(TOTAL_TIMEOUT)

            try:
                addresses = list(self.resolver(host, port))
            except TransportError as exc:
                return stop(exc.error_class)
            if not addresses:
                return stop(DNS_NAME_NOT_FOUND)
            if any(is_blocked_ip(address) for address in addresses):
                return stop(BLOCKED_ADDRESS)
            ip = addresses[0]

            bracketed = f"[{host}]" if ":" in host else host
            request_headers = {
                "Host": bracketed if port == DEFAULT_PORTS[scheme] else f"{bracketed}:{port}",
                "User-Agent": self.user_agent,
                "Accept": accept,
                "Accept-Encoding": "gzip, deflate",
                "Connection": "close",
            }
            target = (parts.path or "/") + (f"?{parts.query}" if parts.query else "")
            remaining = deadline - self.monotonic()
            try:
                response = self.connector.request(
                    method="GET", scheme=scheme, host=host, port=port, ip=ip, target=target,
                    headers=request_headers,
                    connect_timeout=min(limits.connect_timeout, remaining),
                    read_timeout=min(limits.read_timeout, remaining),
                )
            except TransportError as exc:
                return stop(exc.error_class, ip=ip)

            headers = {str(k).lower(): str(v) for k, v in response.headers.items()}
            if response.status in REDIRECT_STATUSES and headers.get("location", "").strip():
                response.body.close()
                location = urljoin(current, headers["location"].strip())
                try:
                    shown_location = _without_userinfo(urlsplit(location))
                except ValueError:
                    shown_location = location
                if redirects >= limits.max_redirects:
                    hops.append(Hop(url=shown, resolved_ip=ip, status=response.status, location=shown_location,
                                    error_class=TOO_MANY_REDIRECTS))
                    return FetchResult(hops=tuple(hops), body=None, headers=headers, bytes_read=0)
                hops.append(Hop(url=shown, resolved_ip=ip, status=response.status, location=shown_location))
                redirects += 1
                previous_scheme = scheme
                current = location
                continue

            chunks: list[bytes] = []
            total = 0
            try:
                while True:
                    if self.monotonic() >= deadline:
                        return stop(TOTAL_TIMEOUT, ip=ip, status=response.status, read=total)
                    chunk = response.body.read(CHUNK_SIZE)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > limits.max_body_bytes:
                        return stop(RESPONSE_TOO_LARGE, ip=ip, status=response.status, read=total)
                    chunks.append(chunk)
            except TransportError as exc:
                return stop(exc.error_class, ip=ip, status=response.status, read=total)
            finally:
                response.body.close()

            hops.append(Hop(url=shown, resolved_ip=ip, status=response.status))
            return FetchResult(hops=tuple(hops), body=b"".join(chunks), headers=headers, bytes_read=total)
