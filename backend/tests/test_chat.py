import uuid

import pytest
from sqlalchemy import func, select

from app.core.db import SessionLocal
from app.core.errors import AppError
from app.models.chat import Channel, ChannelMember, Message
from app.services import chat as chat_service
from app.ws.manager import manager
from helpers import user_id

ROOM = "ABC234"


def store(sender_client, channel, text):
    """
    Store a message through the service, as the WebSocket handler does.
    """
    with SessionLocal() as db:
        ref = chat_service.parse_channel(channel)
        return chat_service.post_message(db, uuid.UUID(user_id(sender_client)), ref, text)


def store_room_message(client):
    return store(client, f"room:{ROOM}", "gl hf")


def history(client, channel, **params):
    return client.get("/api/chat/messages", params={"channel": channel, **params})


def count(model, *conditions):
    query = select(func.count()).select_from(model)
    if conditions:
        query = query.where(*conditions)
    with SessionLocal() as db:
        return db.scalar(query)


# --- Channel names -------------------------------------------------------------


def test_parse_channel_accepts_the_three_kinds():
    assert chat_service.parse_channel("global").label() == "global"

    room = chat_service.parse_channel("room:k3f9x2")  # the case does not matter
    assert room.room_code == "K3F9X2"
    assert room.group == "room:K3F9X2"

    other = uuid.uuid4()
    dm = chat_service.parse_channel(f"dm:{other}")
    assert dm.other_id == other
    assert dm.label() == f"dm:{other}"


@pytest.mark.parametrize(
    "text",
    ["", "lobby", "room:", "room:K3F9X", "room:K3F9XI", "room:K3F9X22", "dm:", "dm:not-a-uuid"],
)
def test_parse_channel_rejects_everything_else(text):
    with pytest.raises(chat_service.InvalidChannel):
        chat_service.parse_channel(text)


# --- Reading the history -------------------------------------------------------


def test_history_of_an_empty_channel_is_empty(logged_client):
    r = history(logged_client, "global")
    assert r.status_code == 200
    assert r.json() == {"messages": [], "has_more": False}


def test_global_history_is_oldest_first_with_the_sender(logged_client, bob):
    store(logged_client, "global", "first")
    store(bob, "global", "second")

    body = history(logged_client, "global").json()
    assert [m["content"] for m in body["messages"]] == ["first", "second"]
    assert [m["sender"]["display_name"] for m in body["messages"]] == ["alice", "bob"]
    assert body["messages"][0]["channel"] == "global"
    assert set(body["messages"][0]["sender"]) == {"id", "display_name", "avatar_url"}


def test_history_requires_login(client):
    assert history(client, "global").status_code == 401
    assert client.get("/api/chat/conversations").status_code == 401
    assert client.post(f"/api/chat/dm/{uuid.uuid4()}/read").status_code == 401


def test_history_rejects_an_invalid_channel(logged_client):
    r = history(logged_client, "lobby")
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "invalid_channel"


def test_history_is_paginated_with_a_cursor(logged_client):
    for number in range(120):
        store(logged_client, "global", f"m{number:03d}")

    first = history(logged_client, "global").json()
    assert first["has_more"] is True
    assert [m["content"] for m in first["messages"]] == [f"m{n:03d}" for n in range(70, 120)]

    second = history(logged_client, "global", before=first["messages"][0]["id"]).json()
    assert second["has_more"] is True
    assert [m["content"] for m in second["messages"]] == [f"m{n:03d}" for n in range(20, 70)]

    third = history(logged_client, "global", before=second["messages"][0]["id"]).json()
    assert third["has_more"] is False
    assert [m["content"] for m in third["messages"]] == [f"m{n:03d}" for n in range(0, 20)]


def test_a_cursor_from_another_channel_is_refused(logged_client, bob):
    global_message = store(logged_client, "global", "hello everybody")
    store(logged_client, f"dm:{user_id(bob)}", "hello bob")

    r = history(logged_client, f"dm:{user_id(bob)}", before=str(global_message.id))
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "message_not_found"


def test_private_messages_are_private(logged_client, bob, carol):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    store(logged_client, f"dm:{bob_id}", "just for you")

    seen_by_bob = history(bob, f"dm:{alice_id}").json()["messages"]
    assert [m["content"] for m in seen_by_bob] == ["just for you"]
    assert seen_by_bob[0]["channel"] == f"dm:{alice_id}"  # bob names the OTHER person

    seen_by_alice = history(logged_client, f"dm:{bob_id}").json()["messages"]
    assert seen_by_alice[0]["channel"] == f"dm:{bob_id}"

    # carol asks for her own conversations with them: she has none
    assert history(carol, f"dm:{alice_id}").json()["messages"] == []
    assert history(carol, f"dm:{bob_id}").json()["messages"] == []


