"""
The WebSocket entry point: wss://<host>/ws (docs/protocol.md, section 1).

1. The Origin of a browser must be an ALLOWED_ORIGINS entry (or, when that
   list is empty, have the host of the request), or a CORS_ORIGINS entry in
   development, so another site cannot open a socket with the user's
   cookie. Otherwise: close 4403.
2. The session cookie must belong to a user. Otherwise: close 4401.
3. Then every text frame is one message, handled by ws_router, with the
   size and rate limits of section 6.
"""

import logging
import time
from urllib.parse import urlsplit

from fastapi import APIRouter, WebSocket
from fastapi.concurrency import run_in_threadpool
from starlette.websockets import WebSocketDisconnect

import app.ws.handlers  # noqa: F401  (registers every message handler)
from app.api.deps import user_from_token
from app.core import config
from app.core.db import SessionLocal
from app.services.avatars import avatar_url
from app.ws import protocol
from app.ws.connection import Connection, WsUser
from app.ws.manager import manager
from app.ws.router import ws_router

logger = logging.getLogger("app.ws")

router = APIRouter()


class RateLimiter:
    """Token bucket: `rate` messages per second, bursts up to `rate`."""

    def __init__(self, rate: int):
        self.rate = rate
        self.tokens = float(rate)
        self.updated = time.monotonic()

    def allow(self) -> bool:
        now = time.monotonic()
        self.tokens = min(self.rate, self.tokens + (now - self.updated) * self.rate)
        self.updated = now
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True


def _hostname(value: str | None) -> str | None:
    if not value:
        return None
    if "://" not in value:
        value = "//" + value
    return urlsplit(value).hostname


def origin_allowed(websocket: WebSocket) -> bool:
    """
    Browsers always send Origin with a WebSocket handshake; other clients
    (tests, scripts) may not, and still need the session cookie.

    With ALLOWED_ORIGINS set, only its entries (and CORS_ORIGINS) are
    accepted, whatever Host the proxy forwards. Without it, the Origin must
    have the host of the request; the port is ignored there, because nginx
    forwards the Host without it.
    """
    origin = websocket.headers.get("origin")
    if origin is None:
        return True
    normalized = config.normalize_origin(origin)
    if normalized in config.ALLOWED_ORIGINS:
        return True
    if normalized in (config.normalize_origin(o) for o in config.CORS_ORIGINS):
        return True
    if config.ALLOWED_ORIGINS:
        return False
    return _hostname(origin) is not None and _hostname(origin) == _hostname(
        websocket.headers.get("host")
    )


def _load_user(token: str | None) -> WsUser | None:
    with SessionLocal() as db:
        user = user_from_token(db, token)
        if user is None:
            return None
        return WsUser(id=user.id, display_name=user.display_name, avatar_url=avatar_url(user.avatar_path))


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    if not origin_allowed(websocket):
        logger.warning("WebSocket refused: origin %s", websocket.headers.get("origin"))
        await websocket.accept()
        await websocket.close(protocol.CLOSE_FORBIDDEN_ORIGIN, "Origin not allowed")
        return

    user = await run_in_threadpool(_load_user, websocket.cookies.get(config.SESSION_COOKIE_NAME))
    # Accept first: a close code (4401) can only be sent on an open socket.
    await websocket.accept()
    if user is None:
        await websocket.close(protocol.CLOSE_NOT_AUTHENTICATED, "Not authenticated")
        return

    connection = Connection(websocket, user)
    await manager.connect(connection)
    limiter = RateLimiter(protocol.RATE_LIMIT_MESSAGES)
    try:
        while True:
            message = await websocket.receive()
            if message["type"] == "websocket.disconnect":
                break
            text = message.get("text")
            if text is None:
                connection.send_error("bad_message", "Send JSON text frames, not binary ones")
                continue
            if not limiter.allow():
                connection.send_error("rate_limited", "Too many messages, slow down")
                continue
            await ws_router.dispatch(connection, text)
    except (WebSocketDisconnect, RuntimeError):
        # RuntimeError: receive() after the server closed the socket (4409, shutdown).
        pass
    finally:
        await manager.disconnect(connection)
