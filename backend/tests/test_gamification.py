"""
Gamification (module #10): XP and levels, achievements, leaderboard.
"""

import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app.core import config
from app.core.db import SessionLocal
from app.game import rooms as rooms_module
from app.models.achievement import Achievement
from app.models.match import Match
from app.services import gamification as gami
from app.services import matches as matches_service
from helpers import user_id
from test_rooms import FakeClock, connect, create_room, expect, send, session_cookie, valid_word
from test_rooms import user_id as ws_user_id

START = datetime(2026, 12, 1, 20, 0, tzinfo=timezone.utc)


def play(ranking, words, winner=None, lives=None, settings=None, minutes=0, length=90, players_lives=None):
    """
    Save a finished game and give its rewards, like the room layer does.
    ranking and words: lists, user ids as strings. Returns the rewards by user id (string).
    """
    settings = {"lives": 2, "min_turn_seconds": 10.0, "max_turn_seconds": 20.0, "difficulty": "medium", **(settings or {})}
    ids = [uuid.UUID(pid) for pid in ranking]
    lives = players_lives or [0] * len(ids)
    result = {
        "winner": uuid.UUID(winner) if winner else None,
        "ranking": ids,
        "players": [{"id": pid, "words": w, "lives": l} for pid, w, l in zip(ids, words, lives)],
    }
    started = START + timedelta(minutes=minutes)
    with SessionLocal() as db:
        match = matches_service.save_match(
            db,
            room_code="ABC123",
            settings=settings,
            started_at=started,
            ended_at=started + timedelta(seconds=length),
            result=result,
        )
        rewards = gami.reward_match(db, match, result)
    return {str(uid): payload for uid, payload in rewards.items()}


def codes(reward):
    return [a["code"] for a in reward["achievements"]]


# ---------- levels ----------


@pytest.mark.parametrize(
    "xp, level",
    [(0, 1), (99, 1), (100, 2), (299, 2), (300, 3), (599, 3), (600, 4), (1000, 5), (49_599, 31), (49_600, 32)],
)
def test_level_of(xp, level):
    assert gami.level_of(xp) == level


def test_progress_bounds():
    assert gami.progress_of(150) == {"xp": 150, "level": 2, "level_xp": 100, "next_level_xp": 300}


def test_game_xp():
    assert gami.game_xp(words=0, won=True) == 0  # no word, no XP for the game
    assert gami.game_xp(words=4, won=False) == 10 + 12
    assert gami.game_xp(words=4, won=True) == 10 + 12 + 50


# ---------- rewards of a game ----------


