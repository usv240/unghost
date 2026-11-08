"""CI check for spec 01 Requirement 15: raw MR-PUF files never reach the repository.

    python scripts/ci/check_fixture_policy.py

Fails (exit 1, one line per problem) when:
  - .gitignore does not list fixtures/puf/raw/ (01:15.1);
  - git tracks any file under fixtures/puf/raw/ (01:15.1);
  - any file under fixtures/, outside fixtures/puf/raw/, contains an email address with a
    local part (01:15.5). Zip and xlsx files are opened. The pii-lint allowlist is not
    applied here: a fixture never needs an address, even an example one.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "kiro"))

import pii_lint  # noqa: E402  (reuses the scanner, spec 01 task 1.7)

RAW = "fixtures/puf/raw/"
IGNORE_FORMS = {"fixtures/puf/raw/", "/fixtures/puf/raw/", "fixtures/puf/raw", "/fixtures/puf/raw",
                "fixtures/puf/raw/**", "/fixtures/puf/raw/**"}


def gitignore_problems(gitignore_text: str) -> list[str]:
    lines = {line.strip() for line in gitignore_text.splitlines() if line.strip() and not line.lstrip().startswith("#")}
    if lines & IGNORE_FORMS:
        return []
    return [".gitignore: fixtures/puf/raw/ is not ignored; add the line 'fixtures/puf/raw/' (01:15.1)"]


def tracked_raw_problems(tracked: list[str]) -> list[str]:
    return [f"{path}: a raw MR-PUF file is tracked by git; remove it with 'git rm --cached' (01:15.1)"
            for path in tracked if path.startswith(RAW)]


def email_problems(files: dict[str, bytes]) -> list[str]:
    """`files` maps repository-relative paths under fixtures/ to their bytes."""
    problems = []
    for path, data in sorted(files.items()):
        if path.startswith(RAW) or not path.startswith("fixtures/"):
            continue
        for finding in pii_lint.scan_bytes(data, path, kinds=frozenset({"email"}), use_allowlist=False):
            problems.append(f"{finding.path}:{finding.line}: email address in a committed fixture "
                            f"({finding.excerpt}); keep only the domain (01:15.5)")
    return problems


def _git(*args: str) -> list[str]:
    out = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [p for p in out.split("\0") if p]


def main() -> int:
    problems: list[str] = []
    gitignore = ROOT / ".gitignore"
    problems += gitignore_problems(gitignore.read_text(encoding="utf-8") if gitignore.exists() else "")
    problems += tracked_raw_problems(_git("ls-files", "-z", "--", "fixtures/puf/raw"))
    candidates = _git("ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "fixtures")
    problems += email_problems({p: (ROOT / p).read_bytes() for p in candidates if (ROOT / p).is_file()})
    for problem in problems:
        print(problem)
    if not problems:
        print(f"Fixture policy holds: raw downloads ignored and untracked; {len(candidates)} fixture file(s) hold no email address.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
