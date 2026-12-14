"""
Chat (module #12, docs/protocol.md section 12): `chat.send` stores a message,
then delivers it as `chat.message` to everybody who must receive it.

  global      every connected user
  room:CODE   the members of the room's WebSocket group (players AND spectators)
  dm:<id>     the sender and the other user, each seeing the OTHER as the channel
"""

import time
import uuid
from collections import deque

from fastapi.concurrency import run_in_threadpool
from pydantic import Field, field_validator

from app.core.db import SessionLocal
from app.core.errors import AppError
from app.models.chat import ChannelKind, MessageKind
from app.schemas.chat import ChatUser, MessageOut
from app.services import blocks as blocks_service
from app.services import chat as chat_service
from app.ws.connection import WsUser
from app.ws.manager import manager
from app.ws.protocol import WsError
from app.ws.router import StrictPayload, WsContext, ws_router

# At most 5 messages every 5 seconds per user.
CHAT_BURST = 5
CHAT_WINDOW_SECONDS = 5.0

_recent: dict[uuid.UUID, deque[float]] = {}


def _allowed(user_id: uuid.UUID) -> bool:
    now = time.monotonic()
    window = _recent.setdefault(user_id, deque())
    while window and now - window[0] > CHAT_WINDOW_SECONDS:
        window.popleft()
    if len(window) >= CHAT_BURST:
        return False
    window.append(now)
    return True


@manager.on_disconnect
async def forget_chat_limit(user: WsUser) -> None:
    _recent.pop(user.id, None)


class SendMessage(StrictPayload):
    channel: str = Field(max_length=80)
    content: str = Field(min_length=1, max_length=chat_service.MAX_CONTENT)

    @field_validator("content")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("a message cannot be blank")
        return value


def _save(
    sender: ChatUser,
    ref: chat_service.ChannelRef,
    content: str,
    kind: MessageKind = MessageKind.TEXT,
    room_code: str | None = None,
) -> tuple[dict, set[uuid.UUID]]:
    """
    Store the message (blocking database work, so it runs in the thread pool).
    Returns the JSON-ready dictionary that will be sent, and the people who must
    NOT receive it: those who blocked the sender (module #13).
    """
    with SessionLocal() as db:
        message = chat_service.post_message(db, sender.id, ref, content, kind, room_code)
        blockers = set() if ref.kind is ChannelKind.DM else blocks_service.blocker_ids(db, sender.id)
        return MessageOut.build(message, ref.label(), sender).model_dump(mode="json"), blockers


def _deliver(
    ctx: WsContext, ref: chat_service.ChannelRef, payload: dict, blockers: set[uuid.UUID]
) -> None:
    """
    The other people get a plain `chat.message`. The sender gets the same message
    as the ANSWER to their request (it carries the request id): their client can
    then use `client.request("chat.send", ...)` and knows the message was stored.
    """
    sender_id = ctx.user_id
    if ref.kind is ChannelKind.GLOBAL:
        manager.send_many(
            manager.online_users(), "chat.message", payload, exclude=[sender_id, *blockers]
        )
        ctx.reply("chat.message", payload)
    elif ref.kind is ChannelKind.ROOM:
        manager.broadcast(ref.group, "chat.message", payload, exclude=[sender_id, *blockers])
        ctx.reply("chat.message", payload)
    else:
        # Each person sees the conversation under the name of the OTHER one.
        manager.send(ref.other_id, "chat.message", {**payload, "channel": f"dm:{sender_id}"})
        ctx.reply("chat.message", {**payload, "channel": f"dm:{ref.other_id}"})


@ws_router.on("chat.send", SendMessage)
async def send_message(ctx: WsContext, data: SendMessage) -> None:
    try:
        ref = chat_service.parse_channel(data.channel)
    except chat_service.InvalidChannel:
        raise WsError("invalid_channel", "Unknown channel")

    if ref.kind is ChannelKind.ROOM and ctx.user_id not in manager.members(ref.group):
        raise WsError("not_in_room", "Join the room to talk in it")
    if not _allowed(ctx.user_id):
        raise WsError("rate_limited", "You are sending messages too fast")

    sender = ChatUser(**ctx.user.public())
    try:
        payload, blockers = await run_in_threadpool(_save, sender, ref, data.content)
    except AppError as error:  # the service speaks HTTP errors: translate them
        raise WsError(error.code, error.message)

    _deliver(ctx, ref, payload, blockers)
