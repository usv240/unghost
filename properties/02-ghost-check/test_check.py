"""Properties P2.13, P2.14 and the request half of P2.1, with the example tests for a whole check and the CLI.

A whole check runs against the fake API and a generated Deactivation File through a local store. Taxonomy
classes are generated; the real NUCC code set is never read here.
"""

from __future__ import annotations

import hashlib
import json
import tempfile
import time
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from hypothesis import given, settings
from hypothesis import strategies as st
from strategies_02 import (
    FakeApi,
    FakeTransport,
    addresses,
    deactivation_zip,
    luhn_npi,
    nine_digits,
    nppes_record,
    phones,
    render_address,
    us_date,
)
from unghost.check.coordinator import run_check
from unghost.check.listing import NOTE_CHECK_DIGIT, NOTE_NOT_TEN_DIGITS, NOTE_ONE_DIGIT
from unghost.check.signals import SIGNALS
from unghost.check.taxonomy import CLASSES_FILE, Taxonomy
from unghost.cli.main import main
from unghost.common.clock import FakeClock
from unghost.common.storage import LocalBlobStore

START = datetime(2026, 11, 15, 17, 0, 0, tzinfo=UTC)
CLASSES = {"2084P0800X": "mental_health", "104100000X": "unclear", "207N00000X": "not_mental_health"}
DESCS = {"2084P0800X": "Psychiatry & Neurology, Psychiatry", "104100000X": "Social Worker", "207N00000X": "Dermatology"}
TAXONOMY = Taxonomy(classes=CLASSES, synonyms={"psychiatry": True, "psychiatrist": True, "dermatology": False},
                    classes_version="nucc-26.1/test", synonyms_version="test")
SECRET = {"patient_name": "Jane Q Roe", "member_id": "ZX99127734", "date_of_birth": "1981-04-02"}


@st.composite
def worlds(draw):
    """(listing, records, deactivation rows) for one check."""
    npi = luhn_npi(draw(nine_digits))
    parts = draw(addresses())
    digits, phone = draw(phones())
    code = draw(st.sampled_from(sorted(CLASSES)))
    in_api = draw(st.booleans())
    deactivated = draw(st.booleans())
    record = nppes_record(npi, first="Ana", last="Lee", taxonomies=[(code, DESCS[code])],
                          addresses=[(f"{parts['number']} {parts['street']} {parts['suffix']}", parts["city"], parts["state"],
                                      parts["zip5"] + parts["plus4"], phone)],
                          last_updated=(START.date() - timedelta(days=draw(st.integers(0, 2000)))).isoformat())
    listing = {
        "name": draw(st.sampled_from(["Ana Lee", "Lee, Ana", "Dr. Ana Lee MD", "Bo Park"])),
        "npi": draw(st.sampled_from([npi, npi[:9] + str((int(npi[9]) + 1) % 10)])) if draw(st.booleans()) else None,
        "specialty": draw(st.sampled_from(["Psychiatry", "Dermatology", "Wizardry"])),
        "address": draw(render_address(parts)) if draw(st.booleans()) else "500 Other Rd, Elsewhere, TX 75001",
        "phone": phone if draw(st.booleans()) else "(214) 555-0199",
        "state": parts["state"],
        "last_updated_on": (START.date() - timedelta(days=draw(st.integers(0, 200)))).isoformat(),
        "accepting": draw(st.sampled_from(["accepting", "not accepting", None])),
        **SECRET,
    }
    listing = {k: v for k, v in listing.items() if v is not None}
    rows = [(npi, us_date(date(2024, 2, 1)))] if deactivated else []
    rows.append((luhn_npi("000000001"), us_date(date(2005, 6, 1))))
    return listing, ([record] if in_api else []), rows


_ZIPS: dict[tuple, bytes] = {}


def zip_for(rows) -> bytes:
    """One file per set of rows: openpyxl stamps the save time into the workbook, and a real file has one fixed set of bytes."""
    key = tuple(map(tuple, rows))
    if key not in _ZIPS:
        _ZIPS[key] = deactivation_zip(rows)
    return _ZIPS[key]

def check(listing, records, rows, *, store=None, clock=None, logs=None, deactivation=True, api=None):
    clock = clock or FakeClock(START)
    transport = FakeTransport(api=api or FakeApi(records))
    outcome = run_check(listing, store=store, transport=transport, clock=clock, taxonomy=TAXONOMY,
                        deactivation=zip_for(rows) if deactivation else None,
                        deactivation_url="file:NPPES_Deactivated_NPI_Report_110926_V2.zip", rng=lambda: 0.5,
                        log_sink=(logs.append if logs is not None else (lambda line: None)))
    return outcome, transport


