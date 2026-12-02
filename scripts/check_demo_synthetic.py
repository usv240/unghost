"""Write the synthetic demo set for replay mode under fixtures/check-demo/ (spec 02, 02:13.13 to 02:13.19, 02:13.24).

Usage, from the repository root: uv run python scripts/check_demo_synthetic.py

Every value is a constant in this file and every value is invented: NPIs that start with 3 (NPPES issues only 1 and
2), last names and street lines containing Synthetic, phones 555-0100 to 555-0199, taxonomy codes that start with
SYN. Cities, states and ZIP codes are real US places, which identify no one. The request URLs are built with the
package's own lookup_url, search_url and split_name, so the replay manifest records exactly what the client sends.

The script opens no network connection. Every time it writes itself (the manifests' as_of and each sidecar's
created_at) is AS_OF. The save times that openpyxl and zipfile stamp into the workbook and the zip are not demo
content and are not tested (02:13.14). It is run once and its output is committed; the tests in
properties/02-ghost-check/test_demo_set.py check the committed content.
"""

from __future__ import annotations

import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

from openpyxl import Workbook
from unghost.check.names import split_name
from unghost.check.nppes import lookup_url, search_url

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "fixtures" / "check-demo"
GENERATOR_PATH = "scripts/check_demo_synthetic.py"
AS_OF = "2026-11-20T12:00:00Z"
URL_REASON = "synthetic, generated, no source"
STATE = "OR"

CLASSES_CSV = (b"code,class,rule\n"
               b"SYNMH0001X,mental_health,synthetic demo code\n"
               b"SYNNM0001X,not_mental_health,synthetic demo code\n"
               b"SYNUC0001X,unclear,synthetic demo code\n")

DEACTIVATION_TITLE = "Synthetic NPPES Deactivated Records as of Nov 09 2026"
DEACTIVATION_ROWS = [("3000000018", "03/14/2025"), ("3000000083", "06/01/2005")]
WORKBOOK_ENTRY = "deactivation-synthetic.xlsx"


def luhn_ok(npi: str) -> bool:
    """The NPI check digit (Luhn over 80840 and the first 9 digits)."""
    digits = [int(c) for c in "80840" + npi[:9]]
    total = 0
    for i, d in enumerate(reversed(digits)):
        if i % 2 == 0:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return (10 - total % 10) % 10 == int(npi[9])


def listing(name, npi, street, city, zip5, phone, updated, specialty="Psychologist", accepting=None) -> dict:
    value = {"name": name, "specialty": specialty, "address": f"{street}, {city}, {STATE} {zip5}", "phone": phone,
             "state": STATE, "last_updated_on": updated}
    if npi is not None:
        value["npi"] = npi
    if accepting is not None:
        value["accepting"] = accepting
    return value


def record(npi, first, last, code, desc, street, city, postal, phone, updated) -> dict:
    """One NPPES API v2.1 result for an individual, in the documented layout, with no address_2 and no fax."""
    return {
        "number": npi,
        "enumeration_type": "NPI-1",
        "basic": {"first_name": first.upper(), "last_name": last.upper(), "status": "A", "last_updated": updated,
                  "enumeration_date": "2010-05-01"},
        "other_names": [],
        "addresses": [{"address_purpose": "LOCATION", "address_1": street.upper(), "city": city.upper(), "state": STATE,
                       "postal_code": postal, "telephone_number": phone, "country_code": "US"}],
        "practiceLocations": [],
        "taxonomies": [{"code": code, "desc": desc, "primary": True, "state": STATE, "license": "SYNLIC" + npi[-4:]}],
        "identifiers": [],
        "endpoints": [],
    }


def body(results: list[dict]) -> dict:
    return {"result_count": len(results), "results": results}


def json_bytes(value) -> bytes:
    return (json.dumps(value, indent=2, sort_keys=True, ensure_ascii=False) + "\n").encode("utf-8")


def deactivation_zip() -> bytes:
    """A Deactivation File in the layout recorded in docs/sources/nppes-verified.md, written with openpyxl."""
    wb = Workbook()
    ws = wb.active
    ws.title = "DeactivatedNPIs"
    ws.append([DEACTIVATION_TITLE, None])
    ws.append(["NPI", "NPPES Deactivation Date"])
    for npi, when in DEACTIVATION_ROWS:
        ws.append([npi, when])
    wb.properties.creator = None
    wb.properties.lastModifiedBy = None
    book = io.BytesIO()
    wb.save(book)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(WORKBOOK_ENTRY, book.getvalue())
    return out.getvalue()


