"""Example tests for 08:6.4: infra/npi-forwarder/template.json holds the What Haunts This House guards."""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = (ROOT / "infra/npi-forwarder/template.json").read_text(encoding="utf-8")
T = json.loads(RAW)


def of_type(kind: str) -> list[dict]:
    return [r for r in T["Resources"].values() if r["Type"] == kind]


def statements() -> list[dict]:
    return [s for role in of_type("AWS::IAM::Role") for p in role["Properties"]["Policies"] for s in p["PolicyDocument"]["Statement"]]


def test_one_function_one_role_one_log_group():
    """08:6.4 | A SAM template with exactly one function, one role and one log group, and no other resource."""
    assert T["Transform"] == "AWS::Serverless-2016-10-31"
    assert sorted(r["Type"] for r in T["Resources"].values()) == ["AWS::IAM::Role", "AWS::Logs::LogGroup", "AWS::Serverless::Function"]
    fn = of_type("AWS::Serverless::Function")[0]["Properties"]
    assert fn["Handler"] == "handler.lambda_handler" and fn["Runtime"] == "python3.12"
    assert fn["CodeUri"] == "../../services/npi-forwarder"


def test_the_role_writes_its_own_logs_and_traces_and_nothing_else():
    """08:6.3, 08:6.4 | Logs on the function's own log group only; X-Ray trace writes, which take no resource ARN (aws.md: X-Ray on)."""
    role = of_type("AWS::IAM::Role")[0]["Properties"]
    assert "ManagedPolicyArns" not in role
    actions = sorted({a for s in statements() for a in (s["Action"] if isinstance(s["Action"], list) else [s["Action"]])})
    assert actions == ["logs:CreateLogStream", "logs:PutLogEvents", "xray:PutTelemetryRecords", "xray:PutTraceSegments"]
    for s in statements():
        assert s["Effect"] == "Allow"
        if any(a.startswith("logs:") for a in s["Action"]):
            assert s["Resource"] == {"Fn::Sub": "${LogGroup.Arn}"}
        else:
            assert set(s["Action"]) == {"xray:PutTraceSegments", "xray:PutTelemetryRecords"} and s["Resource"] == "*"
    assert of_type("AWS::Serverless::Function")[0]["Properties"]["Tracing"] == "Active"
    trust = role["AssumeRolePolicyDocument"]["Statement"][0]
    assert trust["Principal"] == {"Service": "lambda.amazonaws.com"} and "aws:SourceAccount" in json.dumps(trust["Condition"])


def test_concurrency_timeout_and_logs():
    """08:6.4 | Reserved concurrency 2, a 30 second timeout (spec 09: the first Deactivation File parse), logs kept 1 day."""
    fn = of_type("AWS::Serverless::Function")[0]["Properties"]
    assert fn["ReservedConcurrentExecutions"] == 2 and fn["Timeout"] == 30
    assert of_type("AWS::Logs::LogGroup")[0]["Properties"]["RetentionInDays"] == 1
    assert fn["LoggingConfig"] == {"LogGroup": {"Ref": "LogGroup"}}


def test_cors_from_the_pages_origin_only():
    """08:6.4 | The function URL allows CORS from https://usv240.github.io only, for POST with content-type."""
    url = of_type("AWS::Serverless::Function")[0]["Properties"]["FunctionUrlConfig"]
    assert url["AuthType"] == "NONE"
    assert url["Cors"] == {"AllowOrigins": ["https://usv240.github.io"], "AllowMethods": ["POST"],
                           "AllowHeaders": ["content-type"], "AllowCredentials": False, "MaxAge": 600,
                           # spec 09 (decision 0007): the page reads the Deactivation File answer
                           "ExposeHeaders": ["x-unghost-deactivated-on", "x-unghost-deactivation-file"]}


def test_tags_and_no_secrets():
    """aws.md tagging; security.md: no email address, key or account id in the template."""
    tags = of_type("AWS::Serverless::Function")[0]["Properties"]["Tags"]
    assert tags == {"project": "unghost", "env": "prod", "component": "api", "spec": "08", "data-class": "public"}
    assert not re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", RAW)
    assert not re.search(r"(?<!\d)\d{12}(?!\d)", RAW)
    assert "AKIA" not in RAW


def test_the_function_folder_holds_only_the_handler():
    """08:6.3 | The deployed code is one standard-library file: nothing else is packaged."""
    files = sorted(p.name for p in (ROOT / "services/npi-forwarder").iterdir() if p.is_file())
    assert files == ["handler.py"]
    imports = re.findall(r"^(?:import|from) (\S+)", (ROOT / "services/npi-forwarder/handler.py").read_text(encoding="utf-8"), re.MULTILINE)
    assert set(imports) <= {"__future__", "base64", "hashlib", "json", "os", "re", "time", "urllib.error", "urllib.request", "collections.abc",
                            # spec 09 (decision 0007): the Deactivation File, read with the standard library
                            "bisect", "io", "urllib.parse", "xml.etree.ElementTree", "zipfile"}
