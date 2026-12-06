import random

import pytest

from app.game.dictionary import Dictionary, is_well_formed, normalize
from app.game.syllables import SyllablePool


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("Élève", "eleve"),
        ("  CŒUR ", "coeur"),
        ("ex-æquo", "ex-aequo"),
        ("garçon", "garcon"),
        ("noël", "noel"),
    ],
)
def test_normalize(raw, expected):
    assert normalize(raw) == expected


@pytest.mark.parametrize("word", ["chat", "porte-monnaie", "a"])
def test_well_formed_words(word):
    assert is_well_formed(word)


@pytest.mark.parametrize("word", ["", "chat noir", "-chat", "chat-", "l'eau", "r2d2", "a" * 41])
def test_malformed_words(word):
    assert not is_well_formed(word)


def test_dictionary_ignores_accents_and_case():
    d = Dictionary(["Élève", "chat"])
    assert "eleve" in d
    assert "ÉLÈVE" in d
    assert "Chat" in d
    assert "chien" not in d


def test_dictionary_drops_malformed_entries():
    d = Dictionary(["chat", "aujourd'hui", "deux mots", ""])
    assert len(d) == 1


def test_dictionary_from_file(tmp_path):
    path = tmp_path / "words.txt"
    path.write_text("# comment\nchat\n\nchien\nÉlève\n", encoding="utf-8")
    d = Dictionary.from_file(path)
    assert set(d) == {"chat", "chien", "eleve"}


WORDS = ["chat", "chaton", "chateau", "achat", "rachat", "chien", "niche", "tache"]


def test_syllables_counted_once_per_word():
    pool = SyllablePool(Dictionary(["anana"]), lengths=(2,))
    assert pool.word_count("an") == 1


def test_syllables_are_ranked_by_frequency():
    pool = SyllablePool(Dictionary(WORDS), difficulty="easy", lengths=(2,))
    # "ch" is in every word: it is the most common syllable.
    assert pool.syllables[0] == "ch"
    assert pool.word_count("ch") == len(WORDS)


def test_hard_band_contains_rare_syllables():
    easy = SyllablePool(Dictionary(WORDS), difficulty="easy")
    hard = SyllablePool(Dictionary(WORDS), difficulty="hard")
    assert min(easy.word_count(s) for s in easy.syllables) >= max(
        hard.word_count(s) for s in hard.syllables
    )


def test_min_words_filters_rare_syllables():
    pool = SyllablePool(Dictionary(WORDS), difficulty="hard", min_words=3)
    assert all(pool.word_count(s) >= 3 for s in pool.syllables)


def test_pick_avoids_excluded_syllable():
    pool = SyllablePool(Dictionary(WORDS), difficulty="medium")
    rng = random.Random(0)
    for _ in range(50):
        assert pool.pick(rng, exclude="ch") != "ch"


def test_unknown_difficulty():
    with pytest.raises(ValueError):
        SyllablePool(Dictionary(WORDS), difficulty="impossible")


def test_empty_dictionary_has_no_syllable():
    with pytest.raises(ValueError):
        SyllablePool(Dictionary([]))