LISTINGS = {
    "ghost-deactivated": listing("Riley Synthetic", "3000000018", "101 Synthetic Ave", "Portland", "97201", "(503) 555-0101", "2026-10-01"),
    "ghost-no-such-provider": listing("Casey Synthetic", "3000000026", "202 Synthetic Ave", "Portland", "97201", "(503) 555-0102", "2026-10-01"),
    "ghost-specialty-mismatch": listing("Taylor Synthetic", "3000000034", "303 Synthetic Rd", "Salem", "97301", "(503) 555-0103", "2026-10-01",
                                        specialty="Psychiatrist"),
    "likely-ghost": listing("Morgan Synthetic", "3000000042", "404 Synthetic Blvd", "Salem", "97301", "(503) 555-0104", "2026-05-01",
                            accepting="accepting"),
    "records-match": listing("Jamie Synthetic", "3000000059", "505 Synthetic St", "Portland", "97205", "(503) 555-0105", "2026-11-01",
                             accepting="accepting"),
    "unknown-two-candidates": listing("Jordan Synthetic", None, "606 Synthetic Ln", "Bend", "97701", "(541) 555-0106", "2026-10-15"),
}
NEEDS_DEACTIVATION = ("ghost-deactivated", "ghost-no-such-provider")
EXPECTED = {
    "ghost-deactivated": ("GHOST", 90),
    "ghost-no-such-provider": ("GHOST", 90),
    "ghost-specialty-mismatch": ("GHOST", 90),
    "likely-ghost": ("LIKELY_GHOST", 60),
    "records-match": ("RECORDS_MATCH", 0),
    "unknown-two-candidates": ("UNKNOWN", 0),
}

# Revision 8: candidate 3000000067 is at the listing's own address and phone, so its pick gives RECORDS_MATCH;
# 3000000075 keeps another address and phone and an unclear code.
CANDIDATE_RECORDS = {
    "3000000067": record("3000000067", "Jordan", "Synthetic", "SYNMH0001X", "Synthetic Psychology",
                         "606 Synthetic Ln", "Bend", "977010000", "541-555-0106", "2026-06-15"),
    "3000000075": record("3000000075", "Jordan", "Synthetic", "SYNUC0001X", "Synthetic Counseling",
                         "808 Synthetic Way", "Bend", "977010000", "541-555-0108", "2026-06-15"),
}

REPLIES = {
    "replies/reply-empty-synthetic.json": body([]),
    "replies/reply-3000000034-synthetic.json": body([record(
        "3000000034", "Taylor", "Synthetic", "SYNNM0001X", "Synthetic Dermatology",
        "303 Synthetic Rd", "Salem", "973010000", "503-555-0103", "2026-06-15")]),
    "replies/reply-3000000042-synthetic.json": body([record(
        "3000000042", "Morgan", "Synthetic", "SYNMH0001X", "Synthetic Psychology",
        "9 Synthetic Ridge Rd", "Eugene", "974010000", "541-555-0144", "2021-06-01")]),
    "replies/reply-3000000059-synthetic.json": body([record(
        "3000000059", "Jamie", "Synthetic", "SYNMH0001X", "Synthetic Psychology",
        "505 Synthetic St", "Portland", "972050000", "503-555-0105", "2026-06-15")]),
    "replies/reply-search-jordan-synthetic.json": body([
        CANDIDATE_RECORDS["3000000067"],
        CANDIDATE_RECORDS["3000000075"],
    ]),
    # Revision 8 (02:13.24): one lookup by number per candidate, each the candidate's record in the search reply.
    "replies/reply-3000000067-synthetic.json": body([CANDIDATE_RECORDS["3000000067"]]),
    "replies/reply-3000000075-synthetic.json": body([CANDIDATE_RECORDS["3000000075"]]),
}

# Revision 8 (02:13.24): the two picks of unknown-two-candidates. Each is that listing with npi set, checked with the
# demo Deactivation File as spec 04 checks a pasted listing.
PICKS = {
    "3000000067": ("RECORDS_MATCH", 0),
    "3000000075": ("UNKNOWN", 35),
}


