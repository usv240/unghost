"""Build the spec 02 taxonomy classes from the NUCC Health Care Provider Taxonomy code set, version 26.1.

The code set is copyright American Medical Association on behalf of the NUCC. Its written terms forbid changes
and derivative works and limit distribution to the US, so the CSV and both files this script writes are
gitignored and never committed (spec 02 design, revision 2).

    python scripts/nucc_classes.py            # fetch the CSV if it is not there, check it, write the outputs

1. Fetch https://www.nucc.org/images/stories/CSV/nucc_taxonomy_261.csv into docs/sources/nucc/ unless it is
   already there, and refuse to go on unless its SHA-256 equals the value in docs/sources/nppes-verified.md.
2. Classify every code as mental_health, not_mental_health or unclear by the ordered rules below, and write
   docs/sources/nucc/taxonomy-classes-26.1.csv. Refuse to finish if its SHA-256 differs from the recorded one.
3. Write docs/sources/nucc/specialty-synonyms-nucc-26.1.csv: the normalized display names of the
   mental_health codes, each "yes", without the bare terms "therapist" and "counselor".

The guiding rule: a code a licensed mental health clinician could plausibly be registered under is never
not_mental_health. When in doubt, unclear. A class change is a rule change here, never a hand edit of the output.
"""

from __future__ import annotations

import csv
import hashlib
import io
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "pipeline" / "src"))

from unghost.check.taxonomy import normalize_specialty

VERSION = "26.1"
SOURCE_URL = "https://www.nucc.org/images/stories/CSV/nucc_taxonomy_261.csv"
NUCC_DIR = ROOT / "docs" / "sources" / "nucc"
SOURCE = NUCC_DIR / "nucc_taxonomy_261.csv"
CLASSES_OUT = NUCC_DIR / "taxonomy-classes-26.1.csv"
SYNONYMS_OUT = NUCC_DIR / "specialty-synonyms-nucc-26.1.csv"
VERIFIED = ROOT / "docs" / "sources" / "nppes-verified.md"

# Rule 1: codes that are mental health by name.
MH_CODES = {
    # Psychiatry & Neurology, psychiatric specializations
    "2084P0800X": "psychiatry", "2084P0804X": "child and adolescent psychiatry", "2084P0805X": "geriatric psychiatry",
    "2084P0802X": "addiction psychiatry", "2084F0202X": "forensic psychiatry", "2084P0015X": "psychosomatic medicine",
    "2084B0040X": "behavioral neurology and neuropsychiatry", "2084A0401X": "addiction medicine (psychiatry board)",
    # Addiction medicine under other boards: substance use treatment is behavioral health
    "207LA0401X": "addiction medicine", "207QA0401X": "addiction medicine", "207RA0401X": "addiction medicine",
    "2083A0300X": "addiction medicine",
    # Behavioral health professions
    "101Y00000X": "counselor", "101YA0400X": "counselor, addiction", "101YM0800X": "counselor, mental health",
    "101YP2500X": "counselor, professional", "103G00000X": "clinical neuropsychologist", "103GC0700X": "clinical neuropsychologist",
    "102L00000X": "psychoanalyst", "106H00000X": "marriage and family therapist", "1041C0700X": "clinical social worker",
    # Nursing, psychiatric and mental health
    "363LP0808X": "psychiatric nurse practitioner", "163WA0400X": "registered nurse, addiction",
    "163WP0808X": "registered nurse, psychiatric", "163WP0809X": "registered nurse, psychiatric", "163WP0807X": "registered nurse, psychiatric",
    "167G00000X": "licensed psychiatric technician",
}
# Rule 2: code prefixes that are mental health.
MH_PREFIXES = {"103T": "psychologist", "364SP08": "psychiatric clinical nurse specialist"}
# Rule 3: codes with no specialization, under which clinicians of any kind, mental health included, register.
NO_SPECIALIZATION_CODES = {
    "104100000X": "social worker, no specialization",
    "163W00000X": "registered nurse, no specialization",  # review of Nov 15, 2026
    "363L00000X": "nurse practitioner, no specialization",
    "364S00000X": "clinical nurse specialist, no specialization",
    "363A00000X": "physician assistant, no specialization",
    "174400000X": "specialist, no specialization",
}
# Rule 4: other codes a mental health clinician is often registered under.
UNCLEAR_CODES = {
    "1041S0200X": "school social worker", "101YP1600X": "pastoral counselor", "101YS0200X": "school counselor",
    "103K00000X": "behavior analyst", "106E00000X": "assistant behavior analyst", "106S00000X": "behavior technician",
    "101200000X": "drama therapist", "102X00000X": "poetry therapist", "175T00000X": "peer specialist",
    "221700000X": "art therapist", "225600000X": "dance therapist", "225A00000X": "music therapist",
    "225800000X": "recreation therapist", "225XM0800X": "occupational therapist, mental health",
    "363LF0000X": "nurse practitioner, family", "363LA2200X": "nurse practitioner, adult health",
    "363LP2300X": "nurse practitioner, primary care", "363LC1500X": "nurse practitioner, community health",
    "363AM0700X": "physician assistant, medical", "1835P1300X": "psychiatric pharmacist",
    "390200000X": "student in training (residents)",
    # Psychiatry & Neurology subspecialties a psychiatrist may hold
    "2084H0002X": "hospice and palliative (psychiatry and neurology board)", "2084P2900X": "pain (psychiatry and neurology board)",
    "2084S0012X": "sleep (psychiatry and neurology board)", "2084B0002X": "obesity (psychiatry and neurology board)",
    "2084S0010X": "sports (psychiatry and neurology board)", "2084P0301X": "brain injury medicine",
    "2084P0005X": "neurodevelopmental disabilities", "2080P0006X": "developmental-behavioral pediatrics",
    "2080P0008X": "neurodevelopmental disabilities", "173F00000X": "sleep specialist, PhD",
    # Groups can bill for any specialty
    "193200000X": "multi-specialty group", "193400000X": "single specialty group",
}
# Rule 5: facilities and agencies (section Non-Individual) are mental health when their name says so, else unclear.
FACILITY_MH = re.compile(r"psychiatr|mental health|behavioral|substance|addiction|chemical dependency", re.IGNORECASE)
# Rule 6: anything else in the behavioral health grouping is unclear. Rule 7: every other code is not_mental_health.
BEHAVIORAL_GROUPING = "Behavioral Health & Social Service Providers"
EXCLUDED_SYNONYMS = frozenset({"therapist", "counselor", "counsellor"})  # a physical therapist listed as "therapist" makes no claim


