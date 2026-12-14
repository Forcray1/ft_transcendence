import time
import uuid

from sqlalchemy import func, select

from app.core.db import SessionLocal
from app.game.rooms import rooms
from app.models.chat import Message, MessageKind
from app.ws.manager import manager
from helpers import user_id
from ws_helpers import open_socket, ping, send_chat, send_invite, send_typing, wait_until

ROOM = "ABC234"


def uid(client):
    return uuid.UUID(user_id(client))


def error_of(message):
    assert message["type"] == "error"
    return message["payload"]["code"]


def block(client, other):
    assert client.put(f"/api/blocks/{user_id(other)}").status_code == 204


def quiet(ws, wait=0.3):
    """Nothing was delivered to this socket: its next message is its own pong."""
    time.sleep(wait)
    ping(ws)


def close_rooms(*sockets):
    """
    End a test that created rooms: everybody leaves, then we wait for the room
    layer's background tasks. The `bob` and `carol` fixtures are other TestClients
    (other event loops): their shutdown must not meet a task of this loop.
    """
    for ws in sockets:
        ws.send_json({"type": "room.leave", "payload": {}})
        ws.send_json({"type": "system.ping", "payload": {}})
        while ws.receive_json()["type"] != "system.pong":  # room.state of the others, skipped
            pass
    assert wait_until(lambda: not rooms.rooms and not rooms._tasks)


# --- Blocks over the socket ------------------------------------------------------


def test_a_blocked_user_cannot_write_privately_and_the_blocker_must_unblock_first(
    client, logged_client, bob
):
    block(logged_client, bob)  # alice blocks bob
    with open_socket(client, logged_client) as alice_ws, open_socket(client, bob) as bob_ws:
        ping(alice_ws)
        ping(bob_ws)

        send_chat(bob_ws, f"dm:{user_id(logged_client)}", "hello?")
        assert error_of(bob_ws.receive_json()) == "blocked_by_user"

        send_chat(alice_ws, f"dm:{user_id(bob)}", "sorry")
        assert error_of(alice_ws.receive_json()) == "user_blocked"

        quiet(alice_ws)  # nothing reached alice
        quiet(bob_ws)


def test_a_global_message_does_not_reach_the_people_who_blocked_the_sender(
    client, logged_client, bob, carol
):
    block(carol, logged_client)  # carol blocks alice
    with (
        open_socket(client, logged_client) as alice_ws,
        open_socket(client, bob) as bob_ws,
        open_socket(client, carol) as carol_ws,
    ):
        for ws in (alice_ws, bob_ws, carol_ws):
            ping(ws)

        send_chat(alice_ws, "global", "hello all")
        assert alice_ws.receive_json()["type"] == "chat.message"  # the sender's answer
        assert bob_ws.receive_json()["payload"]["content"] == "hello all"
        quiet(carol_ws)


def test_a_room_message_does_not_reach_the_people_who_blocked_the_sender(
    client, logged_client, bob, carol
):
    for who in (logged_client, bob, carol):
        manager.join(f"room:{ROOM}", uid(who))
    block(carol, logged_client)
    with (
        open_socket(client, logged_client) as alice_ws,
        open_socket(client, bob) as bob_ws,
        open_socket(client, carol) as carol_ws,
    ):
        for ws in (alice_ws, bob_ws, carol_ws):
            ping(ws)

        send_chat(alice_ws, f"room:{ROOM}", "ready?")
        assert alice_ws.receive_json()["type"] == "chat.message"
        assert bob_ws.receive_json()["payload"]["content"] == "ready?"
        quiet(carol_ws)


# --- Typing ----------------------------------------------------------------------


def test_typing_in_a_private_conversation_reaches_only_the_other_person(
    client, logged_client, bob, carol
):
    with (
        open_socket(client, logged_client) as alice_ws,
        open_socket(client, bob) as bob_ws,
        open_socket(client, carol) as carol_ws,
    ):
        for ws in (alice_ws, bob_ws, carol_ws):
            ping(ws)

        send_typing(alice_ws, f"dm:{user_id(bob)}")

        message = bob_ws.receive_json()
        assert message["type"] == "chat.typing"
        assert message["payload"]["channel"] == f"dm:{user_id(logged_client)}"  # the OTHER person
        assert message["payload"]["user"]["display_name"] == "alice"
        quiet(alice_ws)  # not echoed to the sender
        quiet(carol_ws)


def test_typing_signals_are_throttled(client, logged_client, bob):
    with open_socket(client, logged_client) as alice_ws, open_socket(client, bob) as bob_ws:
        ping(alice_ws)
        ping(bob_ws)

        for _ in range(5):
            send_typing(alice_ws, f"dm:{user_id(bob)}")

        assert bob_ws.receive_json()["type"] == "chat.typing"
        quiet(bob_ws)  # the four others were dropped


