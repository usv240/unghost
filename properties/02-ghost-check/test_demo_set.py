"""Examples over the committed demo set under fixtures/check-demo/ (02:13.2, 02:13.13 to 02:13.20, 02:13.24).

The tests read the committed files only; they never regenerate into the repository. Every value in the demo set is
synthetic: NPIs that start with 3, names and street lines containing Synthetic, phones 555-0100 to 555-0199 and
taxonomy codes that start with SYN. No test touches the network: no_network is on for every test in this file.
"""

from __future__ import annotations

import contextlib
import csv
import hashlib
import io
import json
import re
import shlex
import sys
import zipfile
from pathlib import Path
from urllib.parse import parse_qsl

import pytest
from strategies_02 import luhn_npi
from unghost.check.deactivation import CUMULATIVE_FLOOR, parse_deactivation
from unghost.check.names import split_name
from unghost.check.nppes import lookup_url, search_url
from unghost.cli.main import main

pytestmark = pytest.mark.usefixtures("no_network")

ROOT = Path(__file__).resolve().parents[2]
DEMO = ROOT / "fixtures" / "check-demo"
REPLAY_MANIFEST = DEMO / "replay-synthetic.json"
DEMO_MANIFEST = DEMO / "demo-synthetic.json"
CLASSES = DEMO / "taxonomy-classes-synthetic.csv"
DEACTIVATION = DEMO / "deactivation-synthetic.zip"
GENERATOR = "scripts/check_demo_synthetic.py"
SIDE = ".source.json"
AS_OF = "2026-11-20T12:00:00Z"
URL_REASON = "synthetic, generated, no source"
PREFIX = "uv run unghost "
COMMAND = re.compile(r"uv run unghost check( --[a-z-]+ [A-Za-z0-9_./-]+)+")
NOT_GENERATED = "the demo set is not generated yet; run python scripts/check_demo_synthetic.py (task 11.4)"

# The design's "Demo manifest and commands", in order.
COMMANDS = [
    "uv run unghost check --listing fixtures/check-demo/listings/ghost-deactivated-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-deactivated",
    "uv run unghost check --listing fixtures/check-demo/listings/ghost-no-such-provider-synthetic.json --replay fixtures/check-demo --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/ghost-no-such-provider",
    "uv run unghost check --listing fixtures/check-demo/listings/ghost-specialty-mismatch-synthetic.json --replay fixtures/check-demo --out out/demo/ghost-specialty-mismatch",
    "uv run unghost check --listing fixtures/check-demo/listings/likely-ghost-synthetic.json --replay fixtures/check-demo --out out/demo/likely-ghost",
    "uv run unghost check --listing fixtures/check-demo/listings/records-match-synthetic.json --replay fixtures/check-demo --out out/demo/records-match",
    "uv run unghost check --listing fixtures/check-demo/listings/unknown-two-candidates-synthetic.json --replay fixtures/check-demo --out out/demo/unknown-two-candidates",
]

# The design's "Demo listings and expected outcomes": label, score and the signals that fired.
EXPECTED = {
    "ghost-deactivated": ("GHOST", 90, {"npi_deactivated"}),
    "ghost-no-such-provider": ("GHOST", 90, {"no_such_provider"}),
    "ghost-specialty-mismatch": ("GHOST", 90, {"specialty_mismatch"}),
    "likely-ghost": ("LIKELY_GHOST", 60, {"address_mismatch", "phone_mismatch", "listing_stale", "accepting_old_record"}),
    "records-match": ("RECORDS_MATCH", 0, set()),
    "unknown-two-candidates": ("UNKNOWN", 0, set()),
}
CANDIDATES = ["3000000067", "3000000075"]

# Revision 8 (02:13.24): the two picks of the unknown-two-candidates listing: label, score and the signals that fired.
PICKS = {
    "3000000067": ("RECORDS_MATCH", 0, set()),
    "3000000075": ("UNKNOWN", 35, {"address_mismatch", "phone_mismatch"}),
}


def pick_listing(npi: str) -> str:
    return f"fixtures/check-demo/listings/unknown-two-candidates-pick-{npi}-synthetic.json"


def pick_command(npi: str) -> str:
    return (f"uv run unghost check --listing {pick_listing(npi)} --replay fixtures/check-demo"
            f" --deactivation-file fixtures/check-demo/deactivation-synthetic.zip --out out/demo/unknown-two-candidates-pick-{npi}")


# --- helpers -----------------------------------------------------------------------------------------------


