"""Run one courtroom case (spec 08, component 3): python scripts/kiro/courtroom.py <demo id> [--date YYYY-MM-DD]

1. The checker: the demo command of fixtures/check-demo/demo-synthetic.json with --json; the listing and the
   result go in the case folder out/courtroom/<id>/ (gitignored).
2. Prosecutor, defender, verifier and juror, in that order, each in its own Kiro CLI session:
   kiro-cli chat --agent <name> --no-interactive ... "<turn prompt>", with UNGHOST_COURTROOM_CASE naming the case
   folder, so each agent's SessionStart hook (courtroom_context.py) gives it the case file and the turns so far,
   and its Stop hook (agent_stop.py) runs the evidence log check.
3. The juror's ruling against the checker's label (ruling.py). A difference, or no ruling, is a finding.
4. The transcript: docs/agent-runs/courtroom-<date>-<id>.md.

Standard library only. Exit code 0 when the juror agrees, 3 on a finding, 1 when a step fails.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

from _common import ROOT
from ruling import compare, parse_ruling

AGENTS = ("prosecutor", "defender", "verifier", "juror")
TURN_PROMPTS = {
    "prosecutor": "Courtroom case {id}. The case file is in your context. Argue that this listing is a ghost, under the "
                  "rules of evidence in courtroom.md. Use the unghost tools if you need to rerun the check.",
    "defender": "Courtroom case {id}. The case file and the prosecutor's turn are in your context. Argue that this "
                "listing is real, answer the prosecutor's claims by number, and concede what the evidence supports.",
    "verifier": "Courtroom case {id}. The case file, the prosecutor's turn and the defender's turn are in your "
                "context. Check every numbered claim's citation and write the VERIFIER REPORT.",
    "juror": "Courtroom case {id}. The case file, both turns and the verifier's report are in your context. You are in "
             "courtroom mode. Rule on this listing from the confirmed evidence only, ending with RULING: <LABEL>.",
}
ANSI = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")


def kiro_cli() -> str:
    found = shutil.which("kiro-cli")
    if found:
        return found
    local = Path(os.environ.get("LOCALAPPDATA", "")) / "Kiro-Cli" / "kiro-cli.exe"
    if local.is_file():
        return str(local)
    raise SystemExit("courtroom: kiro-cli is not on the path")


def demo_entry(demo_id: str) -> dict:
    manifest = json.loads((ROOT / "fixtures/check-demo/demo-synthetic.json").read_text(encoding="utf-8"))
    for entry in manifest["listings"]:
        if entry["id"] == demo_id:
            return entry
    raise SystemExit(f"courtroom: no demo listing {demo_id!r}")


def run_checker(entry: dict, case: Path) -> dict:
    argv = entry["command"].split()
    argv[argv.index("--out") + 1] = str(case / "check")
    run = subprocess.run([*argv, "--json"], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", timeout=300, check=False)
    if run.returncode != 0:
        raise SystemExit(f"courtroom: the checker failed: {run.stderr.strip()[-300:]}")
    (case / "result.json").write_text(run.stdout.strip() + "\n", encoding="utf-8")
    (case / "listing.json").write_text((ROOT / entry["listing"]).read_text(encoding="utf-8"), encoding="utf-8")
    return json.loads(run.stdout)


def run_turn(cli: str, agent: str, n: int, demo_id: str, case: Path, model: str | None) -> dict:
    prompt = TURN_PROMPTS[agent].format(id=demo_id)
    argv = [cli, "chat", "--agent", agent, "--no-interactive", "--agent-engine", "v3", "--trust-workspace",
            "--trust-tools=read,@unghost", "--wrap", "never"]
    if model:
        argv += ["--model", model]
    argv.append(prompt)
    env = {**os.environ, "UNGHOST_COURTROOM_CASE": str(case), "NO_COLOR": "1"}
    started = datetime.now(UTC)
    run = subprocess.run(argv, cwd=ROOT, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace",
                         timeout=1200, check=False)
    text = ANSI.sub("", run.stdout).strip()
    tools = [line for line in ANSI.sub("", run.stderr).splitlines() if line.strip()]
    (case / f"turn-{n}-{agent}.md").write_text(text + "\n", encoding="utf-8")
    return {"agent": agent, "prompt": prompt, "argv": argv[1:-1], "exit": run.returncode, "text": text, "tools": tools,
            "started": started.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "seconds": round((datetime.now(UTC) - started).total_seconds())}


def transcript(demo_id: str, date: str, result: dict, turns: list[dict], outcome: dict, hooks: list[dict], commit: str) -> str:
    fired = [r for r in result["reasons"] if r["status"] == "fired"]
    lines = [
        f"# Courtroom: {demo_id}, {date}",
        "",
        (f"Spec 08 task 4.3 (08:4.4, 08:4.5). Run by `python scripts/kiro/courtroom.py {demo_id}` at commit {commit}. "
         "Every listing, NPI and record here is synthetic."),
        "",
        "## Outcome",
        "",
        (f"- Checker: `{result['label']}`, Ghost Score {result['score']}, "
         + (", ".join(f"`{r['signal']}` fired" for r in fired) if fired else "no reason fired") + "."),
        f"- Juror: `{outcome['ruling']}`." if outcome["ruling"] else "- Juror: no ruling.",
        f"- {outcome['sentence']}",
        "",
        "## The listing",
        "",
        "```json",
        json.dumps(json.loads((ROOT / demo_entry(demo_id)["listing"]).read_text(encoding="utf-8")), indent=2),
        "```",
        "",
    ]
    for n, turn in enumerate(turns, 1):
        lines += [
            f"## Turn {n}: {turn['agent']}",
            "",
            f"`kiro-cli {' '.join(turn['argv'])} \"{turn['prompt']}\"`, exit {turn['exit']}, {turn['seconds']} s.",
            "",
        ]
        if turn["tools"]:
            lines += ["Tool and hook lines the CLI printed:", "", "```text", *turn["tools"], "```", ""]
        lines += [turn["text"], ""]
    lines += ["## Agent hooks", "",
              ("Lines the SessionStart hook (`courtroom_context.py`) and the Stop hook (`agent_stop.py`) wrote to the "
               "case folder during the four sessions:"), "", "```json", *[json.dumps(h, sort_keys=True) for h in hooks], "```", ""]
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Run one courtroom case.")
    parser.add_argument("demo_id")
    parser.add_argument("--date", default=datetime.now(UTC).strftime("%Y-%m-%d"))
    parser.add_argument("--model", default=os.environ.get("UNGHOST_COURTROOM_MODEL"))
    args = parser.parse_args(argv)
    cli = kiro_cli()
    case = ROOT / "out" / "courtroom" / args.demo_id
    if case.exists():
        shutil.rmtree(case)
    case.mkdir(parents=True)
    entry = demo_entry(args.demo_id)
    result = run_checker(entry, case)
    turns = []
    for n, agent in enumerate(AGENTS, 1):
        print(f"courtroom: {args.demo_id}: turn {n}, {agent}", file=sys.stderr)
        turn = run_turn(cli, agent, n, args.demo_id, case, args.model)
        turns.append(turn)
        if turn["exit"] != 0:
            print(f"courtroom: {agent} exited {turn['exit']}", file=sys.stderr)
    outcome = compare(parse_ruling(turns[-1]["text"]), result["label"])
    hooks_file = case / "hooks.log"
    hooks = [json.loads(line) for line in hooks_file.read_text(encoding="utf-8").splitlines()] if hooks_file.exists() else []
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=False).stdout.strip()
    out = ROOT / "docs" / "agent-runs" / f"courtroom-{args.date}-{args.demo_id}.md"
    out.write_text(transcript(args.demo_id, args.date, result, turns, outcome, hooks, commit), encoding="utf-8", newline="\n")
    (case / "outcome.json").write_text(json.dumps(outcome) + "\n", encoding="utf-8")
    print(f"courtroom: {outcome['sentence']} Transcript: {out.relative_to(ROOT).as_posix()}", file=sys.stderr)
    if any(t["exit"] != 0 for t in turns):
        return 1
    return 3 if outcome["finding"] else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