def test_first_game_rewards(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    rewards = play([alice_id, bob_id], [4, 1], winner=alice_id, players_lives=[1, 0])

    alice = rewards[alice_id]
    assert codes(alice) == ["first_game", "first_win"]
    assert alice["xp_gained"] == (10 + 12 + 50) + 20 + 50
    assert alice["xp"] == alice["xp_gained"]
    assert alice["level"] == 2 and alice["level_up"] is True

    bob_reward = rewards[bob_id]
    assert codes(bob_reward) == ["first_game"]
    assert bob_reward["xp_gained"] == (10 + 3) + 20
    assert bob_reward["level_up"] is False

    # Saved in the database: the user's XP and the match entry.
    assert logged_client.get("/api/users/alice/progress").json()["xp"] == alice["xp"]
    with SessionLocal() as db:
        entries = {str(p.user_id): p.xp_gained for p in db.query(Match).one().players}
    assert entries == {alice_id: alice["xp_gained"], bob_id: bob_reward["xp_gained"]}


def test_an_achievement_is_unlocked_once(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    play([alice_id, bob_id], [1, 1], winner=alice_id)
    second = play([alice_id, bob_id], [1, 1], winner=alice_id, minutes=5)
    assert codes(second[alice_id]) == []
    assert second[alice_id]["xp_gained"] == 10 + 3 + 50


def test_xp_adds_up(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    first = play([bob_id, alice_id], [2, 2], winner=bob_id)[alice_id]
    second = play([bob_id, alice_id], [2, 3], winner=bob_id, minutes=5)[alice_id]
    assert second["xp"] == first["xp_gained"] + second["xp_gained"]


def test_a_short_game_gives_nothing(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    assert play([alice_id, bob_id], [5, 0], winner=alice_id, length=gami.MIN_GAME_SECONDS - 1) == {}
    assert logged_client.get("/api/users/alice/progress").json()["xp"] == 0
    # The game itself is still saved for the history (module #9).
    assert logged_client.get("/api/users/alice/stats").json()["games_played"] == 1


def test_no_word_no_game_xp(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    # bob wins without a word (alice exploded first): only his achievements count.
    bob_reward = play([bob_id, alice_id], [0, 0], winner=bob_id, players_lives=[2, 0])[bob_id]
    assert bob_reward["xp_gained"] == 20 + 50 + 100  # first_game, first_win, flawless
    assert codes(bob_reward) == ["first_game", "first_win", "flawless"]


def test_game_achievements(logged_client, bob, carol):
    alice_id, bob_id, carol_id = user_id(logged_client), user_id(bob), user_id(carol)
    others = [str(uuid.uuid4()) for _ in range(2)]  # deleted accounts: count as players, no reward
    rewards = play(
        [alice_id, bob_id, carol_id, *others],
        [10, 2, 1, 0, 0],
        winner=alice_id,
        settings={"difficulty": "hard", "lives": 3},
        players_lives=[2, 0, 0, 0, 0],
    )
    assert codes(rewards[alice_id]) == ["first_game", "first_win", "wordy", "crowd_winner", "hard_winner"]
    assert set(rewards) == {alice_id, bob_id, carol_id}


def test_total_achievements(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    for i in range(9):
        play([alice_id, bob_id], [11, 0], winner=alice_id, minutes=i)
    tenth = play([alice_id, bob_id], [11, 0], winner=alice_id, minutes=10)[alice_id]
    assert codes(tenth) == ["words_100", "wins_10"]


# ---------- achievements endpoint ----------


def test_achievements_list(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    play([alice_id, bob_id], [1, 1], winner=alice_id)

    listed = logged_client.get("/api/users/alice/achievements").json()
    assert [a["code"] for a in listed] == [a.code for a in gami.CATALOG]
    unlocked = {a["code"] for a in listed if a["unlocked_at"]}
    assert unlocked == {"first_game", "first_win"}
    assert listed[0]["name"] == "First game" and listed[0]["xp_reward"] == 20


def test_catalog_is_synced_at_startup(client):
    with SessionLocal() as db:
        assert {a.code for a in db.query(Achievement)} == {a.code for a in gami.CATALOG}
        db.query(Achievement).filter_by(code="first_win").one().xp_reward = 1
        db.commit()
        gami.sync_catalog(db)
        assert db.query(Achievement).filter_by(code="first_win").one().xp_reward == 50


# ---------- leaderboard ----------


def test_leaderboard_by_xp_and_wins(logged_client, bob, carol):
    alice_id, bob_id, carol_id = user_id(logged_client), user_id(bob), user_id(carol)
    play([alice_id, bob_id], [10, 0], winner=alice_id)  # alice: lots of XP, 1 win
    play([bob_id, alice_id], [1, 0], winner=bob_id, minutes=5)  # bob: 1 win too
    # carol never played: not ranked

    page = logged_client.get("/api/leaderboard").json()
    assert page["total"] == 2
    assert [(r["rank"], r["user"]["display_name"]) for r in page["items"]] == [(1, "alice"), (2, "bob")]
    assert page["items"][0]["level"] == gami.level_of(page["items"][0]["xp"])
    assert page["me"]["user"]["display_name"] == "alice"

    by_wins = logged_client.get("/api/leaderboard", params={"by": "wins"}).json()
    # Equal wins share the rank; then by name.
    assert [(r["rank"], r["user"]["display_name"], r["wins"]) for r in by_wins["items"]] == [
        (1, "alice", 1),
        (1, "bob", 1),
    ]

    assert carol.get("/api/leaderboard").json()["me"] is None


def test_leaderboard_paging_keeps_my_row(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    play([bob_id, alice_id], [5, 1], winner=bob_id)
    page = logged_client.get("/api/leaderboard", params={"limit": 1}).json()
    assert [r["user"]["display_name"] for r in page["items"]] == ["bob"]
    assert page["me"]["rank"] == 2
    assert logged_client.get("/api/leaderboard", params={"by": "level"}).status_code == 422
    assert logged_client.get("/api/leaderboard", params={"limit": 99}).status_code == 422


def test_login_required_and_unknown_player(client, logged_client):
    assert logged_client.get("/api/users/nobody/progress").status_code == 404
    assert logged_client.get("/api/users/nobody/achievements").status_code == 404
    logged_client.cookies.clear()
    assert client.get("/api/leaderboard").status_code == 401
    assert client.get("/api/users/alice/progress").status_code == 401


# ---------- over the WebSocket ----------


def test_a_real_game_sends_rewards(client, monkeypatch):
    monkeypatch.setattr(gami, "MIN_GAME_SECONDS", 0)  # the test game lasts a few ms
    tokens = {name: session_cookie(client, name) for name in ("alice", "bob")}
    clock = FakeClock()
    monkeypatch.setattr(rooms_module, "clock", clock)
    with connect(client, tokens["alice"]) as alice, connect(client, tokens["bob"]) as bob:
        names = {ws_user_id(alice): "alice", ws_user_id(bob): "bob"}
        sockets = {"alice": alice, "bob": bob}
        room = create_room(alice, settings={"lives": 1, "min_turn_seconds": 3, "max_turn_seconds": 3})
        send(bob, "room.join", {"room_id": room["room_id"], "as": "player"})
        expect(alice, "room.state")

        send(alice, "room.start")
        turn = expect(alice, "game.turn")["payload"]
        first = names[turn["player"]]
        send(sockets[first], "game.submit_word", {"word": valid_word(turn["syllable"])})
        expect(alice, "game.word_accepted")
        clock.now += 3.5  # the other player's bomb explodes
        expect(alice, "game.over")
        rewards = {name: expect(ws, "game.rewards")["payload"] for name, ws in sockets.items()}
        # Then the room goes back to the waiting state, as before.
        assert expect(alice, "room.state")["payload"]["game"] is None

    winner = rewards[first]
    assert codes(winner) == ["first_game", "first_win", "flawless"]
    assert winner["xp_gained"] == (10 + 3 + 50) + 20 + 50 + 100
    loser = rewards["bob" if first == "alice" else "alice"]
    assert codes(loser) == ["first_game"]
    assert loser["xp_gained"] == 20  # no word found

    client.cookies.set(config.SESSION_COOKIE_NAME, tokens["alice"])
    assert client.get(f"/api/users/{first}/progress").json()["xp"] == winner["xp"]


def test_a_failed_reward_keeps_the_match(client, monkeypatch):
    def broken(*args, **kwargs):
        raise RuntimeError("database down")

    monkeypatch.setattr(gami, "reward_match", broken)
    tokens = session_cookie(client, "alice"), session_cookie(client, "bob")
    clock = FakeClock()
    monkeypatch.setattr(rooms_module, "clock", clock)
    with connect(client, tokens[0]) as alice, connect(client, tokens[1]) as bob:
        room = create_room(alice, settings={"lives": 1, "min_turn_seconds": 3, "max_turn_seconds": 3})
        send(bob, "room.join", {"room_id": room["room_id"], "as": "player"})
        expect(alice, "room.state")
        send(alice, "room.start")
        expect(alice, "game.turn")
        clock.now += 3.5
        expect(alice, "game.over")
        assert expect(alice, "room.state")["payload"]["game"] is None
    with SessionLocal() as db:
        assert db.query(Match).count() == 1
