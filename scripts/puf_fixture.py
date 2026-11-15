"""Fixture_Script: download the real MR-PUF, check its hash, write a redacted fixture (Requirement 15).

    uv run python scripts/puf_fixture.py --plan-year 2026

The real archive holds personal work email addresses of issuer staff. It is kept only in
the gitignored fixtures/puf/raw/. The committed fixture replaces each Tech POC Email cell
with its lower-cased domain and changes nothing else.

Nothing is written unless every step succeeds: the download is HTTP 200, its SHA-256
equals the sidecar's source_sha256, the archive holds exactly one workbook, and the
redacted workbook contains no "@" anywhere.
"""

from __future__ import annotations

import argparse
import io
import json
import re
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from openpyxl import load_workbook

from unghost import __version__
from unghost.common.hashing import sha256_hex
from unghost.common.http_safe import Limits, SafeTransport
from unghost.puf.config import HEADERS, SOURCES, USER_AGENT
from unghost.puf.normalize import tech_poc_domain

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE_LIMITS = Limits(max_body_bytes=10 * 1024 * 1024)
MAX_EXPANDED_BYTES = 50 * 1024 * 1024
FIXED_ZIP_TIME = (1980, 1, 1, 0, 0, 0)
REDACTION_RULE = (
    "Tech POC Email text cells replaced by their lower-cased domain, or by the placeholder 'redacted' when they have "
    "no domain; empty and whitespace-only cells left as published; the creator and lastModifiedBy document properties "
    "cleared; no other cell, type, row or sheet name changed"
)
# Written in place of a Tech POC Email cell that has no readable domain. It has no dot, so it has no domain either.
NO_DOMAIN_PLACEHOLDER = "redacted"
EMAIL_HEADERS = {name.strip().casefold() for name in HEADERS["tech_poc_email"]}
MODIFIED = re.compile(rb"(<dcterms:modified\b[^>]*>)([^<]*)(</dcterms:modified>)")


class ChecksumMismatch(Exception):
    """The download's SHA-256 differs from the sidecar's source_sha256 (01:15.2)."""


class RedactionRefused(Exception):
    """The workbook cannot be redacted safely; no fixture was written."""


class DownloadFailed(Exception):
    """The download did not end in HTTP 200 with a body; nothing was written."""


def _empty(value: object) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def _email_column(ws) -> tuple[int, int]:
    """(header row, email column), 1-based, using the parser's header rule (01:2.3, 01:2.9)."""
    for row in ws.iter_rows():
        if all(_empty(cell.value) for cell in row):
            continue
        for cell in row:
            if isinstance(cell.value, str) and cell.value.strip().casefold() in EMAIL_HEADERS:
                return cell.row, cell.column
        raise RedactionRefused("The header row has no Tech POC Email column, so there is nothing safe to redact.")
    raise RedactionRefused("The first worksheet is empty.")


def _restore_stable_parts(redacted: bytes, original: bytes) -> bytes:
    """Fixed zip timestamps and the original modified time, so the same input gives the same bytes."""
    original_modified = None
    with zipfile.ZipFile(io.BytesIO(original)) as source:
        if "docProps/core.xml" in source.namelist():
            match = MODIFIED.search(source.read("docProps/core.xml"))
            original_modified = match.group(2) if match else None
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(redacted)) as source, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as target:
        for info in source.infolist():
            data = source.read(info)
            if info.filename == "docProps/core.xml":
                if original_modified is None:
                    data = re.sub(rb"<dcterms:modified\b[^>]*>[^<]*</dcterms:modified>", b"", data)
                else:
                    data = MODIFIED.sub(lambda m: m.group(1) + original_modified + m.group(3), data)
            entry = zipfile.ZipInfo(info.filename, date_time=FIXED_ZIP_TIME)
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o600 << 16
            target.writestr(entry, data)
    return out.getvalue()