def test_room_history_is_for_the_members_of_the_room(logged_client):
    store_room_message(logged_client)
    r = history(logged_client, f"room:{ROOM}")
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "not_in_room"

    manager.join(f"room:{ROOM}", uuid.UUID(user_id(logged_client)))
    r = history(logged_client, f"room:{ROOM.lower()}")  # the case does not matter
    assert r.status_code == 200
    assert [m["content"] for m in r.json()["messages"]] == ["gl hf"]
    assert r.json()["messages"][0]["channel"] == f"room:{ROOM}"


# --- Conversations and unread messages --------------------------------------------


def test_conversations_show_the_last_message_and_the_unread_count(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    store(logged_client, f"dm:{bob_id}", "hi bob")
    store(logged_client, f"dm:{bob_id}", "are you there?")

    mine = logged_client.get("/api/chat/conversations").json()
    assert len(mine) == 1
    assert mine[0]["user"]["id"] == bob_id
    assert mine[0]["unread"] == 0  # what you write yourself is read

    theirs = bob.get("/api/chat/conversations").json()
    assert len(theirs) == 1
    assert theirs[0]["user"]["id"] == alice_id
    assert theirs[0]["unread"] == 2
    assert theirs[0]["last_message"]["content"] == "are you there?"
    assert theirs[0]["last_message"]["channel"] == f"dm:{alice_id}"


def test_marking_a_conversation_read_resets_the_unread_count(logged_client, bob):
    alice_id = user_id(logged_client)
    store(logged_client, f"dm:{user_id(bob)}", "hello")
    assert bob.post(f"/api/chat/dm/{alice_id}/read").status_code == 204
    assert bob.get("/api/chat/conversations").json()[0]["unread"] == 0

    store(logged_client, f"dm:{user_id(bob)}", "one more")
    assert bob.get("/api/chat/conversations").json()[0]["unread"] == 1


def test_marking_read_without_a_conversation_is_harmless(logged_client):
    assert logged_client.post(f"/api/chat/dm/{uuid.uuid4()}/read").status_code == 204


def test_conversations_are_listed_most_recent_first(logged_client, bob, carol):
    store(bob, f"dm:{user_id(logged_client)}", "from bob")
    store(carol, f"dm:{user_id(logged_client)}", "from carol")

    names = [c["user"]["display_name"] for c in logged_client.get("/api/chat/conversations").json()]
    assert names == ["carol", "bob"]


def test_global_and_room_chats_are_not_conversations(logged_client):
    store(logged_client, "global", "hello")
    store_room_message(logged_client)
    assert logged_client.get("/api/chat/conversations").json() == []


# --- The service rules -----------------------------------------------------------


def test_post_message_trims_and_validates(logged_client, bob):
    message = store(logged_client, "global", "   hello   ")
    assert message.content == "hello"

    for bad in ["", "   ", "x" * 501]:
        with pytest.raises(AppError) as error:
            store(logged_client, "global", bad)
        assert error.value.code == "invalid_content"


def test_post_message_refuses_a_conversation_with_yourself(logged_client):
    with pytest.raises(AppError) as error:
        store(logged_client, f"dm:{user_id(logged_client)}", "hi me")
    assert error.value.code == "cannot_message_self"


def test_post_message_refuses_an_unknown_recipient(logged_client):
    with pytest.raises(AppError) as error:
        store(logged_client, f"dm:{uuid.uuid4()}", "anyone?")
    assert error.value.code == "user_not_found"


def test_a_channel_and_its_members_are_created_only_once(logged_client, bob):
    store(logged_client, "global", "a")
    store(bob, "global", "b")
    assert count(Channel, Channel.key == "global") == 1

    store(logged_client, f"dm:{user_id(bob)}", "1")
    store(bob, f"dm:{user_id(logged_client)}", "2")  # the same conversation, seen from bob
    dm_key = Channel.dm_key(uuid.UUID(user_id(logged_client)), uuid.UUID(user_id(bob)))
    assert count(Channel, Channel.key == dm_key) == 1
    assert count(ChannelMember) == 2


def test_deleting_a_room_history_removes_its_messages(logged_client):
    store_room_message(logged_client)
    store(logged_client, "global", "unrelated")

    with SessionLocal() as db:
        chat_service.delete_room_history(db, ROOM.lower())

    assert count(Channel, Channel.key == f"room:{ROOM}") == 0
    assert count(Message, Message.content == "gl hf") == 0
    assert count(Message, Message.content == "unrelated") == 1


def test_deleting_the_history_of_an_unknown_room_does_nothing(logged_client):
    with SessionLocal() as db:
        chat_service.delete_room_history(db, "ZZZ999")


def test_purging_removes_only_the_chats_of_rooms(logged_client, bob):
    store_room_message(logged_client)
    store(logged_client, "global", "keep global")
    store(logged_client, f"dm:{user_id(bob)}", "keep dm")

    with SessionLocal() as db:
        chat_service.purge_room_histories(db)

    assert count(Channel, Channel.key == f"room:{ROOM}") == 0
    assert count(Message, Message.content == "gl hf") == 0
    assert count(Message, Message.content == "keep global") == 1
    assert count(Message, Message.content == "keep dm") == 1
