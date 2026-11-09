"""Property P1.44: canonical JSON (RFC 8785) is idempotent, independent of key order and of
the whitespace and escaping in the input text, and agrees with the RFC's published vectors.

The RFC vectors are example tests; their expected bytes are copied from the RFC text.
"""

from __future__ import annotations

import json
import struct

import pytest
from hypothesis import example, given
from hypothesis import strategies as st
from rfc8785 import CanonicalizationError

from unghost.common.hashing import canonical, canonical_sha256, sha256_hex

SAFE_INT = 2**53 - 1
json_text = st.text(st.characters(blacklist_categories=("Cs",)), max_size=12)
json_values = st.recursive(
    st.none()
    | st.booleans()
    | st.integers(-SAFE_INT, SAFE_INT)
    | st.floats(allow_nan=False, allow_infinity=False)
    | json_text,
    lambda children: st.lists(children, max_size=4) | st.dictionaries(json_text, children, max_size=4),
    max_leaves=12,
)


def load_as_doubles(text: str):
    """Parse like JCS sees numbers: every number is an IEEE double."""
    return json.loads(text, parse_int=float)


def shuffled(value, rnd):
    if isinstance(value, dict):
        items = list(value.items())
        rnd.shuffle(items)
        return {k: shuffled(v, rnd) for k, v in items}
    if isinstance(value, list):
        return [shuffled(v, rnd) for v in value]
    return value


@given(json_values)
def test_p1_44_canonical_is_idempotent(value):
    """P1.44 | Validates: 01:11.3 | Canonicalizing the parsed canonical form gives the same bytes."""
    once = canonical(value)
    assert canonical(load_as_doubles(once.decode("utf-8"))) == once


@given(json_values, st.randoms(use_true_random=False))
def test_p1_44_key_order_does_not_matter(value, rnd):
    """P1.44 | Validates: 01:11.3 | The same logical value with its keys in another order gives the same bytes."""
    assert canonical(shuffled(value, rnd)) == canonical(value)


@given(
    json_values,
    st.sampled_from([None, 0, 1, 4, "\t"]),
    st.sampled_from([None, (",", ":"), (", ", ": "), (" , ", " : ")]),
    st.booleans(),
    st.booleans(),
)
def test_p1_44_text_layout_does_not_matter(value, indent, separators, sort_keys, ensure_ascii):
    """P1.44 | Validates: 01:11.3 | Whitespace, key order and \\u escaping in the input text do not change the output."""
    text = json.dumps(value, indent=indent, separators=separators, sort_keys=sort_keys, ensure_ascii=ensure_ascii)
    assert canonical(load_as_doubles(text)) == canonical(load_as_doubles(json.dumps(value)))


@given(json_values)
def test_p1_44_output_is_compact_sorted_utf8(value):
    """P1.44 | Validates: 01:11.3 | No insignificant whitespace; object keys in UTF-16 code unit order."""
    out = canonical(value).decode("utf-8")
    pairs_ok = True

    def check(node):
        nonlocal pairs_ok
        if isinstance(node, list):
            for item in node:
                check(item)
        elif isinstance(node, dict):
            keys = list(node)
            if keys != sorted(keys, key=lambda k: k.encode("utf-16-be")):
                pairs_ok = False
            for v in node.values():
                check(v)

    check(json.loads(out, object_pairs_hook=lambda pairs: dict(pairs)))
    assert pairs_ok
    assert "\n" not in out


@pytest.mark.parametrize(
    "bad",
    [float("nan"), float("inf"), float("-inf"), 2**53, -(2**53), 2**70, {"a": float("nan")}],
    ids=["nan", "inf", "-inf", "2**53", "-2**53", "2**70", "nested nan"],
)
def test_p1_44_values_outside_i_json_are_refused(bad):
    """P1.44 | Validates: 01:11.3 | Values RFC 8785 cannot represent raise instead of being rounded."""
    with pytest.raises(CanonicalizationError):
        canonical(bad)


def test_canonical_sha256_hashes_the_canonical_bytes():
    value = {"b": 1, "a": [True, None]}
    assert canonical_sha256(value) == sha256_hex(b'{"a":[true,null],"b":1}')


# --- RFC 8785 published vectors (examples) -----------------------------------------------