def _assert_no_at_sign(xlsx: bytes) -> None:
    with zipfile.ZipFile(io.BytesIO(xlsx)) as archive:
        for name in archive.namelist():
            if b"@" in archive.read(name):
                raise RedactionRefused(
                    f"'@' remains in {name} after redaction. An address outside the Tech POC Email column "
                    "would be published, so nothing was written."
                )


def redact(xlsx: bytes) -> tuple[bytes, dict[str, int]]:
    """Redact a workbook and count what changed."""
    wb = load_workbook(io.BytesIO(xlsx), data_only=False)
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                if cell.data_type == "f":
                    raise RedactionRefused(
                        f"{ws.title}!{cell.coordinate} holds a formula. Saving would drop its cached result, "
                        "which would change the data, so the workbook was not redacted."
                    )
    ws = wb.worksheets[0]
    header_row, column = _email_column(ws)
    stats = {"email_cells": 0, "domains_kept": 0, "cleared": 0, "hyperlinks_removed": 0}
    for (cell,) in ws.iter_rows(min_row=header_row + 1, min_col=column, max_col=column):
        if cell.hyperlink is not None:
            cell.hyperlink = None
            stats["hyperlinks_removed"] += 1
        if cell.data_type != "s" or not isinstance(cell.value, str):
            # Numbers, booleans, dates and Excel errors hold no address; leave them as published.
            # Error cells such as "#N/A" arrive as str with data_type "e", so the type check matters.
            continue
        if cell.value.strip() == "":
            continue  # whitespace holds no address, and the parser reads it as empty either way
        stats["email_cells"] += 1
        domain = tech_poc_domain(cell.value)
        if domain is None:
            # Not None: if this was the row's only value, an empty cell would turn the row blank and the
            # parser would drop it, while the original keeps it as an invalid row (P1.58 part two).
            cell.value = NO_DOMAIN_PLACEHOLDER
            stats["cleared"] += 1
        else:
            cell.value = domain
            cell.data_type = "s"  # a domain such as "=x.org" must stay text, never become a formula
            stats["domains_kept"] += 1
    # Document properties are not cells, but the real files name a CMS staff member in
    # lastModifiedBy. Clear both personal-name properties so no name is republished.
    wb.properties.creator = None
    wb.properties.lastModifiedBy = None
    buffer = io.BytesIO()
    wb.save(buffer)
    redacted = _restore_stable_parts(buffer.getvalue(), xlsx)
    _assert_no_at_sign(redacted)
    return redacted, stats


def redact_workbook(xlsx: bytes) -> bytes:
    """Replace each Tech POC Email cell with its domain; change nothing else (01:15.3)."""
    return redact(xlsx)[0]


def _single_workbook(archive: bytes) -> tuple[zipfile.ZipInfo, bytes]:
    with zipfile.ZipFile(io.BytesIO(archive)) as source:
        entries = [i for i in source.infolist() if i.filename.lower().endswith(".xlsx")]
        if len(entries) != 1:
            names = ", ".join(i.filename for i in source.infolist()) or "none"
            raise RedactionRefused(f"Expected exactly one .xlsx entry; found: {names}.")
        entry = entries[0]
        with source.open(entry) as handle:
            data = handle.read(MAX_EXPANDED_BYTES + 1)
        if len(data) > MAX_EXPANDED_BYTES:
            raise RedactionRefused("The workbook expands beyond 50 MB.")
        return entry, data


def _zip_one(entry: zipfile.ZipInfo, data: bytes) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as target:
        info = zipfile.ZipInfo(entry.filename, date_time=entry.date_time)
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o600 << 16
        target.writestr(info, data)
    return out.getvalue()


def paths(plan_year: str, fixtures_root: Path) -> dict[str, Path]:
    year_dir = fixtures_root / "puf" / plan_year
    stem = f"machine-readable-url-puf-{plan_year}-redacted"
    return {
        "raw": fixtures_root / "puf" / "raw" / plan_year / "machine-readable-url-puf.zip",
        "fixture": year_dir / f"{stem}.zip",
        "sidecar": year_dir / f"{stem}.zip.source.json",
    }


