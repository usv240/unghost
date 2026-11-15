"""Properties P1.17 and P1.58 (part one): the Tech POC domain rule and redaction.

P1.58 part two (normalizing the redacted workbook equals normalizing the original) needs
the parser and is written in task 6.1.
"""

from __future__ import annotations

import io
import re
import zipfile

import pytest
from hypothesis import assume, example, given
from hypothesis import strategies as st
from openpyxl import load_workbook

from strategies_01 import GeneratedSheet, GeneratedWorkbook, domains, emails, local_parts, mr_puf_workbooks
from unghost.puf.normalize import tech_poc_domain

# --- P1.17 -----------------------------------------------------------------------------


@given(emails())
def test_p1_17_domain_never_keeps_the_local_part(email):
    """P1.17 | Validates: 01:3.8 | The domain of an address is lower-cased and holds no '@' and no local part."""
    written, local, domain = email
    assume(local.lower() not in domain)
    result = tech_poc_domain(written)
    assert result == domain.lower()
    assert "@" not in result
    assert local.lower() not in result


@given(local_parts, domains)
def test_p1_17_bare_domain_equals_full_address(local, domain):
    """P1.17 | Validates: 01:3.8 | A bare domain gives the same result as a full address at that domain."""
    assert tech_poc_domain(domain) == tech_poc_domain(f"{local}@{domain}") == domain.lower()


@given(st.lists(local_parts, min_size=1, max_size=3), domains)
def test_p1_17_last_at_sign_wins(locals_, domain):
    """P1.17 | Validates: 01:3.8 | Text after the last '@' is the domain."""
    assert tech_poc_domain("@".join([*locals_, domain])) == domain.lower()


@given(
    st.one_of(
        st.none(),
        st.just(""),
        st.text(" \t\n", max_size=4),
        st.text("abcdefghij", min_size=1, max_size=10),  # no dot
        st.builds(lambda a, b: f"{a} {b}", domains, domains),  # whitespace inside
        local_parts.map(lambda s: f"{s}@"),  # nothing after the '@'
    )
)
def test_p1_17_unreadable_domain_is_null(value):
    """P1.17 | Validates: 01:3.8 | No dot, whitespace inside or nothing after '@' gives null."""
    assert tech_poc_domain(value) is None


# --- P1.58 part one ----------------------------------------------------------------------


def _cells(data: bytes) -> dict[tuple[str, int, int], tuple[object, str]]:
    wb = load_workbook(io.BytesIO(data), data_only=True)
    out = {}
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                if cell.value is not None:
                    out[(ws.title, cell.row, cell.column)] = (cell.value, cell.data_type)
    return out


def _sheet_names(data: bytes) -> list[str]:
    return load_workbook(io.BytesIO(data), read_only=True).sheetnames


def _parts_text(data: bytes) -> dict[str, str]:
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        return {n: archive.read(n).decode("utf-8", "replace") for n in archive.namelist()}


@pytest.mark.slow
@given(generated=mr_puf_workbooks())
@example(  # Found by Hypothesis on Nov 8, 2026: an Excel error cell arrives as str "#N/A" and was cleared.
    generated=GeneratedWorkbook(
        sheets=[GeneratedSheet(name="0", rows=[["State", "Issuer ID", "URL Submitted", "Tech POC Email"],
                                               [None, None, None, "#N/A"]])],
        header_row=1,
        email_column=4,
    )
)
def test_p1_58_redaction_preserves_cells(generated, puf_fixture_script):
    """P1.58 | Validates: 01:15.3, 01:3.8 | Redaction replaces only email text with its domain; no '@' remains anywhere."""
    original = generated.to_bytes()
    redacted = puf_fixture_script.redact_workbook(original)

    for part, text in _parts_text(redacted).items():
        assert "@" not in text, f"'@' left in {part}"
    core = _parts_text(redacted).get("docProps/core.xml", "")
    assert not re.search(r"<(dc:creator|cp:lastModifiedBy)>[^<]+</", core), "a personal-name property survived"

    assert _sheet_names(redacted) == _sheet_names(original)
    before, after = _cells(original), _cells(redacted)
    first_sheet = generated.sheets[0].name
    for key in sorted(set(before) | set(after), key=str):
        sheet, row, column = key
        is_email_cell = sheet == first_sheet and column == generated.email_column and row > generated.header_row
        old = before.get(key)
        new = after.get(key)
        if is_email_cell and old is not None and old[1] == "s" and old[0].strip() != "":
            expected = tech_poc_domain(old[0])
            if expected is None:
                assert new == ("redacted", "s"), "a cell with no domain becomes the placeholder, never empty"
            else:
                assert new == (expected, "s")
        else:
            assert new == old, f"{key} changed from {old!r} to {new!r}"


