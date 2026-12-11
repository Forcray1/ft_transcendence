"""
The WebSocket layer (module #1): authentication, message format, limits,
one socket per user, groups and broadcast, presence hooks.
"""

import asyncio
import json
import uuid

import pytest
from starlette.websockets import WebSocketDisconnect

from app.core import config
from app.ws import StrictPayload, WsContext, WsError, manager, ws_router
from app.ws import protocol
from app.ws.connection import Connection, WsUser

# ---------- helpers ----------


def session_cookie(client, name: str) -> str:
    """Register and log in `name`, return their session cookie value."""
    user = {"email": f"{name}@example.com", "display_name": name, "password": "correct horse battery"}
    client.post("/api/auth/register", json=user)
    client.post("/api/auth/login", json={"email": user["email"], "password": user["password"]})
    token = client.cookies.get(config.SESSION_COOKIE_NAME)
    client.cookies.clear()
    assert token
    return token


def connect(client, token: str | None, **headers):
    if token is not None:
        headers["cookie"] = f"{config.SESSION_COOKIE_NAME}={token}"
    return client.websocket_connect("/ws", headers=headers)


def send(ws, type_: str, payload=None, id_=None):
    message = {"type": type_, "payload": {} if payload is None else payload}
    if id_ is not None:
        message["id"] = id_
    ws.send_text(json.dumps(message))


def close_code(ws) -> int:
    with pytest.raises(WebSocketDisconnect) as exc:
        while True:
            ws.receive_json()
    return exc.value.code


# Handlers used only by these tests (a group and a broadcast).
class Group(StrictPayload):
    name: str


@ws_router.on("test.join", Group)
async def _join(ctx: WsContext, data: Group) -> None:
    manager.join(data.name, ctx.user_id)
    ctx.reply("test.joined", {"group": data.name})


@ws_router.on("test.shout", Group)
async def _shout(ctx: WsContext, data: Group) -> None:
    manager.broadcast(data.name, "test.shouted", {"from": ctx.user_id}, exclude=[ctx.user_id])
    ctx.reply("test.shout_sent")


@ws_router.on("test.fail")
async def _fail(ctx: WsContext, payload: dict) -> None:
    if payload.get("expected"):
        raise WsError("not_in_room", "Join a room first")
    raise ZeroDivisionError("secret internals")


# ---------- connection and authentication ----------


