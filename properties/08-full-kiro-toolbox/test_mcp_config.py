"""Example tests for 08:2.7: the workspace MCP config starts unghost-mcp, and decision 0005 records why."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_mcp_json_enables_unghost_mcp():
    """08:2.7 | The unghost server is enabled, runs unghost-mcp through uv and logs its calls under .cache/."""
    servers = json.loads((ROOT / ".kiro/settings/mcp.json").read_text(encoding="utf-8"))["mcpServers"]
    unghost = servers["unghost"]
    assert unghost["disabled"] is False
    assert unghost["command"] == "uv" and unghost["args"][-1] == "unghost-mcp"
    assert unghost["env"]["UNGHOST_MCP_CALL_LOG"].startswith(".cache/")
    assert set(unghost["autoApprove"]) == {"list_demo_listings", "check_listing", "explain_score"}


def test_decision_0005_lifts_the_deferral():
    """08:2.7 | Decision 0005 names decision 0002 and the MCP server."""
    text = (ROOT / "docs/decisions/0005-mcp-server-and-npi-forwarder.md").read_text(encoding="utf-8")
    assert "decision 0002" in text and "MCP server" in text and "Status: accepted" in text


def test_console_script_is_declared():
    """08:2.1 | services/mcp declares the unghost-mcp console script."""
    text = (ROOT / "services/mcp/pyproject.toml").read_text(encoding="utf-8")
    assert 'unghost-mcp = "unghost_mcp.server:main"' in text
