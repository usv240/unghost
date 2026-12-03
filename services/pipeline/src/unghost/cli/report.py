"""The plain-text report of `unghost check --report` (spec 04 task 16.11, 04:24.5 to 04:24.7).

A port of `buildReport` in apps/web/src/report/builder.ts, so that the command line prints, for a GHOST or LIKELY_GHOST
result, the same text the page builds, byte for byte; for any other label it prints the page's no-report line. A replay
result (`replay.recorded` true) starts with the sample marker, as every report on the page does; a live result does not.

Every word comes from content/haunted-directory/ (report.json, labels.json, signals.json, sources.json, dates.json and
page.json), read from the repository root, which the README runs every command from (04:24.6). This module holds no
copy, adds no legal claim (04:10.4 to 04:10.6) and touches no network or evidence chain.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from unghost.common.hashing import canonical

CONTENT = "content/haunted-directory"
FILES = ("report.json", "labels.json", "signals.json", "sources.json", "dates.json", "page.json")
_ISO_DATE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:$|T)")
_BUILT_KEY = re.compile(r"^sources/nppes/deactivation/version=([0-9a-f]{64})/index\.json$")
_PLACEHOLDER = re.compile(r"\{([a-zA-Z]+)\}")


class ReportWordsMissing(Exception):
    """A content file the report needs is not there, or cannot be read; the message names it."""


def load_words(root: Path) -> dict:
    """The words of the report, from content/haunted-directory/ under `root`. Raises ReportWordsMissing naming the file."""
    words = {}
    for name in FILES:
        rel = f"{CONTENT}/{name}"
        try:
            words[name.removesuffix(".json")] = json.loads((root / rel).read_text(encoding="utf-8"))
        except FileNotFoundError:
            raise ReportWordsMissing(f"--report needs {rel}, which is not in {root}. Run the command from the repository root.") from None
        except (OSError, ValueError) as exc:
            raise ReportWordsMissing(f"--report cannot read {rel}: {exc}") from None
    return words


def _fill(template: str, values: dict[str, str]) -> str:
    return _PLACEHOLDER.sub(lambda m: values.get(m.group(1), m.group(0)), template)


def _shown(value: object) -> str | None:
    """As the page's `shown`: a string as written, null as nothing, any other value as JSON text (JSON.stringify)."""
    if value is None:
        return None
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def _ui_date(iso: str, months: list[str]) -> str:
    """The UI date form (formatUiDate), or the value as given when it is not an ISO 8601 date (uiDate)."""
    m = _ISO_DATE.match(iso)
    if m is None:
        return iso
    month, day = int(m.group(2)), int(m.group(3))
    if not (1 <= month <= 12 and 1 <= day <= 31):
        return iso
    return f"{months[month - 1]} {day}, {m.group(1)}"


LISTING_FIELDS = ("name", "specialty", "address", "phone", "state", "npi", "last_updated_on", "accepting")
"""The eight listing fields of spec 02 in their order (unghost.check.listing.FIELDS), the card's order (04:4.1)."""


def _raw_text(value: object) -> str | None:
    """The raw value of one listing field, as text (04:10.14): a field object's `raw`, or a plain value as given; None
    when the field is absent, its raw value is null, or spec 02 found no text in it (reason MISSING)."""
    if isinstance(value, dict) and "raw" in value and "reason" in value:
        if value["reason"] == "MISSING":
            return None
        value = value["raw"]
    return _shown(value)


def _listing_lines(listing: dict, words: dict) -> list[str]:
    """One line per listing field in the card's order, a missing one in its not-listed words; derived keys left out."""
    page = words["page"]
    months = words["dates"]["months"]
    listed = page["listing"]
    lines = []
    for field in LISTING_FIELDS:
        v = _raw_text(listing.get(field))
        if field == "npi":
            lines.append(page["card"]["noNpi"] if v is None else _fill(listed["npi"], {"npi": v}))
        elif field == "last_updated_on":
            lines.append(_fill(listed["lastUpdated"], {"date": listed["notListed"] if v is None else _ui_date(v, months)}))
        elif field == "accepting":
            lines.append(_fill(listed["accepting"], {"accepting": listed["notListed"] if v is None else v}))
        else:
            lines.append(listed["missing"][field] if v is None else v)
    return lines


def _built_source(ref: dict, result: dict) -> tuple[str, str] | None:
    """The file a cited Deactivation File index was built from (classifyRef, case 3): its version= segment equals the
    SHA-256 of a `file:` source version. The page also checks that hash against its replay set; on the command line
    the source version is the file the check read."""
    m = _BUILT_KEY.match(ref.get("key", ""))
    if m is None:
        return None
    for sv in result.get("source_versions", []):
        if sv.get("sha256") == m.group(1) and str(sv.get("url", "")).startswith("file:"):
            return sv["url"][len("file:"):], m.group(1)
    return None


def _cited_dates(reason: dict, result: dict) -> list[str]:
    """The fetched_at dates of the source versions a reason cites, in the page's order (citedDates)."""
    dates: list[str] = []
    for ref in reason.get("source_record_ref", []):
        built = _built_source(ref, result)
        for sv in result.get("source_versions", []):
            from_built = built is not None and sv.get("sha256") == built[1] and sv.get("url") == f"file:{built[0]}"
            if (sv.get("sha256") == ref.get("sha256") or from_built) and sv["fetched_at"] not in dates:
                dates.append(sv["fetched_at"])
    return dates


def _reason_lines(reason: dict, result: dict, words: dict) -> list[str]:
    page = words["page"]
    lines = [words["signals"].get(reason["signal"], reason["signal"]), reason["detail"],
             words["sources"].get(reason["source"], reason["source"])]
    if not reason.get("source_record_ref"):
        lines.append(page["panel"]["noRecord"])
    for date in _cited_dates(reason, result):
        lines.append(_fill(page["panel"]["sourceDate"], {"date": _ui_date(date, words["dates"]["months"])}))
    lines.extend(ref["sha256"] for ref in reason.get("source_record_ref", []))
    return lines


def report_text(result: dict, words: dict) -> str:
    """The text `--report` prints for one result, ending with a newline."""
    # The page reads the result as the canonical JSON (RFC 8785) the check prints with --json, so its keys come in
    # that order, at every depth. The listing lines follow LISTING_FIELDS, not the key order (04:10.14).
    result = json.loads(canonical(result))
    report = words["report"]
    label = result["label"]
    if label == "RECORDS_MATCH":
        return report["noReportRecordsMatch"] + "\n"
    if label not in ("GHOST", "LIKELY_GHOST"):
        return report["noReportUnknown"] + "\n"
    replay = result.get("replay")
    blocks = [
        [report["sampleMarker"]] if isinstance(replay, dict) and replay.get("recorded") is True else [],
        _listing_lines(result["listing"], words),
        [words["labels"].get(label, label), _fill(words["page"]["card"]["reportScore"], {"score": str(result["score"])})],
        *(_reason_lines(r, result, words) for r in result["reasons"] if r["status"] == "fired"),
        [report["legalSentence"]],
        [report["disclaimer"]],
    ]
    return "\n\n".join("\n".join(b) for b in blocks if b) + "\n"
