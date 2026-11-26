"""Fixtures for spec 02 property and example tests.

`no_network` (02:13.2, 02:13.22, design "No network for the whole process"): replaces `socket.socket`,
`socket.create_connection` and `socket.getaddrinfo` with functions that record the call and raise. The test
asserts that the returned list of recorded calls is empty. It is on for every test in `test_replay.py` and
`test_demo_set.py`.
"""

from __future__ import annotations

import socket

import pytest


class NetworkDisabled(RuntimeError):
    """A test with the no_network fixture tried to open a socket or resolve a host name."""


@pytest.fixture
def no_network(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, tuple, dict]]:
    calls: list[tuple[str, tuple, dict]] = []

    def refuse(name: str):
        def blocked(*args, **kwargs):
            calls.append((name, args, kwargs))
            raise NetworkDisabled(f"socket.{name} was called while the network is disabled")
        return blocked

    for name in ("socket", "create_connection", "getaddrinfo"):
        monkeypatch.setattr(socket, name, refuse(name))
    return calls
