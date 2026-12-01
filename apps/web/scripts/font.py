"""Check the pinned Source Sans 3 font for the Haunted Directory (spec 04 task 6.1, 04:17.4).

Run by hand, never by the build: `uv run python apps/web/scripts/font.py`. It writes nothing.

The pin lives in engine-lock.json under `font`: the upstream release tag, the shipped file name,
its SHA-256 and size, the SHA-256 of OFL.txt, and under `font.asset` the release asset's URL,
SHA-256, size and the font's member name inside it, and under `font.licence` the release tag's
licence file (the assets hold none). (The URLs are kept there and not here, because the
repository-url gate allows forge URLs under apps/web/ only in a "url" value of engine-lock.json.)

The script downloads each pinned file over HTTPS (TLS verification on, at most 5 redirects, every
hop's addresses checked against private, loopback, link-local, multicast and reserved ranges, a
size cap, no cookies or credentials, a User-Agent naming Unghost), or reads it from the cache
under apps/web/vendor/downloads/, checks its size and SHA-256 against the pin, and then:

1. checks that the font has a wght axis and that its figures are tabular at every weight from the
   axis minimum to its maximum in steps of 100: the ten digits 0 to 9 share one advance width at
   each instance. Source Sans 3 3.052R has no `tnum` GSUB feature; its default figures are tabular
   and `pnum` switches to proportional (design revision 7). It also prints whether `tnum` exists;
2. checks that the member's SHA-256 and size equal font.sha256 and font.bytes, and that the
   licence file's SHA-256 equals font.oflSha256;
3. prints the measured values.

Nothing is subset. The OFL's Reserved Font Name "Source" covers Modified Versions, and a subset
is one, so the shipped file is the upstream file unchanged (design revision 7).

The build (scripts/build.mjs) takes the font out of the same pinned asset and checks the same
hashes, so the build needs no fontTools. `--inspect` also prints the GSUB features and weight
axis of every font in the asset.
"""

from __future__ import annotations

import hashlib
import http.client
import io
import ipaddress
import json
import socket
import ssl
import sys
import zipfile
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ASSET_MAX_BYTES = 16 * 1024 * 1024
# The same identification build.mjs sends for its pinned downloads.
USER_AGENT = "Unghost/0.1.0 (font check for apps/web; pinned download verified by SHA-256)"
MAX_REDIRECTS = 5
DIGITS = "0123456789"

WEB = Path(__file__).resolve().parent.parent
DOWNLOADS = WEB / "vendor" / "downloads"


class Stop(Exception):
    """A check failed."""


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def check_hop(url: str) -> tuple[str, int, str]:
    parts = urlsplit(url)
    if parts.scheme != "https":
        raise Stop(f"refused {url}: only https is allowed")
    if parts.port not in (None, 443):
        raise Stop(f"refused {url}: only port 443 is allowed")
    if parts.username or parts.password:
        raise Stop(f"refused {url}: credentials in the URL")
    host = parts.hostname or ""
    for info in socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP):
        address = ipaddress.ip_address(info[4][0])
        if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped:
            address = address.ipv4_mapped
        if (address.is_private or address.is_loopback or address.is_link_local or address.is_multicast
                or address.is_reserved or address.is_unspecified or not address.is_global):
            raise Stop(f"refused {url}: {host} resolves to a blocked address")
    path = parts.path + (f"?{parts.query}" if parts.query else "")
    return host, 443, path or "/"


def download(url: str) -> bytes:
    context = ssl.create_default_context()  # verifies certificates and host names
    current = url
    for _hop in range(MAX_REDIRECTS + 1):
        host, port, path = check_hop(current)
        conn = http.client.HTTPSConnection(host, port, timeout=60, context=context)
        try:
            conn.request("GET", path, headers={"User-Agent": USER_AGENT, "Accept": "application/octet-stream"})
            res = conn.getresponse()
            if 300 <= res.status < 400 and res.getheader("Location"):
                current = urljoin(current, res.getheader("Location"))
                continue
            if res.status != 200:
                raise Stop(f"{url} answered HTTP {res.status} at {host}")
            declared = res.getheader("Content-Length")
            if declared and int(declared) > ASSET_MAX_BYTES:
                raise Stop(f"{url} declares {declared} bytes, over the cap of {ASSET_MAX_BYTES}")
            data = res.read(ASSET_MAX_BYTES + 1)
            if len(data) > ASSET_MAX_BYTES:
                raise Stop(f"{url} sent more than the cap of {ASSET_MAX_BYTES} bytes")
            return data
        finally:
            conn.close()
    raise Stop(f"more than {MAX_REDIRECTS} redirects from {url}")


