"""P4.12 and the examples of the Build_Panel extractor (spec 04 task 8.1, design "Build panel").

Validates: 04:19.2, 04:19.3, 04:19.4, 04:19.5, 04:19.7, 04:19.8, 04:19.10, 04:19.11, 04:19.12.

Contract fixed here for task 8.2, in scripts/web/build_evidence.py:
- parse_rows(text): the data rows of the evidence table (every line starting with "|" after the
  header and separator rows), in file order, each {"timestamp", "kind", "ref", "sentence"}. Cells
  split on "|" not preceded by a backslash; "\\|" reads as "|"; cells are stripped, so CRLF and
  trailing whitespace change nothing; the backticks around the reference are removed.
- revision_count(text): the number of rows of the table under the file's "## Revision history"
  heading whose first cell, stripped, is a whole number; None when the file has no such table.
- extract(evidence, spec_files, commit): the build-evidence.json object of the design, with
  "pbtFailures" {"count", "sources": [".kiro/EVIDENCE.md"]}, "specRevisions" {"count", "perFile"
  sorted by path, only files with a revision table}, "lastRows" the last ten rows in file order,
  "commit". It raises ShipRefused naming each row and the kind of finding when pii_lint.scan_text
  finds anything in the shipped rows, or a shipped row holds a user-home path or a NUCC code.
- main(argv, env, repo): reads .kiro/EVIDENCE.md and every .kiro/specs/*/{requirements,design,
  tasks}.md from HEAD with git; on a working copy that differs, prints one warning naming every
  such file to stderr and goes on when env CI is not "true", or exits 1 naming them and writes
  nothing when it is; writes --out as JSON and exits 0 otherwise; exits 1 and writes nothing on
  ShipRefused.

Planted values are assembled from parts, so this file holds none for the pre-commit linter.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from hypothesis import example, given
from hypothesis import strategies as st

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "web"))
sys.path.insert(0, str(ROOT / "scripts" / "kiro"))

import build_evidence as be

HEADER = "| Timestamp (UTC) | Kind | Reference | What happened |\n|---|---|---|---|\n"
KINDS = ["spec", "property", "hook", "crew", "pbt-failure", "surface", "task",
         "pbt-failures", "pbt_failure", "PBT-FAILURE", "xpbt-failure"]

PLANTED = {
    "email": "pat.q" + "@" + "mailhost" + ".net",
    "ssn": "123" + "-45-" + "6789",
    "phone": "(206) " + "555-" + "2200",
    "home-windows": "C:" + "\\Users\\" + "pat\\notes.txt",
    "home-linux": "/" + "home/" + "pat/notes.txt",
    "home-mac": "/" + "Users/" + "pat/notes.txt",
    "nucc": "207" + "Q00000" + "X",
}

safe_text = st.text(
    # No digits (so no accidental phone, SSN or NUCC code), no pipe, backtick, backslash or "@".
    alphabet=st.characters(min_codepoint=0x20, max_codepoint=0x7E, blacklist_characters="|`\\@0123456789"),
    min_size=1, max_size=40,
).map(str.strip).filter(lambda s: s != "")


@st.composite
def cells(draw) -> str:
    """Cell text that may hold an escaped pipe."""
    parts = draw(st.lists(safe_text, min_size=1, max_size=3))
    return " \\| ".join(parts) if draw(st.booleans()) else parts[0]


@st.composite
def evidence_rows(draw):
    rows = []
    for i in range(draw(st.integers(0, 25))):
        rows.append({
            "timestamp": f"2026-11-{(i % 28) + 1:02d}T{i % 24:02d}:00:00Z",
            "kind": draw(st.sampled_from(KINDS)),
            "ref": draw(cells()),
            "sentence": draw(cells()),
        })
    return rows


def render(rows, crlf: bool, trailing: bool) -> str:
    end = " " * trailing + ("\r\n" if crlf else "\n")
    lines = ["# Kiro evidence log", "", "Append-only.", ""]
    lines += [HEADER.rstrip("\n").split("\n")[0], "|---|---|---|---|"]
    for r in rows:
        lines.append(f"| {r['timestamp']} | {r['kind']} | `{r['ref']}` | {r['sentence']} |")
    return end.join(lines) + end


def unescape(s: str) -> str:
    return s.replace("\\|", "|")


@st.composite
def revision_file(draw):
    """A spec file with a revision table of whole and non-whole first cells, or none."""
    if draw(st.booleans()) and draw(st.booleans()):
        return "# Spec\n\nNo revisions here.\n", None
    firsts = draw(st.lists(st.sampled_from(["1", "2", "10", " 3 ", "2a", "1.5", "x", "", "-1"]), max_size=8))
    lines = ["# Spec", "", "## Revision history", "", "| Revision | Date | Change |", "|---|---|---|"]
    lines += [f"| {f} | Nov 1, 2026 | change |" for f in firsts]
    lines += ["", "## Other", "", "| 7 | not a revision |"]
    whole = sum(1 for f in firsts if f.strip().isdigit())
    return "\n".join(lines) + "\n", whole


spec_set = st.dictionaries(
    st.sampled_from([f".kiro/specs/0{n}-s/{f}.md" for n in (1, 2, 4) for f in ("requirements", "design", "tasks")]),
    revision_file(), max_size=9,
)

COMMIT = "0123456789abcdef0123456789abcdef01234567"


@given(rows=evidence_rows(), specs=spec_set, crlf=st.booleans(), trailing=st.booleans())
@example(rows=[{"timestamp": "2026-11-01T00:00:00Z", "kind": "pbt-failures", "ref": "a \\| b", "sentence": "c"}],
         specs={}, crlf=True, trailing=True)
def test_p4_12_build_panel_counts_match_the_files(rows, specs, crlf, trailing):
    """P4.12 | Validates: 04:19.3, 04:19.4, 04:19.5, 04:19.11, 04:19.12 | Counts, the last ten rows and the ship gate."""
    text = render(rows, crlf, trailing)
    parsed = be.parse_rows(text)
    assert [(r["kind"], r["ref"], r["sentence"]) for r in parsed] == [
        (r["kind"].strip(), unescape(r["ref"]), unescape(r["sentence"])) for r in rows]

    out = be.extract(text, {p: t for p, (t, _) in specs.items()}, COMMIT)
    assert out["commit"] == COMMIT
    assert out["pbtFailures"] == {"count": sum(1 for r in rows if r["kind"] == "pbt-failure"), "sources": [".kiro/EVIDENCE.md"]}
    per = [{"path": p, "count": n} for p, (_, n) in sorted(specs.items()) if n is not None]
    assert out["specRevisions"] == {"count": sum(x["count"] for x in per), "perFile": per}
    assert [r["timestamp"] for r in out["lastRows"]] == [r["timestamp"] for r in rows[-10:]]
    assert len(out["lastRows"]) == min(10, len(rows))


@given(rows=evidence_rows(), planted=st.sampled_from(sorted(PLANTED)), where=st.sampled_from(["ref", "sentence"]),
       age=st.integers(0, 9))
def test_p4_12_nothing_ships_with_a_finding_in_a_shipped_row(rows, planted, where, age):
    """P4.12 | Validates: 04:19.11, 04:19.12 | A pii_lint match, a user-home path or a NUCC code in a shipped row refuses the build."""
    rows = rows + [{"timestamp": "2026-11-30T00:00:00Z", "kind": "task", "ref": "r", "sentence": "s"} for _ in range(10)]
    target = rows[-1 - age]
    target[where] = f"{target[where]} {PLANTED[planted]}"
    with pytest.raises(be.ShipRefused) as refused:
        be.extract(render(rows, False, False), {}, COMMIT)
    labels = " ".join(f"{row} {kind}" for row, kind in refused.value.findings)
    assert target["timestamp"] in labels


@given(rows=evidence_rows(), planted=st.sampled_from(sorted(PLANTED)))
def test_p4_12_a_finding_outside_the_last_ten_rows_ships_nothing_of_it(rows, planted):
    """P4.12 | Validates: 04:19.10, 04:19.11 | Only the last ten rows ship, so a finding in an older row is not shipped and refuses nothing."""
    old = {"timestamp": "2026-10-01T00:00:00Z", "kind": "task", "ref": "r", "sentence": PLANTED[planted]}
    newer = [{"timestamp": f"2026-11-30T00:00:{i:02d}Z", "kind": "task", "ref": "r", "sentence": "s"} for i in range(10)]
    out = be.extract(render([old, *rows, *newer], False, False), {}, COMMIT)
    shipped = json.dumps(out)
    assert PLANTED[planted].replace("\\", "\\\\") not in shipped and PLANTED[planted] not in shipped


# ---------------------------------------------------------------- examples in a temporary repository

def git(repo: Path, *args: str) -> str:
    return subprocess.run(["git", *args], cwd=repo, check=True, capture_output=True, text=True,
                          env={"GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t" + "@" + "example.org",
                               "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t" + "@" + "example.org",
                               "PATH": os.environ["PATH"], "SYSTEMROOT": os.environ.get("SYSTEMROOT", "")}).stdout


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    git(tmp_path, "init", "-q", "-b", "main")
    (tmp_path / ".kiro" / "specs" / "04-x").mkdir(parents=True)
    rows = [{"timestamp": f"2026-11-0{i}T00:00:00Z", "kind": "pbt-failure" if i % 2 else "task", "ref": f"r{i}", "sentence": f"s{i}"} for i in range(1, 4)]
    (tmp_path / ".kiro" / "EVIDENCE.md").write_text(render(rows, False, False), encoding="utf-8")
    (tmp_path / ".kiro" / "specs" / "04-x" / "requirements.md").write_text(
        "# R\n\n## Revision history\n\n| Revision | Date |\n|---|---|\n| 1 | Nov 1 |\n| 2 | Nov 2 |\n", encoding="utf-8")
    (tmp_path / ".kiro" / "specs" / "04-x" / "design.md").write_text(
        "# D\n\n## Revision history\n\n| Revision | Date |\n|---|---|\n| 1 | Nov 1 |\n", encoding="utf-8")
    git(tmp_path, "add", "-A")
    git(tmp_path, "commit", "-q", "-m", "c")
    return tmp_path


def run(repo: Path, ci: bool, capsys) -> tuple[int, str, Path]:
    out = repo / "out" / "build-evidence.json"
    code = be.main(["--out", str(out)], env={"CI": "true"} if ci else {}, repo=repo)
    return code, capsys.readouterr().err, out


def test_reads_head_and_writes_one_static_file(repo, capsys):
    """04:19.2, 04:19.7, 04:19.8 | With a clean working copy the counts, sources and commit come from HEAD, with no warning."""
    for ci in (False, True):
        code, err, out = run(repo, ci, capsys)
        assert code == 0 and err == ""
        data = json.loads(out.read_text(encoding="utf-8"))
        assert data["commit"] == git(repo, "rev-parse", "HEAD").strip()
        assert data["pbtFailures"]["count"] == 2
        assert data["specRevisions"] == {"count": 3, "perFile": [
            {"path": ".kiro/specs/04-x/design.md", "count": 1}, {"path": ".kiro/specs/04-x/requirements.md", "count": 2}]}
        assert sorted(data) == ["commit", "lastRows", "pbtFailures", "specRevisions"]


def test_an_uncommitted_row_changes_nothing_and_warns_naming_both_files(repo, capsys):
    """04:19.7 | Locally: one warning naming each differing file, exit 0, and the committed copies used."""
    with (repo / ".kiro" / "EVIDENCE.md").open("a", encoding="utf-8") as f:
        f.write("| 2026-11-09T00:00:00Z | pbt-failure | `new` | uncommitted |\n")
    with (repo / ".kiro" / "specs" / "04-x" / "design.md").open("a", encoding="utf-8") as f:
        f.write("| 2 | Nov 2 |\n")
    code, err, out = run(repo, False, capsys)
    assert code == 0
    assert err.count("\n") == 1 and ".kiro/EVIDENCE.md" in err and ".kiro/specs/04-x/design.md" in err
    data = json.loads(out.read_text(encoding="utf-8"))
    assert data["pbtFailures"]["count"] == 2 and data["specRevisions"]["count"] == 3
    assert all(r["sentence"] != "uncommitted" for r in data["lastRows"])


def test_in_ci_a_difference_fails_and_writes_nothing(repo, capsys):
    """04:19.7 | In CI: exit non-zero, naming both files, and no output file."""
    (repo / ".kiro" / "EVIDENCE.md").write_text("changed\n", encoding="utf-8")
    (repo / ".kiro" / "specs" / "04-x" / "requirements.md").write_text("changed\n", encoding="utf-8")
    code, err, out = run(repo, True, capsys)
    assert code != 0
    assert ".kiro/EVIDENCE.md" in err and ".kiro/specs/04-x/requirements.md" in err
    assert not out.exists()


def test_a_finding_in_a_shipped_row_fails_naming_the_row_and_writes_nothing(repo, capsys):
    """04:19.11 | The build names the row and the kind of finding, and publishes nothing."""
    with (repo / ".kiro" / "EVIDENCE.md").open("a", encoding="utf-8") as f:
        f.write(f"| 2026-11-09T00:00:00Z | task | `r` | reach {PLANTED['email']} |\n")
    git(repo, "commit", "-qam", "row")
    code, err, out = run(repo, False, capsys)
    assert code != 0 and "2026-11-09T00:00:00Z" in err and "email" in err
    assert not out.exists()


def test_only_the_counts_and_ten_rows_ship(repo, capsys):
    """04:19.10 | No other row and no copy of the whole file."""
    with (repo / ".kiro" / "EVIDENCE.md").open("a", encoding="utf-8") as f:
        for i in range(20):
            f.write(f"| 2026-11-20T00:00:{i:02d}Z | task | `r` | row {i} |\n")
    git(repo, "commit", "-qam", "rows")
    code, _, out = run(repo, False, capsys)
    assert code == 0
    text = out.read_text(encoding="utf-8")
    assert [r["sentence"] for r in json.loads(text)["lastRows"]] == [f"row {i}" for i in range(10, 20)]
    assert "row 9" not in text and "Append-only" not in text and "s1" not in text
