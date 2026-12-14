import time
import uuid

from sqlalchemy import func, select

from app.core.db import SessionLocal
from app.models.chat import Channel, Message
from app.ws.manager import manager
from helpers import user_id
from ws_helpers import open_socket, ping, send_chat, wait_until

ROOM = "ABC234"


def uid(client):
    return uuid.UUID(user_id(client))


def error_of(message):
    assert message["type"] == "error"
    return message["payload"]["code"]


def count(model, *conditions):
    query = select(func.count()).select_from(model)
    if conditions:
        query = query.where(*conditions)
    with SessionLocal() as db:
        return db.scalar(query)


# In every test: `client` and `logged_client` are the same object (alice's browser).
# All the sockets go through it, with the cookie of their own user.


def test_a_global_message_reaches_everybody_connected(client, logged_client, bob):
    with open_socket(client, logged_client) as alice_ws, open_socket(client, bob) as bob_ws:
        ping(alice_ws)
        ping(bob_ws)

        send_chat(alice_ws, "global", "hello everybody", request_id="r1")

        mine = alice_ws.receive_json()  # the sender gets it as the ANSWER to her request
        theirs = bob_ws.receive_json()  # the others get a plain message
        assert mine["type"] == theirs["type"] == "chat.message"
        assert mine["id"] == "r1"
        assert theirs.get("id") is None
        for message in (mine, theirs):
            payload = message["payload"]
            assert payload["channel"] == "global"
            assert payload["content"] == "hello everybody"
            assert payload["sender"]["display_name"] == "alice"
            assert payload["kind"] == "text"
        assert mine["payload"]["id"] == theirs["payload"]["id"]


def test_a_delivered_message_is_also_stored(client, logged_client, bob):
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        send_chat(alice_ws, "global", "keep this")
        delivered = alice_ws.receive_json()["payload"]

    stored = bob.get("/api/chat/messages", params={"channel": "global"}).json()["messages"]
    assert [m["id"] for m in stored] == [delivered["id"]]
    assert stored[0]["content"] == "keep this"


def test_a_private_message_reaches_only_the_two_people(client, logged_client, bob, carol):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    with (
        open_socket(client, logged_client) as alice_ws,
        open_socket(client, bob) as bob_ws,
        open_socket(client, carol) as carol_ws,
    ):
        for ws in (alice_ws, bob_ws, carol_ws):
            ping(ws)

        send_chat(alice_ws, f"dm:{bob_id}", "psst", request_id="r1")

        mine = alice_ws.receive_json()
        theirs = bob_ws.receive_json()
        assert mine["id"] == "r1"
        assert mine["payload"]["channel"] == f"dm:{bob_id}"  # each one sees the OTHER person
        assert theirs["payload"]["channel"] == f"dm:{alice_id}"
        assert mine["payload"]["id"] == theirs["payload"]["id"]
        assert theirs["payload"]["content"] == "psst"

        time.sleep(0.3)  # leave time for a wrong delivery to carol
        ping(carol_ws)  # her next message must be her own pong


def test_a_private_message_to_someone_offline_is_kept_for_later(client, logged_client, bob):
    alice_id = user_id(logged_client)
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        send_chat(alice_ws, f"dm:{user_id(bob)}", "see you later")
        assert alice_ws.receive_json()["type"] == "chat.message"

    conversations = bob.get("/api/chat/conversations").json()
    assert conversations[0]["user"]["id"] == alice_id
    assert conversations[0]["unread"] == 1


def test_a_room_message_reaches_the_members_of_the_room(client, logged_client, bob, carol):
    manager.join(f"room:{ROOM}", uid(logged_client))
    manager.join(f"room:{ROOM}", uid(bob))  # carol is not in the room

    with (
        open_socket(client, logged_client) as alice_ws,
        open_socket(client, bob) as bob_ws,
        open_socket(client, carol) as carol_ws,
    ):
        for ws in (alice_ws, bob_ws, carol_ws):
            ping(ws)

        send_chat(alice_ws, f"room:{ROOM.lower()}", "ready?")  # the case does not matter

        for ws in (alice_ws, bob_ws):
            payload = ws.receive_json()["payload"]
            assert payload["channel"] == f"room:{ROOM}"
            assert payload["content"] == "ready?"

        time.sleep(0.3)
        ping(carol_ws)


def test_speaking_in_a_room_you_are_not_in_is_refused(client, logged_client, bob):
    manager.join(f"room:{ROOM}", uid(bob))
    with open_socket(client, logged_client) as alice_ws, open_socket(client, bob) as bob_ws:
        ping(alice_ws)
        ping(bob_ws)

        send_chat(alice_ws, f"room:{ROOM}", "let me in")
        answer = alice_ws.receive_json()
        assert error_of(answer) == "not_in_room"
        assert answer["id"] == "c1"  # the error carries the id of the request

        time.sleep(0.3)
        ping(bob_ws)  # nothing was delivered to the room


def test_bad_messages_are_answered_with_an_error_and_the_socket_stays_open(client, logged_client):
    cases = [
        ({"channel": "global", "content": "   "}, "bad_message"),
        ({"channel": "global", "content": "x" * 501}, "bad_message"),
        ({"channel": "global", "content": "hi", "extra": 1}, "bad_message"),
        ({"channel": "global"}, "bad_message"),
        ({"channel": "lobby", "content": "hi"}, "invalid_channel"),
        ({"channel": f"dm:{user_id(logged_client)}", "content": "hi"}, "cannot_message_self"),
        ({"channel": f"dm:{uuid.uuid4()}", "content": "hi"}, "user_not_found"),
    ]
    with open_socket(client, logged_client) as ws:
        ping(ws)
        for number, (payload, code) in enumerate(cases):
            ws.send_json({"type": "chat.send", "payload": payload, "id": f"e{number}"})
            answer = ws.receive_json()
            assert error_of(answer) == code, payload
            assert answer["id"] == f"e{number}"
        ping(ws)  # still working


def test_sending_too_fast_is_refused(client, logged_client):
    with open_socket(client, logged_client) as ws:
        ping(ws)
        for number in range(5):
            send_chat(ws, "global", f"message {number}", request_id=f"s{number}")
            assert ws.receive_json()["type"] == "chat.message"

        send_chat(ws, "global", "one too many", request_id="s5")
        assert error_of(ws.receive_json()) == "rate_limited"


def test_the_chat_of_a_room_is_deleted_when_the_room_closes(client, logged_client):
    with open_socket(client, logged_client) as ws:
        ping(ws)
        ws.send_json({"type": "room.create", "payload": {}, "id": "make"})
        code = ws.receive_json()["payload"]["room_id"]  # room.state: the room code

        send_chat(ws, f"room:{code}", "gg")
        assert ws.receive_json()["payload"]["content"] == "gg"
        assert count(Message, Message.content == "gg") == 1

        ws.send_json({"type": "room.leave", "payload": {}})  # the last member leaves: it closes
        ping(ws)

    assert wait_until(lambda: count(Channel, Channel.key == f"room:{code}") == 0)
    assert count(Message, Message.content == "gg") == 0
