"""Scorer: one number and one label from the reasons (02:8). Pure and versioned.

    soft  = sum of the points of fired soft reasons
    score = min(100, max(90, soft)) with a fired hard signal, else min(100, soft)
    label = GHOST with a fired hard signal; else LIKELY_GHOST at 50 or more; else RECORDS_MATCH when nothing
            fired and the six signals of 02:8.4 are all clear; else UNKNOWN.

RECORDS_MATCH is the best records-only label. It is not "verified": only a call outcome is (decision 0003).
"""

from __future__ import annotations

SCORER_VERSION = "ghost-score-1"
LABELS = ("GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN")
RECORDS_MATCH_SIGNALS = ("npi_deactivated", "specialty_mismatch", "address_mismatch", "phone_mismatch", "listing_stale", "name_mismatch")
LIKELY_GHOST_MIN = 50
HARD_FLOOR = 90


def score(reasons: list[dict]) -> tuple[int, str]:
    fired = [r for r in reasons if r["status"] == "fired"]
    soft = sum(r["points"] for r in fired if r["kind"] == "soft")
    if any(r["kind"] == "hard" for r in fired):
        return min(100, max(HARD_FLOOR, soft)), "GHOST"
    if soft >= LIKELY_GHOST_MIN:
        return min(100, soft), "LIKELY_GHOST"
    status = {r["signal"]: r["status"] for r in reasons}
    if not fired and all(status.get(s) == "clear" for s in RECORDS_MATCH_SIGNALS):
        return 0, "RECORDS_MATCH"
    return min(100, soft), "UNKNOWN"
