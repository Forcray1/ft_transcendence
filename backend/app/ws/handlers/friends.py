"""
Friend system WebSocket handlers (domain `friend`) and real-time notifications.

The push-notification helpers (notify_*) are called by both this module and
app/api/friends.py, so any friend action — REST or WebSocket — immediately
notifies the other party over their open socket.

Client → server:
  friend.send_request    { user_id }  →  friend.sent      { relationship }
  friend.accept_request  { user_id }  →  friend.accepted  {}
  friend.cancel_request  { user_id }  →  friend.cancelled {}
  friend.remove          { user_id }  →  friend.unfriended {}

Server → client push (see docs/protocol.md, section 11):
  friend.request_received  { user, created_at }
  friend.request_accepted  { user }
  friend.request_cancelled { user_id }
  friend.removed           { user_id }
"""

import uuid

from fastapi.concurrency import run_in_threadpool

from app.core.db import SessionLocal
from app.core.errors import AppError
from app.models.social import Friendship, FriendshipStatus
from app.models.user import User
from app.schemas.friends import FriendUser
from app.services import friends as friends_service
from app.ws.manager import manager
from app.ws.protocol import WsError
from app.ws.router import StrictPayload, WsContext, ws_router


class WithUserId(StrictPayload):
    user_id: uuid.UUID


# ---------------------------------------------------------------------------
# Push-notification helpers — also imported by app/api/friends.py
# ---------------------------------------------------------------------------


def notify_request_received(target_id: uuid.UUID, sender: User, friendship: Friendship) -> None:
    """Notify `target_id` that `sender` sent them a friend request."""
    manager.send(
        target_id,
        "friend.request_received",
        {
            "user": FriendUser.from_user(sender).model_dump(mode="json"),
            "created_at": friendship.created_at.isoformat(),
        },
    )


def notify_request_accepted(requester_id: uuid.UUID, acceptor: User) -> None:
    """Notify `requester_id` that `acceptor` accepted their friend request."""
    manager.send(
        requester_id,
        "friend.request_accepted",
        {"user": FriendUser.from_user(acceptor).model_dump(mode="json")},
    )


def notify_request_cancelled(other_id: uuid.UUID, actor_id: uuid.UUID) -> None:
    """Notify `other_id` that the pending request with `actor_id` was cancelled."""
    manager.send(other_id, "friend.request_cancelled", {"user_id": str(actor_id)})


def notify_removed(other_id: uuid.UUID, actor_id: uuid.UUID) -> None:
    """Notify `other_id` that `actor_id` removed them as a friend."""
    manager.send(other_id, "friend.removed", {"user_id": str(actor_id)})


# ---------------------------------------------------------------------------
# WebSocket message handlers
# ---------------------------------------------------------------------------


@ws_router.on("friend.send_request", WithUserId)
async def send_request(ctx: WsContext, data: WithUserId) -> None:
    def _do():
        with SessionLocal() as db:
            actor = db.get(User, ctx.user_id)
            friendship = friends_service.send_request(db, actor, data.user_id)
            return friendship, actor

    try:
        friendship, actor = await run_in_threadpool(_do)
    except AppError as exc:
        raise WsError(exc.code, exc.message)

    ctx.reply("friend.sent", {"relationship": friends_service.relationship_of(ctx.user_id, friendship)})
    if friendship.status == FriendshipStatus.ACCEPTED:
        # Cross-request: target had already sent us a request, which is now auto-accepted.
        notify_request_accepted(data.user_id, actor)
    else:
        notify_request_received(data.user_id, actor, friendship)


@ws_router.on("friend.accept_request", WithUserId)
async def accept_request(ctx: WsContext, data: WithUserId) -> None:
    def _do():
        with SessionLocal() as db:
            actor = db.get(User, ctx.user_id)
            friends_service.accept_request(db, actor, data.user_id)
            return actor

    try:
        actor = await run_in_threadpool(_do)
    except AppError as exc:
        raise WsError(exc.code, exc.message)

    ctx.reply("friend.accepted", {})
    notify_request_accepted(data.user_id, actor)


@ws_router.on("friend.cancel_request", WithUserId)
async def cancel_request(ctx: WsContext, data: WithUserId) -> None:
    def _do():
        with SessionLocal() as db:
            actor = db.get(User, ctx.user_id)
            friends_service.cancel_request(db, actor, data.user_id)

    try:
        await run_in_threadpool(_do)
    except AppError as exc:
        raise WsError(exc.code, exc.message)

    ctx.reply("friend.cancelled", {})
    notify_request_cancelled(data.user_id, ctx.user_id)


@ws_router.on("friend.remove", WithUserId)
async def remove_friend(ctx: WsContext, data: WithUserId) -> None:
    def _do():
        with SessionLocal() as db:
            actor = db.get(User, ctx.user_id)
            friends_service.remove_friend(db, actor, data.user_id)

    try:
        await run_in_threadpool(_do)
    except AppError as exc:
        raise WsError(exc.code, exc.message)

    ctx.reply("friend.unfriended", {})
    notify_removed(data.user_id, ctx.user_id)
