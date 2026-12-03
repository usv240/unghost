"""unghost-mcp: the spec 02 ghost check as read-only MCP tools over stdio (spec 08, component 1).

The MCP stdio transport is newline-delimited JSON-RPC 2.0 on standard input and output. This module answers
`initialize`, `ping`, `tools/list` and `tools/call`, ignores notifications, and writes nothing else to standard
output: each check runs `unghost.cli.main.main` with standard output and standard error captured, as the web
worker does (apps/web/src/engine/worker.ts).

Tools, all read only:
  list_demo_listings  the six synthetic demo listings and the label each shows
  check_listing       one demo listing by id, or a listing object, checked against the recorded synthetic replies;
                      with live: true, against the live NPPES API
  explain_score       how the score and label follow from a result's reasons, by the spec 02 scorer

The server never imports the evidence writer: the check's coordinator owns its run (data-rules.md).
"""

from __future__ import annotations

import contextlib
import io
import itertools
import json
import os
import re
import secrets
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import IO, Any

from unghost.check.score import HARD_FLOOR, LIKELY_GHOST_MIN, RECORDS_MATCH_SIGNALS
from unghost.cli.main import main as cli_main

SERVER_NAME = "unghost-mcp"
SERVER_VERSION = "0.1.0"
PROTOCOL_VERSIONS = ("2025-06-18", "2025-03-26", "2024-11-05")
LIVE_NPI_MARK = "<live NPI, not logged>"
DEMO_MANIFEST = Path("fixtures/check-demo/demo-synthetic.json")
REPLAY_DIR = Path("fixtures/check-demo")
SYNTHETIC_DEACTIVATION = Path("fixtures/check-demo/deactivation-synthetic.zip")
LISTING_FIELDS = ("name", "npi", "specialty", "address", "phone", "state", "last_updated_on", "accepting")
_TEN_DIGITS = re.compile(r"\d{10}")

PARSE_ERROR, INVALID_REQUEST, METHOD_NOT_FOUND, INVALID_PARAMS = -32700, -32600, -32601, -32602

_LISTING_SCHEMA = {
    "type": "object",
    "description": "One directory listing as the directory shows it. Made-up listings only unless live is true.",
    "properties": {
        "name": {"type": "string"},
        "npi": {"type": ["string", "null"], "description": "10 digits, as text"},
        "specialty": {"type": "string"},
        "address": {"type": "string", "description": "Street, City, ST 12345"},
        "phone": {"type": "string"},
        "state": {"type": "string", "description": "Two-letter state"},
        "last_updated_on": {"type": "string", "description": "YYYY-MM-DD"},
        "accepting": {"type": ["string", "null"], "enum": ["accepting", "not_accepting", None]},
    },
    "additionalProperties": False,
}

TOOLS: list[dict[str, Any]] = [
    {
        "name": "list_demo_listings",
        "title": "List the synthetic demo listings",
        "description": "The six synthetic demo listings of the Unghost repository, with the label each one shows. "
                       "Every NPI starts with 3, which NPPES never issues.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "check_listing",
        "title": "Check one directory listing",
        "description": "Run the Unghost ghost check on one listing and return its result JSON unchanged: the Ghost Score, "
                       "the label and every reason with the record it came from. Give listing_id for a demo listing or "
                       "listing for your own. By default the check reads the recorded synthetic NPPES replies and uses "
                       "no network. Set live to true to look the NPI up in the live NPPES API.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "listing_id": {"type": "string", "description": "A demo id from list_demo_listings"},
                "listing": _LISTING_SCHEMA,
                "live": {"type": "boolean", "default": False, "description": "true to use the live NPPES API"},
            },
            "additionalProperties": False,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": True},
    },
    {
        "name": "explain_score",
        "title": "Explain a Ghost Score",
        "description": "Explain, from a result's reasons only, how the Ghost Score and label follow from the scorer: "
                       "each fired reason and its points, the hard-signal floor, and the label rule that decided.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "listing_id": {"type": "string", "description": "A demo id; the listing is checked first"},
                "result": {"type": "object", "description": "A result returned by check_listing"},
            },
            "additionalProperties": False,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
]


class ToolFailure(Exception):
    """A tool call that cannot be answered; becomes an isError result with the API error body (api.md)."""

    def __init__(self, code: str, message: str, hint: str) -> None:
        super().__init__(message)
        self.code, self.message, self.hint = code, message, hint


