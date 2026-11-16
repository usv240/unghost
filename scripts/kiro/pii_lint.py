"""PHI and PII linter (hook: phi-pii-linter).

Scans for secrets and personal data before they reach git: cloud and GitHub keys,
private keys, quoted secrets, high-entropy tokens, SSNs, dates of birth, member ids,
email addresses with a local part, and phone numbers outside fixtures/.

Modes:
  --hook          PreToolUse: reads the tool call on stdin; if it is a `git commit`,
                  lints the staged files and exits 2 to block the commit on findings.
  --staged        lint staged content (exit 1 on findings)
  --all           lint every tracked and untracked, non-ignored file (exit 1 on findings)
  PATH ...        lint the given files (exit 1 on findings)

Matches whose text matches a pattern in scripts/kiro/pii-allowlist.txt are ignored.
Zip and xlsx files are opened and their text parts scanned (spec 01, criterion 01:15.5).
"""

from __future__ import annotations

import io
import json
import math
import re
import sys
import zipfile
from dataclasses import dataclass
from pathlib import PurePosixPath

from _common import ROOT, git, git_bytes, read_hook_input, trace

PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("aws-access-key", re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")),
    ("aws-secret-key", re.compile(r"(?i)aws_?secret_?access_?key\s*[:=]\s*['\"]?[A-Za-z0-9/+=]{40}")),
    ("github-token", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b")),
    ("private-key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    (
        "quoted-secret",
        re.compile(r"(?i)\b(?:api[_-]?key|secret|token|password)\b\s*[:=]\s*['\"][^'\"\s]{16,}['\"]"),
    ),
    ("ssn", re.compile(r"\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b")),
    (
        "date-of-birth",
        re.compile(r"(?i)\b(?:dob|date of birth|birth ?date)\b\s*[:=]?\s*\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}"),
    ),
    ("member-id", re.compile(r"(?i)\bmember\s*(?:id|number|no\.?|#)\s*[:=#]?\s*(?=[A-Z0-9]*\d)[A-Z0-9]{6,}\b")),
    ("email", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b")),
    ("phone", re.compile(r"(?<![\w.])(?:\+?1[-. ]?)?\(?[2-9]\d{2}\)?[-. ]?[2-9]\d{2}[-. ]?\d{4}(?![\w.])")),
]

TOKEN = re.compile(r"[A-Za-z0-9+/=_-]{32,}")
SKIP_NAMES = {"LICENSE", "package-lock.json", "uv.lock", "poetry.lock", "pnpm-lock.yaml", "yarn.lock"}
SKIP_PREFIXES = ("fixtures/puf/raw/", ".git/", "node_modules/")
PHONE_ALLOWED_PREFIXES = ("fixtures/",)
ARCHIVE_SUFFIXES = (".zip", ".xlsx")
ALLOWLIST_FILE = ROOT / "scripts" / "kiro" / "pii-allowlist.txt"


@dataclass(frozen=True)
class Finding:
    path: str
    line: int
    kind: str
    excerpt: str

    def render(self) -> str:
        return f"{self.path}:{self.line}: {self.kind}: {self.excerpt}"


def _allowlist() -> list[re.Pattern[str]]:
    if not ALLOWLIST_FILE.exists():
        return []
    patterns = []
    for raw in ALLOWLIST_FILE.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line and not line.startswith("#"):
            patterns.append(re.compile(line))
    return patterns


def _mask(text: str) -> str:
    """Show enough to find the match, never the whole value."""
    if len(text) <= 6:
        return "*" * len(text)
    return f"{text[:3]}{'*' * (len(text) - 5)}{text[-2:]}"


def _entropy(token: str) -> float:
    counts: dict[str, int] = {}
    for ch in token:
        counts[ch] = counts.get(ch, 0) + 1
    total = len(token)
    return -sum((n / total) * math.log2(n / total) for n in counts.values())


def scan_text(
    text: str, path: str = "<text>", *, kinds: frozenset[str] | None = None, use_allowlist: bool = True
) -> list[Finding]:
    """Findings in `text`. `kinds` limits the patterns; `use_allowlist=False` ignores the allowlist."""
    allow = _allowlist() if use_allowlist else []
    findings: list[Finding] = []
    phone_ok = path.startswith(PHONE_ALLOWED_PREFIXES)

    def line_of(index: int) -> int:
        return text.count("\n", 0, index) + 1

    for kind, pattern in PATTERNS:
        if kinds is not None and kind not in kinds:
            continue
        if kind == "phone" and phone_ok:
            continue
        for match in pattern.finditer(text):
            value = match.group(0)
            if any(a.search(value) for a in allow):
                continue
            findings.append(Finding(path, line_of(match.start()), kind, _mask(value)))

    if kinds is not None and "high-entropy-token" not in kinds:
        return findings
    for match in TOKEN.finditer(text):
        token = match.group(0)
        if re.fullmatch(r"[0-9a-fA-F]+", token):
            continue  # hashes in hex never exceed 4 bits per character
        if not (re.search(r"[A-Za-z]", token) and re.search(r"\d", token)):
            continue
        if _entropy(token) < 4.5 or any(a.search(token) for a in allow):
            continue
        findings.append(Finding(path, line_of(match.start()), "high-entropy-token", _mask(token)))
    return findings


def _decode(data: bytes) -> str | None:
    if b"\x00" in data[:8192]:
        return None
    return data.decode("utf-8", errors="replace")


def _scan_archive(data: bytes, path: str, depth: int = 0, **options) -> list[Finding]:
    findings: list[Finding] = []
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        return [Finding(path, 0, "unreadable-archive", "not a valid zip")]
    for info in archive.infolist():
        if info.is_dir() or info.file_size > 50 * 1024 * 1024:
            continue
        inner = archive.read(info)
        inner_path = f"{path}!{info.filename}"
        if info.filename.lower().endswith(ARCHIVE_SUFFIXES) and depth < 2:
            findings.extend(_scan_archive(inner, inner_path, depth + 1, **options))
            continue
        text = _decode(inner)
        if text is not None:
            findings.extend(scan_text(text, inner_path, **options))
    return findings


def scan_bytes(data: bytes, path: str, **options) -> list[Finding]:
    """Scan file bytes; zip and xlsx files are opened. `options` pass through to scan_text."""
    name = PurePosixPath(path).name
    if name in SKIP_NAMES or path.startswith(SKIP_PREFIXES):
        return []
    if path.lower().endswith(ARCHIVE_SUFFIXES):
        return _scan_archive(data, path, **options)
    text = _decode(data)
    return [] if text is None else scan_text(text, path, **options)


def staged_paths() -> list[str]:
    out = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z")
    return [p for p in out.split("\0") if p]


def lint_staged() -> list[Finding]:
    findings: list[Finding] = []
    for path in staged_paths():
        data = git_bytes("show", f":{path}")
        if data is not None:
            findings.extend(scan_bytes(data, path))
    return findings


def lint_paths(paths: list[str]) -> list[Finding]:
    findings: list[Finding] = []
    for path in paths:
        full = ROOT / path
        if full.is_file():
            findings.extend(scan_bytes(full.read_bytes(), path))
    return findings


def all_paths() -> list[str]:
    out = git("ls-files", "--cached", "--others", "--exclude-standard", "-z")
    return [p for p in out.split("\0") if p]


def changed_paths() -> list[str]:
    """Modified, added and untracked files that are not ignored."""
    out = git("status", "--porcelain", "-z", "--untracked-files=all")
    paths = []
    entries = out.split("\0")
    i = 0
    while i < len(entries):
        entry = entries[i]
        i += 1
        if len(entry) < 4:
            continue
        status, path = entry[:2], entry[3:]
        if "R" in status or "C" in status:
            i += 1  # the next entry is the old name
        if "D" not in status:
            paths.append(path)
    return paths


def _is_git_commit(payload: dict) -> bool:
    text = json.dumps(payload.get("tool_input", payload), ensure_ascii=False)
    return re.search(r"\bgit(?:\.exe)?\b[^\n|;&]*\bcommit\b", text) is not None


def _report(findings: list[Finding], stream) -> None:
    for finding in findings:
        print(finding.render(), file=stream)
    print(
        f"{len(findings)} possible secret or personal data match(es). "
        "Remove them, or add a narrow pattern to scripts/kiro/pii-allowlist.txt if one is a false positive.",
        file=stream,
    )


def main(argv: list[str]) -> int:
    if "--hook" in argv:
        payload = read_hook_input()
        if not _is_git_commit(payload):
            trace("phi-pii-linter", payload, "not a git commit; allowed")
            return 0
        findings = lint_staged()
        if findings:
            print("Commit blocked by the phi-pii-linter hook.", file=sys.stderr)
            _report(findings, sys.stderr)
            trace("phi-pii-linter", payload, f"git commit blocked, {len(findings)} finding(s)")
            return 2
        trace("phi-pii-linter", payload, "git commit allowed")
        return 0
    if "--staged" in argv:
        findings = lint_staged()
    elif "--all" in argv:
        findings = lint_paths(all_paths())
    else:
        findings = lint_paths([a for a in argv if not a.startswith("--")])
    if findings:
        _report(findings, sys.stdout)
        return 1
    print("No secrets or personal data found.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