RFC_3_2_2_INPUT = r"""
{
  "numbers": [333333333.33333329, 1E30, 4.50, 2e-3, 0.000000000000000000000000001],
  "string": "\u20ac$\u000F\u000aA'\u0042\u0022\u005c\\\"\/",
  "literals": [null, true, false]
}
"""
# RFC 8785 section 3.2.4, the UTF-8 bytes of the canonical form, copied from the RFC.
RFC_3_2_4_HEX = (
    "7b22 6c69 7465 7261 6c73 223a 5b6e 756c 6c2c 7472"
    "7565 2c66 616c 7365 5d2c 226e 756d 6265 7273 223a"
    "5b33 3333 3333 3333 3333 2e33 3333 3333 3333 2c31"
    "652b 3330 2c34 2e35 2c30 2e30 3032 2c31 652d 3237"
    "5d2c 2273 7472 696e 6722 3a22 e282 ac24 5c75 3030"
    "3066 5c6e 4127 425c 225c 5c5c 5c5c 222f 227d"
)


def test_rfc8785_section_3_2_sample_bytes():
    expected = bytes.fromhex(RFC_3_2_4_HEX.replace(" ", ""))
    assert canonical(load_as_doubles(RFC_3_2_2_INPUT)) == expected


RFC_3_2_3_INPUT = r"""
{
  "\u20ac": "Euro Sign",
  "\r": "Carriage Return",
  "\ufb33": "Hebrew Letter Dalet With Dagesh",
  "1": "One",
  "\ud83d\ude00": "Emoji: Grinning Face",
  "\u0080": "Control",
  "\u00f6": "Latin Small Letter O With Diaeresis"
}
"""
RFC_3_2_3_ORDER = [
    "Carriage Return",
    "One",
    "Control",
    "Latin Small Letter O With Diaeresis",
    "Euro Sign",
    "Emoji: Grinning Face",
    "Hebrew Letter Dalet With Dagesh",
]


def test_rfc8785_property_order_is_utf16_code_units():
    """The emoji (surrogate pair D83D DE00) sorts before U+FB33 here; code point order would put it after."""
    out = canonical(json.loads(RFC_3_2_3_INPUT)).decode("utf-8")
    pairs = json.loads(out, object_pairs_hook=list)
    assert [value for _, value in pairs] == RFC_3_2_3_ORDER


# RFC 8785 Appendix B (IEEE 754 hex, expected JSON text), rows copied from the RFC.
RFC_APPENDIX_B = [
    ("0000000000000000", "0"),
    ("8000000000000000", "0"),
    ("0000000000000001", "5e-324"),
    ("8000000000000001", "-5e-324"),
    ("7fefffffffffffff", "1.7976931348623157e+308"),
    ("ffefffffffffffff", "-1.7976931348623157e+308"),
    ("4340000000000000", "9007199254740992"),
    ("c340000000000000", "-9007199254740992"),
    ("4430000000000000", "295147905179352830000"),
    ("44b52d02c7e14af5", "9.999999999999997e+22"),
    ("44b52d02c7e14af6", "1e+23"),
    ("44b52d02c7e14af7", "1.0000000000000001e+23"),
    ("444b1ae4d6e2ef4e", "999999999999999700000"),
    ("444b1ae4d6e2ef4f", "999999999999999900000"),
    ("444b1ae4d6e2ef50", "1e+21"),
    ("3eb0c6f7a0b5ed8c", "9.999999999999997e-7"),
    ("3eb0c6f7a0b5ed8d", "0.000001"),
    ("41b3de4355555553", "333333333.3333332"),
    ("41b3de4355555554", "333333333.33333325"),
    ("41b3de4355555555", "333333333.3333333"),
    ("41b3de4355555556", "333333333.3333334"),
]


@pytest.mark.parametrize("ieee_hex,expected", RFC_APPENDIX_B)
def test_rfc8785_appendix_b_number_samples(ieee_hex, expected):
    number = struct.unpack(">d", bytes.fromhex(ieee_hex))[0]
    assert canonical(number).decode("ascii") == expected


@pytest.mark.parametrize("ieee_hex", ["7fffffffffffffff", "7ff0000000000000"])
def test_rfc8785_appendix_b_nan_and_infinity_are_not_representable(ieee_hex):
    with pytest.raises(CanonicalizationError):
        canonical(struct.unpack(">d", bytes.fromhex(ieee_hex))[0])