def require(path: Path) -> Path:
    assert path.exists(), f"{path.relative_to(ROOT).as_posix()} is missing: {NOT_GENERATED}"
    return path


def load(path: Path):
    return json.loads(require(path).read_text(encoding="utf-8"))


def demo_files() -> list[Path]:
    require(DEMO)
    files = sorted(p for p in DEMO.rglob("*") if p.is_file())
    assert files, NOT_GENERATED
    return files


def listings() -> dict[Path, dict]:
    paths = sorted(p for p in require(DEMO / "listings").glob("*.json") if not p.name.endswith(SIDE))
    assert len(paths) == 8, [p.name for p in paths]  # six demo listings and two picks (revision 8)
    return {p: load(p) for p in paths}


def replies() -> dict[Path, dict]:
    paths = sorted(p for p in require(DEMO / "replies").glob("*.json") if not p.name.endswith(SIDE))
    assert len(paths) == 7, [p.name for p in paths]  # revision 8 adds the two candidate lookups
    return {p: load(p) for p in paths}


def walk(value, key=None):
    """Every (field name, scalar value) pair in a JSON value, at any depth; list items carry their list's name."""
    if isinstance(value, dict):
        for k, v in value.items():
            yield from walk(v, k)
    elif isinstance(value, list):
        for item in value:
            yield from walk(item, key)
    else:
        yield key, value


def is_synthetic_npi(text: object) -> bool:
    return (isinstance(text, str) and len(text) == 10 and text.isascii() and text.isdigit()
            and luhn_npi(text[:9]) == text and text[0] not in "12")


def has_synthetic(text: object) -> bool:
    # NPPES writes names and streets in capitals, so the word is matched without regard to case.
    return isinstance(text, str) and "synthetic" in text.casefold()


def fictional_phone(text: object) -> bool:
    digits = re.sub(r"[^0-9]", "", text) if isinstance(text, str) else ""
    return len(digits) == 10 and 5550100 <= int(digits[3:]) <= 5550199


@contextlib.contextmanager
def at_root(monkeypatch):
    with monkeypatch.context() as m:
        m.chdir(ROOT)
        yield


def run_command(command: str, out: Path, *extra: str) -> tuple[int, str, str]:
    """A demo command run in-process through main(), with the uv run unghost prefix dropped and --out moved into a
    temporary folder, so the test writes nothing into the repository."""
    assert command.startswith(PREFIX), command
    argv = shlex.split(command[len(PREFIX):])
    argv[argv.index("--out") + 1] = str(out)
    stdout, stderr = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
        code = main(argv + list(extra))
    return code, stdout.getvalue(), stderr.getvalue()


# --- 02:13.15 ------------------------------------------------------------------------------------------------


def test_every_demo_npi_is_synthetic():
    """02:13.15 | Every NPI field (listing npi, results[].number, number= in the replay manifest URLs, column A of the
    Deactivation File) passes the check digit and starts with neither 1 nor 2. NPIs are found by field, not by a
    10-digit pattern, because phones are 10 digits too."""
    found: dict[str, list[str]] = {"listing": [], "reply": [], "manifest": [], "deactivation": []}
    for listing in listings().values():
        if "npi" in listing:
            found["listing"].append(listing["npi"])
    for reply in replies().values():
        found["reply"] += [result["number"] for result in reply["results"]]
    for request in load(REPLAY_MANIFEST)["requests"]:
        query = request["url"].split("?", 1)[1]
        found["manifest"] += [value for name, value in parse_qsl(query) if name == "number"]
    found["deactivation"] += list(parse_deactivation(require(DEACTIVATION).read_bytes()).npis)
    for where, npis in found.items():
        assert npis, f"no NPI found in the {where} files"
        bad = [n for n in npis if not is_synthetic_npi(n)]
        assert bad == [], (where, bad)


# --- 02:13.16 ------------------------------------------------------------------------------------------------