@settings(deadline=None, max_examples=60)
@given(world=worlds())
def test_p2_13_every_reason_cites_a_record_and_nothing_outside_the_listing_is_kept(world):
    """P2.13 | Validates: 02:2.5, 02:9.1, 02:9.2, 02:9.4, 02:9.5"""
    listing, records, rows = world
    with tempfile.TemporaryDirectory() as root:
        store = LocalBlobStore(root)
        logs: list[str] = []
        outcome, _ = check(listing, records, rows, store=store, logs=logs)
        result = outcome.result
        assert [r["signal"] for r in result["reasons"]] == [name for name, _, _ in SIGNALS]
        for r in result["reasons"]:
            assert set(r) == {"signal", "kind", "status", "points", "source", "source_record_ref", "detail"}
            if r["status"] in ("fired", "clear"):
                assert r["source_record_ref"], r
            for ref in r["source_record_ref"]:
                assert hashlib.sha256(store.get(ref["key"])[0]).hexdigest() == ref["sha256"], ref
        stored = {v["sha256"] for v in result["source_versions"]}
        for r in result["reasons"]:
            for ref in r["source_record_ref"]:
                if ref["key"].startswith("raw/nppes/api/"):
                    assert ref["sha256"] in stored, "every API body used is listed as a source version"
        everything = store.get(outcome.result_key)[0].decode() + "".join(store.get(k)[0].decode("utf-8", "replace") for k in store.list("checks/"))
        everything += "\n".join(logs)
        for value in SECRET.values():
            assert value not in everything, "a field outside the listing schema was kept"
        assert json.loads(logs[-1])["event"] == "check_finished"


@settings(deadline=None, max_examples=40)
@given(world=worlds(), other=worlds())
def test_p2_14_the_same_records_give_the_same_bytes(world, other):
    """P2.14 | Validates: 02:8.1, 02:10.1 | Checked again at the same check time, from stored responses, after another check."""
    listing, records, rows = world
    with tempfile.TemporaryDirectory() as root:
        store = LocalBlobStore(root)
        # One registry for all three checks: the same request always gets the same answer, as within one day of NPPES.
        known = {r["number"] for r in records}
        population = records + [r for r in other[1] if r["number"] not in known]
        first, _ = check(listing, records, rows, store=store, api=FakeApi(population))
        check(other[0], other[1], rows, store=store, api=FakeApi(population))  # another check writes its own bodies in between
        again, transport = check(listing, records, rows, store=store, api=FakeApi(population))
        a, b = store.get(first.result_key)[0], store.get(again.result_key)[0]
        at = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
        assert a == b, f"results differ near: {a[max(0, at - 120):at + 40]!r} / {b[max(0, at - 120):at + 40]!r}"
        assert first.result_key == again.result_key
        assert transport.urls == [], "the second check reads stored responses"


def _without_listing_refs(reasons: list[dict]) -> list[dict]:
    """The stored listing differs by its NPI field, so its key and hash differ; every other part must be equal."""
    return [{**r, "source_record_ref": [ref if not ref["key"].startswith("checks/") else "listing" for ref in r["source_record_ref"]]}
            for r in reasons]


@settings(deadline=None, max_examples=60)
@given(world=worlds())
def test_p2_1_a_failed_check_digit_is_resolved_by_name_and_adds_nothing(world):
    """P2.1 | Validates: 02:1.3 | Never sent, searched by name, a note, and the same score and reasons as with no NPI (design revision 3)."""
    listing, records, rows = world
    npi = records[0]["number"] if records else luhn_npi("123456789")
    bad = npi[:9] + str((int(npi[9]) + 1) % 10)
    removed = {k: v for k, v in listing.items() if k != "npi"}
    with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b:
        shown, transport = check({**removed, "npi": bad}, records, rows, store=LocalBlobStore(a))
        plain, _ = check(removed, records, rows, store=LocalBlobStore(b))
    assert all("number=" not in url and bad not in url for url in transport.urls), "no request names the NPI shown"
    s, p = shown.result, plain.result
    assert (s["score"], s["label"]) == (p["score"], p["label"])
    assert _without_listing_refs(s["reasons"]) == _without_listing_refs(p["reasons"])
    assert s["npi"] == p["npi"] and p["notes"] == []
    if s["npi_source"] == "resolved":
        assert s["npi"] == npi
        assert s["notes"] == [NOTE_CHECK_DIGIT, NOTE_ONE_DIGIT], "the found NPI is one digit from the one shown"
    else:
        assert s["notes"] == [NOTE_CHECK_DIGIT]


def test_p2_1_a_malformed_listed_npi_carries_its_note_and_is_searched_by_name():
    listing, records, rows = good_world()
    with tempfile.TemporaryDirectory() as root:
        outcome, transport = check({**listing, "npi": "12345"}, records, rows, store=LocalBlobStore(root))
    assert outcome.result["notes"] == [NOTE_NOT_TEN_DIGITS]
    assert outcome.result["npi_source"] == "resolved" and all("number=" not in url for url in transport.urls)


# --- examples -----------------------------------------------------------------------------------------


def good_world():
    npi = luhn_npi("123456789")
    record = nppes_record(npi, first="Ana", last="Lee", taxonomies=[("2084P0800X", DESCS["2084P0800X"])],
                          addresses=[("100 MAIN ST", "AUSTIN", "TX", "787010000", "512-555-0100")], last_updated="2026-09-01")
    listing = {"name": "Ana Lee, MD", "npi": npi, "specialty": "Psychiatrist", "address": "100 Main Street, Austin, TX 78701",
               "phone": "(512) 555-0100", "state": "TX", "last_updated_on": "2026-10-01", "accepting": "accepting"}
    return listing, [record], [(luhn_npi("000000001"), "06/01/2005")]


