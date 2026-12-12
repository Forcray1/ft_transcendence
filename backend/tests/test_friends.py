import uuid

from app.core import config as _config
from app.services import friends as friends_service
from helpers import user_id


def _open_socket(ws_client, auth_client):
    token = auth_client.cookies.get(_config.SESSION_COOKIE_NAME)
    return ws_client.websocket_connect("/ws", headers={"cookie": f"{_config.SESSION_COOKIE_NAME}={token}"})


def _ping(ws):
    ws.send_json({"type": "system.ping", "payload": {}})
    assert ws.receive_json()["type"] == "system.pong"


def send(client, target_id):
    return client.post("/api/friends/requests", json={"user_id": target_id})


def accept(client, other_id):
    return client.post(f"/api/friends/requests/{other_id}/accept")


def relationship(client, other_id):
    return client.get(f"/api/friends/relationship/{other_id}").json()["relationship"]


def make_friends(asker, answerer):
    send(asker, user_id(answerer))
    accept(answerer, user_id(asker))


# --- Search --------------------------------------------------------------------


def test_search_finds_partial_names_and_excludes_self(logged_client, bob):
    found = logged_client.get("/api/friends/search", params={"q": "bo"}).json()
    assert [u["display_name"] for u in found] == ["bob"]
    assert found[0]["relationship"] == "none"
    assert logged_client.get("/api/friends/search", params={"q": "al"}).json() == []


def test_search_ignores_case(logged_client, bob):
    found = logged_client.get("/api/friends/search", params={"q": "BO"}).json()
    assert [u["display_name"] for u in found] == ["bob"]


def test_search_treats_wildcards_literally(logged_client, bob):
    assert logged_client.get("/api/friends/search", params={"q": "%%"}).json() == []
    assert logged_client.get("/api/friends/search", params={"q": "__"}).json() == []


def test_search_needs_two_characters(logged_client):
    assert logged_client.get("/api/friends/search", params={"q": "a"}).status_code == 422


# --- Sending requests ----------------------------------------------------------


def test_send_request_creates_a_pending_request(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)

    r = send(logged_client, bob_id)
    assert r.status_code == 201
    assert r.json() == {"relationship": "request_sent"}

    mine = logged_client.get("/api/friends/requests").json()
    assert [x["user"]["id"] for x in mine["outgoing"]] == [bob_id]
    assert mine["incoming"] == []

    theirs = bob.get("/api/friends/requests").json()
    assert [x["user"]["id"] for x in theirs["incoming"]] == [alice_id]

    assert relationship(logged_client, bob_id) == "request_sent"
    assert relationship(bob, alice_id) == "request_received"


def test_cannot_send_request_to_yourself(logged_client):
    r = send(logged_client, user_id(logged_client))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "cannot_friend_self"


def test_cannot_send_request_to_unknown_user(logged_client):
    r = send(logged_client, str(uuid.uuid4()))
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "user_not_found"


def test_cannot_send_the_same_request_twice(logged_client, bob):
    send(logged_client, user_id(bob))
    r = send(logged_client, user_id(bob))
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "request_already_sent"


def test_send_request_rejects_bad_bodies(logged_client):
    assert logged_client.post("/api/friends/requests", json={"user_id": "not-a-uuid"}).status_code == 422
    r = logged_client.post("/api/friends/requests", json={"user_id": str(uuid.uuid4()), "extra": 1})
    assert r.status_code == 422


