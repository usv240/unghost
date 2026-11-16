"""Commit a finished spec task (hook: task-complete-commit, trigger PostTaskExec).

Kiro does not document the task id in the PostTaskExec payload, so the task is found
from the files: a task line in any .kiro/specs/<spec>/tasks.md that is checked
(`- [x] 1.2 Title`) in the working copy but not in HEAD.

For the newly finished tasks this script:
  1. appends one `task` line per task to .kiro/EVIDENCE.md through evidence.py,
  2. checks the evidence log is still append-only, staged fixtures are valid and nothing
     staged contains secrets or personal data,
  3. stages everything and makes one conventional commit, for example:
       test(01): task 2.3 Write property test for P1.14
       Spec: 01-ingest-cms-puf
       Task: 2.3

Nothing is committed if a check fails; the reason goes to stderr and the exit code is 1.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import evidence
import fixture_check
import pii_lint
from _common import ROOT, git, git_bytes, has_head, read_hook_input_within, trace

TASK_LINE = re.compile(r"^\s*- \[(?P<mark>[ xX\-~])\]\*?\s+(?P<id>\d+(?:\.\d+)*)\.?\s+(?P<title>.+?)\s*$")
TEST_WORDS = re.compile(r"(?i)\btests?\b")

Item = tuple[str, str, str]  # (spec folder, task id, title)


def tasks(text: str) -> dict[str, tuple[bool, str]]:
    found: dict[str, tuple[bool, str]] = {}
    for line in text.splitlines():
        match = TASK_LINE.match(line)
        if match:
            found[match["id"]] = (match["mark"] in "xX", match["title"].strip())
    return found


def uncommitted_tail(working: bytes, committed: bytes | None) -> str:
    """The part of the evidence log that is not in the last commit (all of it if there is no commit)."""
    if committed is not None and working.startswith(committed):
        working = working[len(committed):]
    return working.decode("utf-8", errors="replace")


def newly_done() -> list[Item]:
    done: list[Item] = []
    for path in sorted((ROOT / ".kiro" / "specs").glob("*/tasks.md")):
        rel = path.relative_to(ROOT).as_posix()
        before_bytes = git_bytes("show", f"HEAD:{rel}") if has_head() else None
        before = tasks(before_bytes.decode("utf-8", "replace")) if before_bytes else {}
        for task_id, (checked, title) in tasks(path.read_text(encoding="utf-8")).items():
            if checked and not before.get(task_id, (False, ""))[0]:
                done.append((path.parent.name, task_id, title))
    return done


def commit_message(items: list[Item]) -> str:
    specs = sorted({spec for spec, _, _ in items})
    scope = specs[0].split("-", 1)[0] if len(specs) == 1 else ",".join(s.split("-", 1)[0] for s in specs)
    kind = "test" if all(TEST_WORDS.search(title) for _, _, title in items) else "feat"
    ids = ", ".join(task_id for _, task_id, _ in items)
    title = re.sub(r"\s+", " ", items[0][2]).rstrip(".")
    subject = f"{kind}({scope}): task {ids} {title}"
    if len(subject) > 100:
        subject = subject[:97].rstrip() + "..."
    lines = [subject, ""]
    if len(items) > 1:
        lines += [f"- {spec} {task_id} {t}" for spec, task_id, t in items] + [""]
    lines += [f"Spec: {spec}" for spec in specs]
    lines += [f"Task: {task_id}" for _, task_id, _ in items]
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if args and args[0] in ("-h", "--help"):
        print(__doc__)
        print("Usage: task_commit.py [--dry-run]. With no argument it commits; --dry-run only lists the tasks.")
        return 0
    if args not in ([], ["--dry-run"]):
        print(f"Unknown arguments: {' '.join(args)}. Nothing was committed. Try --help.", file=sys.stderr)
        return 2
    items = newly_done()
    if args == ["--dry-run"]:
        for spec, task_id, title in items:
            print(f"{spec} {task_id} {title}")
        print(f"{len(items)} task(s) would be committed. Nothing was changed.")
        return 0
    payload = read_hook_input_within(2.0)
    if not items:
        trace("task-complete-commit", payload, "no newly checked task in any tasks.md; nothing committed")
        return 0
    code = _commit(items)
    ids = ", ".join(task_id for _, task_id, _ in items)
    trace("task-complete-commit", payload, f"tasks {ids}: " + ("committed" if code == 0 else f"not committed (exit {code})"))
    return code


def _commit(items: list[Item]) -> int:

    committed = git_bytes("show", "HEAD:.kiro/EVIDENCE.md") if has_head() else None
    pending = uncommitted_tail(evidence.EVIDENCE.read_bytes(), committed)
    for spec, task_id, title in items:
        ref = f".kiro/specs/{spec}/tasks.md#{task_id}"
        if f"`{ref}`" in pending:
            continue  # an earlier run appended this line and stopped before committing; do not log it twice
        evidence.append("task", ref, f"Task {task_id} done: {title}")

    ok, message = evidence.verify()
    if not ok:
        print(f"Not committed: {message}", file=sys.stderr)
        return 1

    git("add", "-A")
    staged = pii_lint.staged_paths()
    problems = fixture_check.check_paths([ROOT / p for p in staged if p.startswith("fixtures/")])
    if problems:
        print("Not committed: fixture problems.", file=sys.stderr)
        for problem in problems:
            print(f"  {problem}", file=sys.stderr)
        return 1
    findings = pii_lint.lint_staged()
    if findings:
        print("Not committed: possible secrets or personal data.", file=sys.stderr)
        for finding in findings:
            print(f"  {finding.render()}", file=sys.stderr)
        return 1

    text = commit_message(items)
    result = subprocess.run(
        ["git", "commit", "--quiet", "-F", "-"],
        cwd=ROOT, input=text, text=True, capture_output=True, encoding="utf-8",
    )
    if result.returncode != 0:
        print(f"Commit failed: {(result.stderr or result.stdout).strip()}", file=sys.stderr)
        return 1
    print(text.splitlines()[0])
    return 0


if __name__ == "__main__":
    sys.exit(main())