def test_every_name_address_phone_and_identifier_is_synthetic():
    """02:13.16 | Walk every field of every demo listing and recorded reply and check it by its field name: last names,
    organization names and address lines contain Synthetic; phones and faxes are 555-0100 to 555-0199; identifiers
    contain SYN or are synthetic NPIs."""
    checked = {"last name": 0, "address": 0, "phone": 0, "identifier": 0}
    problems = []
    sources = [(p, v, True) for p, v in listings().items()] + [(p, v, False) for p, v in replies().items()]
    for path, value, is_listing in sources:
        name = path.relative_to(DEMO).as_posix()
        if is_listing:
            for first, last in split_name(value["name"]):
                checked["last name"] += 1
                if not has_synthetic(last):
                    problems.append((name, "name", value["name"]))
        for key, text in walk(value):
            if key is None or text is None:
                continue
            if key == "last_name" or key.endswith("_last_name") or key == "organization_name":
                checked["last name"] += 1
                if not has_synthetic(text):
                    problems.append((name, key, text))
            elif key in ("address_1", "address_2") or (is_listing and key == "address"):
                checked["address"] += 1
                if not has_synthetic(text):
                    problems.append((name, key, text))
            elif key in ("telephone_number", "fax_number") or (is_listing and key == "phone"):
                checked["phone"] += 1
                if not fictional_phone(text):
                    problems.append((name, key, text))
            elif key in ("identifier", "license", "endpoint", "number") or (is_listing and key == "npi"):
                checked["identifier"] += 1
                if not (isinstance(text, str) and ("SYN" in text or is_synthetic_npi(text))):
                    problems.append((name, key, text))
    assert problems == []
    assert all(checked.values()), checked


# --- 02:13.17 ------------------------------------------------------------------------------------------------


def test_replies_have_the_v21_shape_and_the_deactivation_file_the_verified_layout():
    """02:13.17 | Every reply has result_count and results[] with number, basic, addresses and taxonomies; every
    taxonomy code is a synthetic class; the Deactivation File passes parse_deactivation and starts by 2005-12-31."""
    with require(CLASSES).open(encoding="utf-8", newline="") as handle:
        codes = {row["code"] for row in csv.DictReader(handle)}
    assert codes and all(code.startswith("SYN") for code in codes), codes
    for path, reply in replies().items():
        assert isinstance(reply["result_count"], int) and isinstance(reply["results"], list), path.name
        assert reply["result_count"] == len(reply["results"]), path.name
        for result in reply["results"]:
            assert {"number", "basic", "addresses", "taxonomies"} <= set(result), (path.name, sorted(result))
            assert {t["code"] for t in result["taxonomies"]} <= codes, path.name
    data = require(DEACTIVATION).read_bytes()
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        assert [i.filename for i in archive.infolist()] == ["deactivation-synthetic.xlsx"]
    index = parse_deactivation(data)
    assert index.earliest == "2005-06-01" and index.cumulative
    assert index.earliest <= CUMULATIVE_FLOOR.isoformat()
    assert index.as_of == "2026-11-09"
    assert dict(zip(index.npis, (e.date for e in index.entries))) == {"3000000018": "2025-03-14", "3000000083": "2005-06-01"}


# --- 02:13.13 and 02:13.14 -------------------------------------------------------------------------------------


def test_every_demo_file_is_named_synthetic_and_has_a_synthetic_sidecar():
    """02:13.13 | Every file name contains synthetic; every file other than a sidecar has a sidecar in the synthetic form:
    synthetic true, source_url null with its reason, the file's SHA-256, created_at equal to as_of and the generator path
    (no generator SHA-256). There is no README inside the demo set."""
    files = demo_files()
    assert not (DEMO / "README.md").exists()
    assert [p.name for p in files if "synthetic" not in p.name] == []
    data_files = [p for p in files if not p.name.endswith(SIDE)]
    assert len(data_files) == 2 + 1 + 1 + 8 + 7, [p.relative_to(DEMO).as_posix() for p in data_files]
    for path in data_files:
        sidecar = load(path.with_name(path.name + SIDE))
        assert sidecar == {
            "synthetic": True,
            "source_url": None,
            "source_url_reason": URL_REASON,
            "source_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            "created_at": AS_OF,
            "generator_path": GENERATOR,
        }, path.name
    assert (ROOT / GENERATOR).is_file()
    for sidecar in (p for p in files if p.name.endswith(SIDE)):
        assert sidecar.with_name(sidecar.name[: -len(SIDE)]).is_file(), sidecar.name


def _fixture_check(monkeypatch, fixtures: Path):
    sys.path.insert(0, str(ROOT / "scripts" / "kiro"))
    try:
        import fixture_check
    finally:
        sys.path.pop(0)
    monkeypatch.setattr(fixture_check, "FIXTURES", fixtures)
    monkeypatch.setattr(fixture_check, "RAW", fixtures / "puf" / "raw")
    return fixture_check


