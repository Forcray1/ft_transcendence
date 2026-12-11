"""
Presence (module #11, docs/protocol.md section 10): when a user goes online or
offline, their friends are told with a `presence.update` message.

"Online" means "has a socket open" (manager.is_online). The hooks below run
when a user's FIRST socket opens and when their LAST socket closes: a second
tab changes nothing. Database work goes through the thread pool, so it never
blocks the other sockets.
"""

import asyncio
import logging
import uuid
from datetime import datetime, timezone

from fastapi.concurrency import run_in_threadpool

from app.core.db import SessionLocal
from app.models.user import User
from app.services import friends as friends_service
from app.ws.connection import WsUser
from app.ws.manager import manager

logger = logging.getLogger("app.ws")


def _friend_ids(user_id: uuid.UUID) -> list[uuid.UUID]:
    with SessionLocal() as db:
        return friends_service.list_friend_ids(db, user_id)


def _save_last_seen(user_id: uuid.UUID) -> datetime:
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        user = db.get(User, user_id)
        if user is not None:
            user.last_seen_at = now
            db.commit()
    return now


@manager.on_connect
async def announce_online(user: WsUser) -> None:
    friend_ids = await run_in_threadpool(_friend_ids, user.id)
    manager.send_many(friend_ids, "presence.update", {"user_id": str(user.id), "online": True})


async def _announce_offline_task(user: WsUser) -> None:
    try:
        last_seen = await run_in_threadpool(_save_last_seen, user.id)
        friend_ids = await run_in_threadpool(_friend_ids, user.id)
        manager.send_many(
            friend_ids,
            "presence.update",
            {"user_id": str(user.id), "online": False, "last_seen_at": last_seen.isoformat()},
        )
    except Exception:
        logger.exception("announce_offline failed for user %s", user.id)


@manager.on_disconnect
async def announce_offline(user: WsUser) -> None:
    # Fire the notification as a background task so the disconnect hook returns
    # immediately — this keeps the existing disconnect flow fast (the rooms
    # module's hook runs right after ours) while still notifying friends.
    asyncio.ensure_future(_announce_offline_task(user))
