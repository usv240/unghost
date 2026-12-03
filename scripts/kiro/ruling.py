"""The juror's ruling, held to the checker's label (spec 08, P8.7). Standard library only.

A ruling is a line `RULING: <LABEL>` (optionally inside ** bold marks and surrounding spaces) with one of the four
checker labels. The last such line counts. No ruling, or a label that differs from the checker's, is a finding.
"""

from __future__ import annotations

import re

LABELS = ("GHOST", "LIKELY_GHOST", "RECORDS_MATCH", "UNKNOWN")
_LINE = re.compile(r"^\s*(?:\*\*)?RULING:\s*(?P<label>" + "|".join(LABELS) + r")(?:\*\*)?\s*$")


def parse_ruling(text: str) -> str | None:
    found = None
    for line in text.splitlines():
        match = _LINE.match(line)
        if match:
            found = match["label"]
    return found


def compare(ruling: str | None, checker_label: str) -> dict:
    agrees = ruling == checker_label
    if ruling is None:
        sentence = f"Finding: the juror gave no ruling; the checker's label is {checker_label}."
    elif agrees:
        sentence = f"The juror's ruling {ruling} equals the checker's label."
    else:
        sentence = f"Finding: the juror ruled {ruling}; the checker's label is {checker_label}."
    return {"ruling": ruling, "checker": checker_label, "agrees": agrees, "finding": not agrees, "sentence": sentence}
