"""
Rooms, lobby and game over the WebSocket (docs/protocol.md, sections 3 to 5).
"""

import json
import time

import pytest

from app.core import config
from app.game import rooms as rooms_module
from app.game.resources import get_dictionary

# ---------- helpers ----------


def session_cookie(client, name: str) -> str:
    user = {"email": f"{name}@example.com", "display_name": name, "password": "correct horse battery"}
    client.post("/api/auth/register", json=user)
    client.post("/api/auth/login", json={"email": user["email"], "password": user["password"]})
    token = client.cookies.get(config.SESSION_COOKIE_NAME)
    client.cookies.clear()
    return token


def connect(client, token):
    return client.websocket_connect("/ws", headers={"cookie": f"{config.SESSION_COOKIE_NAME}={token}"})


def send(ws, type_, payload=None, id_=None):
    message = {"type": type_, "payload": payload or {}}
    if id_ is not None:
        message["id"] = id_
    ws.send_text(json.dumps(message))


def expect(ws, type_, limit=20):
    """Read until a message of this type arrives; skip the others."""
    for _ in range(limit):
        message = ws.receive_json()
        if message["type"] == type_:
            return message
        if message["type"] == "error":
            raise AssertionError(f"unexpected error while waiting for {type_}: {message}")
    raise AssertionError(f"no {type_} in the next {limit} messages")


def user_id(ws) -> str:
    send(ws, "system.ping")
    return expect(ws, "system.pong")["payload"]["user"]["id"]


def create_room(ws, **payload) -> dict:
    send(ws, "room.create", payload, id_="create")
    message = expect(ws, "room.state")
    assert message["id"] == "create"
    return message["payload"]


def valid_word(syllable: str, used=()) -> str:
    return next(w for w in get_dictionary() if syllable in w and w.isalpha() and w not in used)


@pytest.fixture
def two(client):
    """alice (host) and bob in the same room, as players."""
    tokens = session_cookie(client, "alice"), session_cookie(client, "bob")
    with connect(client, tokens[0]) as alice, connect(client, tokens[1]) as bob:
        room = create_room(alice)
        send(bob, "room.join", {"room_id": room["room_id"], "as": "player"})
        expect(bob, "room.state")
        expect(alice, "room.state")  # bob arrived
        yield alice, bob, room["room_id"]


class FakeClock:
    def __init__(self):
        self.now = time.monotonic()

    def __call__(self):
        return self.now


# ---------- rooms ----------


def test_create_room(client):
    with connect(client, session_cookie(client, "alice")) as ws:
        me = user_id(ws)
        room = create_room(ws, settings={"lives": 3}, visibility="private")
    assert len(room["room_id"]) == 6
    assert set(room["room_id"]) <= set(rooms_module.CODE_ALPHABET)
    assert room["host"] == me
    assert room["visibility"] == "private"
    assert room["settings"] == {"lives": 3, "min_turn_seconds": 10.0, "max_turn_seconds": 20.0, "difficulty": "medium"}
    assert room["members"] == [
        {"id": me, "display_name": "alice", "avatar_url": room["members"][0]["avatar_url"], "role": "player", "connected": True}
    ]
    assert room["game"] is None


def test_create_with_invalid_settings(client):
    with connect(client, session_cookie(client, "alice")) as ws:
        send(ws, "room.create", {"settings": {"lives": 50}}, id_="c")
        error = expect(ws, "error")
    assert error["payload"]["code"] == "invalid_settings"
    assert error["id"] == "c"


def test_join_by_code_is_case_insensitive(two):
    alice, bob, code = two
    send(bob, "room.join", {"room_id": f" {code.lower()} ", "as": "player"}, id_="j")
    state = expect(bob, "room.state")
    assert state["id"] == "j"
    assert [m["display_name"] for m in state["payload"]["members"]] == ["alice", "bob"]


def test_join_unknown_room(client):
    with connect(client, session_cookie(client, "alice")) as ws:
        send(ws, "room.join", {"room_id": "ZZZZZZ"}, id_="j")
        error = expect(ws, "error")
    assert error["payload"]["code"] == "room_not_found"


def test_room_full(client, monkeypatch):
    monkeypatch.setattr(rooms_module, "MAX_PLAYERS", 1)
    tokens = session_cookie(client, "alice"), session_cookie(client, "bob")
    with connect(client, tokens[0]) as alice, connect(client, tokens[1]) as bob:
        code = create_room(alice)["room_id"]
        send(bob, "room.join", {"room_id": code, "as": "player"})
        assert expect(bob, "error")["payload"]["code"] == "room_full"
        send(bob, "room.join", {"room_id": code, "as": "spectator"})
        roles = [m["role"] for m in expect(bob, "room.state")["payload"]["members"]]
    assert roles == ["player", "spectator"]