def explain(reasons: list[dict]) -> tuple[list[str], int, str]:
    """Plain lines saying how the score and label follow from the reasons, and the score and label they give.

    Reads only kind, status and points, and the scorer's constants, so it can be checked against score() (P8.4).
    """
    fired = [r for r in reasons if r.get("status") == "fired"]
    soft = [r for r in fired if r.get("kind") == "soft"]
    hard = [r for r in fired if r.get("kind") == "hard"]
    soft_sum = sum(int(r.get("points", 0)) for r in soft)
    lines = []
    if not fired:
        lines.append("No reason fired.")
    for r in hard:
        lines.append(f"{r['signal']} fired. It is a hard signal: on its own it makes the listing a ghost.")
    for r in soft:
        lines.append(f"{r['signal']} fired, {r['points']} points.")
    lines.append(f"The soft points add up to {soft_sum}.")
    if hard:
        value, label = min(100, max(HARD_FLOOR, soft_sum)), "GHOST"
        lines.append(f"A hard signal fired, so the score is the larger of {HARD_FLOOR} and the soft points, at most 100, "
                     f"and the label is GHOST.")
    elif soft_sum >= LIKELY_GHOST_MIN:
        value, label = min(100, soft_sum), "LIKELY_GHOST"
        lines.append(f"No hard signal fired and the soft points reach {LIKELY_GHOST_MIN}, so the label is LIKELY_GHOST.")
    else:
        status = {r.get("signal"): r.get("status") for r in reasons}
        unclear = [s for s in RECORDS_MATCH_SIGNALS if status.get(s) != "clear"]
        value = min(100, soft_sum)
        if not fired and not unclear:
            value, label = 0, "RECORDS_MATCH"
            lines.append("Nothing fired and the six record checks (" + ", ".join(RECORDS_MATCH_SIGNALS) + ") are all clear, "
                         "so the label is RECORDS_MATCH. The records agree; no one has confirmed the office answers.")
        else:
            label = "UNKNOWN"
            why = ("these record checks were not clear: " + ", ".join(unclear)) if unclear else "a soft reason fired"
            lines.append(f"Below {LIKELY_GHOST_MIN} points and not a records match, because {why}, so the label is UNKNOWN.")
    lines.append(f"Ghost Score {value}, label {label}.")
    return lines, value, label


def redact_live(value: Any) -> Any:
    """The arguments of a live call with every run of 10 digits replaced, so no real NPI reaches the call log."""
    if isinstance(value, str):
        return _TEN_DIGITS.sub(LIVE_NPI_MARK, value)
    if isinstance(value, dict):
        return {k: redact_live(v) for k, v in value.items()}
    if isinstance(value, list):
        return [redact_live(v) for v in value]
    return value


def find_repo(start: Path | None = None) -> Path | None:
    """UNGHOST_REPO, or the nearest folder at or above `start` (default: the working directory) with the demo set."""
    env = os.environ.get("UNGHOST_REPO")
    if env:
        return Path(env).resolve()
    here = (start or Path.cwd()).resolve()
    for folder in (here, *here.parents):
        if (folder / DEMO_MANIFEST).is_file():
            return folder
    return None


