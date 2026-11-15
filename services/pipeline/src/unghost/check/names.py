"""Name split (02:5.7) and name match (02:7.4). Pure.

Split: "Last, First" when the name has a comma followed by something other than credentials. Otherwise drop
credentials and suffixes (data/credentials.txt) from the end and a leading "Dr", keeping at least two words, so
a surname such as "Do" survives, and take the first and last words; with three or more words left, also try the
last two words as the surname. Both splits are tried and their candidates pooled.

Match: generous on purpose, because a false mismatch costs a real provider 15 points. The listed name matches
when some record name (the basic name or any other name, such as a former name) has the same last name, or shares
a word with a multi-word last name, and the first names are equal, an initial of each other, a prefix of each
other, or at a Jaro-Winkler similarity of 0.90 or more. A name that cannot be split is not compared (None).
"""

from __future__ import annotations

import re
import unicodedata
from importlib.resources import files

CREDENTIAL_WORDS = frozenset(
    line.strip() for line in files("unghost.check").joinpath("data/credentials.txt").read_text("utf-8").splitlines() if line.strip()
)
JARO_WINKLER_MIN = 0.90


def normalize_name(text: str) -> str:
    """Accents dropped, case-folded, punctuation and hyphens read as spaces, spaces collapsed."""
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c)).casefold()
    return " ".join(re.sub(r"[\W_]+", " ", text).split())  # letters and digits of any script are kept


def _is_credential(raw_token: str) -> bool:
    parts = normalize_name(raw_token.replace(".", "")).split()
    return bool(parts) and all(p in CREDENTIAL_WORDS for p in parts)


def _words(raw_tokens: list[str]) -> list[str]:
    return [w for token in raw_tokens for w in normalize_name(token).split()]


def _strip(raw_tokens: list[str], keep: int) -> list[str]:
    tokens = [t for t in raw_tokens if normalize_name(t)]
    while len(tokens) > keep and _is_credential(tokens[-1]):
        tokens.pop()
    if len(tokens) > keep and normalize_name(tokens[0].replace(".", "")) == "dr":
        tokens.pop(0)
    return tokens


def split_name(text: str) -> list[tuple[str, str]]:
    """(first, last) pairs to try, normalized, in order."""
    if not isinstance(text, str):
        return []
    if "," in text:
        last_part, rest = text.split(",", 1)
        given = [t for t in re.split(r"[\s,]+", rest) if t]
        if given and not all(_is_credential(t) for t in given):
            given = _strip(given, 1)
            last = normalize_name(last_part)
            first = _words(given[:1])
            if last and first:
                return [(first[0], last)]
            return []
        text = last_part  # "Jane Smith, LCSW": only credentials after the comma
    tokens = _words(_strip(text.split(), 2))
    if len(tokens) < 2:
        return []
    splits = [(tokens[0], tokens[-1])]
    if len(tokens) >= 3:
        splits.append((tokens[0], " ".join(tokens[-2:])))
    return splits


def _jaro(a: str, b: str) -> float:
    if a == b:
        return 1.0
    if not a or not b:
        return 0.0
    window = max(len(a), len(b)) // 2 - 1
    window = max(window, 0)
    used_b = [False] * len(b)
    matches_a = []
    for i, ch in enumerate(a):
        lo, hi = max(0, i - window), min(len(b), i + window + 1)
        for j in range(lo, hi):
            if not used_b[j] and b[j] == ch:
                used_b[j] = True
                matches_a.append(ch)
                break
    if not matches_a:
        return 0.0
    matches_b = [b[j] for j in range(len(b)) if used_b[j]]
    transpositions = sum(x != y for x, y in zip(matches_a, matches_b)) / 2
    m = len(matches_a)
    return (m / len(a) + m / len(b) + (m - transpositions) / m) / 3


def jaro_winkler(a: str, b: str, prefix_scale: float = 0.1) -> float:
    """Jaro-Winkler similarity with Winkler's prefix bonus (at most 4 shared leading characters)."""
    j = _jaro(a, b)
    prefix = 0
    for x, y in zip(a[:4], b[:4]):
        if x != y:
            break
        prefix += 1
    return j + prefix * prefix_scale * (1 - j)


def _record_names(record: dict) -> list[tuple[str, str]]:
    names = []
    basic = record.get("basic") or {}
    for item in [basic, *(record.get("other_names") or [])]:
        first, last = normalize_name(item.get("first_name") or ""), normalize_name(item.get("last_name") or "")
        if last:
            names.append((first.split()[0] if first else "", last))
    return names


def _first_names_match(a: str, b: str) -> bool:
    if not a or not b:
        return True  # nothing to compare: in doubt the names match
    if a == b or a.startswith(b) or b.startswith(a):
        return True
    if (len(a) == 1 and b[0] == a) or (len(b) == 1 and a[0] == b):
        return True
    return jaro_winkler(a, b) >= JARO_WINKLER_MIN


def _last_names_match(listed: str, record: str) -> bool:
    return listed == record or bool(set(listed.split()) & set(record.split()))


def name_matches(listed: str, record: dict) -> bool | None:
    """True or False for a person's record; None when the listed name cannot be split or the record has no person name."""
    splits = split_name(listed)
    names = _record_names(record)
    if not splits or not names:
        return None
    return any(_last_names_match(last, r_last) and _first_names_match(first, r_first)
               for first, last in splits for r_first, r_last in names)
