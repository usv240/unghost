"""A guarded public Lambda function URL: the pattern of Unghost's NPI forwarder, with the work left to you.

Guards, in the order a request meets them:
- the body is capped (MAX_REQUEST_BYTES) before it is parsed;
- a fixed-window rate limit per client (PER_CLIENT a minute, keyed by a salted SHA-256 of the source IP,
  so no IP is held in memory in the clear) and per instance (PER_INSTANCE a minute);
- the request and its answer are never logged; one JSON line of counts is logged per request.

CORS to one origin, reserved concurrency, the least-privilege role, 1-day logs and the budget alert live
in template.json next to this file. Replace `work` with your own function of the parsed body.
"""

from __future__ import annotations

import hashlib
import json
import os
import secrets
import time
from typing import Callable

MAX_REQUEST_BYTES = int(os.environ.get("MAX_REQUEST_BYTES", "1024"))
PER_CLIENT = int(os.environ.get("PER_CLIENT", "10"))
PER_INSTANCE = int(os.environ.get("PER_INSTANCE", "60"))
WINDOW_SECONDS = 60


class Window:
    """A fixed one-minute window of counts per key. `hit` returns None when allowed, else seconds to wait."""

    def __init__(self, limit: int) -> None:
        self.limit = limit
        self.start: float | None = None
        self.counts: dict[str, int] = {}

    def hit(self, key: str, now: float) -> int | None:
        if self.start is None or now - self.start >= WINDOW_SECONDS:
            self.start, self.counts = now, {}
        count = self.counts.get(key, 0) + 1
        self.counts[key] = count
        if count <= self.limit:
            return None
        return max(1, int(WINDOW_SECONDS - (now - self.start)))


class Guard:
    def __init__(self, *, work: Callable[[dict], dict], clock: Callable[[], float], salt: bytes,
                 log: Callable[[str], None]) -> None:
        self.work, self.clock, self.salt, self.log = work, clock, salt, log
        self.client = Window(PER_CLIENT)
        self.instance = Window(PER_INSTANCE)

    def _answer(self, outcome: str, status: int, body: dict, headers: dict | None = None) -> dict:
        self.log(json.dumps({"outcome": outcome, "status": status}))
        return {"statusCode": status, "headers": {"content-type": "application/json", **(headers or {})},
                "body": json.dumps(body)}

    def handle(self, event: dict) -> dict:
        method = event.get("requestContext", {}).get("http", {}).get("method", "")
        if method != "POST":
            return self._answer("refused", 405, {"error": "Send a POST request with a JSON body."})
        raw = event.get("body") or ""
        if event.get("isBase64Encoded"):
            return self._answer("refused", 400, {"error": "Send the body as JSON text."})
        if len(raw.encode("utf-8")) > MAX_REQUEST_BYTES:
            return self._answer("refused", 413, {"error": f"The body is over {MAX_REQUEST_BYTES} bytes."})
        now = self.clock()
        ip = event.get("requestContext", {}).get("http", {}).get("sourceIp", "")
        key = hashlib.sha256(self.salt + ip.encode("utf-8")).hexdigest()
        for window in (self.client, self.instance):
            wait = window.hit(key if window is self.client else "all", now)
            if wait is not None:
                return self._answer("limited", 429, {"error": f"Too many requests. Try again in {wait} seconds."},
                                    {"retry-after": str(wait)})
        try:
            body = json.loads(raw)
        except ValueError:
            return self._answer("refused", 400, {"error": "The body is not valid JSON."})
        if not isinstance(body, dict):
            return self._answer("refused", 400, {"error": "The body must be one JSON object."})
        return self._answer("ok", 200, self.work(body))


def work(body: dict) -> dict:
    """Your function. It gets the parsed JSON object and returns a JSON object."""
    return {"received_keys": sorted(body)}


_GUARD = Guard(work=work, clock=time.monotonic, salt=secrets.token_bytes(16), log=print)


def lambda_handler(event, context):
    return _GUARD.handle(event)
