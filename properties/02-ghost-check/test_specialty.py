"""Properties P2.8, P2.9 and P2.16: the specialty signal, the NUCC taxonomy classifier and the specialty split.

P2.9 runs the classifier in scripts/nucc_classes.py on generated code sets in the NUCC column layout.
The real code set is AMA copyright and is not in the repository; only the integration example reads it.
"""

from __future__ import annotations

import csv
import hashlib
import importlib.util
import io
import re
import string
from pathlib import Path

import pytest
from hypothesis import assume, given
from hypothesis import strategies as st
from strategies_02 import code_body

ROOT = Path(__file__).resolve().parents[2]
NUCC_DIR = ROOT / "docs" / "sources" / "nucc"


def load_script():
    spec = importlib.util.spec_from_file_location("nucc_classes", ROOT / "scripts" / "nucc_classes.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


nucc = load_script()
CODE_CHARS = string.digits + string.ascii_uppercase

texts = st.text(st.characters(codec="ascii", categories=("L", "N", "Zs", "P")), max_size=30)
named_codes = sorted(set(nucc.MH_CODES) | set(nucc.UNCLEAR_CODES) | set(nucc.NO_SPECIALIZATION_CODES))
prefixed_codes = st.sampled_from(sorted(nucc.MH_PREFIXES)).flatmap(
    lambda p: st.text(CODE_CHARS, min_size=9 - len(p), max_size=9 - len(p)).map(lambda s: p + s + "X"))


@st.composite
def code_rows(draw):
    """A generated code set: named codes, prefix codes, facility names with and without the keywords, and random codes."""
    codes = draw(st.lists(st.one_of(st.sampled_from(named_codes), prefixed_codes, code_body), min_size=1, max_size=25, unique=True))
    rows = []
    for code in codes:
        section = draw(st.sampled_from(["Individual", "Non-Individual"]))
        grouping = draw(st.sampled_from(["Behavioral Health & Social Service Providers", "Allopathic & Osteopathic Physicians",
                                         "Ambulatory Health Care Facilities", "Agencies", "Other Service Providers"]))
        classification = draw(st.one_of(texts, st.sampled_from(["Clinic/Center", "Counselor", "Therapist", "Psychiatric Unit", "Hospital"])))
        specialization = draw(st.one_of(st.just(""), texts, st.sampled_from(["Mental Health", "Substance Use Disorder", "Pediatrics"])))
        display = draw(st.one_of(texts, st.sampled_from(["Counselor", "Therapist", "counsellor", "Mental Health Counselor", "Psychiatry Physician"])))
        rows.append({"Code": code, "Grouping": grouping, "Classification": classification, "Specialization": specialization,
                     "Definition": "", "Notes": "", "Display Name": display, "Section": section})
    return rows


def expected_class(row) -> str:
    """The rules as the design states them, in their order."""
    code, text = row["Code"], " ".join([row["Grouping"], row["Classification"], row["Specialization"]])
    if code in nucc.MH_CODES or any(code.startswith(p) for p in nucc.MH_PREFIXES):
        return "mental_health"
    if code in nucc.UNCLEAR_CODES or code in nucc.NO_SPECIALIZATION_CODES:
        return "unclear"
    if row["Section"] == "Non-Individual":
        return "mental_health" if nucc.FACILITY_MH.search(text) else "unclear"
    if row["Grouping"] == "Behavioral Health & Social Service Providers":
        return "unclear"
    return "not_mental_health"


@given(rows=code_rows(), seed=st.randoms(use_true_random=False))
def test_p2_9_every_code_gets_exactly_one_class_by_the_rules(rows, seed):
    """P2.9 | Validates: 02:6.2, 02:10.3 | One class and one rule per code; bytes independent of input order."""
    out = nucc.classify(rows)
    assert [o["code"] for o in out] == sorted(r["Code"] for r in rows)
    by = {o["code"]: o for o in out}
    for row in rows:
        assert by[row["Code"]]["class"] == expected_class(row), row
        assert by[row["Code"]]["rule"]
    shuffled = list(rows)
    seed.shuffle(shuffled)
    assert nucc.render_classes(nucc.classify(shuffled)) == nucc.render_classes(out)


@given(rows=code_rows())
def test_p2_9_no_specialization_codes_are_unclear(rows):
    """P2.9 | Validates: 02:6.2 | Including 163W00000X, Registered Nurse with no specialization (review of Nov 15, 2026)."""
    by = {o["code"]: o["class"] for o in nucc.classify(rows)}
    for code in nucc.NO_SPECIALIZATION_CODES:
        if code in by:
            assert by[code] == "unclear"
    assert {"163W00000X", "104100000X", "363L00000X"} <= set(nucc.NO_SPECIALIZATION_CODES)


@given(rows=code_rows())
def test_p2_9_derived_synonyms_never_hold_a_bare_therapist_or_counselor(rows):
    """P2.9 | Validates: 02:6.1 | A physical therapist listed as "therapist" makes no mental health claim."""
    classified = nucc.classify(rows)
    text = nucc.derive_synonyms(rows, classified).decode("utf-8")
    lines = text.splitlines()
    assert lines[0] == "normalized_text,claims_mental_health"
    names = [line.rsplit(",", 1)[0] for line in lines[1:]]
    assert not {"therapist", "counselor", "counsellor"} & set(names)
    mental = {o["code"] for o in classified if o["class"] == "mental_health"}
    assert all(line.endswith(",yes") for line in lines[1:])
    assert len(names) == len(set(names)) and names == sorted(names)
    expected = {nucc.normalize_name(r["Display Name"]) for r in rows if r["Code"] in mental} - {"", "therapist", "counselor", "counsellor"}
    assert set(names) == expected


def test_p2_9_the_reviewed_codes_are_named_by_rules():
    assert "2084P0804X" in nucc.MH_CODES and "1041C0700X" in nucc.MH_CODES
    assert "104100000X" in nucc.NO_SPECIALIZATION_CODES and "163W00000X" in nucc.NO_SPECIALIZATION_CODES


@pytest.mark.integration
def test_the_real_nucc_26_1_classes_match_the_recorded_hash_and_counts():
    """Integration: needs the AMA-copyright code set, downloaded by `python scripts/nucc_classes.py` (never committed)."""
    source = NUCC_DIR / "nucc_taxonomy_261.csv"
    if not source.exists():
        pytest.fail(f"{source} is missing. Fetch it with: python scripts/nucc_classes.py")
    verified = (ROOT / "docs" / "sources" / "nppes-verified.md").read_text(encoding="utf-8")
    assert hashlib.sha256(source.read_bytes()).hexdigest() in verified
    rows = nucc.read_rows(source.read_bytes())
    classified = nucc.classify(rows)
    rendered = nucc.render_classes(classified)
    assert hashlib.sha256(rendered).hexdigest() in verified
    counts = {cls: sum(1 for o in classified if o["class"] == cls) for cls in ("mental_health", "unclear", "not_mental_health")}
    recorded = re.search(r"`mental_health` \((\d+)\), `unclear` \((\d+)\) or `not_mental_health` \((\d+)\)", verified)
    assert recorded and counts == dict(zip(("mental_health", "unclear", "not_mental_health"), map(int, recorded.groups())))
    assert {o["code"]: o["class"] for o in classified}["2084P0804X"] == "mental_health"


# --- P2.8 --------------------------------------------------------------------------------------------

from strategies_02 import nppes_record, taxonomy_tables
from unghost.check.listing import normalize_listing
from unghost.check.signals import specialty_reason
from unghost.check.taxonomy import Taxonomy

REF = {"key": "raw/nppes/api/a/b.json", "sha256": "e" * 64, "locator": "results[0]"}
SYNONYMS = {"psychiatry": True, "psychiatrist": True, "dermatology": False, "therapist": False}


@given(table=taxonomy_tables(), data=st.data(), specialty=st.sampled_from(["Psychiatry", "psychiatrist", "Dermatology", "Therapist", "Wizardry", None]))
def test_p2_8_specialty_mismatch_never_fires_on_a_record_with_a_mental_health_or_unclear_code(table, data, specialty):
    """P2.8 | Validates: 02:6.1, 02:6.2, 02:6.3, 02:6.4 | It fires only when every code on a non-empty list is not_mental_health."""
    codes = data.draw(st.lists(st.one_of(st.sampled_from(sorted(table)), code_body), max_size=4, unique=True))
    record = nppes_record("1234567893", first="Ana", last="Lee", taxonomies=[(c, f"Description of {c}") for c in codes])
    taxonomy = Taxonomy(classes=table, synonyms=SYNONYMS, classes_version="test", synonyms_version="test")
    result = specialty_reason(normalize_listing({"specialty": specialty} if specialty else {}), record, REF, taxonomy)
    claims = SYNONYMS.get(specialty.casefold()) if specialty else None
    classes = [table.get(c) for c in codes]
    if claims is None:
        expected = "not_checked"
    elif claims is False:
        expected = "not_applicable"
    elif "mental_health" in classes:
        expected = "clear"
    elif not codes or any(c in (None, "unclear") for c in classes):
        expected = "not_checked"
    else:
        expected = "fired"
    assert result["signal"] == "specialty_mismatch" and result["status"] == expected
    if any(c in (None, "unclear", "mental_health") for c in classes):
        assert result["status"] != "fired"
    if result["status"] == "fired":
        assert all(c in result["detail"] for c in codes) and result["source_record_ref"] == [REF]
        assert all(f"Description of {c}" in result["detail"] for c in codes), "taxonomy text comes from the NPPES record"


def test_p2_8_without_built_classes_the_signal_is_not_checked_and_names_the_command():
    taxonomy = Taxonomy(classes=None, synonyms=SYNONYMS, classes_version=None, synonyms_version="test")
    record = nppes_record("1234567893", first="Ana", last="Lee", taxonomies=[("207N00000X", "Dermatology")])
    result = specialty_reason(normalize_listing({"specialty": "Psychiatry"}), record, REF, taxonomy)
    assert result["status"] == "not_checked" and "python scripts/nucc_classes.py" in result["detail"]


def test_p2_8_the_missing_classes_reason_names_the_absolute_path_looked_in(tmp_path, monkeypatch):
    """Design revision 3: the reason names the folder, so a run from another working directory is easy to diagnose."""
    monkeypatch.chdir(tmp_path)
    (tmp_path / "empty").mkdir()
    taxonomy = Taxonomy.load("empty")  # relative, as typed on the command line
    record = nppes_record("1234567893", first="Ana", last="Lee", taxonomies=[("207N00000X", "Dermatology")])
    result = specialty_reason(normalize_listing({"specialty": "Psychiatry"}), record, REF, taxonomy)
    assert result["status"] == "not_checked"
    assert str((tmp_path / "empty").resolve()) in result["detail"] and "python scripts/nucc_classes.py" in result["detail"]


@given(table=taxonomy_tables(), specialty=st.sampled_from(["Dermatology", "Therapist", "dermatology"]))
def test_p2_8_a_listing_that_claims_no_mental_health_specialty_is_not_compared(table, specialty):
    """P2.8 | Validates: 02:6.3 | not_applicable with the no-claim sentence, whatever the record holds (design revision 3)."""
    taxonomy = Taxonomy(classes=table, synonyms=SYNONYMS, classes_version="test", synonyms_version="test")
    record = nppes_record("1234567893", first="Ana", last="Lee", taxonomies=[(c, "x") for c in sorted(table)])
    for rec in (record, None):
        result = specialty_reason(normalize_listing({"specialty": specialty}), rec, REF if rec else None, taxonomy)
        assert result["status"] == "not_applicable" and result["points"] == 0
        assert result["detail"] == "The listed specialty is not a mental health specialty, so it was not compared with the record."


def test_p2_8_the_committed_synonyms_never_treat_a_bare_therapist_or_counselor_as_a_claim():
    taxonomy = Taxonomy.load(nucc_dir=None)
    assert taxonomy.claims_mental_health("Therapist") is False and taxonomy.claims_mental_health("Counselor") is False
    assert taxonomy.claims_mental_health("Psychiatrist") is True and taxonomy.claims_mental_health("LCSW") is True
    assert taxonomy.claims_mental_health("Physical Therapist") is None
    assert taxonomy.claims_mental_health("Mental Health Counselor") is True


# --- P2.16 -------------------------------------------------------------------------------------------

from importlib.resources import files as package_files

from unghost.check.taxonomy import normalize_specialty


def committed_synonyms() -> dict[str, bool]:
    data = package_files("unghost.check").joinpath("data/specialty-synonyms.csv").read_text(encoding="utf-8")
    return {row["normalized_text"]: row["claims_mental_health"].strip() == "yes" for row in csv.DictReader(io.StringIO(data))}


COMMITTED = committed_synonyms()
COMMITTED_YES = sorted(t for t, v in COMMITTED.items() if v)
COMMITTED_NO = sorted(t for t, v in COMMITTED.items() if not v)

# A separator as 02:6.6 names it; ";", "," and "/" may carry spaces around them, " - " always has one on each side.
separators = st.one_of(st.just(" - "), st.tuples(st.sampled_from(["", " "]), st.sampled_from([";", ",", "/"]), st.sampled_from(["", " "])).map("".join))
# A part with no separator in it: letters and single inner spaces, never empty after normalizing.
part_words = st.lists(st.text(string.ascii_letters, min_size=1, max_size=8), min_size=1, max_size=3).map(" ".join)
suffixes = st.text(st.characters(codec="ascii", categories=("L", "N", "Zs", "P", "S")), max_size=30)
cases = st.sampled_from([str, str.title, str.upper])


@st.composite
def synonym_tables(draw) -> dict[str, bool]:
    """A generated synonyms table holding real committed `yes` and `no` entries among generated ones."""
    table = {normalize_specialty(k): v for k, v in draw(st.dictionaries(part_words, st.booleans(), max_size=8)).items()}
    for text in draw(st.lists(st.sampled_from(sorted(COMMITTED)), min_size=1, max_size=4, unique=True)):
        table[text] = COMMITTED[text]
    return table


def taxonomy_with(table: dict[str, bool]) -> Taxonomy:
    return Taxonomy(classes=None, synonyms=table, classes_version="test", synonyms_version="test")


def joined(parts: list[str], seps: list[str]) -> str:
    out = parts[0]
    for sep, part in zip(seps, parts[1:]):
        out += sep + part
    return out


@given(table=synonym_tables(), data=st.data())
def test_p2_16_specialty_split(table, data):
    """P2.16 | Validates: 02:6.1, 02:6.6 | A specialty not on the list as a whole is classified part by part; the whole text wins."""
    # 1. "<yes synonym><sep><any suffix>" claims mental health, whatever the suffix says.
    yes = data.draw(st.sampled_from(COMMITTED_YES), label="yes synonym")
    table[yes] = True
    text = data.draw(cases, label="case")(yes) + data.draw(separators, label="sep") + data.draw(suffixes, label="suffix")
    assume(table.get(normalize_specialty(text), True) is True)
    assert taxonomy_with(table).claims_mental_health(text) is True, text

    # 2. Two `no` synonyms joined by a separator do not claim mental health.
    first, second = data.draw(st.lists(st.sampled_from(COMMITTED_NO), min_size=2, max_size=2), label="no synonyms")
    table[first] = table[second] = False
    text = data.draw(cases, label="case")(first) + data.draw(separators, label="sep") + data.draw(cases, label="case")(second)
    assume(normalize_specialty(text) not in table)
    assert taxonomy_with(table).claims_mental_health(text) is False, text

    # 3. No part `yes` and at least one part not on the list: not on the list.
    known_no = sorted(t for t, v in table.items() if not v)
    unknown = part_words.filter(lambda w: normalize_specialty(w) not in table)
    parts = data.draw(st.lists(st.one_of(unknown, st.sampled_from(known_no)), min_size=1, max_size=4), label="parts")
    assume(any(normalize_specialty(p) not in table for p in parts))
    seps = data.draw(st.lists(separators, min_size=len(parts) - 1, max_size=len(parts) - 1), label="seps")
    text = joined(parts, seps)
    assume(normalize_specialty(text) not in table)
    assert taxonomy_with(table).claims_mental_health(text) is None, text

    # 4. A text that is itself on the list keeps its listed answer whatever its parts say.
    parts = data.draw(st.lists(st.sampled_from(sorted(table)), min_size=2, max_size=3), label="listed parts")
    seps = data.draw(st.lists(separators, min_size=len(parts) - 1, max_size=len(parts) - 1), label="seps")
    text = joined(parts, seps)
    whole = data.draw(st.booleans(), label="whole answer")
    table[normalize_specialty(text)] = whole
    assert taxonomy_with(table).claims_mental_health(text) is whole, text


def test_02_6_5_the_clinical_counseling_synonyms_claim_mental_health():
    """Example | Validates: 02:6.5 | The four synonyms from the task 8 listing, and that listing's specialty."""
    taxonomy = Taxonomy.load(nucc_dir=None)
    for text in ("clinical counseling", "clinical counselor", "professional clinical counselor", "licensed professional clinical counselor"):
        assert COMMITTED.get(text) is True, text
        assert taxonomy.claims_mental_health(text) is True, text
    assert taxonomy.claims_mental_health("Clinical Counseling - CANS Assessor") is True
