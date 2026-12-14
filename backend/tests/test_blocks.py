import uuid

import pytest

from app.core.db import SessionLocal
from app.core.errors import AppError
from app.services import chat as chat_service
from helpers import user_id

ROOM = "ABC234"


def block(client, other):
    return client.put(f"/api/blocks/{user_id(other)}")


def store(sender_client, channel, text):
    """Store a message through the service, as the WebSocket handler does."""
    with SessionLocal() as db:
        ref = chat_service.parse_channel(channel)
        return chat_service.post_message(db, uuid.UUID(user_id(sender_client)), ref, text)


def history(client, channel):
    return client.get("/api/chat/messages", params={"channel": channel}).json()["messages"]


# --- The REST routes -------------------------------------------------------------


def test_blocking_and_unblocking(logged_client, bob):
    assert logged_client.get(f"/api/blocks/{user_id(bob)}").json() == {"blocked": False}

    assert block(logged_client, bob).status_code == 204
    assert logged_client.get(f"/api/blocks/{user_id(bob)}").json() == {"blocked": True}
    listed = logged_client.get("/api/blocks").json()
    assert [u["display_name"] for u in listed] == ["bob"]
    assert set(listed[0]) == {"id", "display_name", "avatar_url"}

    assert logged_client.delete(f"/api/blocks/{user_id(bob)}").status_code == 204
    assert logged_client.get(f"/api/blocks/{user_id(bob)}").json() == {"blocked": False}
    assert logged_client.get("/api/blocks").json() == []


def test_blocking_twice_and_unblocking_a_stranger_are_harmless(logged_client, bob):
    assert block(logged_client, bob).status_code == 204
    assert block(logged_client, bob).status_code == 204
    assert len(logged_client.get("/api/blocks").json()) == 1

    assert logged_client.delete(f"/api/blocks/{uuid.uuid4()}").status_code == 204


def test_a_block_is_private_to_the_blocker(logged_client, bob):
    block(logged_client, bob)
    assert bob.get("/api/blocks").json() == []
    assert bob.get(f"/api/blocks/{user_id(logged_client)}").json() == {"blocked": False}


def test_you_cannot_block_yourself_or_a_stranger(logged_client):
    r = logged_client.put(f"/api/blocks/{user_id(logged_client)}")
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "cannot_block_self"

    r = logged_client.put(f"/api/blocks/{uuid.uuid4()}")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "user_not_found"


def test_blocks_require_login(client):
    other = uuid.uuid4()
    assert client.get("/api/blocks").status_code == 401
    assert client.get(f"/api/blocks/{other}").status_code == 401
    assert client.put(f"/api/blocks/{other}").status_code == 401
    assert client.delete(f"/api/blocks/{other}").status_code == 401


# --- What a block changes in the chat --------------------------------------------


def test_private_messages_are_refused_in_both_directions(logged_client, bob):
    block(logged_client, bob)  # alice blocks bob

    with pytest.raises(AppError) as error:
        store(bob, f"dm:{user_id(logged_client)}", "hello?")
    assert error.value.code == "blocked_by_user"  # he is told he cannot write

    with pytest.raises(AppError) as error:
        store(logged_client, f"dm:{user_id(bob)}", "sorry")
    assert error.value.code == "user_blocked"  # she must unblock first


def test_unblocking_lets_the_conversation_continue(logged_client, bob):
    block(logged_client, bob)
    logged_client.delete(f"/api/blocks/{user_id(bob)}")
    store(bob, f"dm:{user_id(logged_client)}", "back again")
    assert [m["content"] for m in history(logged_client, f"dm:{user_id(bob)}")] == ["back again"]


def test_the_messages_of_a_blocked_user_are_hidden_in_global_and_room_history(
    logged_client, bob, carol
):
    from app.ws.manager import manager

    for client in (logged_client, bob, carol):
        manager.join(f"room:{ROOM}", uuid.UUID(user_id(client)))
    for channel in ("global", f"room:{ROOM}"):
        store(bob, channel, "from bob")
        store(carol, channel, "from carol")

    block(logged_client, bob)
    for channel in ("global", f"room:{ROOM}"):
        assert [m["content"] for m in history(logged_client, channel)] == ["from carol"]
        # carol did not block anybody: she still sees both
        assert [m["content"] for m in history(carol, channel)] == ["from bob", "from carol"]

    logged_client.delete(f"/api/blocks/{user_id(bob)}")
    assert [m["content"] for m in history(logged_client, "global")] == ["from bob", "from carol"]


def test_old_private_messages_stay_in_the_conversation(logged_client, bob):
    store(bob, f"dm:{user_id(logged_client)}", "before the block")
    block(logged_client, bob)
    assert [m["content"] for m in history(logged_client, f"dm:{user_id(bob)}")] == [
        "before the block"
    ]
