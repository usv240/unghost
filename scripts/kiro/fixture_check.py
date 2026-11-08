"""Validate fixtures against their source rules (hook: schema-validate-fixtures).

Run on save with the saved path, or with no arguments to check every fixture.
Exit 1 and one line per problem when something is wrong.

Rules today (spec 01); later specs add theirs to VALIDATORS:
  - every fixture file has a sidecar `<name>.source.json` beside it, and every sidecar
    has a matching file;
  - a sidecar has `source_url` (https), `source_sha256` (64 lower-case hex) and a
    retrieval date (`retrieved_at` or `created_at`);
  - fixtures/puf/: the file is a zip named with "redacted", holds exactly one .xlsx entry,
    the workbook has one worksheet, no cell text contains "@", the sidecar carries the
    fields from the spec 01 design (Fixture layout) and `redacted_sha256` matches the file;
  - fixtures/index/*.json: parses as JSON; unless the sidecar names an `expected_outcome`
    other than REACHABLE_VALID or NO_PROVIDER_URLS, the top level is an object and
    provider_urls, plan_urls and formulary_urls, when present, are arrays of strings;
  - nothing is ever checked under fixtures/puf/raw/ (gitignored real downloads).
"""

from __future__ import annotations

import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import Path

from _common import ROOT, path_from_args_or_input, read_hook_input, relative

FIXTURES = ROOT / "fixtures"
RAW = FIXTURES / "puf" / "raw"
SIDE = ".source.json"
HEX64 = re.compile(r"^[0-9a-f]{64}$")
PUF_SIDECAR_FIELDS = (
    "plan_year", "source_url", "source_sha256", "source_bytes", "posted",
    "redacted_sha256", "redaction_rule", "created_at", "script_version",
)


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _load_json(path: Path) -> tuple[object | None, str | None]:
    try:
        return json.loads(path.read_text(encoding="utf-8")), None
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        return None, f"{relative(path)}: not valid JSON ({exc.__class__.__name__})"


def check_sidecar(sidecar: Path) -> list[str]:
    problems: list[str] = []
    data, error = _load_json(sidecar)
    if error:
        return [error]
    if not isinstance(data, dict):
        return [f"{relative(sidecar)}: must be a JSON object"]
    name = relative(sidecar)
    url = data.get("source_url")
    if not (isinstance(url, str) and url.startswith("https://")):
        problems.append(f"{name}: source_url must be an https URL")
    if not (isinstance(data.get("source_sha256"), str) and HEX64.match(data["source_sha256"])):
        problems.append(f"{name}: source_sha256 must be 64 lower-case hex characters")
    if not (data.get("retrieved_at") or data.get("created_at")):
        problems.append(f"{name}: needs retrieved_at or created_at")
    target = sidecar.with_name(sidecar.name[: -len(SIDE)])
    if not target.exists():
        problems.append(f"{name}: no fixture file named {target.name} beside it")
    if FIXTURES / "puf" in sidecar.parents:
        missing = [f for f in PUF_SIDECAR_FIELDS if f not in data]
        if missing:
            problems.append(f"{name}: missing {', '.join(missing)}")
        expected = data.get("redacted_sha256")
        if target.exists() and isinstance(expected, str) and expected != _sha256(target):
            problems.append(f"{name}: redacted_sha256 does not match {target.name}")
    return problems


def check_puf_archive(path: Path) -> list[str]:
    name = relative(path)
    problems: list[str] = []
    if "redacted" not in path.name:
        problems.append(f"{name}: PUF fixtures must be redacted copies with 'redacted' in the file name")
    try:
        outer = zipfile.ZipFile(path)
    except zipfile.BadZipFile:
        return problems + [f"{name}: not a zip archive"]
    workbooks = [i for i in outer.infolist() if i.filename.lower().endswith(".xlsx")]
    if len(workbooks) != 1:
        return problems + [f"{name}: expected exactly one .xlsx entry, found {len(workbooks)}"]
    try:
        book = zipfile.ZipFile(io.BytesIO(outer.read(workbooks[0])))
    except zipfile.BadZipFile:
        return problems + [f"{name}: the .xlsx entry is not a valid workbook"]
    sheets = [n for n in book.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n)]
    if len(sheets) != 1:
        problems.append(f"{name}: expected one worksheet, found {len(sheets)}")
    if "docProps/core.xml" in book.namelist():
        core = book.read("docProps/core.xml").decode("utf-8", errors="replace")
        for tag in ("dc:creator", "cp:lastModifiedBy"):
            if re.search(rf"<{tag}>[^<]+</{tag}>", core):
                problems.append(f"{name}: docProps/core.xml still names a person in {tag}; clear it")
    for part in book.namelist():
        if part.endswith(".xml") and (part == "xl/sharedStrings.xml" or part.startswith("xl/worksheets/")):
            text = book.read(part).decode("utf-8", errors="replace")
            for cell_text in re.findall(r"<t[^>]*>([^<]*)</t>", text):
                if "@" in cell_text:
                    problems.append(f"{name}: {part} still contains an email address; redact it")
                    break
    return problems


def check_index_json(path: Path) -> list[str]:
    name = relative(path)
    sidecar_data, _ = _load_json(path.with_name(path.name + SIDE)) if path.with_name(path.name + SIDE).exists() else (None, None)
    expected = sidecar_data.get("expected_outcome") if isinstance(sidecar_data, dict) else None
    if expected not in (None, "REACHABLE_VALID", "NO_PROVIDER_URLS"):
        return []  # a captured broken body kept on purpose
    data, error = _load_json(path)
    if error:
        return [error]
    if not isinstance(data, dict):
        return [f"{name}: an index file must be a JSON object"]
    problems = []
    for key in ("provider_urls", "plan_urls", "formulary_urls"):
        value = data.get(key)
        if value is not None and not (isinstance(value, list) and all(isinstance(v, str) for v in value)):
            problems.append(f"{name}: {key} must be an array of strings")
    return problems


def check_file(path: Path) -> list[str]:
    path = path if path.is_absolute() else ROOT / path
    if RAW in path.parents or path == RAW or FIXTURES not in path.parents or not path.is_file():
        return []
    if path.name.endswith(SIDE):
        return check_sidecar(path)
    problems = []
    if not path.with_name(path.name + SIDE).exists() and path.name != "README.md":
        problems.append(f"{relative(path)}: no sidecar {path.name + SIDE}")
    if FIXTURES / "puf" in path.parents and path.suffix.lower() == ".zip":
        problems += check_puf_archive(path)
    if FIXTURES / "index" in path.parents and path.suffix.lower() == ".json":
        problems += check_index_json(path)
    return problems


def check_paths(paths: list[Path]) -> list[str]:
    problems: list[str] = []
    for path in paths:
        problems += check_file(path)
    return problems


def all_fixtures() -> list[Path]:
    if not FIXTURES.exists():
        return []
    return [p for p in FIXTURES.rglob("*") if p.is_file() and RAW not in p.parents]


def main(argv: list[str]) -> int:
    hook = "--hook" in argv
    argv = [a for a in argv if a != "--hook"]
    target = path_from_args_or_input(argv, read_hook_input() if hook else {})
    paths = [target] if target else all_fixtures()
    problems = check_paths(paths)
    for problem in problems:
        print(problem)
    if problems:
        return 1
    if not target:
        print(f"Checked {len(paths)} fixture file(s); no problems.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