def test_typing_in_a_room_reaches_the_members_except_the_blockers(
    client, logged_client, bob, carol
):
    for who in (logged_client, bob, carol):
        manager.join(f"room:{ROOM}", uid(who))
    block(carol, logged_client)
    with (
        open_socket(client, logged_client) as alice_ws,
        open_socket(client, bob) as bob_ws,
        open_socket(client, carol) as carol_ws,
    ):
        for ws in (alice_ws, bob_ws, carol_ws):
            ping(ws)

        send_typing(alice_ws, f"room:{ROOM}")

        message = bob_ws.receive_json()
        assert message["type"] == "chat.typing"
        assert message["payload"]["channel"] == f"room:{ROOM}"
        quiet(alice_ws)
        quiet(carol_ws)


def test_typing_is_dropped_silently_when_it_makes_no_sense(client, logged_client, bob):
    manager.join(f"room:{ROOM}", uid(bob))  # alice is NOT in the room
    block(bob, logged_client)  # and bob blocked her
    with open_socket(client, logged_client) as alice_ws, open_socket(client, bob) as bob_ws:
        ping(alice_ws)
        ping(bob_ws)

        for channel in ("global", "nowhere", f"room:{ROOM}", f"dm:{user_id(bob)}"):
            send_typing(alice_ws, channel)
            time.sleep(1.1)  # past the throttle, so each one is judged on its own

        quiet(bob_ws)
        quiet(alice_ws)  # no error either


# --- Game invitations ------------------------------------------------------------


def test_an_invitation_creates_a_private_room_and_reaches_the_other_person(
    client, logged_client, bob
):
    with open_socket(client, logged_client) as alice_ws, open_socket(client, bob) as bob_ws:
        ping(alice_ws)
        ping(bob_ws)
        assert rooms.room_of(uid(logged_client)) is None

        send_invite(alice_ws, f"dm:{user_id(bob)}", request_id="inv")

        mine = alice_ws.receive_json()
        theirs = bob_ws.receive_json()
        room = rooms.room_of(uid(logged_client))
        assert room is not None and room.visibility == "private"

        assert mine["type"] == "chat.message" and mine["id"] == "inv"
        assert mine["payload"]["channel"] == f"dm:{user_id(bob)}"
        assert theirs["payload"]["channel"] == f"dm:{user_id(logged_client)}"
        for message in (mine, theirs):
            assert message["payload"]["kind"] == "game_invite"
            assert message["payload"]["room_code"] == room.id
            assert message["payload"]["sender"]["display_name"] == "alice"

        # bob joins with the code carried by the invitation
        bob_ws.send_json({"type": "room.join", "payload": {"room_id": theirs["payload"]["room_code"]}})
        assert bob_ws.receive_json()["type"] == "room.state"
        assert uid(bob) in rooms.room_of(uid(logged_client)).members
        close_rooms(alice_ws, bob_ws)


def test_an_invitation_reuses_the_room_I_am_already_in(client, logged_client, bob):
    with open_socket(client, logged_client) as alice_ws, open_socket(client, bob) as bob_ws:
        ping(alice_ws)
        ping(bob_ws)
        alice_ws.send_json({"type": "room.create", "payload": {"visibility": "public"}})
        code = alice_ws.receive_json()["payload"]["room_id"]

        send_invite(alice_ws, f"dm:{user_id(bob)}")
        assert alice_ws.receive_json()["payload"]["room_code"] == code
        assert bob_ws.receive_json()["payload"]["room_code"] == code
        assert rooms.room_of(uid(logged_client)).visibility == "public"  # untouched
        close_rooms(alice_ws, bob_ws)


def test_an_invitation_is_stored_in_the_conversation(client, logged_client, bob):
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        send_invite(alice_ws, f"dm:{user_id(bob)}")
        sent = alice_ws.receive_json()["payload"]
        close_rooms(alice_ws)

    stored = bob.get(
        "/api/chat/messages", params={"channel": f"dm:{user_id(logged_client)}"}
    ).json()["messages"]
    assert [(m["kind"], m["room_code"]) for m in stored] == [("game_invite", sent["room_code"])]
    with SessionLocal() as db:
        assert db.scalar(
            select(func.count()).select_from(Message).where(Message.kind == MessageKind.GAME_INVITE)
        ) == 1


def test_a_refused_invitation_leaves_no_room_behind(client, logged_client, bob):
    block(bob, logged_client)
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        send_invite(alice_ws, f"dm:{user_id(bob)}")
        assert error_of(alice_ws.receive_json()) == "blocked_by_user"
        assert rooms.room_of(uid(logged_client)) is None


def test_invitations_only_make_sense_in_a_private_conversation(client, logged_client):
    with open_socket(client, logged_client) as ws:
        ping(ws)
        for number, channel in enumerate(["global", f"room:{ROOM}", "nowhere"]):
            send_invite(ws, channel, request_id=f"x{number}")
            answer = ws.receive_json()
            assert error_of(answer) == "invalid_channel"
            assert answer["id"] == f"x{number}"
        send_invite(ws, f"dm:{user_id(logged_client)}")
        assert error_of(ws.receive_json()) == "cannot_message_self"
        send_invite(ws, f"dm:{uuid.uuid4()}")
        assert error_of(ws.receive_json()) == "user_not_found"
        assert rooms.room_of(uid(logged_client)) is None
