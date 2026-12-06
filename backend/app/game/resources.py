"""
Game data shared by every room: the dictionary and one syllable pool per
difficulty. Both are read-only, built once and cached.

Call `preload()` when the server starts (about 1.5 seconds), so the first
game does not have to wait for it.
"""

from functools import cache
from pathlib import Path

from app.game.dictionary import Dictionary
from app.game.syllables import DIFFICULTY_BANDS, SyllablePool

WORDLIST_PATH = Path(__file__).parent / "data" / "words.txt"

# A syllable must appear in at least this many words to be drawn,
# so that even "hard" syllables always have possible answers.
MIN_WORDS_PER_SYLLABLE = 50


@cache
def get_dictionary() -> Dictionary:
    return Dictionary.from_file(WORDLIST_PATH)


@cache
def get_syllable_pool(difficulty: str) -> SyllablePool:
    return SyllablePool(
        get_dictionary(), difficulty=difficulty, min_words=MIN_WORDS_PER_SYLLABLE
    )


def preload() -> None:
    for difficulty in DIFFICULTY_BANDS:
        get_syllable_pool(difficulty)
