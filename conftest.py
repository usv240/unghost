"""Repository-wide pytest setup.

- Hypothesis profiles from .kiro/steering/testing.md: `ci` (200 examples) and `dev` (50),
  chosen with HYPOTHESIS_PROFILE (default `dev`).
- The raw fixture guard (01:15.4): any test without the `smoke` marker that opens a path
  under fixtures/puf/raw/ fails with RawFixtureAccessError. The real MR-PUF downloads hold
  personal work email addresses and only the smoke test may read them.
"""

from __future__ import annotations

import builtins
import importlib.util
import io
import os
from pathlib import Path

import pytest
from hypothesis import HealthCheck, Phase, settings

ROOT = Path(__file__).resolve().parent
RAW_FIXTURES = (ROOT / "fixtures" / "puf" / "raw").resolve()

# Example counts are unchanged. stateful_step_count caps the steps inside one stateful example (the Hypothesis default is 50).
STATEFUL_STEPS = 30
settings.register_profile("ci", max_examples=200, deadline=None, print_blob=True, stateful_step_count=STATEFUL_STEPS)
settings.register_profile("dev", max_examples=50, deadline=None, print_blob=True, stateful_step_count=STATEFUL_STEPS)
settings.register_profile(
    "quick", max_examples=10, deadline=None, suppress_health_check=[HealthCheck.too_slow]
)
# Used only when checking that tests catch a deliberate bug: shrinking a failure is wasted time there.
settings.register_profile(
    "mutate", max_examples=40, deadline=None, phases=[Phase.explicit, Phase.reuse, Phase.generate],
    suppress_health_check=[HealthCheck.too_slow], database=None,
)
settings.load_profile(os.environ.get("HYPOTHESIS_PROFILE", "dev"))


class RawFixtureAccessError(Exception):
    """A non-smoke test tried to open a real MR-PUF download."""


def is_raw_fixture_path(file: object) -> bool:
    if isinstance(file, int):
        return False
    try:
        path = Path(os.fsdecode(file)).resolve()
    except (TypeError, ValueError, OSError):
        return False
    return path == RAW_FIXTURES or RAW_FIXTURES in path.parents


@pytest.fixture(autouse=True)
def _guard_raw_fixtures(request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch):
    if request.node.get_closest_marker("smoke"):
        yield
        return
    real_open = builtins.open

    def guarded_open(file, *args, **kwargs):
        if is_raw_fixture_path(file):
            raise RawFixtureAccessError(
                f"{file} is a real MR-PUF download with personal data; only tests marked smoke may open it. "
                "Use the redacted fixture in fixtures/puf/<year>/ instead."
            )
        return real_open(file, *args, **kwargs)

    monkeypatch.setattr(builtins, "open", guarded_open)
    monkeypatch.setattr(io, "open", guarded_open)
    yield


@pytest.fixture(scope="session")
def puf_fixture_script():
    """scripts/puf_fixture.py loaded as a module (it lives outside the package)."""
    path = ROOT / "scripts" / "puf_fixture.py"
    spec = importlib.util.spec_from_file_location("puf_fixture", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module
