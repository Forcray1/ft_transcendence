"""
Checks on the real French word list (backend/app/game/data/words.txt).
"""

import random

import pytest

from app.game.resources import (
    MIN_WORDS_PER_SYLLABLE,
    get_dictionary,
    get_syllable_pool,
)
from app.game.syllables import DIFFICULTY_BANDS


def test_word_list_is_loaded():
    assert len(get_dictionary()) > 100_000


@pytest.mark.parametrize(
    "word",
    ["chat", "chateaux", "mangeait", "élèves", "porte-monnaie", "Cœur"],
)
def test_common_and_inflected_words_are_accepted(word):
    assert word in get_dictionary()


@pytest.mark.parametrize("word", ["stp", "rdv", "zzz", "pff", "hs", "azertyuiop"])
def test_noise_is_not_a_word(word):
    assert word not in get_dictionary()


def test_header_comments_are_not_words():
    assert not any(w.startswith("#") or " " in w for w in get_dictionary())


@pytest.mark.parametrize("difficulty", list(DIFFICULTY_BANDS))
def test_every_syllable_has_enough_answers(difficulty):
    pool = get_syllable_pool(difficulty)
    assert len(pool.syllables) > 100
    assert all(pool.word_count(s) >= MIN_WORDS_PER_SYLLABLE for s in pool.syllables)


@pytest.mark.parametrize("difficulty", list(DIFFICULTY_BANDS))
def test_drawn_syllables_are_playable(difficulty):
    words = list(get_dictionary())
    pool = get_syllable_pool(difficulty)
    rng = random.Random(0)
    for _ in range(20):
        syllable = pool.pick(rng)
        assert any(syllable in w for w in words)


def test_easy_syllables_are_more_common_than_hard_ones():
    easy = get_syllable_pool("easy")
    hard = get_syllable_pool("hard")
    average = lambda pool: sum(map(pool.word_count, pool.syllables)) / len(pool.syllables)  # noqa: E731
    assert average(easy) > average(hard)
