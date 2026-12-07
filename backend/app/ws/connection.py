"""
One open WebSocket of one user.

Sending never waits for the network: messages go into a bounded queue that a
writer task empties. A slow or stuck client therefore cannot slow down a
broadcast to the others; if its queue is full, it is disconnected.
"""

import asyncio
import contextlib
import uuid
import logging
from dataclasses import dataclass
from typing import Any

from starlette.websockets import WebSocket

from app.ws import protocol

logger = logging.getLogger("app.ws")


@dataclass(frozen=True)
class WsUser:
    """
    Who is connected, read once when the socket opens (no database access is
    needed to know it later). A profile change shows up at the next connection.
    """

    id: uuid.UUID
    display_name: str
    avatar_url: str

    def public(self) -> dict[str, Any]:
        return {"id": str(self.id), "display_name": self.display_name, "avatar_url": self.avatar_url}


class Connection:
    def __init__(self, websocket: WebSocket, user: WsUser):
        self.websocket = websocket
        self.user = user
        self._outbox: asyncio.Queue[str] = asyncio.Queue(maxsize=protocol.OUTBOX_SIZE)
        self._writer: asyncio.Task | None = None
        self._sending = False
        # Strong reference: the event loop only keeps a weak one, and a task
        # nobody references can be garbage collected before it finishes.
        self._close_task: asyncio.Task | None = None
        self.closed = False

    @property
    def user_id(self) -> uuid.UUID:
        return self.user.id

    def start(self) -> None:
        self._writer = asyncio.create_task(self._write_loop(), name=f"ws-writer-{self.user_id}")

    def send(self, type_: str, payload: dict[str, Any] | None = None, id_: str | None = None) -> bool:
        """
        Queue a message for this socket. Returns False if it was not queued
        (socket closed, or client too slow: it is then disconnected).
        """
        if self.closed:
            return False
        try:
            self._outbox.put_nowait(protocol.encode(type_, payload, id_))
        except asyncio.QueueFull:
            if self._close_task is None:
                logger.warning("user %s reads too slowly, disconnecting", self.user_id)
                self._close_task = asyncio.create_task(
                    self.close(protocol.CLOSE_TRY_AGAIN_LATER, "Too slow"),
                    name=f"ws-close-{self.user_id}",
                )
            return False
        return True

    def send_error(self, code: str, message: str, id_: str | None = None, details: Any = None) -> bool:
        return self.send("error", protocol.error_payload(code, message, details), id_)

    async def _write_loop(self) -> None:
        try:
            while True:
                text = await self._outbox.get()
                self._sending = True
                await self.websocket.send_text(text)
                self._sending = False
        except asyncio.CancelledError:
            raise
        except Exception:
            # The socket is gone; the receive loop sees it and cleans up.
            self.closed = True

    async def close(self, code: int = protocol.CLOSE_NORMAL, reason: str = "") -> None:
        """
        Close from the server side. Messages still queued are sent first.
        """
        if self.closed:
            return
        self.closed = True
        if self._writer is not None:
            # Let the writer flush what is queued (an error, a last state), 1 s max.
            loop = asyncio.get_running_loop()
            deadline = loop.time() + 1
            while (
                (not self._outbox.empty() or self._sending)
                and not self._writer.done()
                and loop.time() < deadline
            ):
                await asyncio.sleep(0.01)
            self._writer.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await self._writer
        with contextlib.suppress(Exception):
            await self.websocket.close(code, reason)

    async def stop_writer(self) -> None:
        """Called when the client has left: nothing more can be sent."""
        self.closed = True
        if self._writer is not None:
            self._writer.cancel()
            with contextlib.suppress(asyncio.CancelledError, Exception):
                await self._writer