def seed_sidecar(plan_year: str, sidecar: Path) -> None:
    """Create the sidecar from the verified source in config, if it does not exist yet."""
    if sidecar.exists():
        return
    source = SOURCES[plan_year]
    sidecar.parent.mkdir(parents=True, exist_ok=True)
    sidecar.write_text(json.dumps({
        "plan_year": plan_year,
        "source_url": source.url,
        "source_sha256": source.verified_sha256,
        "source_bytes": source.verified_bytes,
        "posted": source.posted,
    }, indent=2) + "\n", encoding="utf-8")


def run(plan_year: str, *, transport, fixtures_root, now: datetime) -> dict:
    """Download, check, redact and write the fixture and its sidecar for one plan year."""
    where = paths(plan_year, Path(fixtures_root))
    sidecar_path = where["sidecar"]
    meta = json.loads(sidecar_path.read_text(encoding="utf-8"))
    url, expected = meta["source_url"], meta["source_sha256"]

    result = transport.fetch(url, accept="application/zip", limits=ARCHIVE_LIMITS)
    if result.error_class or result.status != 200 or result.body is None:
        raise DownloadFailed(
            f"Could not download {url}: status {result.status}, error {result.error_class or 'none'}. Nothing was written."
        )
    body = result.body
    actual = sha256_hex(body)
    if actual != expected:
        raise ChecksumMismatch(
            f"The download from {url} has SHA-256 {actual}, but the sidecar expects {expected}. "
            "Nothing was written. If CMS republished the file, verify it and update "
            "docs/sources/mr-puf-verified.md, the config and the sidecar together."
        )

    entry, xlsx = _single_workbook(body)
    redacted_xlsx, stats = redact(xlsx)
    fixture_bytes = _zip_one(entry, redacted_xlsx)

    where["raw"].parent.mkdir(parents=True, exist_ok=True)
    where["raw"].write_bytes(body)
    where["fixture"].parent.mkdir(parents=True, exist_ok=True)
    where["fixture"].write_bytes(fixture_bytes)
    meta.update({
        "source_bytes": len(body),
        "redacted_sha256": sha256_hex(fixture_bytes),
        "redacted_bytes": len(fixture_bytes),
        "redaction_rule": REDACTION_RULE,
        "created_at": now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "script_version": __version__,
    })
    sidecar_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8", newline="\n")  # LF on Windows too
    return {"plan_year": plan_year, "raw": where["raw"], "fixture": where["fixture"], "sidecar": sidecar_path,
            "source_sha256": actual, "redacted_sha256": meta["redacted_sha256"], **stats}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Write redacted MR-PUF fixtures from the real CMS files.")
    parser.add_argument("--plan-year", required=True, choices=sorted(SOURCES), action="append")
    args = parser.parse_args(argv)
    fixtures_root = ROOT / "fixtures"
    transport = SafeTransport(user_agent=USER_AGENT)
    status = 0
    for plan_year in args.plan_year:
        seed_sidecar(plan_year, paths(plan_year, fixtures_root)["sidecar"])
        try:
            out = run(plan_year, transport=transport, fixtures_root=fixtures_root, now=datetime.now(timezone.utc))
        except (DownloadFailed, ChecksumMismatch, RedactionRefused) as exc:
            print(f"{plan_year}: {exc}", file=sys.stderr)
            status = 1
            continue
        print(
            f"{plan_year}: SHA-256 matches the verified file. Redacted {out['email_cells']} email cells "
            f"({out['domains_kept']} kept as a domain, {out['cleared']} without a domain replaced by '{NO_DOMAIN_PLACEHOLDER}', {out['hyperlinks_removed']} links removed). "
            f"Wrote {out['fixture'].relative_to(ROOT).as_posix()} ({out['redacted_sha256'][:12]})."
        )
    return status


if __name__ == "__main__":
    sys.exit(main())
