"""
Syllable generator.

A "syllable" is any 2 or 3 letter sequence found inside dictionary words.
Each syllable is scored by how many words contain it: frequent ones are
easy, rare ones are hard. The difficulty picks a band of that ranking.
"""

import random
from collections import Counter

from app.game.dictionary import Dictionary

# (start, end) as fractions of the syllables sorted from most to least common.
DIFFICULTY_BANDS: dict[str, tuple[float, float]] = {
    "easy": (0.0, 0.2),
    "medium": (0.0, 0.5),
    "hard": (0.3, 1.0),
}


class SyllablePool:
    """
    Built once from a dictionary (it scans every word), then shared between
    rooms of the same difficulty. Read-only after construction.
    """

    def __init__(
        self,
        dictionary: Dictionary,
        difficulty: str = "medium",
        lengths: tuple[int, ...] = (2, 3),
        min_words: int = 1,
    ):
        if difficulty not in DIFFICULTY_BANDS:
            raise ValueError(f"unknown difficulty: {difficulty!r}")
        if min_words < 1:
            raise ValueError("min_words must be at least 1")

        counts: Counter[str] = Counter()
        for word in dictionary:
            # A set, so a word counts once per syllable ("anana" -> "an" once).
            found = {
                word[i : i + n]
                for n in lengths
                for i in range(len(word) - n + 1)
            }
            counts.update(s for s in found if s.isalpha())

        # Sort by count, then alphabetically, so the result is deterministic.
        ranked = sorted(
            (s for s, c in counts.items() if c >= min_words),
            key=lambda s: (-counts[s], s),
        )
        start, end = DIFFICULTY_BANDS[difficulty]
        band = ranked[int(len(ranked) * start) : max(1, round(len(ranked) * end))]
        if not band:
            raise ValueError("the dictionary produces no syllable for these settings")

        self.difficulty = difficulty
        self.syllables: tuple[str, ...] = tuple(band)
        self._counts = counts

    def word_count(self, syllable: str) -> int:
        """
        Number of dictionary words containing this syllable.
        """
        return self._counts.get(syllable, 0)

    def pick(self, rng: random.Random, exclude: str | None = None) -> str:
        """
        Random syllable from the band, different from `exclude` when possible.
        """
        choices = self.syllables
        if exclude is not None and len(choices) > 1:
            choices = tuple(s for s in choices if s != exclude)
        return rng.choice(choices)