def test_a_listing_whose_records_all_agree_is_a_records_match_not_verified():
    listing, records, rows = good_world()
    with tempfile.TemporaryDirectory() as root:
        outcome, _ = check(listing, records, rows, store=LocalBlobStore(root))
        assert (outcome.result["score"], outcome.result["label"]) == (0, "RECORDS_MATCH")
        assert "verified" not in json.dumps(outcome.result).lower()


def test_a_check_appends_its_evidence_lines_and_publishes_an_anchor():
    """02:10.2"""
    listing, records, rows = good_world()
    with tempfile.TemporaryDirectory() as root:
        store = LocalBlobStore(root)
        outcome, _ = check(listing, records, rows, store=store)
        lines = [json.loads(store.get(k)[0]) for k in store.list("evidence/chain/")]
        assert [line["kind"] for line in lines] == ["deactivation-file", "nppes-response", "ghost-check"]
        assert lines[-1]["ref"] == outcome.result_key
        assert outcome.run["anchor_seq"] == 2 and outcome.run["anchor_error"] is None
        assert store.list("evidence/anchors/")


def test_a_check_from_stored_responses_takes_under_a_second():
    """02:11.3"""
    listing, records, rows = good_world()
    with tempfile.TemporaryDirectory() as root:
        store = LocalBlobStore(root)
        check(listing, records, rows, store=store)
        began = time.perf_counter()
        _, transport = check(listing, records, rows, store=store)
        assert time.perf_counter() - began < 1.0 and transport.urls == []


def test_the_cli_prints_the_sentence_and_json_and_uses_the_exit_codes(tmp_path: Path, capsys):
    """02:12.1, 02:12.2, 02:12.3"""
    listing, records, rows = good_world()
    (tmp_path / "listing.json").write_text(json.dumps(listing), encoding="utf-8")
    (tmp_path / "deact.zip").write_bytes(deactivation_zip(rows))
    nucc = tmp_path / "nucc"
    nucc.mkdir()
    (nucc / "taxonomy-classes-26.1.csv").write_text("code,class,rule\n" + "".join(f"{c},{k},test\n" for c, k in CLASSES.items()), encoding="utf-8")
    common = ["check", "--listing", str(tmp_path / "listing.json"), "--deactivation-file", str(tmp_path / "deact.zip"),
              "--out", str(tmp_path / "out"), "--nucc-dir", str(nucc)]
    transport = FakeTransport(api=FakeApi(records))
    assert main(common, transport=transport, clock=FakeClock(START)) == 0
    printed = capsys.readouterr().out
    assert printed.splitlines()[0] == "Ghost Score 0 (RECORDS_MATCH). 10 reasons; see below."
    assert len(printed.splitlines()) == 11
    assert main([*common, "--json"], transport=transport, clock=FakeClock(START)) == 0
    assert json.loads(capsys.readouterr().out)["label"] == "RECORDS_MATCH"
    (tmp_path / "broken.json").write_text("{not json", encoding="utf-8")
    assert main(["check", "--listing", str(tmp_path / "broken.json"), "--out", str(tmp_path / "out")], transport=transport) == 2
    assert main(["check"], transport=transport) == 2
    without_file = ["check", "--listing", str(tmp_path / "listing.json"), "--out", str(tmp_path / "out")]
    assert main([*without_file, "--deactivation-file", str(tmp_path / "missing.zip")], transport=transport) == 2, "an unreadable file is an invalid argument"
    (tmp_path / "corrupt.zip").write_bytes(b"not a zip")
    assert main([*without_file, "--deactivation-file", str(tmp_path / "corrupt.zip")], transport=transport, clock=FakeClock(START)) == 1


def test_the_cli_reads_the_nucc_classes_from_the_repository_root_whatever_the_working_directory(tmp_path: Path, monkeypatch, capsys):
    """Design revision 3: with no --nucc-dir, the default is <repository root>/docs/sources/nucc, found from the module's own path."""
    nucc = Path(__file__).resolve().parents[2] / "docs" / "sources" / "nucc"
    listing, records, _ = good_world()
    (tmp_path / "listing.json").write_text(json.dumps(listing), encoding="utf-8")
    monkeypatch.chdir(tmp_path)
    args = ["check", "--listing", "listing.json", "--out", "out", "--json"]
    assert main(args, transport=FakeTransport(api=FakeApi(records)), clock=FakeClock(START)) == 0
    result = json.loads(capsys.readouterr().out)
    if (nucc / CLASSES_FILE).exists():
        expected = "nucc-26.1/" + hashlib.sha256((nucc / CLASSES_FILE).read_bytes()).hexdigest()[:12]
        assert result["versions"]["classes"] == expected
    else:
        specialty = next(r for r in result["reasons"] if r["signal"] == "specialty_mismatch")
        assert str(nucc) in specialty["detail"], specialty
