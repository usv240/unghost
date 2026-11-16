"""Turn property test failures into Kiro evidence (hook: pbt-failure-to-evidence).

Runs after shell commands (PostToolUse). It reads JUnit XML reports written by the test
runners into reports/junit/ (pytest `--junitxml=reports/junit/pytest.xml`, Vitest's junit
reporter to reports/junit/vitest.xml). Reports not changed since the last run are skipped.

A failure is logged when:
  - the test names a property: pytest functions `test_p<spec>_<n>_...` or a test name
    starting with `P<spec>.<n>` (see .kiro/steering/testing.md), and
  - it is a real counterexample, not the expected red phase of test-first work and not a
    problem with the test itself: failures raised as NotImplementedError, ImportError or
    ModuleNotFoundError, and Hypothesis FailedHealthCheck, Unsatisfiable or InvalidArgument
    errors, are skipped.

Each new (property, counterexample) pair gets one `pbt-failure` line in .kiro/EVIDENCE.md
with the commit. A GitHub issue is opened with the gh CLI when the repository has a
GitHub remote and gh is signed in; otherwise the line says no issue was opened.
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET

import evidence
from _common import ROOT, STATE_DIR, read_hook_input_within, short_commit, trace

REPORTS = ROOT / "reports" / "junit"
STATE = STATE_DIR / "pbt-evidence.json"
PY_NAME = re.compile(r"test_p(\d+)_(\d+)(?:_|$)")
TS_NAME = re.compile(r"\bP(\d+)\.(\d+)\b")
VALIDATES = re.compile(r"Validates:\s*([0-9:.,\s]+)")
# Failures that say nothing about the code under test: the red phase of test-first work,
# and Hypothesis rejecting the test itself (too much filtering, no valid inputs, bad arguments).
NOT_A_BUG = re.compile(
    r"\b(NotImplementedError|ModuleNotFoundError|ImportError|FailedHealthCheck|Unsatisfiable|InvalidArgument)\b"
)
COUNTEREXAMPLE = re.compile(r"(Falsifying (?:explicit )?example:.*?)(?:\n\s*\n|$)|(Counterexample:\s*\[.*?\])", re.S)


def property_id(name: str, classname: str) -> str | None:
    for pattern in (PY_NAME, TS_NAME):
        for text in (name, classname):
            match = pattern.search(text)
            if match:
                return f"P{int(match[1])}.{int(match[2])}"
    return None


def failures(report_text: str):
    root = ET.fromstring(report_text)
    for case in root.iter("testcase"):
        for node in list(case.findall("failure")) + list(case.findall("error")):
            yield case.get("name", ""), case.get("classname", ""), (node.get("message") or "") + "\n" + (node.text or "")


def load_state() -> dict:
    try:
        return json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"mtimes": {}, "seen": []}


def save_state(state: dict) -> None:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state, indent=2), encoding="utf-8")


def open_issue(prop: str, test: str, example: str, commit: str) -> str:
    gh = shutil.which("gh")
    if not gh:
        return "no issue opened (gh CLI not found)"
    remote = subprocess.run(["git", "remote", "get-url", "origin"], cwd=ROOT, capture_output=True, text=True)
    if remote.returncode != 0 or "github.com" not in remote.stdout:
        return "no issue opened (no GitHub remote yet)"
    body = (
        f"Property {prop} failed in `{test}` at commit {commit}.\n\n"
        f"Counterexample:\n\n```\n{example[:3000]}\n```\n\n"
        "Logged automatically by the pbt-failure-to-evidence hook."
    )
    result = subprocess.run(
        [gh, "issue", "create", "--title", f"{prop} property failure", "--body", body, "--label", "pbt-failure"],
        cwd=ROOT, capture_output=True, text=True,
    )
    if result.returncode != 0:
        result = subprocess.run(
            [gh, "issue", "create", "--title", f"{prop} property failure", "--body", body],
            cwd=ROOT, capture_output=True, text=True,
        )
    return f"issue {result.stdout.strip()}" if result.returncode == 0 else "issue not opened (gh failed)"


def main() -> int:
    payload = read_hook_input_within(2.0)
    if not REPORTS.exists():
        trace("pbt-failure-to-evidence", payload, "no reports/junit folder")
        return 0
    logged = _log_failures()
    trace("pbt-failure-to-evidence", payload, f"logged {logged} property failure(s)")
    return 0


def _log_failures() -> int:
    state = load_state()
    seen = set(state.get("seen", []))
    logged = 0
    for report in sorted(REPORTS.glob("*.xml")):
        mtime = str(report.stat().st_mtime_ns)
        if state["mtimes"].get(report.name) == mtime:
            continue
        state["mtimes"][report.name] = mtime
        try:
            cases = list(failures(report.read_text(encoding="utf-8", errors="replace")))
        except ET.ParseError:
            continue
        for name, classname, detail in cases:
            prop = property_id(name, classname)
            if not prop or NOT_A_BUG.search(detail):
                continue
            found = COUNTEREXAMPLE.search(detail)
            example = (found.group(1) or found.group(2)).strip() if found else detail.strip().splitlines()[0][:300]
            key = hashlib.sha256(f"{prop}\n{example}".encode()).hexdigest()
            if key in seen:
                continue
            seen.add(key)
            commit = short_commit()
            validates = VALIDATES.search(detail)
            reqs = f" (validates {validates[1].strip().rstrip(',')})" if validates else ""
            issue = open_issue(prop, name, example, commit)
            one_line = re.sub(r"\s+", " ", example)[:220]
            evidence.append(
                "pbt-failure",
                f"{prop} {name}",
                f"{prop}{reqs} failed at {commit} with counterexample {one_line}; {issue}.",
            )
            logged += 1
    state["seen"] = sorted(seen)
    save_state(state)
    if logged:
        print(f"Logged {logged} property failure(s) to .kiro/EVIDENCE.md.")
    return logged


if __name__ == "__main__":
    sys.exit(main())
