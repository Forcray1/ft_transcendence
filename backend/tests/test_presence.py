import time

from app.core import config
from helpers import user_id


def make_friends(asker, answerer):
    asker.post("/api/friends/requests", json={"user_id": user_id(answerer)})
    answerer.post(f"/api/friends/requests/{user_id(asker)}/accept")


def open_socket(ws_client, auth_client):
    """
    Open a WebSocket authenticated as `auth_client`'s user, through `ws_client`.
    All sockets in one test must go through the same ws_client so they share the
    same event loop and can exchange messages through the connection manager.
    """
    token = auth_client.cookies.get(config.SESSION_COOKIE_NAME)
    return ws_client.websocket_connect("/ws", headers={"cookie": f"{config.SESSION_COOKIE_NAME}={token}"})


def ping(ws):
    ws.send_json({"type": "system.ping", "payload": {}})
    assert ws.receive_json()["type"] == "system.pong"


def wait_until(condition, timeout=3.0):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if condition():
            return True
        time.sleep(0.02)
    return False


def first_friend(client):
    return client.get("/api/friends").json()[0]


def test_a_friend_is_told_when_someone_goes_online(client, logged_client, bob):
    make_friends(logged_client, bob)
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        with open_socket(client, bob):
            message = alice_ws.receive_json()
    assert message["type"] == "presence.update"
    assert message["payload"] == {"user_id": user_id(bob), "online": True}


def test_a_friend_is_told_when_someone_goes_offline(client, logged_client, bob):
    make_friends(logged_client, bob)
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        with open_socket(client, bob) as bob_ws:
            assert alice_ws.receive_json()["payload"]["online"] is True
            bob_ws.close()  # close explicitly while still inside the context
            message = alice_ws.receive_json()
    assert message["type"] == "presence.update"
    assert message["payload"]["user_id"] == user_id(bob)
    assert message["payload"]["online"] is False
    assert message["payload"]["last_seen_at"]


def test_strangers_are_not_told(client, logged_client, bob):
    # alice and bob are NOT friends
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        with open_socket(client, bob) as bob_ws:
            ping(bob_ws)
        time.sleep(0.3)  # leave time for a wrong message to arrive
        ping(alice_ws)  # the next message must be alice's own pong


def test_a_second_tab_does_not_announce_anything(client, logged_client, bob):
    make_friends(logged_client, bob)
    with open_socket(client, logged_client) as alice_ws:
        ping(alice_ws)
        with open_socket(client, bob):
            assert alice_ws.receive_json()["payload"]["online"] is True
            with open_socket(client, bob):  # replaces the first socket: bob never went offline
                time.sleep(0.3)
                ping(alice_ws)  # no "offline" and no second "online" in between


def test_the_friends_list_shows_online_status_and_last_seen(client, logged_client, bob):
    make_friends(logged_client, bob)
    assert first_friend(logged_client)["online"] is False

    with open_socket(client, bob) as bob_ws:
        ping(bob_ws)
        assert first_friend(logged_client)["online"] is True

    assert wait_until(lambda: first_friend(logged_client)["last_seen_at"] is not None)
    assert first_friend(logged_client)["online"] is False


def test_online_friends_come_first(client, logged_client, bob, carol):
    make_friends(logged_client, bob)
    make_friends(logged_client, carol)
    with open_socket(client, carol) as carol_ws:
        ping(carol_ws)
        names = [f["display_name"] for f in logged_client.get("/api/friends").json()]
    assert names == ["carol", "bob"]