def test_ping_pong_with_request_id(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        send(ws, "system.ping", id_="c-1")
        message = ws.receive_json()
    assert message["type"] == "system.pong"
    assert message["id"] == "c-1"
    assert message["payload"]["user"]["display_name"] == "alice"
    assert message["payload"]["user"]["avatar_url"] == config.DEFAULT_AVATAR_URL


def test_no_cookie_closes_4401(client):
    with connect(client, None) as ws:
        assert close_code(ws) == protocol.CLOSE_NOT_AUTHENTICATED


def test_invalid_cookie_closes_4401(client):
    with connect(client, "not-a-valid-token") as ws:
        assert close_code(ws) == protocol.CLOSE_NOT_AUTHENTICATED


def test_foreign_origin_closes_4403(client):
    token = session_cookie(client, "alice")
    with connect(client, token, origin="https://evil.example") as ws:
        assert close_code(ws) == protocol.CLOSE_FORBIDDEN_ORIGIN


def test_same_origin_is_accepted(client):
    token = session_cookie(client, "alice")
    with connect(client, token, origin="https://testserver:8443") as ws:
        send(ws, "system.ping")
        assert ws.receive_json()["type"] == "system.pong"


def test_allowed_origins_ignore_the_forwarded_host(client, monkeypatch):
    # Behind a proxy that forwards another Host, the listed origin still works.
    monkeypatch.setattr(config, "ALLOWED_ORIGINS", ["https://transcendance.example"])
    token = session_cookie(client, "alice")
    with connect(client, token, origin="HTTPS://Transcendance.example/") as ws:
        send(ws, "system.ping")
        assert ws.receive_json()["type"] == "system.pong"


def test_allowed_origins_replace_the_same_host_rule(client, monkeypatch):
    # With a list, an Origin matching only the Host is refused.
    monkeypatch.setattr(config, "ALLOWED_ORIGINS", ["https://transcendance.example"])
    token = session_cookie(client, "alice")
    with connect(client, token, origin="https://testserver") as ws:
        assert close_code(ws) == protocol.CLOSE_FORBIDDEN_ORIGIN


def test_logout_closes_the_socket_with_4401(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        send(ws, "system.ping")
        ws.receive_json()
        response = client.post(
            "/api/auth/logout", headers={"cookie": f"{config.SESSION_COOKIE_NAME}={token}"}
        )
        assert response.status_code == 204
        assert close_code(ws) == protocol.CLOSE_NOT_AUTHENTICATED


def test_logout_of_someone_else_keeps_my_socket(client):
    alice, bob = session_cookie(client, "alice"), session_cookie(client, "bob")
    with connect(client, alice) as ws:
        client.post("/api/auth/logout", headers={"cookie": f"{config.SESSION_COOKIE_NAME}={bob}"})
        send(ws, "system.ping")
        assert ws.receive_json()["type"] == "system.pong"


def test_logout_without_cookie_or_socket(client):
    assert client.post("/api/auth/logout").status_code == 204
    token = session_cookie(client, "alice")
    response = client.post(
        "/api/auth/logout", headers={"cookie": f"{config.SESSION_COOKIE_NAME}={token}"}
    )
    assert response.status_code == 204


def test_second_tab_replaces_the_first_with_4409(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as first:
        send(first, "system.ping")
        first.receive_json()
        with connect(client, token) as second:
            assert close_code(first) == protocol.CLOSE_REPLACED
            send(second, "system.ping")
            assert second.receive_json()["type"] == "system.pong"
            assert len(manager.online_users()) == 1


# ---------- message format and errors ----------


@pytest.mark.parametrize(
    "raw, code",
    [
        ("not json", "bad_message"),
        ("[1, 2]", "bad_message"),
        ('{"payload": {}}', "bad_message"),
        ('{"type": "system.ping"}', "bad_message"),
        ('{"type": "Not A Type", "payload": {}}', "bad_message"),
        ('{"type": "system.ping", "payload": {}, "id": 5}', "bad_message"),
        ('{"type": "nothing.here", "payload": {}}', "unknown_type"),
        ('{"type": "system.ping", "payload": {"extra": 1}}', "bad_message"),
    ],
)
def test_invalid_messages_get_an_error_and_the_socket_stays_open(client, raw, code):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        ws.send_text(raw)
        error = ws.receive_json()
        assert error["type"] == "error"
        assert error["payload"]["code"] == code
        send(ws, "system.ping")
        assert ws.receive_json()["type"] == "system.pong"


def test_error_keeps_the_request_id(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        send(ws, "nothing.here", id_="c-7")
        error = ws.receive_json()
    assert error == {
        "type": "error",
        "payload": {"code": "unknown_type", "message": "Unknown message type 'nothing.here'"},
        "id": "c-7",
    }


def test_message_too_large(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        send(ws, "system.ping", {"padding": "x" * protocol.MAX_MESSAGE_BYTES})
        assert ws.receive_json()["payload"]["code"] == "message_too_large"


def test_binary_frames_are_refused(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        ws.send_bytes(b"\x00\x01")
        assert ws.receive_json()["payload"]["code"] == "bad_message"


def test_rate_limit(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        for _ in range(protocol.RATE_LIMIT_MESSAGES + 10):
            send(ws, "system.ping")
        answers = [ws.receive_json() for _ in range(protocol.RATE_LIMIT_MESSAGES + 10)]
    codes = [a["payload"].get("code") for a in answers if a["type"] == "error"]
    assert "rate_limited" in codes
    assert sum(a["type"] == "system.pong" for a in answers) <= protocol.RATE_LIMIT_MESSAGES + 1


def test_handler_errors(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        send(ws, "test.fail", {"expected": True}, id_="c-1")
        assert ws.receive_json() == {
            "type": "error",
            "payload": {"code": "not_in_room", "message": "Join a room first"},
            "id": "c-1",
        }
        send(ws, "test.fail", {}, id_="c-2")
        bug = ws.receive_json()
        assert bug["payload"]["code"] == "internal_error"
        assert "secret" not in json.dumps(bug)
        send(ws, "system.ping")
        assert ws.receive_json()["type"] == "system.pong"


def test_invalid_payload_lists_the_fields(client):
    token = session_cookie(client, "alice")
    with connect(client, token) as ws:
        send(ws, "test.join", {"name": 42})
        error = ws.receive_json()
    assert error["payload"]["code"] == "bad_message"
    assert error["payload"]["details"][0]["loc"] == ["name"]


# ---------- groups and broadcast ----------


def test_broadcast_reaches_the_other_members_of_the_group(client):
    alice, bob, carol = (session_cookie(client, n) for n in ("alice", "bob", "carol"))
    with connect(client, alice) as a, connect(client, bob) as b, connect(client, carol) as c:
        for ws in (a, b):
            send(ws, "test.join", {"name": "room:K3F9X2"})
            assert ws.receive_json()["type"] == "test.joined"
        send(a, "system.ping")
        alice_id = a.receive_json()["payload"]["user"]["id"]
        send(a, "test.shout", {"name": "room:K3F9X2"})
        assert a.receive_json()["type"] == "test.shout_sent"
        assert b.receive_json() == {"type": "test.shouted", "payload": {"from": alice_id}}
        # carol is not in the group: her next message is her own pong.
        send(c, "system.ping")
        assert c.receive_json()["type"] == "system.pong"


def test_group_membership_survives_a_reconnection(client):
    alice, bob = session_cookie(client, "alice"), session_cookie(client, "bob")
    with connect(client, bob) as b:
        send(b, "test.join", {"name": "room:R"})
        b.receive_json()
    with connect(client, bob) as b, connect(client, alice) as a:
        send(a, "test.shout", {"name": "room:R"})
        a.receive_json()
        assert b.receive_json()["type"] == "test.shouted"


# ---------- presence hooks ----------


def test_presence_hooks(client):
    events = []

    async def online(user):
        events.append(("online", user.display_name))

    async def offline(user):
        events.append(("offline", user.display_name))

    manager.on_connect(online)
    manager.on_disconnect(offline)
    try:
        token = session_cookie(client, "alice")
        with connect(client, token) as first:
            send(first, "system.ping")
            alice_id = uuid.UUID(first.receive_json()["payload"]["user"]["id"])
            with connect(client, token) as second:  # replaces the first tab
                close_code(first)
                send(second, "system.ping")
                second.receive_json()
                assert manager.is_online(alice_id)
        # Wait for the server side of the socket to finish.
        for _ in range(100):
            if not manager.is_online(alice_id):
                break
            asyncio.run(asyncio.sleep(0.01))
        assert not manager.is_online(alice_id)
        assert events == [("online", "alice"), ("offline", "alice")]
    finally:
        manager._on_connect.remove(online)
        manager._on_disconnect.remove(offline)


# ---------- connection internals ----------


class FakeSocket:
    def __init__(self, block=False):
        self.sent = []
        self.closed_with = None
        self.block = block

    async def send_text(self, text):
        if self.block:
            await asyncio.Event().wait()  # a client that never reads
        self.sent.append(json.loads(text))

    async def close(self, code=1000, reason=""):
        self.closed_with = code


USER_A = WsUser(id=uuid.uuid4(), display_name="alice", avatar_url="/a.png")


def test_slow_client_is_disconnected():
    async def scenario():
        sock = FakeSocket(block=True)
        conn = Connection(sock, USER_A)
        conn.start()
        results = [conn.send("x.y", {"n": i}) for i in range(protocol.OUTBOX_SIZE + 5)]
        close_task = conn._close_task
        await asyncio.sleep(0.05)
        await asyncio.sleep(1.1)  # close() waits up to 1 s for the queue
        return results, sock.closed_with, conn.closed, close_task

    results, code, closed, close_task = asyncio.run(scenario())
    assert results.count(False) >= 1
    # The close task is referenced (not garbage collected) and was started once.
    assert close_task is not None and close_task.done()
    assert closed
    assert code == protocol.CLOSE_TRY_AGAIN_LATER


def test_close_all_flushes_and_closes_with_1001():
    async def scenario():
        sock = FakeSocket()
        conn = Connection(sock, USER_A)
        local = type(manager)()
        await local.connect(conn)
        local.send(USER_A.id, "room.closed", {"reason": "server"})
        await local.close_all()
        return sock, local

    sock, local = asyncio.run(scenario())
    assert sock.sent == [{"type": "room.closed", "payload": {"reason": "server"}}]
    assert sock.closed_with == protocol.CLOSE_GOING_AWAY
    assert local.online_users() == set()


def test_groups_bookkeeping():
    local = type(manager)()
    local.join("room:A", 1)
    local.join("room:A", 2)
    local.join("lobby", 1)
    assert local.members("room:A") == {1, 2}
    assert local.groups_of(1) == {"room:A", "lobby"}
    local.leave_all(1)
    assert local.groups_of(1) == set()
    local.leave("room:A", 2)
    assert local.members("room:A") == set()
    assert local.broadcast("room:A", "x.y") == 0