def _synthetic_pair(folder: Path, name: str) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / name
    path.write_bytes(b'{"result_count":0,"results":[]}\n')
    sidecar = {"synthetic": True, "source_url": None, "source_url_reason": URL_REASON, "created_at": AS_OF,
               "source_sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "generator_path": GENERATOR}
    path.with_name(name + SIDE).write_text(json.dumps(sidecar), encoding="utf-8")
    return path


def test_the_synthetic_sidecar_form_is_accepted_only_under_check_demo(tmp_path: Path, monkeypatch):
    """02:13.13 | fixture_check accepts a sidecar with source_url null only under fixtures/check-demo/; the same pair
    anywhere else is reported as a problem naming source_url."""
    fixtures = tmp_path / "fixtures"
    checker = _fixture_check(monkeypatch, fixtures)
    inside = _synthetic_pair(fixtures / "check-demo" / "replies", "reply-empty-synthetic.json")
    outside = _synthetic_pair(fixtures / "index", "index-synthetic.json")
    assert checker.check_paths([inside, inside.with_name(inside.name + SIDE)]) == []
    problems = checker.check_paths([outside, outside.with_name(outside.name + SIDE)])
    assert problems and all("source_url" in p for p in problems), problems


def test_the_fixture_validator_accepts_the_demo_set(monkeypatch):
    """02:13.14 | fixture_check over every file of the demo set reports no problem; the content itself is checked by the
    02:13.15 to 02:13.18 examples, not by regenerating it."""
    checker = _fixture_check(monkeypatch, ROOT / "fixtures")
    assert checker.check_paths(demo_files()) == []


# --- 02:13.2, 02:13.18, 02:13.19, 02:13.20 -----------------------------------------------------------------------


def test_the_demo_manifest_lists_the_six_documented_commands():
    """02:13.19 | One entry per demo listing, in the design's order, each a single shell-safe line that gives --replay,
    the Deactivation File only where the outcome needs it, and its own --out under out/demo/."""
    manifest = load(DEMO_MANIFEST)
    assert manifest["as_of"] == AS_OF == load(REPLAY_MANIFEST)["as_of"]
    entries = manifest["listings"]
    assert [e["id"] for e in entries] == list(EXPECTED)
    assert [e["command"] for e in entries] == COMMANDS
    for entry in entries:
        command = entry["command"]
        assert COMMAND.fullmatch(command), command
        assert "\n" not in command and "--replay fixtures/check-demo" in command
        assert f"--listing {entry['listing']}" in command and (ROOT / entry["listing"]).is_file()
        assert ("--deactivation-file" in command) == (entry["id"] in ("ghost-deactivated", "ghost-no-such-provider"))
        label, score, _ = EXPECTED[entry["id"]]
        assert (entry["expected_label"], entry["expected_score"]) == (label, score)
        assert entry["expected_first_line"] == f"Ghost Score {score} ({label}). 10 reasons; see below."


def test_the_replay_manifest_records_exactly_the_requests_the_client_sends():
    """02:13.1, 02:13.15, 02:13.24 | Seven lookups by number (two for the picks, revision 8) and one name search, built
    with lookup_url, search_url and split_name, so the manifest records exactly what the client sends; the empty reply
    is named twice."""
    requests = load(REPLAY_MANIFEST)["requests"]
    (first, last), = split_name("Jordan Synthetic")
    search = search_url({"first_name": first, "last_name": last, "state": "OR"})
    expected = [lookup_url(n) for n in ("3000000018", "3000000026", "3000000034", "3000000042", "3000000059", *CANDIDATES)] + [search]
    assert len(requests) == 8
    assert sorted(r["url"] for r in requests) == sorted(expected)
    replies_named = [r["reply"] for r in requests]
    assert replies_named.count("replies/reply-empty-synthetic.json") == 2
    for request in requests:
        assert request["sha256"] == hashlib.sha256((DEMO / request["reply"]).read_bytes()).hexdigest()


@pytest.mark.parametrize("index", range(6), ids=list(EXPECTED))
def test_each_demo_command_runs_offline_and_gives_its_expected_outcome(index, tmp_path: Path, monkeypatch, no_network):
    """02:13.2, 02:13.18, 02:13.20 | Each demo command, run in-process from the repository root with no_network on (and
    only on), exits 0 with zero socket calls; its first stdout line is the manifest's; the label, score and fired signals
    are the design's "Demo listings" table."""
    entry = load(DEMO_MANIFEST)["listings"][index]
    label, score, fired = EXPECTED[entry["id"]]
    with at_root(monkeypatch):
        code, out, err = run_command(entry["command"], tmp_path / "out")
        assert code == 0, err
        assert out.splitlines()[0] == entry["expected_first_line"]
        code, out, err = run_command(entry["command"], tmp_path / "out", "--json")
        assert code == 0, err
    result = json.loads(out)
    assert (result["label"], result["score"]) == (label, score)
    assert {r["signal"] for r in result["reasons"] if r["status"] == "fired"} == fired
    assert result["replay"]["recorded"] is True and result["checked_at"] == AS_OF
    if entry["id"] == "ghost-deactivated":
        reason = next(r for r in result["reasons"] if r["signal"] == "npi_deactivated")
        assert "2025-03-14" in reason["detail"], reason["detail"]
        assert reason["deactivated_on"] == "2025-03-14"  # revision 8, 02:3.7
    for reason in result["reasons"]:
        if not (reason["signal"] == "npi_deactivated" and reason["status"] == "fired"):
            assert "deactivated_on" not in reason, reason
    if entry["id"] == "unknown-two-candidates":
        resolution = result["resolution"]
        assert resolution["status"] == "ambiguous" and resolution["total"] == 2
        assert [c["npi"] for c in resolution["candidates"]] == CANDIDATES
    assert no_network == []


# --- 02:13.24 (revision 8) ------------------------------------------------------------------------------------------


def test_the_demo_manifest_lists_the_two_picks():
    """02:13.24 | The unknown-two-candidates entry lists both picks, in NPI order: the NPI, the pick listing, the one
    shell-safe command with the demo Deactivation File, and the expected label, score and first line. Each pick listing
    is the unknown-two-candidates listing with npi set; each new reply is that candidate's record in the search reply."""
    entry = next(e for e in load(DEMO_MANIFEST)["listings"] if e["id"] == "unknown-two-candidates")
    picks = entry["picks"]
    assert [p["npi"] for p in picks] == CANDIDATES
    base = load(ROOT / entry["listing"])
    search = load(DEMO / "replies" / "reply-search-jordan-synthetic.json")["results"]
    for pick in picks:
        npi = pick["npi"]
        label, score, _ = PICKS[npi]
        assert pick["listing"] == pick_listing(npi)
        assert pick["command"] == pick_command(npi) and COMMAND.fullmatch(pick["command"]), pick["command"]
        assert (pick["expected_label"], pick["expected_score"]) == (label, score)
        assert pick["expected_first_line"] == f"Ghost Score {score} ({label}). 10 reasons; see below."
        assert load(ROOT / pick["listing"]) == {**base, "npi": npi}
        reply = load(DEMO / "replies" / f"reply-{npi}-synthetic.json")
        assert reply == {"result_count": 1, "results": [next(r for r in search if r["number"] == npi)]}


@pytest.mark.parametrize("npi", CANDIDATES)
def test_each_pick_runs_offline_and_gives_its_expected_outcome(npi, tmp_path: Path, monkeypatch, no_network):
    """02:13.24, 02:3.7 | Each pick command, run in-process from the repository root with no_network on (and only on),
    exits 0 with zero socket calls and gives the manifest's first line, label and score: RECORDS_MATCH 0 for 3000000067
    and UNKNOWN 35 for 3000000075. Neither NPI is in the Deactivation File, so no reason carries deactivated_on."""
    entry = next(e for e in load(DEMO_MANIFEST)["listings"] if e["id"] == "unknown-two-candidates")
    pick = next(p for p in entry["picks"] if p["npi"] == npi)
    label, score, fired = PICKS[npi]
    with at_root(monkeypatch):
        code, out, err = run_command(pick["command"], tmp_path / "out")
        assert code == 0, err
        assert out.splitlines()[0] == pick["expected_first_line"]
        code, out, err = run_command(pick["command"], tmp_path / "out", "--json")
        assert code == 0, err
    result = json.loads(out)
    assert (result["label"], result["score"]) == (label, score)
    assert {r["signal"] for r in result["reasons"] if r["status"] == "fired"} == fired
    assert result["npi"] == npi and result["npi_source"] == "listed"
    assert all("deactivated_on" not in r for r in result["reasons"])
    assert no_network == []


def test_the_readme_lists_the_demo_commands_character_for_character():
    """02:13.20 | The README lines that start with uv run unghost check are the demo manifest's commands, in order."""
    commands = [e["command"] for e in load(DEMO_MANIFEST)["listings"]]
    readme = (ROOT / "README.md").read_text(encoding="utf-8").splitlines()
    assert [line for line in readme if line.startswith("uv run unghost check")] == commands