@pytest.mark.slow
@given(generated=mr_puf_workbooks(), stray=emails(), where=st.sampled_from(["data", "header", "extra_sheet"]),
       pick=st.integers(0, 10**6))
def test_p1_58_refuses_when_at_sign_is_outside_the_email_column(generated, stray, where, pick, puf_fixture_script):
    """P1.58 | Validates: 01:15.3 | If '@' appears outside the email column, redaction refuses rather than write it."""
    address = stray[0].strip()
    sheet = generated.sheets[0]
    width = len(sheet.rows[generated.header_row - 1])
    other_columns = [c for c in range(1, width + 1) if c != generated.email_column]
    if where == "header" or len(sheet.rows) == generated.header_row:
        sheet.rows.insert(generated.header_row - 1, [None] * width)  # a row above the header
        generated.header_row += 1
        sheet.rows[generated.header_row - 2][other_columns[pick % len(other_columns)] - 1] = f"Notes: {address}"
    elif where == "data":
        row = generated.header_row + pick % (len(sheet.rows) - generated.header_row)
        sheet.rows[row][other_columns[pick % len(other_columns)] - 1] = address
    else:
        generated.sheets.append(type(sheet)(name="Contacts", rows=[["Owner"], [address]]))
    with pytest.raises(puf_fixture_script.RedactionRefused):
        puf_fixture_script.redact_workbook(generated.to_bytes())


@pytest.mark.slow
@given(generated=mr_puf_workbooks())
def test_p1_58_refuses_without_an_email_header(generated, puf_fixture_script):
    """P1.58 | Validates: 01:15.3 | Without a Tech POC Email header there is nothing safe to redact."""
    sheet = generated.sheets[0]
    sheet.rows[generated.header_row - 1][generated.email_column - 1] = "Contact"
    for (row, column) in list(sheet.hyperlinks):
        if column == generated.email_column:
            del sheet.hyperlinks[(row, column)]
    for row in sheet.rows[generated.header_row:]:
        if isinstance(row[generated.email_column - 1], str):
            row[generated.email_column - 1] = None
    with pytest.raises(puf_fixture_script.RedactionRefused):
        puf_fixture_script.redact_workbook(generated.to_bytes())


# --- P1.58 part two: redaction changes nothing the pipeline keeps (needs the parser, tasks 5 and 6) ----


def normalized_view(workbook_bytes: bytes):
    from unghost.puf.normalize import normalize_row
    from unghost.puf.parse import parse_workbook

    return [
        (r.row_number, r.state, r.issuer_id, r.index_url, r.url_key, r.tech_poc_domain, r.findings, r.row_status)
        for r in map(normalize_row, parse_workbook(workbook_bytes).rows)
    ]


@pytest.mark.slow
@given(generated=mr_puf_workbooks())
@example(  # Found by Hypothesis on Nov 14, 2026: an email cell with no domain was its row's only value; clearing it dropped the row.
    generated=GeneratedWorkbook(
        sheets=[GeneratedSheet(name="0", rows=[["State", "Issuer ID", "URL Submitted", "Tech POC Email"],
                                               [None, None, None, "0"]])],
        header_row=1,
        email_column=4,
    )
)
def test_p1_58_redaction_preserves_normalized_output(generated, puf_fixture_script):
    """P1.58 | Validates: 01:15.3, 01:3.8 | Normalizing the redacted workbook equals normalizing the original, in every column and row code."""
    original = generated.to_bytes()
    redacted = puf_fixture_script.redact_workbook(original)
    assert normalized_view(redacted) == normalized_view(original)