def read_pin() -> dict:
    lock = json.loads((WEB / "engine-lock.json").read_text(encoding="utf-8"))
    font = lock.get("font") or {}
    for key in ("release", "file", "sha256", "bytes", "oflSha256"):
        if not font.get(key):
            raise Stop(f"engine-lock.json needs font.{key}")
    if not (font.get("asset") or {}).get("url") or not (font.get("licence") or {}).get("url"):
        raise Stop("engine-lock.json needs font.asset.url and font.licence.url")
    return font


def pinned_download(release: str, pin: dict, what: str) -> bytes:
    """The pinned file from the cache, or downloaded, checked against its size and SHA-256."""
    url = pin["url"]
    cached = DOWNLOADS / f"source-sans-{release}-{urlsplit(url).path.rsplit('/', 1)[-1]}"
    pinned = pin.get("sha256") or ""
    if not pinned:
        raise Stop(f"{what}.sha256 is not pinned")
    if cached.exists():
        data = cached.read_bytes()
        if sha256(data) == pinned and len(data) == pin.get("bytes"):
            return data
    data = download(url)
    measured = sha256(data)
    if measured != pinned or len(data) != pin.get("bytes"):
        raise Stop(f"{url}: {len(data)} bytes with SHA-256 {measured}; pinned {pin.get('bytes')} bytes, {pinned}")
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    cached.write_bytes(data)
    return data


def gsub_features(font: TTFont) -> set[str]:
    if "GSUB" not in font:
        return set()
    table = font["GSUB"].table
    return {r.FeatureTag for r in table.FeatureList.FeatureRecord} if table.FeatureList else set()


def weight_axis(font: TTFont) -> tuple[float, float] | None:
    if "fvar" not in font:
        return None
    for axis in font["fvar"].axes:
        if axis.axisTag == "wght":
            return axis.minValue, axis.maxValue
    return None


def digit_widths(data: bytes, weight: float) -> set[int]:
    """The distinct default advance widths of 0 to 9 at one weight instance."""
    instance = instancer.instantiateVariableFont(TTFont(io.BytesIO(data)), {"wght": weight})
    cmap, hmtx = instance.getBestCmap(), instance["hmtx"]
    return {hmtx[cmap[ord(d)]][0] for d in DIGITS}


def main() -> int:
    font = read_pin()
    asset = zipfile.ZipFile(io.BytesIO(pinned_download(font["release"], font["asset"], "font.asset")))
    licence = pinned_download(font["release"], font["licence"], "font.licence")
    member = font["asset"].get("fontMember")
    if not member:
        raise Stop("engine-lock.json needs font.asset.fontMember")
    original = asset.read(member)

    if "--inspect" in sys.argv[1:]:
        for name in sorted(n for n in asset.namelist() if n.endswith(".woff2") and not n.startswith("__MACOSX/")):
            f = TTFont(io.BytesIO(asset.read(name)))
            print(f"{name}: {len(asset.read(name))} bytes, wght {weight_axis(f)}, GSUB {sorted(gsub_features(f))}")

    parsed = TTFont(io.BytesIO(original))
    axis = weight_axis(parsed)
    if axis is None:
        raise Stop(f"{member} has no wght axis")
    weights = sorted({axis[0], *range(int(axis[0]) // 100 * 100 + 100, int(axis[1]), 100), axis[1]})
    widths = {w: sorted(digit_widths(original, w)) for w in weights}
    uneven = {w: v for w, v in widths.items() if len(v) != 1}
    if uneven:
        raise Stop(f"{member}: the figures are not tabular at weights {sorted(uneven)}: {uneven}")
    if sha256(original) != font["sha256"] or len(original) != font["bytes"]:
        raise Stop(f"{member}: {len(original)} bytes with SHA-256 {sha256(original)}; "
                   f"engine-lock.json font pins {font['bytes']} bytes, {font['sha256']}")
    if sha256(licence) != font["oflSha256"]:
        raise Stop(f"the licence file has SHA-256 {sha256(licence)}; engine-lock.json font.oflSha256 is {font['oflSha256']}")
    print(json.dumps({
        "release": font["release"],
        "file": font["file"],
        "sha256": sha256(original),
        "bytes": len(original),
        "oflSha256": sha256(licence),
        "weightAxis": list(axis),
        "digitAdvanceByWeight": {str(int(w)): v[0] for w, v in widths.items()},
        "tnumFeature": "tnum" in gsub_features(parsed),
        "pnumFeature": "pnum" in gsub_features(parsed),
    }, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Stop as stop:
        print(stop, file=sys.stderr)
        sys.exit(1)