def test_leave_gives_host_to_oldest_member(two):
    alice, bob, _ = two
    send(alice, "room.leave")
    state = expect(bob, "room.state")["payload"]
    assert [m["display_name"] for m in state["members"]] == ["bob"]
    assert state["host"] == user_id(bob)


def test_joining_another_room_leaves_the_first(two):
    alice, bob, first = two
    second = create_room(bob)["room_id"]
    assert second != first
    state = expect(alice, "room.state")["payload"]
    assert [m["display_name"] for m in state["members"]] == ["alice"]


def test_settings_host_only_and_checked(two):
    alice, bob, _ = two
    send(bob, "room.settings", {"lives": 4})
    assert expect(bob, "error")["payload"]["code"] == "not_host"

    send(alice, "room.settings", {"min_turn_seconds": 30, "max_turn_seconds": 20})
    assert expect(alice, "error")["payload"]["code"] == "invalid_settings"
    send(alice, "room.settings", {"difficulty": "extreme"})
    assert expect(alice, "error")["payload"]["code"] == "invalid_settings"

    send(alice, "room.settings", {"lives": 4, "difficulty": "hard", "visibility": "private"})
    state = expect(bob, "room.state")["payload"]
    assert state["settings"]["lives"] == 4
    assert state["settings"]["difficulty"] == "hard"
    assert state["visibility"] == "private"


def test_actions_need_a_room(client):
    with connect(client, session_cookie(client, "alice")) as ws:
        for type_, payload in [("room.start", {}), ("room.settings", {"lives": 3}), ("game.submit_word", {"word": "chat"})]:
            send(ws, type_, payload)
            assert expect(ws, "error")["payload"]["code"] == "not_in_room"


# ---------- lobby ----------


def test_lobby_lists_public_rooms_live(client):
    tokens = session_cookie(client, "alice"), session_cookie(client, "bob")
    with connect(client, tokens[0]) as alice, connect(client, tokens[1]) as bob:
        send(bob, "lobby.subscribe", id_="s")
        first = expect(bob, "lobby.rooms")
        assert first["id"] == "s"
        assert first["payload"] == {"rooms": []}

        code = create_room(alice)["room_id"]
        update = expect(bob, "lobby.rooms")["payload"]["rooms"]
        assert len(update) == 1
        assert update[0]["room_id"] == code
        assert update[0]["host"]["display_name"] == "alice"
        assert (update[0]["players"], update[0]["spectators"], update[0]["status"]) == (1, 0, "waiting")

        send(alice, "room.settings", {"visibility": "private"})
        assert expect(bob, "lobby.rooms")["payload"] == {"rooms": []}


# ---------- game ----------


def test_start_needs_two_players(client):
    with connect(client, session_cookie(client, "alice")) as ws:
        create_room(ws)
        send(ws, "room.start")
        assert expect(ws, "error")["payload"]["code"] == "not_enough_players"


def test_start_is_host_only(two):
    _, bob, _ = two
    send(bob, "room.start")
    assert expect(bob, "error")["payload"]["code"] == "not_host"


def test_submit_without_game(two):
    alice, _, _ = two
    send(alice, "game.submit_word", {"word": "chat"}, id_="w")
    rejected = expect(alice, "game.word_rejected")
    assert rejected["id"] == "w"
    assert rejected["payload"]["reason"] == "not_running"


def test_full_turn(two):
    alice, bob, code = two
    ids = {user_id(alice): alice, user_id(bob): bob}
    send(alice, "room.start")
    started = expect(bob, "game.started")["payload"]
    assert started["status"] == "running"
    assert {p["id"] for p in started["players"]} == set(ids)
    turn = expect(alice, "game.turn")["payload"]
    assert turn["syllable"] == started["syllable"]

    expect(bob, "game.turn")
    current = ids[turn["player"]]
    other = next(ws for uid, ws in ids.items() if uid != turn["player"])

    # Not their turn: private answer, with the request id.
    send(other, "game.submit_word", {"word": valid_word(turn["syllable"])}, id_="early")
    early = expect(other, "game.word_rejected")
    assert (early["id"], early["payload"]["reason"]) == ("early", "not_your_turn")

    # A word that contains the syllable but is not a word: the whole room sees it.
    send(current, "game.submit_word", {"word": f"{turn['syllable']}zzqx"})
    assert expect(other, "game.word_rejected")["payload"]["reason"] == "not_a_word"

    # Typing is relayed to the others.
    send(current, "game.typing", {"text": "ab"})
    typing = expect(other, "game.typing")["payload"]
    assert typing == {"player": turn["player"], "text": "ab"}

    word = valid_word(turn["syllable"])
    send(current, "game.submit_word", {"word": word.upper()})
    accepted = expect(other, "game.word_accepted")["payload"]
    assert accepted == {"player": turn["player"], "word": word}
    next_turn = expect(other, "game.turn")["payload"]
    assert next_turn["player"] != turn["player"]

    # A refresh during the game (room.join again) redraws the current game.
    send(current, "room.join", {"room_id": code, "as": "spectator"})
    state = expect(current, "room.state")["payload"]
    assert state["game"]["used_words"] == 1
    assert state["game"]["current_player"] == next_turn["player"]
    assert all(m["role"] == "player" for m in state["members"])  # no role change mid-game


