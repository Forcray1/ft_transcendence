import random

import pytest

from app.game.dictionary import Dictionary
from app.game.engine import Game, GameError, GameSettings, GameStatus

WORDS = ["chat", "chaton", "achat", "rachat", "chien", "niche", "bateau", "gateau", "rateau"]

# Fixed turn duration: every turn lasts exactly 10 seconds.
SETTINGS = GameSettings(lives=2, min_turn_seconds=10, max_turn_seconds=10)


class FixedSyllables:
    """
    Always the same syllable, so tests know which words are valid.
    """

    def __init__(self, syllable="at"):
        self.syllable = syllable

    def pick(self, rng, exclude=None):
        return self.syllable


def make_game(players=("alice", "bob", "carol"), settings=SETTINGS, syllable="at"):
    return Game(
        players,
        Dictionary(WORDS),
        FixedSyllables(syllable),
        settings=settings,
        rng=random.Random(42),
    )


def started_game(**kwargs):
    game = make_game(**kwargs)
    game.start(now=0)
    return game


def types(events):
    return [e.type for e in events]


# ---------------------------------------------------------------- creation


def test_needs_at_least_two_players():
    with pytest.raises(GameError):
        make_game(players=("alice",))


def test_rejects_too_many_players():
    with pytest.raises(GameError):
        make_game(players=[f"p{i}" for i in range(17)])


def test_rejects_duplicate_players():
    with pytest.raises(GameError):
        make_game(players=("alice", "alice"))


@pytest.mark.parametrize(
    "kwargs",
    [
        {"lives": 0},
        {"min_turn_seconds": 1},
        {"min_turn_seconds": 20, "max_turn_seconds": 10},
        {"min_players": 1},
    ],
)
def test_invalid_settings(kwargs):
    with pytest.raises(ValueError):
        GameSettings(**kwargs)


def test_start():
    game = make_game()
    events = game.start(now=0)
    assert types(events) == ["game.started", "game.turn"]
    assert game.status is GameStatus.RUNNING
    assert game.current_player in ("alice", "bob", "carol")
    assert game.syllable == "at"
    assert events[1].payload == {"player": game.current_player, "syllable": "at"}
    assert all(p.lives == 2 for p in game.players.values())


def test_cannot_start_twice():
    game = started_game()
    with pytest.raises(GameError):
        game.start(now=1)


def test_snapshot_hides_the_deadline():
    snap = started_game().snapshot()
    assert "deadline" not in snap
    assert snap["status"] == "running"
    assert len(snap["players"]) == 3


# ------------------------------------------------------------------- words


def test_valid_word_passes_the_bomb():
    game = started_game()
    first = game.current_player
    events = game.submit_word(first, "Chat", now=1)
    assert types(events) == ["game.word_accepted", "game.turn"]
    assert events[0].payload == {"player": first, "word": "chat"}
    assert game.current_player != first
    assert game.players[first].words == 1


def test_turn_order_is_fixed():
    game = started_game()
    order = [game.current_player]
    for word, t in [("chat", 1), ("chaton", 2), ("achat", 3)]:
        game.submit_word(game.current_player, word, now=t)
        order.append(game.current_player)
    assert order[3] == order[0]
    assert len(set(order[:3])) == 3


def test_word_resets_the_timer():
    game = started_game()
    game.submit_word(game.current_player, "chat", now=9)
    assert game.deadline == 19


@pytest.mark.parametrize(
    "word, reason",
    [
        ("chien", "missing_syllable"),
        ("blatte", "not_a_word"),
        ("ch at", "invalid"),
        ("", "invalid"),
    ],
)
def test_rejected_words_are_public(word, reason):
    game = started_game()
    player = game.current_player
    events = game.submit_word(player, word, now=1)
    assert types(events) == ["game.word_rejected"]
    assert events[0].payload["reason"] == reason
    assert events[0].to is None  # broadcast
    assert game.current_player == player  # still their turn


def test_word_cannot_be_used_twice():
    game = started_game()
    game.submit_word(game.current_player, "chat", now=1)
    events = game.submit_word(game.current_player, "CHAT", now=2)
    assert events[0].payload["reason"] == "already_used"


