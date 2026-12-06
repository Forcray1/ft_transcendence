"""
Word list used to validate submissions.

Every word is normalized the same way (lowercase, no accents, ligatures
expanded), both when the list is loaded and when a player submits a word,
so "Élève", "eleve" and "ÉLÈVE" are the same word.
"""

import re
import unicodedata
from collections.abc import Iterable, Iterator
from pathlib import Path

MAX_WORD_LENGTH = 40

_LIGATURES = {"œ": "oe", "æ": "ae", "ß": "ss"}
# Letters only, with optional single hyphens inside ("porte-monnaie").
_WELL_FORMED = re.compile(r"[a-z]+(?:-[a-z]+)*")


def normalize(word: str) -> str:
    """
    Lowercase, strip surrounding spaces, expand ligatures and remove accents.
    """
    word = word.strip().lower()
    for ligature, replacement in _LIGATURES.items():
        word = word.replace(ligature, replacement)
    decomposed = unicodedata.normalize("NFD", word)
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def is_well_formed(word: str) -> bool:
    """
    True for a normalized word made of letters (and inner hyphens) only.
    """
    return 0 < len(word) <= MAX_WORD_LENGTH and _WELL_FORMED.fullmatch(word) is not None


class Dictionary:
    """
    Immutable set of normalized words. Load it once at startup and share it
    between every room: it is read-only, so sharing it is safe.
    """

    def __init__(self, words: Iterable[str]):
        normalized = (normalize(w) for w in words)
        self._words = frozenset(w for w in normalized if is_well_formed(w))

    @classmethod
    def from_file(cls, path: str | Path) -> "Dictionary":
        """
        One word per line, UTF-8. Empty lines and lines starting with # are ignored.
        """
        with open(path, encoding="utf-8") as f:
            return cls(
                line for line in f if line.strip() and not line.lstrip().startswith("#")
            )

    def __contains__(self, word: object) -> bool:
        return isinstance(word, str) and normalize(word) in self._words

    def __len__(self) -> int:
        return len(self._words)

    def __iter__(self) -> Iterator[str]:
        return iter(self._words)