def requests() -> list[tuple[str, str]]:
    """(request URL, reply file), in the order the demo listings are checked."""
    (first, last), = split_name(LISTINGS["unknown-two-candidates"]["name"])
    search = search_url({"first_name": first, "last_name": last, "state": STATE})
    return [
        (lookup_url("3000000018"), "replies/reply-empty-synthetic.json"),
        (lookup_url("3000000026"), "replies/reply-empty-synthetic.json"),
        (lookup_url("3000000034"), "replies/reply-3000000034-synthetic.json"),
        (lookup_url("3000000042"), "replies/reply-3000000042-synthetic.json"),
        (lookup_url("3000000059"), "replies/reply-3000000059-synthetic.json"),
        (search, "replies/reply-search-jordan-synthetic.json"),
        (lookup_url("3000000067"), "replies/reply-3000000067-synthetic.json"),
        (lookup_url("3000000075"), "replies/reply-3000000075-synthetic.json"),
    ]


def command(demo_id: str) -> str:
    parts = ["uv run unghost check", "--listing", f"fixtures/check-demo/listings/{demo_id}-synthetic.json",
             "--replay", "fixtures/check-demo"]
    if demo_id in NEEDS_DEACTIVATION:
        parts += ["--deactivation-file", "fixtures/check-demo/deactivation-synthetic.zip"]
    return " ".join(parts + ["--out", f"out/demo/{demo_id}"])


def pick_listing(npi: str) -> str:
    return f"listings/unknown-two-candidates-pick-{npi}-synthetic.json"


def pick_command(npi: str) -> str:
    return " ".join(["uv run unghost check", "--listing", f"fixtures/check-demo/{pick_listing(npi)}", "--replay", "fixtures/check-demo",
                     "--deactivation-file", "fixtures/check-demo/deactivation-synthetic.zip",
                     "--out", f"out/demo/unknown-two-candidates-pick-{npi}"])


def sidecar(data: bytes) -> bytes:
    return json_bytes({"synthetic": True, "source_url": None, "source_url_reason": URL_REASON,
                       "source_sha256": hashlib.sha256(data).hexdigest(), "created_at": AS_OF,
                       "generator_path": GENERATOR_PATH})


def files() -> dict[str, bytes]:
    out: dict[str, bytes] = {"taxonomy-classes-synthetic.csv": CLASSES_CSV, "deactivation-synthetic.zip": deactivation_zip()}
    for demo_id, value in LISTINGS.items():
        out[f"listings/{demo_id}-synthetic.json"] = json_bytes(value)
    for npi in PICKS:
        out[pick_listing(npi)] = json_bytes({**LISTINGS["unknown-two-candidates"], "npi": npi})
    for name, value in REPLIES.items():
        out[name] = json_bytes(value)
    out["replay-synthetic.json"] = json_bytes({
        "as_of": AS_OF,
        "classes": {"file": "taxonomy-classes-synthetic.csv", "sha256": hashlib.sha256(CLASSES_CSV).hexdigest()},
        "requests": [{"url": url, "reply": reply, "sha256": hashlib.sha256(out[reply]).hexdigest()} for url, reply in requests()],
    })
    entries = []
    for demo_id in LISTINGS:
        label, score = EXPECTED[demo_id]
        entries.append({"id": demo_id, "listing": f"fixtures/check-demo/listings/{demo_id}-synthetic.json",
                        "command": command(demo_id), "expected_label": label, "expected_score": score,
                        "expected_first_line": f"Ghost Score {score} ({label}). 10 reasons; see below."})
    next(e for e in entries if e["id"] == "unknown-two-candidates")["picks"] = [{"npi": npi, "listing": f"fixtures/check-demo/{pick_listing(npi)}", "command": pick_command(npi),
                             "expected_label": label, "expected_score": score,
                             "expected_first_line": f"Ghost Score {score} ({label}). 10 reasons; see below."}
                            for npi, (label, score) in PICKS.items()]
    out["demo-synthetic.json"] = json_bytes({"as_of": AS_OF, "listings": entries})
    return out


def check_values() -> None:
    """Refuse to write anything that is not synthetic by the rules of 02:13.15 and 02:13.16."""
    npis = [v["npi"] for v in LISTINGS.values() if "npi" in v] + [n for n, _ in DEACTIVATION_ROWS]
    npis += [r["number"] for b in REPLIES.values() for r in b["results"]]
    for npi in npis:
        if not (len(npi) == 10 and npi.isdigit() and npi[0] not in "12" and luhn_ok(npi)):
            raise SystemExit(f"not a synthetic NPI: {npi}")


def main() -> int:
    check_values()
    for name, data in files().items():
        path = DEMO / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        path.with_name(path.name + ".source.json").write_bytes(sidecar(data))
        print(f"wrote fixtures/check-demo/{name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
