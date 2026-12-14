import time

from app.core import config


def open_socket(ws_client, auth_client):
    """
    A WebSocket authenticated as `auth_client`'s user, opened through `ws_client`.
    All the sockets of one test must go through the SAME ws_client (the `client`
    fixture): they then share one event loop and can exchange messages through
    the connection manager. (Same helper as in test_presence.py.)
    """
    token = auth_client.cookies.get(config.SESSION_COOKIE_NAME)
    return ws_client.websocket_connect(
        "/ws", headers={"cookie": f"{config.SESSION_COOKIE_NAME}={token}"}
    )


def ping(ws):
    """Send system.ping and wait for the pong: proves the socket is registered."""
    ws.send_json({"type": "system.ping", "payload": {}})
    assert ws.receive_json()["type"] == "system.pong"


def send_chat(ws, channel, content, request_id="c1"):
    ws.send_json(
        {
            "type": "chat.send",
            "payload": {"channel": channel, "content": content},
            "id": request_id,
        }
    )


def wait_until(condition, timeout=3.0):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if condition():
            return True
        time.sleep(0.02)
    return False


def send_typing(ws, channel):
    ws.send_json({"type": "chat.typing", "payload": {"channel": channel}})


def send_invite(ws, channel, request_id="i1"):
    ws.send_json({"type": "chat.invite", "payload": {"channel": channel}, "id": request_id})
