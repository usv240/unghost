"""`unghost check --report` (spec 04 task 16.11, 04:24.5, 04:24.6). Example tests.

The result is the synthetic command line result the page tests use
(apps/web/test/fixtures/unknown-two-candidates-pick-3000000067-unrecorded-result-synthetic.json), given each label,
with every reason fired for the two report labels. Words are read from content/, never typed here. The byte for byte
comparison with the page's report for every demo listing is apps/web/e2e/parity.spec.ts (04:24.7).
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest
from unghost.cli import main as cli
from unghost.cli.report import ReportWordsMissing, load_words, report_text

ROOT = Path(__file__).resolve().parents[3]
CONTENT = ROOT / "content" / "haunted-directory"
RESULT = json.loads((ROOT / "apps/web/test/fixtures/unknown-two-candidates-pick-3000000067-unrecorded-result-synthetic.json")
                    .read_text(encoding="utf-8"))
REPORT = json.loads((CONTENT / "report.json").read_text(encoding="utf-8"))
PAGE = json.loads((CONTENT / "page.json").read_text(encoding="utf-8"))
SIGNALS = json.loads((CONTENT / "signals.json").read_text(encoding="utf-8"))
FILES = ("report.json", "labels.json", "signals.json", "sources.json", "dates.json", "page.json")


def _with(label: str, *, recorded: bool = True) -> dict:
    result = json.loads(json.dumps(RESULT))
    result["label"] = label
    if label in ("GHOST", "LIKELY_GHOST"):
        for r in result["reasons"]:
            r["status"] = "fired"
    result["replay"] = {**result["replay"], "recorded": True} if recorded else None
    return result


@pytest.mark.parametrize("label", ["GHOST", "LIKELY_GHOST"])
def test_report_for_a_ghost_label(label):
    """04:24.5 | The report of a GHOST or LIKELY_GHOST result: the sample marker, the score words, every fired reason,
    the legal sentence and the disclaimer, in the page's blocks."""
    text = report_text(_with(label), load_words(ROOT))
    blocks = text.split("\n\n")
    assert blocks[0] == REPORT["sampleMarker"]
    assert PAGE["card"]["reportScore"].replace("{score}", str(RESULT["score"])) in text
    for r in RESULT["reasons"]:
        assert SIGNALS[r["signal"]] in text
    assert blocks[-2] == REPORT["legalSentence"]
    assert blocks[-1] == REPORT["disclaimer"] + "\n"


def test_a_live_result_has_no_sample_marker():
    """04:24.5 | A live result (no replay) does not start with the sample marker."""
    text = report_text(_with("GHOST", recorded=False), load_words(ROOT))
    assert not text.startswith(REPORT["sampleMarker"])
    assert REPORT["sampleMarker"] not in text


@pytest.mark.parametrize(("label", "key"), [("RECORDS_MATCH", "noReportRecordsMatch"), ("UNKNOWN", "noReportUnknown")])
def test_no_report_line_for_the_other_labels(label, key):
    """04:24.5 | RECORDS_MATCH and UNKNOWN print the page's no-report line, and no report."""
    assert report_text(_with(label), load_words(ROOT)) == REPORT[key] + "\n"


@pytest.mark.parametrize("missing", FILES)
def test_a_missing_word_file_is_named(tmp_path, missing):
    """04:24.6 | With one content file missing, loading the words fails with a message naming that file."""
    target = tmp_path / "content" / "haunted-directory"
    target.mkdir(parents=True)
    for name in FILES:
        if name != missing:
            shutil.copy(CONTENT / name, target / name)
    with pytest.raises(ReportWordsMissing) as caught:
        load_words(tmp_path)
    assert f"content/haunted-directory/{missing}" in str(caught.value)


def _listing_block(report: str) -> list[str]:
    """The lines of the listing block: the second block after the sample marker."""
    return report.split("\n\n")[1].split("\n")


