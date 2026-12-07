"""
Who is connected, and to whom to send what.

One `manager` for the whole server (module-level singleton below):

    from app.ws import manager

    manager.send(user_id, "room.state", {...})          # one user
    manager.join("room:K3F9X2", user_id)                 # groups (rooms, lobby, chat...)
    manager.broadcast("room:K3F9X2", "game.turn", {...})  # every member of a group
    manager.is_online(user_id)                           # presence (module #11)

Groups hold user ids, not sockets: a member who reconnects (refresh, other
tab, other machine) receives the group's messages again at once, which is
what the 30 s reconnection grace period needs (module #6). Removing members
(a player who leaves a room, the lobby on disconnect) is up to the feature
that owns the group, through the connect and disconnect hooks.

Everything runs in the single event loop of the server, so these methods
need no lock. Sending is non-blocking (see Connection.send).
"""

import logging
import uuid
from collections.abc import Awaitable, Callable, Iterable
from typing import Any

from app.ws import protocol
from app.ws.connection import Connection, WsUser

logger = logging.getLogger("app.ws")

Hook = Callable[[WsUser], Awaitable[None]]


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: dict[uuid.UUID, Connection] = {}
        self._groups: dict[str, set[uuid.UUID]] = {}
        self._on_connect: list[Hook] = []
        self._on_disconnect: list[Hook] = []

    # ---------- hooks for the features (presence, reconnection, lobby) ----------

    def on_connect(self, hook: Hook) -> Hook:
        """
        Decorator: `hook(user)` runs when a user goes online (not when a
        second tab replaces the first one: the user never went offline).
        """
        self._on_connect.append(hook)
        return hook

    def on_disconnect(self, hook: Hook) -> Hook:
        """Decorator: `hook(user)` runs when a user's last socket closes."""
        self._on_disconnect.append(hook)
        return hook

    async def _run_hooks(self, hooks: list[Hook], user: WsUser) -> None:
        for hook in hooks:
            try:
                await hook(user)
            except Exception:
                logger.exception("WebSocket hook %s failed for user %s", hook.__name__, user.id)

    # ---------- connections ----------

    async def connect(self, connection: Connection) -> None:
        """
        Register an accepted socket. A user has one socket at a time: an older
        one (other tab) is closed with 4409 and replaced.
        """
        previous = self._connections.get(connection.user_id)
        self._connections[connection.user_id] = connection
        connection.start()
        if previous is not None:
            logger.info("user %s: new socket replaces the previous one", connection.user_id)
            await previous.close(protocol.CLOSE_REPLACED, "Opened in another tab")
        else:
            logger.info("user %s connected", connection.user_id)
            await self._run_hooks(self._on_connect, connection.user)

    async def disconnect(self, connection: Connection) -> None:
        """Called by the endpoint when a socket is gone, whatever the reason."""
        await connection.stop_writer()
        if self._connections.get(connection.user_id) is not connection:
            return  # already replaced by a newer socket: the user is still online
        del self._connections[connection.user_id]
        logger.info("user %s disconnected", connection.user_id)
        await self._run_hooks(self._on_disconnect, connection.user)

    async def disconnect_user(self, user_id: uuid.UUID, code: int, reason: str = "") -> bool:
        """
        Close a user's socket from the server side (logout: 4401). The endpoint
        then runs the usual cleanup and the disconnect hooks. False if offline.
        """
        connection = self._connections.get(user_id)
        if connection is None:
            return False
        logger.info("user %s: socket closed by the server (%s)", user_id, code)
        await connection.close(code, reason)
        return True

    async def close_all(self, code: int = protocol.CLOSE_GOING_AWAY) -> None:
        """Server shutdown: clients reconnect on their own (code 1001)."""
        for connection in list(self._connections.values()):
            await connection.close(code, "Server restarting")
        self._connections.clear()

    def is_online(self, user_id: uuid.UUID) -> bool:
        return user_id in self._connections

    def online_users(self) -> set[uuid.UUID]:
        return set(self._connections)

    def user(self, user_id: uuid.UUID) -> WsUser | None:
        """Display information of a connected user."""
        connection = self._connections.get(user_id)
        return connection.user if connection else None

    # ---------- sending ----------

    def send(
        self, user_id: uuid.UUID, type_: str, payload: dict[str, Any] | None = None, id_: str | None = None
    ) -> bool:
        """Send to one user. False if they are not connected."""
        connection = self._connections.get(user_id)
        return connection.send(type_, payload, id_) if connection else False

    def send_many(
        self,
        user_ids: Iterable[uuid.UUID],
        type_: str,
        payload: dict[str, Any] | None = None,
        exclude: Iterable[uuid.UUID] = (),
    ) -> int:
        """Send to several users. Returns how many were reached."""
        skip = set(exclude)
        return sum(self.send(uid, type_, payload) for uid in set(user_ids) if uid not in skip)

    def broadcast(
        self,
        group: str,
        type_: str,
        payload: dict[str, Any] | None = None,
        exclude: Iterable[uuid.UUID] = (),
    ) -> int:
        """Send to every connected member of a group. Returns how many were reached."""
        return self.send_many(self._groups.get(group, ()), type_, payload, exclude)

    def broadcast_all(self, type_: str, payload: dict[str, Any] | None = None) -> int:
        """Send to every connected user."""
        return self.send_many(self._connections, type_, payload)

    # ---------- groups ----------

    def join(self, group: str, user_id: uuid.UUID) -> None:
        self._groups.setdefault(group, set()).add(user_id)

    def leave(self, group: str, user_id: uuid.UUID) -> None:
        members = self._groups.get(group)
        if members is None:
            return
        members.discard(user_id)
        if not members:
            del self._groups[group]

    def leave_all(self, user_id: uuid.UUID) -> None:
        for group in [g for g, members in self._groups.items() if user_id in members]:
            self.leave(group, user_id)

    def members(self, group: str) -> set[uuid.UUID]:
        return set(self._groups.get(group, ()))

    def groups_of(self, user_id: uuid.UUID) -> set[str]:
        return {g for g, members in self._groups.items() if user_id in members}

    def reset(self) -> None:
        """Tests only: forget every connection, group and hook state."""
        self._connections.clear()
        self._groups.clear()


manager = ConnectionManager()