def test_not_your_turn_is_private():
    game = started_game()
    other = next(p for p in game.players if p != game.current_player)
    events = game.submit_word(other, "chat", now=1)
    assert events[0].payload["reason"] == "not_your_turn"
    assert events[0].to == other
    assert "chat" not in game.used_words


def test_cannot_play_before_start():
    game = make_game()
    events = game.submit_word("alice", "chat", now=0)
    assert events[0].payload["reason"] == "not_running"


# -------------------------------------------------------------------- bomb


def test_no_explosion_before_deadline():
    game = started_game()
    assert game.tick(now=9.99) == []


def test_explosion_costs_a_life_and_passes_the_turn():
    game = started_game()
    victim = game.current_player
    events = game.tick(now=10)
    assert types(events) == ["game.explosion", "game.turn"]
    assert events[0].payload["player"] == victim
    assert events[0].payload["lives"] == 1
    assert game.players[victim].lives == 1
    assert game.current_player != victim
    assert game.deadline == 20


def test_word_after_deadline_is_too_late():
    game = started_game()
    victim = game.current_player
    events = game.submit_word(victim, "chat", now=10.5)
    assert types(events) == ["game.explosion", "game.turn", "game.word_rejected"]
    assert events[-1].payload["reason"] == "not_your_turn"
    assert game.players[victim].lives == 1


def test_elimination_and_victory():
    game = started_game(players=("alice", "bob"), settings=GameSettings(
        lives=1, min_turn_seconds=10, max_turn_seconds=10
    ))
    loser = game.current_player
    winner = next(p for p in game.players if p != loser)
    events = game.tick(now=10)
    assert types(events) == ["game.explosion", "game.player_eliminated", "game.over"]
    over = events[-1].payload
    assert over["winner"] == winner
    assert over["ranking"] == [winner, loser]
    assert game.status is GameStatus.FINISHED
    assert game.current_player is None
    assert game.tick(now=100) == []


def test_eliminated_players_are_skipped():
    game = started_game(settings=GameSettings(lives=1, min_turn_seconds=10, max_turn_seconds=10))
    dead = game.current_player
    game.tick(now=10)
    assert not game.players[dead].alive
    seen = set()
    for i, word in enumerate(["chat", "chaton", "achat", "rachat"]):
        seen.add(game.current_player)
        game.submit_word(game.current_player, word, now=11 + i)
    assert dead not in seen
    assert len(seen) == 2


def test_full_game_ranking():
    game = started_game(settings=GameSettings(lives=1, min_turn_seconds=10, max_turn_seconds=10))
    first_out = game.current_player
    game.tick(now=10)
    second_out = game.current_player
    events = game.tick(now=20)
    winner = game.winner
    assert events[-1].type == "game.over"
    assert events[-1].payload["ranking"] == [winner, second_out, first_out]


# ----------------------------------------------------------------- leaving


def test_current_player_leaves():
    game = started_game()
    leaver = game.current_player
    events = game.remove_player(leaver, now=3)
    assert types(events) == ["game.player_eliminated", "game.turn"]
    assert events[0].payload == {"player": leaver, "reason": "left"}
    assert game.current_player != leaver
    assert game.deadline == 13


def test_other_player_leaves_turn_unchanged():
    game = started_game()
    current = game.current_player
    leaver = next(p for p in game.players if p != current)
    events = game.remove_player(leaver, now=3)
    assert types(events) == ["game.player_eliminated"]
    assert game.current_player == current
    assert game.deadline == 10


def test_leaving_can_end_the_game():
    game = started_game(players=("alice", "bob"))
    events = game.remove_player("alice", now=1)
    assert events[-1].type == "game.over"
    assert game.winner == "bob"


def test_leaving_twice_does_nothing():
    game = started_game()
    leaver = next(p for p in game.players if p != game.current_player)
    game.remove_player(leaver, now=1)
    assert game.remove_player(leaver, now=2) == []
    assert game.remove_player("unknown", now=2) == []


# ---------------------------------------------------------- randomness


def test_turn_duration_stays_in_range():
    settings = GameSettings(lives=10, min_turn_seconds=5, max_turn_seconds=15)
    game = started_game(settings=settings)
    now, durations = 0, []
    for _ in range(20):
        durations.append(game.deadline - now)
        now = game.deadline
        game.tick(now)
    assert all(5 <= d <= 15 for d in durations)
    assert len(set(durations)) > 1  # really random, not always the same
