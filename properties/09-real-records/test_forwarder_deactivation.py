"""Properties P9.4 and P9.5: the NPI forwarder's Deactivation File answer (spec 09, component 3).

The upstreams are fakes; no test touches the network. Every NPI here is generated; the workbooks are built in
memory in the Deactivation File's layout (an optional title row, the header, then NPI and date rows as text cells).
"""

from __future__ import annotations

import importlib.util
import io
import json
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

from hypothesis import example, given
from hypothesis import strategies as st

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("npi_forwarder_handler_09", ROOT / "services/npi-forwarder/handler.py")
handler = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(handler)


def luhn_npi(nine: str) -> str:
    total = 0
    for i, ch in enumerate(reversed("80840" + nine)):
        d = int(ch)
        if i % 2 == 0:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return nine + str((10 - total % 10) % 10)


valid_npis = st.from_regex(r"[0-9]{9}", fullmatch=True).map(luhn_npi)
us_dates = st.dates(min_value=__import__("datetime").date(2005, 1, 1), max_value=__import__("datetime").date(2026, 12, 31))


def workbook(rows: list[tuple[str, str]], *, shared: bool, title: bool) -> bytes:
    all_rows = ([("NPPES Deactivated Records as of Nov 09 2026", "")] if title else []) + [("NPI", "NPPES Deactivation Date")] + rows
    strings: list[str] = []

    def cell(ref: str, text: str) -> str:
        if not text:
            return ""
        if shared:
            strings.append(text)
            return f'<c r="{ref}" t="s"><v>{len(strings) - 1}</v></c>'
        return f'<c r="{ref}" t="inlineStr"><is><t>{escape(text)}</t></is></c>'

    body = "".join(f'<row r="{i}">{cell(f"A{i}", a)}{cell(f"B{i}", b)}</row>' for i, (a, b) in enumerate(all_rows, 1))
    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        z.writestr("xl/worksheets/sheet1.xml", f"<worksheet {ns}><sheetData>{body}</sheetData></worksheet>")
        if shared:
            z.writestr("xl/sharedStrings.xml", f"<sst {ns}>" + "".join(f"<si><t>{escape(s)}</t></si>" for s in strings) + "</sst>")
    return out.getvalue()


@given(st.dictionaries(valid_npis, us_dates, max_size=40), st.booleans(), st.booleans(), st.booleans())
@example({}, True, True, True)
def test_p9_5_the_worksheet_parser_reads_every_row(table, shared, title, wrapped):
    """P9.5 | Validates: 09:3.1 | The parser returns exactly the file's NPIs, sorted, each with its ISO date."""
    rows = [(npi, d.strftime("%m/%d/%Y")) for npi, d in table.items()]
    book = workbook(rows, shared=shared, title=title)
    if wrapped:  # as CMS ships it: one .xlsx inside the zip
        out = io.BytesIO()
        with zipfile.ZipFile(out, "w") as z:
            z.writestr("NPPES_Deactivated_NPI_Report_synthetic.xlsx", book)
        book = out.getvalue()
    parsed = handler.parse_deactivation(book, "f.zip")
    assert parsed.npis == sorted(table)
    assert parsed.dates == [table[n].isoformat() for n in sorted(table)]


class Clock:
    @staticmethod
    def monotonic() -> float:
        return 0.0


NPPES_BODY = b'{"result_count": 0, "results": []}'


@given(st.dictionaries(valid_npis, us_dates, max_size=20), valid_npis, st.booleans(), st.booleans())
def test_p9_4_the_deactivation_answer_is_the_files(table, other, ask_listed, available):
    """P9.4 | Validates: 09:3.1, 09:3.2 | The header carries the file's date or none; the body is the NPPES body."""
    npis = sorted(table)
    parsed = handler.DeactivationTable(npis, [table[n].isoformat() for n in npis], "NPPES_Deactivated_NPI_Report_110926_V2.zip", "ab" * 32)
    npi = npis[0] if (ask_listed and npis) else other
    lines: list[str] = []
    forwarder = handler.Forwarder(fetch=lambda url: (200, NPPES_BODY), clock=Clock(), salt=b"s", log=lines.append,
                                  deactivation=(lambda: parsed) if available else (lambda: None))
    answer = forwarder.handle({"requestContext": {"http": {"method": "POST", "sourceIp": "192.0.2.1"}},
                               "body": json.dumps({"npi": npi})})
    assert answer["statusCode"] == 200
    assert answer["body"] == NPPES_BODY.decode()
    header = answer["headers"]["x-unghost-deactivated-on"]
    if not available:
        assert header == "unavailable"
    else:
        assert header == (table[npi].isoformat() if npi in table else "none")
        assert answer["headers"]["x-unghost-deactivation-file"] == f"{parsed.name}; sha256={parsed.sha256}"
    assert all(npi not in line for line in lines)
