"""Shared helpers for the Kiro hook scripts in scripts/kiro/.

Standard library only, so the hooks run before any project dependency is installed.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path


def _find_root() -> Path:
    here = Path(__file__).resolve().parent
    for candidate in (here, *here.parents):
        if (candidate / ".kiro").is_dir() and (candidate / ".git").exists():
            return candidate
    return Path.cwd()


ROOT = _find_root()
EVIDENCE = ROOT / ".kiro" / "EVIDENCE.md"
# Hook run state (dedupe markers) lives outside .kiro: the rules forbid ignoring any part of .kiro.
STATE_DIR = ROOT / ".cache" / "kiro-hooks"


def read_hook_input() -> dict:
    """Return the JSON object Kiro sends on stdin, or {} when run by hand."""
    stream = sys.stdin
    if stream is None or stream.isatty():
        return {}
    try:
        data = stream.read()
    except (OSError, ValueError):
        return {}
    if not data.strip():
        return {}
    try:
        value = json.loads(data)
    except json.JSONDecodeError:
        return {}
    return value if isinstance(value, dict) else {}


TRACE = STATE_DIR / "trace.log"


def read_hook_input_within(seconds: float) -> dict:
    """read_hook_input(), but give up after `seconds` if stdin is left open with nothing on it."""
    import threading

    box: list[dict] = []
    reader = threading.Thread(target=lambda: box.append(read_hook_input()), daemon=True)
    reader.start()
    reader.join(seconds)
    return box[0] if box else {}


def trace(hook: str, payload: dict, outcome: str) -> None:
    """Append one line to .cache/kiro-hooks/trace.log (gitignored): which hook ran, when, the top-level keys of
    its input (never the values) and what it did. Shows whether Kiro ran a hook at all. Never raises."""
    from contextlib import suppress
    from datetime import UTC, datetime

    with suppress(Exception):  # tracing must never break a hook
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        line = {"at": datetime.now(UTC).isoformat(timespec="seconds"), "hook": hook,
                "input_keys": sorted(payload), "outcome": outcome}
        with TRACE.open("a", encoding="utf-8") as out:
            out.write(json.dumps(line) + "\n")


def path_from_args_or_input(argv: list[str], payload: dict) -> Path | None:
    """Resolve the file a PostFileSave hook is about.

    Prefers the first argument (the hook passes "{{filePath}}"); falls back to any
    string field in the stdin payload whose key mentions "path".
    """
    for arg in argv:
        if arg and "{{" not in arg:
            return Path(arg)
    for key, value in payload.items():
        if "path" in key.lower() and isinstance(value, str) and value:
            return Path(value)
    return None


def relative(path: Path) -> str:
    """Repository-relative path with forward slashes, or the path as given if outside."""
    try:
        resolved = path if path.is_absolute() else (Path.cwd() / path)
        return resolved.resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return path.as_posix()


def git(*args: str, check: bool = True) -> str:
    result = subprocess.run(
        ["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    if check and result.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed: {result.stderr.strip()}")
    return result.stdout


def git_bytes(*args: str) -> bytes | None:
    result = subprocess.run(["git", *args], cwd=ROOT, capture_output=True)
    return result.stdout if result.returncode == 0 else None


def has_head() -> bool:
    return git_bytes("rev-parse", "--verify", "--quiet", "HEAD") is not None


def short_commit() -> str:
    if not has_head():
        return "no-commit-yet"
    sha = git("rev-parse", "--short", "HEAD").strip()
    dirty = bool(git("status", "--porcelain").strip())
    return f"{sha}+dirty" if dirty else sha
