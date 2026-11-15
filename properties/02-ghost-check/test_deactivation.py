"""Property P2.4: reading the NPPES Monthly NPI Deactivation File.

Files are generated in the layout recorded in docs/sources/nppes-verified.md: one worksheet, a title row,
the header `NPI` and `NPPES Deactivation Date`, text NPIs and text dates `MM/DD/YYYY`. No real NPI is used.
"""

from __future__ import annotations

import tempfile
from datetime import date

import pytest
from hypothesis import given
from hypothesis import strategies as st
from strategies_02 import (
    deactivation_dates,
    deactivation_zip,
    late_dates,
    us_date,
    valid_npis,
)
from unghost.check.deactivation import (
    DeactivationRejected,
    load_deactivation,
    parse_deactivation,
)
from unghost.common.storage import LocalBlobStore

rows_strategy = st.lists(st.tuples(valid_npis, deactivation_dates), min_size=1, max_size=40)


def expected(rows):
    """npi -> (latest date, worksheet row of the first row with that date). Data starts on row 3."""
    out = {}
    for i, (npi, d) in enumerate(rows):
        row = i + 3
        if npi not in out or d > out[npi][0]:
            out[npi] = (d, row)
    return out


@given(rows=rows_strategy, extra=st.lists(valid_npis, max_size=5))
def test_p2_4_the_index_maps_exactly_the_npis_written_to_their_latest_dates(rows, extra):
    """P2.4 | Validates: 02:3.1, 02:3.5 | Every NPI written is found with its latest date and row; nothing else is."""
    index = parse_deactivation(deactivation_zip([(npi, us_date(d)) for npi, d in rows]))
    wanted = expected(rows)
    for npi, (d, row) in wanted.items():
        entry = index.lookup(npi)
        assert entry is not None and (entry.date, entry.row) == (d.isoformat(), row)
    for npi in extra:
        if npi not in wanted:
            assert index.lookup(npi) is None
    dates = [d for _, d in rows]
    assert index.row_count == len(rows) and index.repeated == len(rows) - len(wanted)
    assert (index.earliest, index.latest) == (min(dates).isoformat(), max(dates).isoformat())
    assert index.as_of == "2026-11-09"


@given(rows=rows_strategy)
def test_p2_4_cumulative_iff_the_file_reaches_back_to_2005(rows):
    """P2.4 | Validates: 02:4.3 | A file whose earliest date is after Dec 31, 2005 is not treated as cumulative."""
    index = parse_deactivation(deactivation_zip([(npi, us_date(d)) for npi, d in rows]))
    assert index.cumulative == (min(d for _, d in rows) <= date(2005, 12, 31))


@given(rows=st.lists(st.tuples(valid_npis, late_dates), min_size=1, max_size=10))
def test_p2_4_a_file_of_recent_deactivations_only_is_not_cumulative(rows):
    assert parse_deactivation(deactivation_zip([(n, us_date(d)) for n, d in rows])).cumulative is False


@given(rows=rows_strategy, data=st.data())
def test_p2_4_a_malformed_row_stops_the_load_and_names_its_row(rows, data):
    """P2.4 | Validates: 02:3.1 | A format change never gives a silently wrong index."""
    written = [[npi, us_date(d)] for npi, d in rows]
    i = data.draw(st.integers(0, len(written) - 1))
    column = data.draw(st.integers(0, 1))
    bad = data.draw(st.sampled_from(
        ["123456789", "123456789012", "", "2026-11-08", "11/31/2026", "13/01/2026", "1/2/2026", 1234567893, "abc"]
        if column == 1 else ["123456789", "123456789012", "12345 67890", 1234567893, "abc"]))
    if column == 1 and bad == "":
        bad = "not a date"
    written[i][column] = bad
    with pytest.raises(DeactivationRejected) as caught:
        parse_deactivation(deactivation_zip([tuple(r) for r in written]))
    assert caught.value.row == i + 3


@pytest.mark.parametrize("header", [("NPI", "Deactivation Date"), ("Number", "NPPES Deactivation Date"), ("NPPES Deactivation Date", "NPI")])
def test_p2_4_a_changed_header_is_refused(header):
    with pytest.raises(DeactivationRejected):
        parse_deactivation(deactivation_zip([("1234567893", "11/08/2026")], header=header))


def test_p2_4_the_title_row_is_optional_and_header_case_and_spacing_do_not_matter():
    index = parse_deactivation(deactivation_zip([("1234567893", "11/08/2026")], title=None, header=(" npi ", "nppes  deactivation date")))
    assert index.lookup("1234567893").row == 2 and index.as_of is None


@given(rows=rows_strategy)
def test_p2_4_the_stored_index_answers_like_the_parsed_one(rows):
    """P2.4 | Validates: 02:3.1 | The raw file and its index are stored once per SHA-256; a second load reads the stored index."""
    data = deactivation_zip([(npi, us_date(d)) for npi, d in rows])
    with tempfile.TemporaryDirectory() as root:
        store = LocalBlobStore(root)
        first = load_deactivation(store, data, url="file:deactivation.zip", fetched_at="2026-11-15T17:01:59Z")
        second = load_deactivation(store, data, url="file:deactivation.zip", fetched_at="2026-11-16T00:00:00Z")
        assert first.new is True and second.new is False
        assert first.raw_key == second.raw_key and first.index_key == second.index_key
        assert first.version["sha256"] in first.raw_key and first.version["bytes"] == len(data)
        for npi in expected(rows):
            assert first.index.lookup(npi) == second.index.lookup(npi)
        assert (second.index.row_count, second.index.cumulative) == (first.index.row_count, first.index.cumulative)


def test_p2_4_file_age_counts_days_from_the_file_date():
    index = parse_deactivation(deactivation_zip([("1234567893", "11/08/2026")]))
    assert index.age_days(date(2026, 11, 15)) == 6