def test_every_listing_field_prints_in_plain_words(tmp_path, monkeypatch, capfdbinary):
    """04:10.14 | A listing with only a name, an NPI and a state prints one line per field in the card's order, the
    missing ones as not listed, and no field object or derived key."""
    monkeypatch.chdir(ROOT)
    code = cli.main(["check", "--listing", "apps/web/test/fixtures/ghost-missing-fields-listing-synthetic.json",
                     "--replay", "fixtures/check-demo", "--deactivation-file", "fixtures/check-demo/deactivation-synthetic.zip",
                     "--out", str(tmp_path / "out"), "--report"])
    out = capfdbinary.readouterr().out.decode("utf-8")
    assert code in (0, 1)
    report = out.partition("\n\n")[2]
    words, missing, not_listed = PAGE["listing"], PAGE["listing"]["missing"], PAGE["listing"]["notListed"]
    assert _listing_block(report) == [
        "Casey Synthetic",
        missing["specialty"],
        missing["address"],
        missing["phone"],
        "OR",
        words["npi"].replace("{npi}", "3000000026"),
        words["lastUpdated"].replace("{date}", not_listed),
        words["accepting"].replace("{accepting}", not_listed),
    ]
    assert '{"raw"' not in report


def test_a_full_listing_prints_its_raw_values_in_the_card_order():
    """04:10.14 | Each field prints its raw value, the date in the UI form; the derived keys are not printed."""
    result = _with("GHOST")
    raw = {"name": "Casey  Synthetic", "specialty": "Psychologist", "address": "202 Synthetic Ave, Portland, OR 97201",
           "phone": "(503) 555-0102", "state": "or", "npi": "3000000026", "last_updated_on": "2026-10-01",
           "accepting": "Accepting"}
    result["listing"] = {k: {"raw": v, "reason": None, "value": v} for k, v in reversed(list(raw.items()))}
    result["listing"]["address_key"] = "202 SYNTHETIC AVE|PORTLAND|OR|97201"
    result["listing"]["phone_digits"] = "5035550102"
    words = PAGE["listing"]
    assert _listing_block(report_text(result, load_words(ROOT))) == [
        "Casey  Synthetic", "Psychologist", "202 Synthetic Ave, Portland, OR 97201", "(503) 555-0102", "or",
        words["npi"].replace("{npi}", "3000000026"), words["lastUpdated"].replace("{date}", "Oct 1, 2026"),
        words["accepting"].replace("{accepting}", "Accepting"),
    ]


def test_the_command_prints_the_report_after_the_verdict(tmp_path, monkeypatch, capfdbinary):
    """04:24.5 | `unghost check --report` on a replay demo listing prints the verdict, a blank line and the report."""
    monkeypatch.chdir(ROOT)
    code = cli.main(["check", "--listing", "fixtures/check-demo/listings/ghost-deactivated-synthetic.json",
                     "--replay", "fixtures/check-demo", "--deactivation-file", "fixtures/check-demo/deactivation-synthetic.zip",
                     "--out", str(tmp_path / "out"), "--report"])
    out = capfdbinary.readouterr().out.decode("utf-8")
    assert code == 0
    verdict, _, report = out.partition("\n\n")
    assert verdict.startswith("Ghost Score 90 (GHOST).")
    assert report.startswith(REPORT["sampleMarker"] + "\n")
    assert report.endswith(REPORT["disclaimer"] + "\n")
    assert "\r" not in out


def test_the_command_refuses_before_checking_when_a_word_file_is_missing(tmp_path, monkeypatch, capsys):
    """04:24.6 | Run from a folder with no content/, `--report` exits 2 naming the file and writes nothing."""
    listing = tmp_path / "listing.json"
    listing.write_text((ROOT / "fixtures/check-demo/listings/records-match-synthetic.json").read_text(encoding="utf-8"), encoding="utf-8")
    monkeypatch.chdir(tmp_path)
    code = cli.main(["check", "--listing", str(listing), "--replay", str(ROOT / "fixtures/check-demo"),
                     "--out", str(tmp_path / "out"), "--report"])
    assert code == 2
    assert "content/haunted-directory/report.json" in capsys.readouterr().err
    assert not (tmp_path / "out").exists()
