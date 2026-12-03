"""P8.6 and the power file examples (spec 08 task 3.1): powers/ghost-check holds the checker's own rules."""

from __future__ import annotations

import json
import re
from pathlib import Path

from unghost.check.score import HARD_FLOOR, LIKELY_GHOST_MIN, RECORDS_MATCH_SIGNALS
from unghost.check.signals import SIGNALS

ROOT = Path(__file__).resolve().parents[2]
POWER = ROOT / "powers" / "ghost-check"
ROW = re.compile(r"^\|\s*`(?P<signal>[a-z_]+)`\s*\|\s*(?P<kind>hard|soft)\s*\|\s*(?P<points>\d+)\s*\|")


def _table(text: str) -> list[tuple[str, str, int]]:
    return [(m["signal"], m["kind"], int(m["points"])) for m in map(ROW.match, text.splitlines()) if m]


def test_p8_6_the_power_signal_table_is_the_checkers():
    """P8.6 | Validates: 08:3.2, 08:3.4 | Same signals, kinds and points as spec 02's design and check/signals.py."""
    power = _table((POWER / "skills/check-a-listing/references/signals.md").read_text(encoding="utf-8"))
    design = _table((ROOT / ".kiro/specs/02-ghost-check/design.md").read_text(encoding="utf-8"))
    code = [(name, kind, points) for name, kind, points in SIGNALS]
    assert power == design == code
    text = (POWER / "skills/check-a-listing/references/signals.md").read_text(encoding="utf-8")
    assert f"HARD_FLOOR = {HARD_FLOOR}" in text and f"LIKELY_GHOST_MIN = {LIKELY_GHOST_MIN}" in text
    assert all(f"`{s}`" in text for s in RECORDS_MATCH_SIGNALS)


def test_plugin_json_is_an_agent_plugins_manifest():
    """08:3.1 | plugin.json has the schema, a kebab-case name, a version, description, author and keywords."""
    manifest = json.loads((POWER / "plugin.json").read_text(encoding="utf-8"))
    assert manifest["$schema"] == "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"
    assert manifest["name"] == "ghost-check"
    assert re.fullmatch(r"\d+\.\d+\.\d+", manifest["version"])
    assert manifest["description"] and manifest["author"]["name"]
    assert {"ghost network", "npi", "nppes", "provider directory"} <= {k.lower() for k in manifest["keywords"]}
    assert manifest["license"] == "Apache-2.0"


def test_mcp_json_starts_unghost_mcp():
    """08:3.3 | The power's MCP config starts the unghost-mcp server over stdio."""
    config = json.loads((POWER / "mcp.json").read_text(encoding="utf-8"))
    assert config["$schema"] == "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json"
    server = config["mcpServers"]["unghost"]
    assert server["type"] == "stdio"
    assert "unghost-mcp" in [server["command"], *server["args"]]


def test_the_power_has_instructions_steering_and_a_skill():
    """08:3.1, 08:3.2 | dev.kiro/INSTRUCTIONS.md, the cited-verdicts steering and the skill with its frontmatter."""
    assert (POWER / "dev.kiro/INSTRUCTIONS.md").is_file()
    steering = (POWER / "dev.kiro/steering/cited-verdicts.md").read_text(encoding="utf-8")
    for rule in ("source_record_ref", "at least", "Never guess an NPI", "fake"):
        assert rule in steering
    skill = (POWER / "skills/check-a-listing/SKILL.md").read_text(encoding="utf-8")
    assert skill.startswith("---\nname: check-a-listing\ndescription: ")
    nppes = (POWER / "skills/check-a-listing/references/nppes.md").read_text(encoding="utf-8")
    assert "https://npiregistry.cms.hhs.gov/api/?version=2.1" in nppes and "Deactivation File" in nppes


def test_the_power_holds_no_real_identifier():
    """08:6.8 | Every 10-digit number in the power is a synthetic NPI starting with 3."""
    for path in POWER.rglob("*"):
        if path.is_file():
            for number in re.findall(r"(?<!\d)\d{10}(?!\d)", path.read_text(encoding="utf-8")):
                assert number.startswith("3"), f"{path.name} holds {number}"