def test_crossed_requests_make_them_friends(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    send(logged_client, bob_id)
    r = send(bob, alice_id)  # bob had a request from alice: this means "yes"
    assert r.status_code == 201
    assert r.json() == {"relationship": "friends"}
    assert relationship(logged_client, bob_id) == "friends"


def test_race_between_the_check_and_the_insert_is_recovered(logged_client, bob, monkeypatch):
    """
    Simulates two users adding each other at the same moment: alice's check
    finds nothing, but bob's request is inserted before hers. The database
    refuses alice's insert, and the code recovers by accepting bob's request.
    """
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    send(bob, alice_id)

    real_find = friends_service._find
    calls = {"count": 0}

    def blind_the_first_time(db, user, other):
        calls["count"] += 1
        return None if calls["count"] == 1 else real_find(db, user, other)

    monkeypatch.setattr(friends_service, "_find", blind_the_first_time)

    r = send(logged_client, bob_id)
    assert r.status_code == 201
    assert r.json() == {"relationship": "friends"}


# --- Accepting, declining, cancelling -------------------------------------------


def test_accept_makes_both_users_friends(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    send(logged_client, bob_id)

    r = accept(bob, alice_id)
    assert r.status_code == 200
    assert r.json() == {"relationship": "friends"}

    assert [f["id"] for f in logged_client.get("/api/friends").json()] == [bob_id]
    assert [f["id"] for f in bob.get("/api/friends").json()] == [alice_id]
    assert logged_client.get("/api/friends").json()[0]["since"] is not None
    assert logged_client.get("/api/friends/requests").json()["outgoing"] == []


def test_accepting_twice_is_harmless(logged_client, bob):
    send(logged_client, user_id(bob))
    accept(bob, user_id(logged_client))
    assert accept(bob, user_id(logged_client)).status_code == 200


def test_requester_cannot_accept_their_own_request(logged_client, bob):
    send(logged_client, user_id(bob))
    r = accept(logged_client, user_id(bob))
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "cannot_accept_own_request"


def test_a_third_user_cannot_touch_someone_elses_request(logged_client, bob, carol):
    alice_id = user_id(logged_client)
    send(logged_client, user_id(bob))
    # carol names alice or bob: she looks for HER OWN row with them, and has none.
    assert accept(carol, alice_id).status_code == 404
    assert carol.delete(f"/api/friends/requests/{user_id(bob)}").status_code == 404
    assert relationship(bob, alice_id) == "request_received"  # still there


def test_accepting_a_request_that_does_not_exist_returns_404(logged_client, bob):
    r = accept(logged_client, user_id(bob))
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "request_not_found"


def test_receiver_can_decline_and_sender_can_ask_again(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    send(logged_client, bob_id)
    assert bob.delete(f"/api/friends/requests/{alice_id}").status_code == 204
    assert relationship(logged_client, bob_id) == "none"
    assert send(logged_client, bob_id).status_code == 201


def test_sender_can_cancel_a_request(logged_client, bob):
    bob_id = user_id(bob)
    send(logged_client, bob_id)
    assert logged_client.delete(f"/api/friends/requests/{bob_id}").status_code == 204
    assert bob.get("/api/friends/requests").json()["incoming"] == []


def test_cannot_cancel_an_accepted_friendship_as_a_request(logged_client, bob):
    make_friends(logged_client, bob)
    r = bob.delete(f"/api/friends/requests/{user_id(logged_client)}")
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "not_pending"


def test_cannot_add_someone_who_is_already_a_friend(logged_client, bob):
    make_friends(logged_client, bob)
    r = send(logged_client, user_id(bob))
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "already_friends"


# --- Removing friends ----------------------------------------------------------


def test_either_user_can_remove_the_friendship(logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    make_friends(logged_client, bob)

    assert bob.delete(f"/api/friends/{alice_id}").status_code == 204  # bob removes alice
    assert logged_client.get("/api/friends").json() == []
    assert bob.get("/api/friends").json() == []
    assert relationship(logged_client, bob_id) == "none"


def test_removing_a_non_friend_returns_404(logged_client, bob):
    r = logged_client.delete(f"/api/friends/{user_id(bob)}")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_friends"


def test_a_pending_request_is_not_a_friend_to_remove(logged_client, bob):
    send(logged_client, user_id(bob))
    assert logged_client.delete(f"/api/friends/{user_id(bob)}").status_code == 404


# --- The friends list ----------------------------------------------------------


def test_friends_are_listed_alphabetically_and_offline_by_default(logged_client, bob, carol):
    make_friends(logged_client, carol)
    make_friends(logged_client, bob)
    friends = logged_client.get("/api/friends").json()
    assert [f["display_name"] for f in friends] == ["bob", "carol"]
    assert all(f["online"] is False for f in friends)
    assert all(f["last_seen_at"] is None for f in friends)


def test_friends_list_never_contains_private_data(logged_client, bob):
    make_friends(logged_client, bob)
    friend = logged_client.get("/api/friends").json()[0]
    assert set(friend) == {"id", "display_name", "avatar_url", "online", "last_seen_at", "since"}


# --- Access control ------------------------------------------------------------


def test_every_friends_route_requires_login(client):
    other = str(uuid.uuid4())
    assert client.get("/api/friends").status_code == 401
    assert client.get("/api/friends/requests").status_code == 401
    assert client.get("/api/friends/search", params={"q": "bo"}).status_code == 401
    assert client.get(f"/api/friends/relationship/{other}").status_code == 401
    assert client.post("/api/friends/requests", json={"user_id": other}).status_code == 401
    assert client.post(f"/api/friends/requests/{other}/accept").status_code == 401
    assert client.delete(f"/api/friends/requests/{other}").status_code == 401
    assert client.delete(f"/api/friends/{other}").status_code == 401


def test_relationship_with_yourself_is_self(logged_client):
    assert relationship(logged_client, user_id(logged_client)) == "self"


def test_relationship_with_an_unknown_user_returns_404(logged_client):
    r = logged_client.get(f"/api/friends/relationship/{uuid.uuid4()}")
    assert r.status_code == 404


# --- WebSocket notifications ---------------------------------------------------


def test_target_receives_ws_notification_when_a_request_is_sent(client, logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    with _open_socket(client, bob) as bob_ws:
        _ping(bob_ws)
        send(logged_client, bob_id)
        message = bob_ws.receive_json()
    assert message["type"] == "friend.request_received"
    assert message["payload"]["user"]["id"] == alice_id
    assert "created_at" in message["payload"]


def test_requester_notified_via_ws_when_request_is_accepted(client, logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    send(logged_client, bob_id)
    with _open_socket(client, logged_client) as alice_ws:
        _ping(alice_ws)
        accept(bob, alice_id)
        message = alice_ws.receive_json()
    assert message["type"] == "friend.request_accepted"
    assert message["payload"]["user"]["id"] == bob_id


def test_other_party_notified_via_ws_when_request_is_cancelled(client, logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    send(logged_client, bob_id)
    with _open_socket(client, bob) as bob_ws:
        _ping(bob_ws)
        logged_client.delete(f"/api/friends/requests/{bob_id}")
        message = bob_ws.receive_json()
    assert message["type"] == "friend.request_cancelled"
    assert message["payload"]["user_id"] == alice_id


def test_removed_user_notified_via_ws_when_friendship_is_deleted(client, logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    make_friends(logged_client, bob)
    with _open_socket(client, bob) as bob_ws:
        _ping(bob_ws)
        logged_client.delete(f"/api/friends/{bob_id}")
        message = bob_ws.receive_json()
    assert message["type"] == "friend.removed"
    assert message["payload"]["user_id"] == alice_id


def test_ws_send_request_handler_notifies_target(client, logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    with _open_socket(client, bob) as bob_ws:
        _ping(bob_ws)
        with _open_socket(client, logged_client) as alice_ws:
            alice_ws.send_json({"type": "friend.send_request", "payload": {"user_id": bob_id}, "id": "r1"})
            reply = alice_ws.receive_json()
        assert reply["type"] == "friend.sent"
        assert reply["payload"]["relationship"] == "request_sent"
        notification = bob_ws.receive_json()
    assert notification["type"] == "friend.request_received"
    assert notification["payload"]["user"]["id"] == alice_id


def test_ws_accept_request_handler_notifies_requester(client, logged_client, bob):
    alice_id, bob_id = user_id(logged_client), user_id(bob)
    send(logged_client, bob_id)
    with _open_socket(client, logged_client) as alice_ws:
        _ping(alice_ws)
        with _open_socket(client, bob) as bob_ws:
            bob_ws.send_json({"type": "friend.accept_request", "payload": {"user_id": alice_id}, "id": "r2"})
            reply = bob_ws.receive_json()
        assert reply["type"] == "friend.accepted"
        message = alice_ws.receive_json()
    assert message["type"] == "friend.request_accepted"
    assert message["payload"]["user"]["id"] == bob_id
