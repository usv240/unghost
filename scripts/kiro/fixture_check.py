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
  - nothing is ever checked under fixtures/puf/raw/ (gitignored real downloads);
  - fixtures/check-demo/ (spec 02, 02:13.13 and 02:13.14): every file name contains "synthetic", there is no
    README exemption, every .json file parses, every file under replies/ has an integer result_count and a
    results array of objects, and every sidecar is in the synthetic form: synthetic true, source_url null,
    source_url_reason "synthetic, generated, no source", source_sha256 equal to the file's SHA-256, created_at a
    UTC date and time with Z, and generator_path naming an existing file under scripts/;
  - the synthetic form (source_url null) is accepted only under fixtures/check-demo/; anywhere else it is a problem.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import Path

from _common import ROOT, path_from_args_or_input, read_hook_input_within, relative, trace

FIXTURES = ROOT / "fixtures"
RAW = FIXTURES / "puf" / "raw"
SIDE = ".source.json"
UTC_SECONDS = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z")
SYNTHETIC_URL_REASON = "synthetic, generated, no source"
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


def _in_check_demo(path: Path) -> bool:
    return FIXTURES / "check-demo" in path.parents


def check_synthetic_sidecar(sidecar: Path, data: dict) -> list[str]:
    """The synthetic sidecar form, accepted only under fixtures/check-demo/ (spec 02, 02:13.13)."""
    name = relative(sidecar)
    if not _in_check_demo(sidecar):
        return [f"{name}: source_url is null in the synthetic form, which is allowed only under fixtures/check-demo/"]
    problems: list[str] = []
    target = sidecar.with_name(sidecar.name[: -len(SIDE)])
    if data.get("source_url", "missing") is not None:
        problems.append(f"{name}: source_url must be null in the synthetic form")
    if data.get("source_url_reason") != SYNTHETIC_URL_REASON:
        problems.append(f"{name}: source_url_reason must be {SYNTHETIC_URL_REASON!r}")
    sha = data.get("source_sha256")
    if not (isinstance(sha, str) and HEX64.match(sha)):
        problems.append(f"{name}: source_sha256 must be 64 lower-case hex characters")
    elif target.is_file() and sha != _sha256(target):
        problems.append(f"{name}: source_sha256 does not match {target.name}")
    if not (isinstance(data.get("created_at"), str) and UTC_SECONDS.fullmatch(data["created_at"])):
        problems.append(f"{name}: created_at must be a UTC date and time such as 2026-11-20T12:00:00Z")
    generator = data.get("generator_path")
    if not (isinstance(generator, str) and generator.startswith("scripts/") and (ROOT / generator).is_file()):
        problems.append(f"{name}: generator_path must name an existing file under scripts/")
    if not target.exists():
        problems.append(f"{name}: no fixture file named {target.name} beside it")
    elif "synthetic" not in target.name:
        problems.append(f"{name}: {target.name} is synthetic data, so its name must contain 'synthetic'")
    return problems


def check_check_demo_file(path: Path) -> list[str]:
    """Rules for a data file under fixtures/check-demo/; the deeper checks are in test_demo_set.py."""
    name = relative(path)
    problems: list[str] = []
    if "synthetic" not in path.name:
        problems.append(f"{name}: every file under fixtures/check-demo/ must have 'synthetic' in its name")
    if path.suffix.lower() == ".json":
        data, error = _load_json(path)
        if error:
            return problems + [error]
        if FIXTURES / "check-demo" / "replies" in path.parents:
            results = data.get("results") if isinstance(data, dict) else None
            count = data.get("result_count") if isinstance(data, dict) else None
            if not (isinstance(count, int) and not isinstance(count, bool) and isinstance(results, list)
                    and all(isinstance(r, dict) for r in results)):
                problems.append(f"{name}: a recorded reply needs an integer result_count and a results array of objects")
    return problems


def check_sidecar(sidecar: Path) -> list[str]:
    problems: list[str] = []
    data, error = _load_json(sidecar)
    if error:
        return [error]
    if not isinstance(data, dict):
        return [f"{relative(sidecar)}: must be a JSON object"]
    name = relative(sidecar)
    if data.get("synthetic") is True or (_in_check_demo(sidecar) and data.get("source_url") is None):
        return check_synthetic_sidecar(sidecar, data)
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
        problems = check_sidecar(path)
        if _in_check_demo(path) and "synthetic" not in path.name:
            problems.append(f"{relative(path)}: every file under fixtures/check-demo/ must have 'synthetic' in its name")
        return problems
    problems = []
    readme_exempt = path.name == "README.md" and not _in_check_demo(path)
    if not path.with_name(path.name + SIDE).exists() and not readme_exempt:
        problems.append(f"{relative(path)}: no sidecar {path.name + SIDE}")
    if _in_check_demo(path):
        problems += check_check_demo_file(path)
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
    payload = read_hook_input_within(2.0) if hook else {}
    target = path_from_args_or_input(argv, payload)
    paths = [target] if target else all_fixtures()
    problems = check_paths(paths)
    for problem in problems:
        print(problem)
    if hook:  # spec 08 task 7.2: a hook run leaves a trace line, so a firing can be seen (08:7.1)
        trace("schema-validate-fixtures", payload, f"{relative(target) if target else 'all'}: {len(problems)} problem(s)")
    if problems:
        return 1
    if not target:
        print(f"Checked {len(paths)} fixture file(s); no problems.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
