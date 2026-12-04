# Third-party material and pre-existing work

Moved from the root README on Dec 4, 2026, unchanged, so the README stays short. The README links here.

All code and documents in this repository were written from Nov 7, 2026, the date of the first commit (691d882), inside the Oct 30 to Dec 4, 2026 submission period. No code written before then is included. The only material not written for this project is listed below: libraries, the Python runtime in the browser, one font and public data.

### Shipped in the web page

| Material | Version | Licence | Where it comes from |
|---|---|---|---|
| Pyodide (Python 3.12.7 compiled to WebAssembly, with the Python standard library) | 0.27.8 | Mozilla Public License 2.0; the standard library under the Python Software Foundation License | The release tarball, pinned by SHA-256 in `apps/web/engine-lock.json` and served from the page's own origin |
| Pyodide packages: micropip 0.9.0, packaging 24.2, urllib3 2.2.3, ssl 1.0.0, openssl 1.1.1w | as listed | micropip: MPL-2.0; packaging: Apache-2.0 or BSD-2-Clause; urllib3: MIT; ssl: Python Software Foundation License; openssl: OpenSSL License and SSLeay License | The same Pyodide release |
| Python wheels: rfc8785 0.1.4, defusedxml 0.7.1, openpyxl 3.1.5, et_xmlfile 2.0.0 | as listed | rfc8785: Apache-2.0; defusedxml: Python Software Foundation License; openpyxl: MIT; et_xmlfile: MIT | PyPI, pinned by SHA-256 in `apps/web/engine-lock.json` |
| Source Sans 3, variable upright font | 3.052R | SIL Open Font License 1.1, Reserved Font Name "Source"; shipped unchanged with its licence as `fonts/OFL.txt` | The adobe-fonts/source-sans release 3.052R on GitHub, pinned by SHA-256 |

### Used to run, build and test

| Package | Version | Licence |
|---|---|---|
| openpyxl, defusedxml, rfc8785 (also above) | 3.1.5, 0.7.1, 0.1.4 | MIT, PSF License, Apache-2.0 |
| pyarrow | 26.0.1 | Apache-2.0 |
| urllib3 | 2.8.0 | MIT |
| boto3 | 1.43.126 | Apache-2.0 |
| hatchling (build backend) | 1.25 or later | MIT |
| pytest, pytest-xdist | 8.4.2, 3.8.0 | MIT |
| Hypothesis | 6.170.15 | MPL-2.0 |
| import-linter | 2.16 | BSD-2-Clause |
| moto | 5.2.5 | Apache-2.0 |
| ruff | 0.16.4 | MIT |
| tzdata | 2026.6 | Apache-2.0 |
| fontTools, with brotli and zopfli (reads the font in a build check; nothing from it ships) | 4.69.1, 1.2.1, 0.4.3 | MIT, MIT, Apache-2.0 |
| esbuild | 0.28.2 | MIT |
| TypeScript | 7.0.2 | Apache-2.0 |
| Vitest | 4.1.12 | MIT |
| fast-check | 4.11.0 | MIT |
| jsdom | 29.1.1 | MIT |
| Playwright Test | 1.65.1 | Apache-2.0 |
| axe-core for Playwright | 4.13.0 | MPL-2.0 |
| Lighthouse | 13.6.0 | Apache-2.0 |

Versions are the locked ones in `uv.lock` and `apps/web/package-lock.json`, except hatchling, which `services/pipeline/pyproject.toml` asks for as 1.25 or later. The licences are those declared in each package's own metadata.

### Data

- CMS Machine-Readable URL Public Use File, the NPPES NPI Registry API and the NPPES Monthly NPI Deactivation File: public data published by the Centers for Medicare & Medicaid Services. `fixtures/puf/` holds small samples of the public use file with their source URL and SHA-256. The web page and the offline demo use synthetic stand-ins in the same formats, and no real NPI ships in the page.
- Health Care Provider Taxonomy code set: copyright American Medical Association on behalf of the NUCC. Not endorsed by the AMA or the NUCC. The code set is not included in this repository or the web page; `python scripts/nucc_classes.py` downloads it from the NUCC for the command-line tool. The demo uses synthetic `SYN` codes in its place.
