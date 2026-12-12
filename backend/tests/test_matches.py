"""
Saved matches, statistics and match history (module #9).
"""

import uuid
from datetime import datetime, timedelta, timezone

from app.core import config
from app.core.db import SessionLocal
from app.game import rooms as rooms_module
from app.models.match import Match
from app.services import matches as matches_service
from helpers import user_id
from test_rooms import FakeClock, connect, create_room, expect, send, session_cookie, valid_word
from test_rooms import user_id as ws_user_id

SETTINGS = {"lives": 2, "min_turn_seconds": 10.0, "max_turn_seconds": 20.0, "difficulty": "medium"}
START = datetime(2026, 12, 1, 20, 0, tzinfo=timezone.utc)


def save(ranking, words, winner=None, minutes=0, length=90):
    """Save a match directly; ranking and words are lists of user ids (strings)."""
    started = START + timedelta(minutes=minutes)
    ids = [uuid.UUID(pid) for pid in ranking]
    with SessionLocal() as db:
        return matches_service.save_match(
            db,
            room_code="ABC123",
            settings=SETTINGS,
            started_at=started,
            ended_at=started + timedelta(seconds=length),
            result={
                "winner": uuid.UUID(winner) if winner else None,
                "ranking": ids,
                "players": [{"id": pid, "words": count} for pid, count in zip(ids, words)],
            },
        ).id


# ---------- saved when a real game ends ----------


def test_a_finished_game_is_saved(client, monkeypatch):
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
        over = expect(alice, "game.over")["payload"]

    winner, loser = names[over["winner"]], names[over["ranking"][1]]
    assert winner == first
    client.cookies.set(config.SESSION_COOKIE_NAME, tokens["alice"])

    stats = client.get(f"/api/users/{winner}/stats").json()
    assert stats == {"games_played": 1, "wins": 1, "win_rate": 1.0, "words_found": 1, "best_words": 1}
    assert client.get(f"/api/users/{loser}/stats").json()["wins"] == 0

    page = client.get(f"/api/users/{loser}/matches").json()
    assert page["total"] == 1
    match = page["items"][0]
    assert (match["won"], match["rank"], match["words_found"]) == (False, 2, 0)
    assert [p["user"]["display_name"] for p in match["players"]] == [winner, loser]
    assert [p["rank"] for p in match["players"]] == [1, 2]
    assert match["settings"]["lives"] == 1


def test_a_failed_save_does_not_break_the_room(client, monkeypatch):
    def broken(*args, **kwargs):
        raise RuntimeError("database down")

    monkeypatch.setattr(matches_service, "save_match", broken)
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


# ---------- statistics and history ----------


def test_stats_add_up_every_game(logged_client, bob, carol):
    alice_id, bob_id, carol_id = user_id(logged_client), user_id(bob), user_id(carol)
    save([alice_id, bob_id], [7, 3], winner=alice_id)
    save([bob_id, alice_id, carol_id], [5, 4, 0], winner=bob_id, minutes=10)
    save([alice_id, carol_id], [12, 2], winner=alice_id, minutes=20)

    assert logged_client.get("/api/users/alice/stats").json() == {
        "games_played": 3,
        "wins": 2,
        "win_rate": 2 / 3,
        "words_found": 23,
        "best_words": 12,
    }
    assert logged_client.get("/api/users/carol/stats").json()["wins"] == 0


def test_stats_of_a_new_player(logged_client):
    assert logged_client.get("/api/users/alice/stats").json() == {
        "games_played": 0,
        "wins": 0,
        "win_rate": 0.0,
        "words_found": 0,
        "best_words": 0,
    }


def test_history_most_recent_first_and_paged(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    for i in range(3):
        save([alice_id, bob_id], [i, 0], winner=alice_id, minutes=i)

    page = logged_client.get("/api/users/alice/matches", params={"limit": 2}).json()
    assert page["total"] == 3
    assert [m["words_found"] for m in page["items"]] == [2, 1]
    assert page["items"][0]["duration_seconds"] == 90
    rest = logged_client.get("/api/users/alice/matches", params={"limit": 2, "offset": 2}).json()
    assert [m["words_found"] for m in rest["items"]] == [0]
    assert logged_client.get("/api/users/alice/matches", params={"limit": 99}).status_code == 422


def test_a_deleted_account_stays_in_the_match_without_user(logged_client):
    alice_id = user_id(logged_client)
    gone = str(uuid.uuid4())  # no such user
    save([gone, alice_id], [3, 1], winner=gone)

    match = logged_client.get("/api/users/alice/matches").json()["items"][0]
    assert match["players"][0] == {"user": None, "rank": 1, "words_found": 3}
    assert match["won"] is False
    with SessionLocal() as db:
        assert db.query(Match).one().winner_id is None


def test_a_game_without_winner(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    save([bob_id, alice_id], [0, 0])
    assert logged_client.get("/api/users/bob/stats").json()["wins"] == 0
    assert logged_client.get("/api/users/bob/matches").json()["items"][0]["won"] is False


def test_unknown_player_and_login_required(client, logged_client):
    assert logged_client.get("/api/users/nobody/stats").status_code == 404
    assert logged_client.get("/api/users/nobody/matches").status_code == 404
    logged_client.cookies.clear()
    assert client.get("/api/users/alice/stats").status_code == 401
