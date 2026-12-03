"""`unghost check` (02:12) and `unghost puf ...` (01:12, deferred until after submission).

Exit codes: 0 when a check returns a result, whatever its label; 1 when the check fails; 2 when the arguments are
invalid, including a file that cannot be read.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from unghost.check.coordinator import run_check
from unghost.check.replay import (
    ReplayClock,
    ReplayRejected,
    ReplayTransport,
    load_replay,
)
from unghost.check.run_kind import (
    live_kind,
    replay_kind,
    run_kind_refusal,
    write_run_kind,
)
from unghost.check.taxonomy import Taxonomy, default_nucc_dir
from unghost.cli.report import ReportWordsMissing, load_words, report_text
from unghost.common.clock import SystemClock
from unghost.common.hashing import canonical
from unghost.common.storage import LocalBlobStore

NUCC_REPLAY_REFUSAL = ("--nucc-dir and --replay cannot be combined: replay mode uses the synthetic taxonomy classes "
                       "named in the replay manifest.")


class _Parser(argparse.ArgumentParser):
    def error(self, message: str):  # argparse exits with 2 on its own; raise instead so main returns 2
        raise _Usage(message)


class _Usage(Exception):
    pass


def _parser() -> argparse.ArgumentParser:
    parser = _Parser(prog="unghost", description="Unghost command line.")
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check", help="Check one directory listing against public records.")
    check.add_argument("--listing", required=True, help="Path to the listing JSON.")
    check.add_argument("--deactivation-file", help="Path to the NPPES Monthly NPI Deactivation File (zip).")
    check.add_argument("--out", default="out", help="Local directory for stored sources, results and evidence (default: out).")
    check.add_argument("--nucc-dir", default=None,
                       help="Where scripts/nucc_classes.py wrote the taxonomy classes (default: docs/sources/nucc in the repository root).")
    check.add_argument("--json", action="store_true", help="Print the result as JSON.")
    check.add_argument("--replay", default=None,
                       help="Answer NPPES requests from the recorded synthetic replies in this directory; no network (02:13).")
    check.add_argument("--report", action="store_true",
                       help="After the verdict, print the plain-text report the web page builds for a listing found wrong "
                            "(run from the repository root; spec 04, 04:24.5).")
    commands.add_parser("puf", help="MR-PUF ingest and probe (deferred until after submission).")
    return parser


def _say(result: dict) -> str:
    lines = [f"Ghost Score {result['score']} ({result['label']}). {len(result['reasons'])} reasons; see below."]
    for r in result["reasons"]:
        points = f", {r['points']} points" if r["points"] else ""
        lines.append(f"- {r['signal']}: {r['status'].replace('_', ' ')}{points}. {r['detail']}")
    lines.extend(f"Note: {note}" for note in result.get("notes", []))
    return "\n".join(lines)


def _read_inputs(args) -> tuple[dict, bytes | None] | None:
    """The listing and the Deactivation File bytes, or None after printing why they cannot be read (exit 2)."""
    try:
        listing = json.loads(Path(args.listing).read_text(encoding="utf-8"))
        if not isinstance(listing, dict):
            raise ValueError("the listing must be a JSON object")
        deactivation = Path(args.deactivation_file).read_bytes() if args.deactivation_file else None
    except (OSError, ValueError) as exc:
        print(f"unghost: cannot read the input: {exc}", file=sys.stderr)
        return None
    return listing, deactivation


def main(argv: list[str] | None = None, *, transport=None, clock=None) -> int:
    try:
        args = _parser().parse_args(argv)
    except _Usage as exc:
        print(f"unghost: {exc}", file=sys.stderr)
        return 2
    if args.command == "puf":
        print("unghost puf is deferred until after submission (spec 01, tasks 10 to 18).", file=sys.stderr)
        return 2
    words = None
    if args.report:  # 04:24.6: the words first, so a missing file stops the command before it checks or writes anything
        try:
            words = load_words(Path.cwd())
        except ReportWordsMissing as exc:
            print(f"unghost: {exc}", file=sys.stderr)
            return 2
    if args.replay is not None:
        if transport is not None:
            raise ValueError("main(transport=...) cannot be combined with --replay: replay mode builds its own transport")
        if args.nucc_dir is not None:  # 02:13.10, before anything else is read
            print(f"unghost: {NUCC_REPLAY_REFUSAL}", file=sys.stderr)
            return 2
        try:
            loaded = load_replay(Path(args.replay))
        except ReplayRejected as exc:
            print(f"unghost: the replay directory cannot be used: {exc.message}", file=sys.stderr)
            return 2
    inputs = _read_inputs(args)
    if inputs is None:
        return 2
    listing, deactivation = inputs
    out = Path(args.out)
    wall = clock or SystemClock()
    if args.replay is not None:
        try:
            taxonomy = Taxonomy.load_synthetic(loaded.classes_path, loaded.classes_sha256)
        except (OSError, ValueError) as exc:
            print(f"unghost: the replay directory cannot be used: classes: {exc}. Nothing was checked and nothing was written.",
                  file=sys.stderr)
            return 2
        kind = replay_kind(loaded.info.manifest_sha256)
        transport = ReplayTransport(loaded.replies)
        check_clock, evidence_clock, replay = ReplayClock(loaded.as_of, wall), wall, loaded.info
    else:
        kind = live_kind()
        check_clock, evidence_clock, replay = wall, None, None
    refusal = run_kind_refusal(out, kind)  # 02:13.23: before the store creates or changes anything under --out
    if refusal is not None:
        print(f"unghost: {refusal}", file=sys.stderr)
        return 2
    store = LocalBlobStore(args.out)
    refusal = write_run_kind(store, out, kind)
    if refusal is not None:
        print(f"unghost: {refusal}", file=sys.stderr)
        return 2
    if args.replay is None:
        taxonomy = Taxonomy.load(args.nucc_dir if args.nucc_dir is not None else default_nucc_dir())
        if transport is None:  # the live path only: replay mode never imports or builds a network transport (02:13.1)
            from unghost.common.http_safe import SafeTransport
            from unghost.puf.config import USER_AGENT

            transport = SafeTransport(user_agent=USER_AGENT)
    try:
        outcome = run_check(
            listing, store=store, transport=transport, clock=check_clock, evidence_clock=evidence_clock, replay=replay,
            taxonomy=taxonomy, deactivation=deactivation,
            deactivation_url=f"file:{Path(args.deactivation_file).name}" if args.deactivation_file else None,
            log_sink=lambda line: print(line, file=sys.stderr),
        )
    except Exception as exc:  # noqa: BLE001 - any failure of the check itself is exit 1 with the reason
        print(f"unghost: the check failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1
    if outcome.run.get("deactivation_index_built"):  # 02:12.4; nothing when the stored index was read
        seconds = outcome.run["deactivation_load_ms"] / 1000
        print(f"Built the Deactivation File index in {seconds:.1f} seconds; later checks read the stored index.", file=sys.stderr)
    verdict = canonical(outcome.result).decode("utf-8") if args.json else _say(outcome.result)
    if words is None:
        print(verdict)
    else:  # 04:24.5: the verdict, a blank line and the report, with LF line ends on every platform (04:24.7)
        sys.stdout.flush()
        sys.stdout.buffer.write(f"{verdict}\n\n{report_text(outcome.result, words)}".encode())
        sys.stdout.buffer.flush()
    if outcome.result.get("deactivation_error"):
        print(f"unghost: the Deactivation File given was not used: {outcome.result['deactivation_error']}", file=sys.stderr)
        return 1
    return 0

