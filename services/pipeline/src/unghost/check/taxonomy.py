"""Taxonomy classes and specialty synonyms (02:6).

The NUCC code set is AMA copyright and is not in the repository. `scripts/nucc_classes.py` builds the classes
file and the NUCC-derived synonyms under docs/sources/nucc/ (gitignored). Without them the specialty signal is
not checked. The committed synonyms (data/specialty-synonyms.csv) hold our own directory terms and win over the
NUCC-derived ones. A specialty text with no entry is split into parts at " - ", ";", "," and "/", and the parts
decide (02:6.6); a text whose parts are not decided by the list is not a claim either way (None).
"""

from __future__ import annotations

import csv
import hashlib
import io
import re
import unicodedata
from importlib.resources import files
from pathlib import Path

CLASSES_FILE = "taxonomy-classes-26.1.csv"
NUCC_SYNONYMS_FILE = "specialty-synonyms-nucc-26.1.csv"
BUILD_COMMAND = "python scripts/nucc_classes.py"


def normalize_specialty(text: str) -> str:
    """Case-folded, accents and punctuation removed, '&' read as 'and', spaces collapsed."""
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c)).casefold().replace("&", " and ")
    return " ".join(re.sub(r"[^0-9a-z]+", " ", text).split())


# " - " needs a space on each side, so "Ana-María" or "Child-Adolescent" is one part (design, "Specialty").
_PART_SEPARATOR = re.compile(r" - |[;,/]")


def specialty_parts(text: str) -> list[str]:
    """The normalized parts of a specialty text, split before punctuation is stripped (02:6.6). Empty parts dropped."""
    folded = " ".join(text.casefold().split())
    parts = (normalize_specialty(part) for part in _PART_SEPARATOR.split(folded))
    return [part for part in parts if part]


def _version(data: bytes, prefix: str = "") -> str:
    return prefix + hashlib.sha256(data).hexdigest()[:12]


def _read_synonyms(data: bytes) -> dict[str, bool]:
    out: dict[str, bool] = {}
    for row in csv.DictReader(io.StringIO(data.decode("utf-8"))):
        out[normalize_specialty(row["normalized_text"])] = row["claims_mental_health"].strip() == "yes"
    return out


def repository_root(start: Path | None = None) -> Path | None:
    """The nearest folder above this module that holds both pyproject.toml and docs/sources (design revision 3).

    services/pipeline has its own pyproject.toml, so pyproject.toml alone would stop there. None when the package
    is installed outside a checkout.
    """
    here = (start or Path(__file__)).resolve()
    for folder in here.parents:
        if (folder / "pyproject.toml").is_file() and (folder / "docs" / "sources").is_dir():
            return folder
    return None


def default_nucc_dir() -> Path:
    """<repository root>/docs/sources/nucc, independent of the working directory."""
    root = repository_root()
    return (root if root is not None else Path.cwd().resolve()) / "docs" / "sources" / "nucc"


class Taxonomy:
    def __init__(self, *, classes: dict[str, str] | None, synonyms: dict[str, bool], classes_version: str | None,
                 synonyms_version: str | None, nucc_dir: Path | None = None) -> None:
        self.classes = classes
        self.synonyms = {normalize_specialty(k): v for k, v in synonyms.items()}
        self.classes_version = classes_version
        self.synonyms_version = synonyms_version
        self.nucc_dir = nucc_dir  # the absolute folder the classes were looked for in; None when none was given

    @classmethod
    def load(cls, nucc_dir: Path | str | None = None) -> Taxonomy:
        committed = files("unghost.check").joinpath("data/specialty-synonyms.csv").read_bytes()
        synonyms: dict[str, bool] = {}
        classes = None
        classes_version = None
        versions = [committed]
        folder = None
        if nucc_dir is not None:
            folder = Path(nucc_dir).resolve()
            if (folder / CLASSES_FILE).exists():
                data = (folder / CLASSES_FILE).read_bytes()
                classes = {row["code"]: row["class"] for row in csv.DictReader(io.StringIO(data.decode("utf-8")))}
                classes_version = _version(data, "nucc-26.1/")
            if (folder / NUCC_SYNONYMS_FILE).exists():
                derived = (folder / NUCC_SYNONYMS_FILE).read_bytes()
                synonyms.update(_read_synonyms(derived))
                versions.append(derived)
        synonyms.update(_read_synonyms(committed))  # our own terms win
        return cls(classes=classes, synonyms=synonyms, classes_version=classes_version,
                   synonyms_version=_version(b"\n".join(versions)), nucc_dir=folder)

    @classmethod
    def load_synthetic(cls, path: Path, sha256: str) -> Taxonomy:
        """Replay mode (02:13.10, 02:13.11): the synthetic classes file named by the replay manifest and the committed
        synonyms only; `classes_version` is `synthetic/<12 hex>`; never reads docs/sources/nucc/.

        `load_replay` has already checked the file's header, codes and classes. The bytes read here must still have
        the SHA-256 the manifest records, so a file changed after validation is refused (ValueError), never used.
        `synonyms_version` is computed as `load` computes it when no NUCC synonyms file exists.
        """
        data = Path(path).read_bytes()
        actual = hashlib.sha256(data).hexdigest()
        if actual != sha256:
            raise ValueError(f"the synthetic classes file {Path(path).name} changed after it was checked: "
                             f"its SHA-256 is {actual}, the manifest records {sha256}")
        classes = {row["code"]: row["class"] for row in csv.DictReader(io.StringIO(data.decode("utf-8")))}
        committed = files("unghost.check").joinpath("data/specialty-synonyms.csv").read_bytes()
        return cls(classes=classes, synonyms=_read_synonyms(committed), classes_version=_version(data, "synthetic/"),
                   synonyms_version=_version(b"\n".join([committed])), nucc_dir=None)

    def claims_mental_health(self, text: str | None) -> bool | None:
        """The whole text's entry if it has one, else the parts decide (02:6.6): any `yes` part gives True, every
        part `no` gives False, otherwise None."""
        if not text:
            return None
        whole = self.synonyms.get(normalize_specialty(text))
        if whole is not None:
            return whole
        answers = [self.synonyms.get(part) for part in specialty_parts(text)]
        if any(answer is True for answer in answers):
            return True
        if answers and all(answer is False for answer in answers):
            return False
        return None

    def code_class(self, code: str) -> str | None:
        return None if self.classes is None else self.classes.get(code)