def test_joining_a_running_game_makes_a_spectator(client, two):
    alice, _, code = two
    send(alice, "room.start")
    expect(alice, "game.started")
    with connect(client, session_cookie(client, "carol")) as carol:
        send(carol, "room.join", {"room_id": code, "as": "player"})
        state = expect(carol, "room.state")["payload"]
    assert [m["role"] for m in state["members"]] == ["player", "player", "spectator"]
    assert state["game"]["status"] == "running"
    assert len(state["game"]["players"]) == 2


def test_bomb_explodes_and_game_ends(two, monkeypatch):
    alice, bob, _ = two
    clock = FakeClock()
    monkeypatch.setattr(rooms_module, "clock", clock)
    send(alice, "room.settings", {"lives": 1, "min_turn_seconds": 3, "max_turn_seconds": 3})
    expect(alice, "room.state")
    send(alice, "room.start")
    turn = expect(alice, "game.turn")["payload"]

    clock.now += 3.5  # the tick task sees it within 100 ms
    explosion = expect(alice, "game.explosion")["payload"]
    assert explosion == {"player": turn["player"], "lives": 0, "syllable": turn["syllable"]}
    assert expect(alice, "game.player_eliminated")["payload"] == {"player": turn["player"], "reason": "exploded"}
    over = expect(alice, "game.over")["payload"]
    assert over["winner"] != turn["player"]
    assert over["ranking"] == [over["winner"], turn["player"]]
    assert expect(alice, "room.state")["payload"]["game"] is None


def test_leaving_during_a_game_eliminates(two):
    alice, bob, _ = two
    bob_id = user_id(bob)
    send(alice, "room.start")
    expect(alice, "game.started")
    send(bob, "room.leave")
    assert expect(alice, "game.player_eliminated")["payload"] == {"player": bob_id, "reason": "left"}
    assert expect(alice, "game.over")["payload"]["winner"] == user_id(alice)


# ---------- disconnection ----------


def test_grace_period_then_removed(client, monkeypatch):
    monkeypatch.setattr(rooms_module, "GRACE_SECONDS", 0.2)
    tokens = session_cookie(client, "alice"), session_cookie(client, "bob")
    with connect(client, tokens[0]) as alice:
        code = create_room(alice)["room_id"]
        with connect(client, tokens[1]) as bob:
            send(bob, "room.join", {"room_id": code})
            expect(bob, "room.state")
            expect(alice, "room.state")
        gone = expect(alice, "room.state")["payload"]["members"]
        assert [(m["display_name"], m["connected"]) for m in gone] == [("alice", True), ("bob", False)]
        removed = expect(alice, "room.state")["payload"]["members"]
        assert [m["display_name"] for m in removed] == ["alice"]


def test_reconnect_within_grace_period(client):
    tokens = session_cookie(client, "alice"), session_cookie(client, "bob")
    with connect(client, tokens[0]) as alice:
        code = create_room(alice)["room_id"]
        with connect(client, tokens[1]) as bob:
            send(bob, "room.join", {"room_id": code})
            expect(bob, "room.state")
            expect(alice, "room.state")  # bob arrived
        gone = expect(alice, "room.state")["payload"]["members"]
        assert gone[1]["connected"] is False
        with connect(client, tokens[1]) as bob:
            state = expect(bob, "room.state")["payload"]  # sent on reconnection
            assert state["room_id"] == code
            assert all(m["connected"] for m in state["members"])
        back = expect(alice, "room.state")["payload"]["members"]
        assert all(m["connected"] for m in back)


def test_last_member_out_closes_the_room(client):
    with connect(client, session_cookie(client, "alice")) as ws:
        code = create_room(ws)["room_id"]
        send(ws, "room.leave")
        send(ws, "room.join", {"room_id": code})
        assert expect(ws, "error")["payload"]["code"] == "room_not_found"
    assert rooms_module.rooms.rooms == {}