class Server:
    def __init__(self, repo: Path | None, *, out_root: Path | None = None, call_log: Path | None = None,
                 transport_factory: Callable[[], object] | None = None, deactivation_file: Path | None = None) -> None:
        self.repo = repo
        self.out_root = out_root or ((repo / "out" / "mcp") if repo else Path.cwd() / "out" / "mcp")
        self.call_log = call_log
        self.transport_factory = transport_factory  # tests inject one; None builds SafeTransport in main()
        self.deactivation_file = deactivation_file
        self._runs = itertools.count(1)

    # JSON-RPC --------------------------------------------------------------------------------------------------

    def handle_line(self, line: str) -> str | None:
        try:
            message = json.loads(line)
        except ValueError:
            return _error(None, PARSE_ERROR, "The line is not JSON.")
        if not isinstance(message, dict):
            return _error(None, INVALID_REQUEST, "A request is a JSON object.")
        request_id = message.get("id")
        has_id = "id" in message
        if has_id and (isinstance(request_id, bool) or not isinstance(request_id, int | str)):
            return _error(None, INVALID_REQUEST, "The id must be a string or an integer.")
        method = message.get("method")
        if message.get("jsonrpc") != "2.0" or not isinstance(method, str):
            return _error(request_id if has_id else None, INVALID_REQUEST, "A request needs jsonrpc 2.0 and a method.")
        if not has_id:
            return None  # a notification: no answer
        params = message.get("params", {})
        if not isinstance(params, dict):
            return _error(request_id, INVALID_PARAMS, "params must be an object.")
        if method == "initialize":
            asked = params.get("protocolVersion")
            version = asked if asked in PROTOCOL_VERSIONS else PROTOCOL_VERSIONS[0]
            return _result(request_id, {
                "protocolVersion": version,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                "instructions": "Read-only ghost check. Every reason cites the record it came from. A records-only "
                                "result is a lower bound: say 'at least' when counting ghosts.",
            })
        if method == "ping":
            return _result(request_id, {})
        if method == "tools/list":
            return _result(request_id, {"tools": TOOLS})
        if method == "tools/call":
            name, arguments = params.get("name"), params.get("arguments", {})
            if not isinstance(name, str) or name not in {t["name"] for t in TOOLS}:
                return _error(request_id, INVALID_PARAMS, "Unknown tool. Call tools/list for the three tools.")
            if not isinstance(arguments, dict):
                return _error(request_id, INVALID_PARAMS, "arguments must be an object.")
            return _result(request_id, self.call_tool(name, arguments))
        return _error(request_id, METHOD_NOT_FOUND, f"This server does not offer {method}.")

    # Tools -----------------------------------------------------------------------------------------------------

    def call_tool(self, name: str, arguments: dict) -> dict:
        live = arguments.get("live") is True
        label = score = None
        try:
            if name == "list_demo_listings":
                content, is_error = [_text(json.dumps(self._demo_list(), indent=2))], False
            elif name == "check_listing":
                result_text = self._check(arguments)
                result = json.loads(result_text)
                label, score = result["label"], result["score"]
                summary = f"Ghost Score {score} ({label}). {sum(r['status'] == 'fired' for r in result['reasons'])} reasons fired."
                content, is_error = [_text(result_text), _text(summary)], False
            else:
                result = self._result_for_explain(arguments)
                lines, score, label = explain(result["reasons"])
                content, is_error = [_text("\n".join(lines))], False
        except ToolFailure as failure:
            body = {"error": {"code": failure.code, "message": failure.message, "hint": failure.hint,
                              "request_id": secrets.token_hex(8)}}
            content, is_error = [_text(json.dumps(body))], True
        self._log(name, arguments, live, None if live else label, None if live else score, is_error)
        return {"content": content, "isError": is_error}

    def _repo(self) -> Path:
        if self.repo is None:
            raise ToolFailure("REPOSITORY_NOT_FOUND", "The demo listings need a clone of the Unghost repository.",
                              "Set UNGHOST_REPO to the clone, or start the server inside it.")
        return self.repo

    def _demo(self) -> list[dict]:
        return json.loads((self._repo() / DEMO_MANIFEST).read_text(encoding="utf-8"))["listings"]

    def _demo_list(self) -> list[dict]:
        return [{"id": e["id"], "listing": e["listing"], "expected_label": e["expected_label"],
                 "expected_score": e["expected_score"]} for e in self._demo()]

    def _out(self) -> Path:
        folder = self.out_root / f"{next(self._runs)}-{secrets.token_hex(4)}"
        folder.mkdir(parents=True, exist_ok=False)
        return folder

    def _check(self, arguments: dict) -> str:
        unknown = set(arguments) - {"listing_id", "listing", "live"}
        if unknown:
            raise ToolFailure("UNKNOWN_ARGUMENT", f"check_listing does not take {min(unknown)}.",
                              "Give listing_id or listing, and optionally live.")
        live = arguments.get("live", False)
        if live is None:
            live = False
        if not isinstance(live, bool):
            raise ToolFailure("LIVE_NOT_BOOLEAN", "live must be true or false.", "Leave live out to use the recorded replies.")
        has_id, has_listing = "listing_id" in arguments, "listing" in arguments
        if has_id == has_listing:
            raise ToolFailure("ONE_LISTING", "Give exactly one of listing_id and listing.", "Call list_demo_listings for the ids.")
        out = self._out()
        if has_id:
            if live:
                raise ToolFailure("DEMO_NOT_LIVE", "The demo listings are synthetic, so they cannot be checked live.",
                                  "Give a listing object with live true, or leave live out.")
            entry = next((e for e in self._demo() if e["id"] == arguments["listing_id"]), None)
            if entry is None:
                raise ToolFailure("UNKNOWN_LISTING_ID", "There is no demo listing with that id.", "Call list_demo_listings for the ids.")
            argv = self._demo_argv(entry["command"], out)
            return self._run(argv, transport=None)
        listing = arguments["listing"]
        if not isinstance(listing, dict) or set(listing) - set(LISTING_FIELDS):
            raise ToolFailure("LISTING_FIELDS", "A listing is an object of the eight listing fields.",
                              "Use name, npi, specialty, address, phone, state, last_updated_on and accepting.")
        path = out / "listing.json"
        path.write_text(json.dumps(listing), encoding="utf-8")
        argv = ["check", "--listing", str(path), "--out", str(out / "run"), "--json"]
        if not live:
            repo = self._repo()
            argv += ["--replay", str(repo / REPLAY_DIR), "--deactivation-file", str(repo / SYNTHETIC_DEACTIVATION)]
            return self._run(argv, transport=None)
        deactivation = self.deactivation_file or (Path(os.environ["UNGHOST_DEACTIVATION_FILE"])
                                                  if os.environ.get("UNGHOST_DEACTIVATION_FILE") else None)
        if deactivation is not None:
            argv += ["--deactivation-file", str(deactivation)]
        return self._run(argv, transport=self.transport_factory() if self.transport_factory else None)

    def _demo_argv(self, command: str, out: Path) -> list[str]:
        words = command.split()
        if words[:4] != ["uv", "run", "unghost", "check"]:
            raise ToolFailure("DEMO_MANIFEST", "The demo manifest holds a command this server does not run.", "Check demo-synthetic.json.")
        argv = words[3:]
        argv[argv.index("--out") + 1] = str(out / "run")
        repo = self._repo()
        return [str(repo / a) if a.startswith("fixtures/") else a for a in argv] + ["--json"]

    def _run(self, argv: list[str], *, transport: object | None) -> str:
        stdout, stderr = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            try:
                code = cli_main(argv, transport=transport) if transport is not None else cli_main(argv)
            except Exception as exc:  # noqa: BLE001 - reported as a tool failure, never a crash of the server
                code = None
                stderr.write(f"{type(exc).__name__}")
        if code != 0:
            last = (stderr.getvalue().strip().splitlines() or ["no message"])[-1]
            last = last if last.startswith("unghost:") else "the check stopped"
            raise ToolFailure("CHECK_FAILED", f"The check did not return a result ({_TEN_DIGITS.sub(LIVE_NPI_MARK, last)}).",
                              "Check the listing fields; the CLI prints the same message.")
        return stdout.getvalue().rstrip("\n")

    def _result_for_explain(self, arguments: dict) -> dict:
        if set(arguments) - {"listing_id", "result"} or ("listing_id" in arguments) == ("result" in arguments):
            raise ToolFailure("ONE_INPUT", "Give exactly one of listing_id and result.", "Pass a result from check_listing.")
        if "listing_id" in arguments:
            return json.loads(self._check({"listing_id": arguments["listing_id"]}))
        result = arguments["result"]
        if not isinstance(result, dict) or not isinstance(result.get("reasons"), list) or not all(
                isinstance(r, dict) and {"signal", "kind", "status", "points"} <= set(r) for r in result["reasons"]):
            raise ToolFailure("RESULT_SHAPE", "A result needs a reasons list with signal, kind, status and points.",
                              "Pass the JSON check_listing returned.")
        return result

    def _log(self, tool: str, arguments: dict, live: bool, label, score, is_error: bool) -> None:
        if self.call_log is None:
            return
        line = {"at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"), "tool": tool,
                "arguments": redact_live(arguments) if live else arguments, "label": label, "score": score,
                "is_error": is_error}
        self.call_log.parent.mkdir(parents=True, exist_ok=True)
        with self.call_log.open("a", encoding="utf-8") as f:
            f.write(json.dumps(line, sort_keys=True) + "\n")


def _text(text: str) -> dict:
    return {"type": "text", "text": text}


def _result(request_id, result: dict) -> str:
    return json.dumps({"jsonrpc": "2.0", "id": request_id, "result": result})


def _error(request_id, code: int, message: str) -> str:
    return json.dumps({"jsonrpc": "2.0", "id": request_id, "error": {"code": code, "message": message}})


def serve(server: Server, stdin: IO[str], stdout: IO[str]) -> None:
    """Read requests line by line until end of input; write one line per answer and flush it."""
    for line in stdin:
        if not line.strip():
            continue
        answer = server.handle_line(line)
        if answer is not None:
            stdout.write(answer + "\n")
            stdout.flush()


def main() -> int:
    log = os.environ.get("UNGHOST_MCP_CALL_LOG")
    server = Server(find_repo(), call_log=Path(log) if log else None)
    protocol_out = sys.stdout
    sys.stdout = sys.stderr  # anything printed outside a captured check goes to standard error, never the protocol
    stdin = io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8", newline="\n")
    out = io.TextIOWrapper(protocol_out.buffer, encoding="utf-8", newline="\n", write_through=True)
    serve(server, stdin, out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