def classify_one(row: dict) -> tuple[str, str]:
    code = row["Code"]
    text = " ".join([row.get("Grouping", ""), row.get("Classification", ""), row.get("Specialization", "")])
    if code in MH_CODES:
        return "mental_health", MH_CODES[code]
    for prefix, rule in MH_PREFIXES.items():
        if code.startswith(prefix):
            return "mental_health", rule
    if code in NO_SPECIALIZATION_CODES:
        return "unclear", NO_SPECIALIZATION_CODES[code]
    if code in UNCLEAR_CODES:
        return "unclear", UNCLEAR_CODES[code]
    if row.get("Section") == "Non-Individual":
        return ("mental_health", "facility or agency, mental health by name") if FACILITY_MH.search(text) else ("unclear", "facility or agency")
    if row.get("Grouping") == BEHAVIORAL_GROUPING:
        return "unclear", "behavioral health grouping, not listed above"
    return "not_mental_health", "individual code outside mental health"


def classify(rows: list[dict]) -> list[dict]:
    """One {code, class, rule} per code, sorted by code."""
    out = []
    for row in rows:
        cls, rule = classify_one(row)
        out.append({"code": row["Code"], "class": cls, "rule": rule})
    codes = [o["code"] for o in out]
    if len(set(codes)) != len(codes):
        raise ValueError("The code set lists a code twice.")
    return sorted(out, key=lambda o: o["code"])


def render_classes(classified: list[dict]) -> bytes:
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=["code", "class", "rule"], lineterminator="\n")
    writer.writeheader()
    writer.writerows(sorted(classified, key=lambda o: o["code"]))
    return buffer.getvalue().encode("utf-8")


def normalize_name(text: str) -> str:
    return normalize_specialty(text or "")


def derive_synonyms(rows: list[dict], classified: list[dict]) -> bytes:
    mental = {o["code"] for o in classified if o["class"] == "mental_health"}
    names = {normalize_name(r.get("Display Name", "")) for r in rows if r["Code"] in mental} - EXCLUDED_SYNONYMS - {""}
    lines = ["normalized_text,claims_mental_health", *(f"{name},yes" for name in sorted(names))]
    return ("\n".join(lines) + "\n").encode("utf-8")


def read_rows(data: bytes) -> list[dict]:
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig")), strict=True))


def recorded_hash(label: str) -> str:
    """The SHA-256 recorded in nppes-verified.md on the table row or sentence that names `label`."""
    for line in VERIFIED.read_text(encoding="utf-8").splitlines():
        if label in line:
            match = re.search(r"`([0-9a-f]{64})`", line)
            if match:
                return match.group(1)
    raise SystemExit(f"No SHA-256 for {label!r} in {VERIFIED}.")


def fetch_source() -> bytes:
    from unghost.common.http_safe import Limits, SafeTransport
    from unghost.puf.config import USER_AGENT

    result = SafeTransport(user_agent=USER_AGENT).fetch(SOURCE_URL, accept="text/csv", limits=Limits(max_body_bytes=5 * 1024 * 1024))
    if result.error_class or result.status != 200 or result.body is None:
        raise SystemExit(f"Could not download {SOURCE_URL}: status {result.status}, error {result.error_class or 'none'}. Nothing was written.")
    return result.body


def main() -> int:
    expected_source = recorded_hash("| SHA-256 |")
    expected_classes = recorded_hash("taxonomy-classes-26.1.csv")
    data = SOURCE.read_bytes() if SOURCE.exists() else fetch_source()
    actual = hashlib.sha256(data).hexdigest()
    if actual != expected_source:
        raise SystemExit(f"The NUCC CSV has SHA-256 {actual}, but nppes-verified.md records {expected_source}. Nothing was written.")
    NUCC_DIR.mkdir(parents=True, exist_ok=True)
    if not SOURCE.exists():
        SOURCE.write_bytes(data)
    rows = read_rows(data)
    classified = classify(rows)
    classes = render_classes(classified)
    CLASSES_OUT.write_bytes(classes)
    SYNONYMS_OUT.write_bytes(derive_synonyms(rows, classified))
    got = hashlib.sha256(classes).hexdigest()
    counts = {cls: sum(1 for o in classified if o["class"] == cls) for cls in ("mental_health", "unclear", "not_mental_health")}
    print(f"NUCC {VERSION}: {len(rows)} codes, {counts}. Classes SHA-256 {got}.")
    if got != expected_classes:
        print(f"The classes file differs from the SHA-256 recorded in nppes-verified.md ({expected_classes}). "
              "If a rule changed on purpose, record the new hash and counts there.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
