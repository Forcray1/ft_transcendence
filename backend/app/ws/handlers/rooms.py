"""
Rooms and the public room list (docs/protocol.md, section 3): domains
`room` and `lobby`. The rules are in app/game/rooms.py.
"""

from typing import Literal

from fastapi.concurrency import run_in_threadpool
from pydantic import ConfigDict, Field

from app.game.resources import get_syllable_pool
from app.game.rooms import PLAYER, rooms
from app.ws.connection import WsUser
from app.ws.manager import manager
from app.ws.router import StrictPayload, WsContext, ws_router

Visibility = Literal["public", "private"]


class Empty(StrictPayload):
    pass


class Settings(StrictPayload):
    """Every field is optional: only the given ones change."""

    lives: int | None = None
    min_turn_seconds: float | None = None
    max_turn_seconds: float | None = None
    difficulty: str | None = Field(default=None, max_length=16)

    def changes(self) -> dict:
        return self.model_dump(exclude_none=True, include={"lives", "min_turn_seconds", "max_turn_seconds", "difficulty"})


class CreateRoom(StrictPayload):
    settings: Settings | None = None
    visibility: Visibility = "public"


class JoinRoom(StrictPayload):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    room_id: str = Field(max_length=16)
    role: Literal["player", "spectator"] = Field(default=PLAYER, alias="as")


class UpdateSettings(Settings):
    visibility: Visibility | None = None


@ws_router.on("room.create", CreateRoom)
async def create(ctx: WsContext, data: CreateRoom) -> None:
    changes = data.settings.changes() if data.settings else {}
    room = rooms.create(ctx.user, changes, data.visibility)
    ctx.reply("room.state", room.state())


@ws_router.on("room.join", JoinRoom)
async def join(ctx: WsContext, data: JoinRoom) -> None:
    room = rooms.join(ctx.user, data.room_id, data.role)
    ctx.reply("room.state", room.state())


@ws_router.on("room.leave", Empty)
async def leave(ctx: WsContext, _: Empty) -> None:
    rooms.leave(ctx.user_id)


@ws_router.on("room.settings", UpdateSettings)
async def update_settings(ctx: WsContext, data: UpdateSettings) -> None:
    rooms.update_settings(ctx.user_id, data.changes(), data.visibility)


@ws_router.on("room.start", Empty)
async def start(ctx: WsContext, _: Empty) -> None:
    room = rooms.room_of(ctx.user_id)
    if room is not None:
        # Loaded once at startup (resources.preload); this only waits if the
        # server is still loading, without blocking the other sockets.
        await run_in_threadpool(get_syllable_pool, room.settings.difficulty)
    rooms.start(ctx.user_id)


@ws_router.on("lobby.subscribe", Empty)
async def subscribe(ctx: WsContext, _: Empty) -> None:
    ctx.reply("lobby.rooms", rooms.subscribe_lobby(ctx.user_id))


@ws_router.on("lobby.unsubscribe", Empty)
async def unsubscribe(ctx: WsContext, _: Empty) -> None:
    rooms.unsubscribe_lobby(ctx.user_id)


@manager.on_connect
async def on_connect(user: WsUser) -> None:
    rooms.reconnected(user)


@manager.on_disconnect
async def on_disconnect(user: WsUser) -> None:
    rooms.disconnected(user.id)
