"""Stop hook of the courtroom agents (spec 08, 08:4.6). Standard library only.

When an agent finishes its turn, run the Kiro evidence log check (`evidence.py --verify`: the log is still
append-only against the last commit and every line is well formed), write one trace line with the agent name
and the result, and, inside a courtroom run, add the result to the case folder's hooks.log so the transcript
records that the hook ran. A failed check is reported on standard error; the exit code stays 0, because
the Stop trigger cannot undo a turn.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

from _common import ROOT, read_hook_input_within, trace


def main(argv: list[str]) -> int:
    agent = argv[0] if argv else "unnamed"
    payload = read_hook_input_within(2.0)
    run = subprocess.run([sys.executable, str(ROOT / "scripts" / "kiro" / "evidence.py"), "--verify"], cwd=ROOT,
                         capture_output=True, text=True, timeout=60, check=False)
    ok = run.returncode == 0
    said = (run.stdout.strip() or run.stderr.strip()).splitlines()
    outcome = f"{agent}: evidence.py --verify {'passed' if ok else 'FAILED'}" + (f" ({said[-1]})" if said else "")
    trace("agent-stop", payload, outcome)
    folder = os.environ.get("UNGHOST_COURTROOM_CASE")
    if folder:
        with (Path(folder) / "hooks.log").open("a", encoding="utf-8") as f:
            f.write(json.dumps({"hook": "Stop", "script": "agent_stop.py", "agent": agent, "verify": ok,
                                "said": said[-1] if said else None, "input_keys": sorted(payload)}) + "\n")
    if not ok:
        print(f"agent_stop: {outcome}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
