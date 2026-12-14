"""
Advanced chat (module #13, docs/protocol.md section 13):

  chat.typing   "I am typing" in a private conversation or a room: relayed, never stored
  chat.invite   invite someone, in a private conversation, to play in my room

Blocks (services/blocks.py) apply to both. Messages are still sent with
`chat.send`: see ws/handlers/chat.py.
"""

import time
import uuid

from fastapi.concurrency import run_in_threadpool
from pydantic import Field

from app.core.db import SessionLocal
from app.core.errors import AppError
from app.game.rooms import rooms
from app.models.chat import ChannelKind, MessageKind
from app.schemas.chat import ChatUser
from app.services import blocks as blocks_service
from app.services import chat as chat_service
from app.ws.connection import WsUser
from app.ws.handlers.chat import _allowed, _deliver, _save
from app.ws.manager import manager
from app.ws.protocol import WsError
from app.ws.router import StrictPayload, WsContext, ws_router

# The text stored (and shown in the list of conversations) for an invitation.
INVITE_TEXT = "Invitation à jouer"

# A user's typing signals are relayed at most once per second. The client already
# throttles (one every 2 s): this protects the server from a modified client.
TYPING_INTERVAL_SECONDS = 1.0
_last_typing: dict[uuid.UUID, float] = {}


@manager.on_disconnect
async def forget_typing(user: WsUser) -> None:
    _last_typing.pop(user.id, None)


class Typing(StrictPayload):
    channel: str = Field(max_length=80)


def _blocked_either_way(sender_id: uuid.UUID, other_id: uuid.UUID) -> bool:
    with SessionLocal() as db:
        return blocks_service.is_blocking(db, other_id, sender_id) or blocks_service.is_blocking(
            db, sender_id, other_id
        )


def _blockers_of(sender_id: uuid.UUID) -> set[uuid.UUID]:
    with SessionLocal() as db:
        return blocks_service.blocker_ids(db, sender_id)


@ws_router.on("chat.typing", Typing)
async def typing(ctx: WsContext, data: Typing) -> None:
    """
    A typing signal is a hint, not a request: when something is wrong (unknown
    channel, not in the room, blocked, too frequent) it is simply dropped, with
    no error, so the sender's screen never shows anything for it.
    """
    try:
        ref = chat_service.parse_channel(data.channel)
    except chat_service.InvalidChannel:
        return
    if ref.kind is ChannelKind.GLOBAL:
        return  # nobody wants "12 people are typing" in the global chat
    if ref.kind is ChannelKind.ROOM and ctx.user_id not in manager.members(ref.group):
        return

    now = time.monotonic()
    if now - _last_typing.get(ctx.user_id, float("-inf")) < TYPING_INTERVAL_SECONDS:
        return
    _last_typing[ctx.user_id] = now

    me = ctx.user.public()
    if ref.kind is ChannelKind.DM:
        if await run_in_threadpool(_blocked_either_way, ctx.user_id, ref.other_id):
            return
        manager.send(ref.other_id, "chat.typing", {"channel": f"dm:{ctx.user_id}", "user": me})
    else:
        blockers = await run_in_threadpool(_blockers_of, ctx.user_id)
        manager.broadcast(
            ref.group, "chat.typing", {"channel": ref.label(), "user": me}, exclude=[ctx.user_id, *blockers]
        )


class Invite(StrictPayload):
    channel: str = Field(max_length=80)


def _check_can_dm(sender_id: uuid.UUID, other_id: uuid.UUID) -> None:
    with SessionLocal() as db:
        chat_service.ensure_can_dm(db, sender_id, other_id)


@ws_router.on("chat.invite", Invite)
async def invite(ctx: WsContext, data: Invite) -> None:
    """
    Invite the other person of a private conversation to my room. If I am in no
    room yet, a private one is created for me. The invitation is a stored message
    (`kind: "game_invite"`) that carries the room code, so it stays in the
    conversation. The answer is that message, like for `chat.send`.
    """
    try:
        ref = chat_service.parse_channel(data.channel)
    except chat_service.InvalidChannel:
        raise WsError("invalid_channel", "Unknown channel")
    if ref.kind is not ChannelKind.DM:
        raise WsError("invalid_channel", "An invitation is sent in a private conversation")
    if not _allowed(ctx.user_id):
        raise WsError("rate_limited", "You are sending messages too fast")

    # Check BEFORE creating a room: a refused invitation must not leave one behind.
    try:
        await run_in_threadpool(_check_can_dm, ctx.user_id, ref.other_id)
    except AppError as error:
        raise WsError(error.code, error.message)

    room = rooms.room_of(ctx.user_id) or rooms.create(ctx.user, {}, "private")

    sender = ChatUser(**ctx.user.public())
    try:
        payload, _ = await run_in_threadpool(
            _save, sender, ref, INVITE_TEXT, MessageKind.GAME_INVITE, room.id
        )
    except AppError as error:
        raise WsError(error.code, error.message)

    _deliver(ctx, ref, payload, set())
