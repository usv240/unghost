"""Properties P2.6 and P2.7: splitting a listed name and matching it to an NPPES record."""

from __future__ import annotations

import pytest
from hypothesis import assume, example, given
from hypothesis import strategies as st
from strategies_02 import CREDENTIALS, given_names, last_names, nppes_record
from unghost.check.names import (
    CREDENTIAL_WORDS,
    jaro_winkler,
    name_matches,
    normalize_name,
    split_name,
)


def clean(token: str) -> bool:
    return all(part not in CREDENTIAL_WORDS for part in normalize_name(token).split())


firsts = given_names.filter(clean)
lasts = last_names.filter(clean)
credentials = st.lists(st.sampled_from(CREDENTIALS), max_size=3)


@given(first=firsts, middle=st.one_of(st.none(), firsts), last=lasts, creds=credentials,
       form=st.sampled_from(["last_first", "first_last", "first_middle_last"]), comma_creds=st.booleans())
def test_p2_6_the_true_split_is_always_tried_and_credentials_are_never_names(first, middle, last, creds, form, comma_creds):
    """P2.6 | Validates: 02:5.7 | "Last, First", "First Last", "First Middle Last", with credentials and suffixes attached."""
    tail = (", " if comma_creds and creds else " ") + " ".join(creds) if creds else ""
    if form == "last_first":
        text = f"{last}, {first}" + (f" {middle}" if middle else "") + (" " + " ".join(creds) if creds else "")
    elif form == "first_last" or middle is None:
        text = f"{first} {last}{tail}"
    else:
        text = f"{first} {middle} {last}{tail}"
    splits = split_name(text)
    truth = (normalize_name(first).split()[0], normalize_name(last))
    if len(normalize_name(last).split()) > 2 or (form != "last_first" and len(normalize_name(first).split()) > 1):
        return  # a hyphenated given name or a three-word surname is outside the documented split rule
    assert truth in splits, (text, splits)
    for f, l in splits:
        assert f not in CREDENTIAL_WORDS and not set(l.split()) & CREDENTIAL_WORDS


@pytest.mark.parametrize("text,expected", [
    ("Smith, Jane", [("jane", "smith")]),
    ("Jane Smith, LCSW", [("jane", "smith")]),
    ("Dr. Jane Smith MD PhD", [("jane", "smith")]),
    ("Anh Do", [("anh", "do")]),
    ("Anh Do, DO", [("anh", "do")]),
    ("Maria Garcia Lopez", [("maria", "lopez"), ("maria", "garcia lopez")]),
    ("Garcia Lopez, Maria", [("maria", "garcia lopez")]),
    ("Prince", []),
    ("", []),
])
def test_p2_6_examples(text, expected):
    assert split_name(text) == expected


# --- P2.7 ---------------------------------------------------------------------------------------------


def record_for(first, last, other_names=()):
    return nppes_record("1234567893", first=first, last=last, other_names=other_names)


@given(first=firsts, last=lasts, data=st.data())
def test_p2_7_case_accents_and_punctuation_do_not_matter(first, last, data):
    """P2.7 | Validates: 02:7.4"""
    import unicodedata

    plain = lambda s: "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))
    written = data.draw(st.sampled_from([f"{first} {last}", f"{plain(first).upper()} {plain(last).upper()}", f"{last.lower()}, {first.lower()}"]))
    assert name_matches(written, record_for(plain(first), plain(last))) is not False


@given(first=firsts.filter(lambda s: len(s) >= 3), last=lasts, cut=st.integers(1, 2))
@example(first="Øster", last="Aa", cut=1)  # Nov 15, 2026: normalization dropped letters outside a to z, so "Ø." was no initial
def test_p2_7_an_initial_or_a_prefix_of_the_first_name_matches(first, last, cut):
    """P2.7 | Validates: 02:7.4 | A false mismatch costs a real provider 15 points, so the match is generous."""
    assert name_matches(f"{first[:cut]} {last}", record_for(first, last)) is True
    assert name_matches(f"{first[:1]}. {last}", record_for(first, last)) is True


@given(first=firsts, last=lasts, former=lasts)
def test_p2_7_a_former_name_on_the_record_matches(first, last, former):
    """P2.7 | Validates: 02:7.4 | Maiden and married names are in NPPES other names."""
    assert name_matches(f"{first} {former}", record_for(first, last, other_names=[(first, former)])) is True


@given(first=firsts.filter(lambda s: len(normalize_name(s).split()) == 1), last=lasts, other=lasts)  # a two-word given name can join the surname in the second split, by design
def test_p2_7_a_last_name_that_is_not_on_the_record_does_not_match(first, last, other):
    """P2.7 | Validates: 02:7.4"""
    a, b = set(normalize_name(last).split()), set(normalize_name(other).split())
    assume(not a & b)
    assert name_matches(f"{first} {other}", record_for(first, last)) is False


@given(a=st.text(max_size=12), b=st.text(max_size=12))
def test_p2_7_jaro_winkler_laws(a, b):
    """P2.7 | Validates: 02:7.4 | Symmetric, in [0, 1], 1 exactly for equal strings."""
    score = jaro_winkler(a, b)
    assert 0.0 <= score <= 1.0
    assert score == pytest.approx(jaro_winkler(b, a))
    assert (score == 1.0) == (a == b)


@pytest.mark.parametrize("a,b,value", [("MARTHA", "MARHTA", 0.961), ("DWAYNE", "DUANE", 0.840), ("DIXON", "DICKSONX", 0.813)])
def test_p2_7_winklers_published_examples(a, b, value):
    assert round(jaro_winkler(a, b), 3) == value


def test_p2_7_a_name_that_cannot_be_split_is_not_a_mismatch():
    assert name_matches("Prince", record_for("Rogers", "Nelson")) is None
