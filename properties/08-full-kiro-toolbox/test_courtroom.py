"""P8.7 and the agent file examples (spec 08 task 4.1): the courtroom agents in the CLI format, held to the checker."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
from hypothesis import example, given
from hypothesis import strategies as st

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "kiro"))
from ruling import LABELS, compare, parse_ruling

AGENTS = ("prosecutor", "defender", "verifier", "juror")

noise = st.text(alphabet=st.characters(blacklist_categories=("Cs",)), max_size=40)
label_like = st.one_of(st.sampled_from(LABELS), st.sampled_from(["ghost", "Ghost", "LIKELY GHOST", "RECORDS MATCH", "VERIFIED", "FAKE"]))


@st.composite
def juror_texts(draw):
    """Juror output: free text with any number of ruling-like lines, some well formed, some not."""
    parts, rulings = [], []
    for _ in range(draw(st.integers(min_value=0, max_value=4))):
        parts.append(draw(noise))
        label = draw(label_like)
        form = draw(st.sampled_from(["RULING: {}", "RULING:{}", "  RULING: {}  ", "Ruling: {}", "RULING - {}", "**RULING: {}**"]))
        line = form.format(label)
        parts.append(line)
        if label in LABELS and form in ("RULING: {}", "RULING:{}", "  RULING: {}  ", "**RULING: {}**"):
            rulings.append(label)
    parts.append(draw(noise))
    return "\n".join(parts), (rulings[-1] if rulings else None)


@given(case=juror_texts(), checker=st.sampled_from(LABELS))
@example(case=("RULING: GHOST\nOn reflection:\nRULING: UNKNOWN", "UNKNOWN"), checker="GHOST")
@example(case=("The listing is a ghost.", None), checker="GHOST")
@example(case=("RULING: VERIFIED", None), checker="RECORDS_MATCH")
def test_p8_7_the_juror_is_held_to_the_checker(case, checker):
    """P8.7 | Validates: 08:4.2, 08:4.5 | The last well-formed ruling counts; anything but the checker's label is a finding."""
    text, expected = case
    assert parse_ruling(text) == expected
    outcome = compare(parse_ruling(text), checker)
    assert outcome["agrees"] is (expected == checker)
    assert outcome["finding"] is (not outcome["agrees"])
    assert outcome["ruling"] == expected and outcome["checker"] == checker
    if expected is None:
        assert "no ruling" in outcome["sentence"]


def _agent(name: str) -> dict:
    return json.loads((ROOT / ".kiro" / "agents" / f"{name}.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("name", AGENTS)
def test_agents_are_cli_json_with_hooks(name):
    """08:4.1, 08:4.6 | Each courtroom agent is a CLI JSON agent: file prompt, unghost server, read-only, two hooks."""
    agent = _agent(name)
    assert agent["name"] == name and agent["description"]
    assert agent["prompt"] == f"file://./prompts/{name}.md"
    assert (ROOT / ".kiro" / "agents" / "prompts" / f"{name}.md").is_file()
    assert agent["includeMcpJson"] is False
    assert agent["mcpServers"]["unghost"]["args"][-1] == "unghost-mcp"
    assert set(agent["tools"]) == {"read", "@unghost"}
    denied = {r["capability"] for r in agent["permissions"]["rules"] if r["effect"] == "deny"}
    assert {"fs_write", "shell"} <= denied
    hooks = {h["trigger"]: h["action"]["command"] for h in agent["hooks"]}
    assert hooks["SessionStart"] == "python scripts/kiro/courtroom_context.py"
    assert hooks["Stop"] == f"python scripts/kiro/agent_stop.py {name}"
    assert "file://.kiro/steering/courtroom.md" in agent["resources"]
    assert not (ROOT / ".kiro" / "agents" / f"{name}.md").exists(), "the markdown version is replaced"


def test_the_juror_prompt_asks_for_one_ruling_line():
    """08:4.2 | The juror rules with RULING: <label> on the four checker labels, on the evidence only."""
    prompt = (ROOT / ".kiro/agents/prompts/juror.md").read_text(encoding="utf-8")
    assert "RULING: <LABEL>" in prompt
    for label in LABELS:
        assert label in prompt


@pytest.mark.parametrize("demo_id", ["ghost-deactivated", "records-match"])
def test_saved_courtroom_rulings_equal_the_checker(demo_id):
    """08:4.4, 08:4.5 | Each saved transcript's last RULING line equals the demo's checker label."""
    manifest = json.loads((ROOT / "fixtures/check-demo/demo-synthetic.json").read_text(encoding="utf-8"))
    label = next(e["expected_label"] for e in manifest["listings"] if e["id"] == demo_id)
    found = sorted((ROOT / "docs/agent-runs").glob(f"courtroom-*-{demo_id}.md"))
    assert found, f"no courtroom transcript for {demo_id}"
    text = found[-1].read_text(encoding="utf-8")
    juror = text[text.index("## Turn 4: juror"):text.index("## Agent hooks")]
    assert compare(parse_ruling(juror), label)["agrees"]
    assert text.count('"hook": "Stop"') == 4 and text.count('"hook": "SessionStart"') == 4


@pytest.mark.skipif(shutil.which("kiro-cli") is None, reason="kiro-cli is not on the path (CI)")
@pytest.mark.parametrize("name", AGENTS)
def test_kiro_cli_validates_each_agent(name):
    """08:4.1 | kiro-cli agent validate accepts each agent file."""
    run = subprocess.run(["kiro-cli", "agent", "validate", "--path", f".kiro/agents/{name}.json"], cwd=ROOT,
                         capture_output=True, text=True, timeout=60, check=False)
    assert run.returncode == 0, run.stdout + run.stderr
