"""Structured JSON logger (01:14.1).

Every line is one JSON object carrying run_id, plan_year and component. Field names that
suggest personal data or raw payloads (email, body, query, token, ...) are refused with
ForbiddenLogField, because that is a programming mistake and should fail in tests. Field
values come from data we cannot predict, so they are scrubbed instead: email addresses
become "[email]", URL query strings and fragments are cut, and long strings are truncated.
Logging never raises because of a value.
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Callable
from typing import Any

from unghost.common.clock import Clock, SystemClock, format_utc

MAX_VALUE_CHARS = 200
RESERVED = frozenset({"ts", "level", "event", "component", "run_id", "plan_year"})
FORBIDDEN_NAME = re.compile(
    r"(e-?mail|body|content|payload|query|token|authorization|cookie|passw|secret|api[_-]?key|raw_url|response_text)",
    re.IGNORECASE,
)
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+")
URL_WITH_QUERY = re.compile(r"(https?://[^\s\"'<>?#]*)[?#][^\s\"'<>]*", re.IGNORECASE)


class ForbiddenLogField(ValueError):
    pass


def _scrub_text(text: str) -> str:
    text = EMAIL.sub("[email]", text)
    text = URL_WITH_QUERY.sub(r"\1", text)
    text = text.replace("?", "")  # a bare '?' can still start a query in a truncated URL
    if len(text) > MAX_VALUE_CHARS:
        text = text[:MAX_VALUE_CHARS] + "...[cut]"
    return text


def scrub(value: Any) -> Any:
    """Return `value` made safe to log. Never raises."""
    try:
        if value is None or isinstance(value, (bool, int, float)):
            return value
        if isinstance(value, str):
            return _scrub_text(value)
        if isinstance(value, (bytes, bytearray)):
            return f"[{len(value)} bytes]"
        if isinstance(value, dict):
            return {_scrub_text(str(k)): scrub(v) for k, v in value.items()}
        if isinstance(value, (list, tuple, set, frozenset)):
            items = sorted(value, key=repr) if isinstance(value, (set, frozenset)) else value
            return [scrub(v) for v in items]
        return f"[{type(value).__name__}]"
    except Exception:  # noqa: BLE001 - logging must not fail because of a value
        return "[unprintable]"


class JsonLogger:
    def __init__(self, component: str, *, run_id: str | None = None, plan_year: str | None = None,
                 clock: Clock | None = None, sink: Callable[[str], None] | None = None, **context: Any) -> None:
        self.component = component
        self.clock = clock or SystemClock()
        self.sink = sink or (lambda line: print(line, file=sys.stdout, flush=True))
        self.context: dict[str, Any] = {}
        if run_id is not None:
            self.context["run_id"] = run_id
        if plan_year is not None:
            self.context["plan_year"] = plan_year
        self._add(self.context, context)

    @staticmethod
    def _add(target: dict[str, Any], fields: dict[str, Any]) -> None:
        for name, value in fields.items():
            if name in RESERVED:
                raise ForbiddenLogField(f"{name!r} is reserved and set by the logger.")
            if FORBIDDEN_NAME.search(name):
                raise ForbiddenLogField(
                    f"{name!r} looks like personal data or a raw payload; log a hash, a count or an outcome instead."
                )
            target[name] = scrub(value)

    def bind(self, **context: Any) -> "JsonLogger":
        child = JsonLogger(self.component, clock=self.clock, sink=self.sink)
        child.context = dict(self.context)
        self._add(child.context, context)
        return child

    def _emit(self, level: str, event: str, fields: dict[str, Any]) -> None:
        extra: dict[str, Any] = {}
        self._add(extra, fields)
        record = {"ts": format_utc(self.clock.now()), "level": level, "event": scrub(event),
                  "component": self.component, **self.context, **extra}
        self.sink(json.dumps(record, ensure_ascii=False, separators=(",", ":"), default=lambda o: scrub(o)))

    def info(self, event: str, **fields: Any) -> None:
        self._emit("info", event, fields)

    def warning(self, event: str, **fields: Any) -> None:
        self._emit("warning", event, fields)

    def error(self, event: str, **fields: Any) -> None:
        self._emit("error", event, fields)
