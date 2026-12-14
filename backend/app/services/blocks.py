"""
Blocked users (module #13). `Block(blocker, blocked)`: the blocker no longer
receives messages or game invitations from the blocked user.

Rules, in one place:
  - private message or invitation between two users: refused when EITHER blocked the other
  - global and room chat: the blocker does not receive the blocked user's messages,
    and does not see them in the history
  - typing indicators: dropped silently
"""

import uuid

from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.social import Block
from app.models.user import User
from app.services import users as users_service


def block(db: Session, me_id: uuid.UUID, other_id: uuid.UUID) -> None:
    """Block someone. Blocking twice is harmless."""
    if other_id == me_id:
        raise AppError(422, "cannot_block_self", "You cannot block yourself")
    users_service.get_user_or_404(db, other_id)
    if is_blocking(db, me_id, other_id):
        return
    db.add(Block(blocker_id=me_id, blocked_id=other_id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # a simultaneous request blocked them first: nothing to do


def unblock(db: Session, me_id: uuid.UUID, other_id: uuid.UUID) -> None:
    """Unblock someone. Unblocking a user who is not blocked is harmless."""
    db.execute(delete(Block).where(Block.blocker_id == me_id, Block.blocked_id == other_id))
    db.commit()


def is_blocking(db: Session, blocker_id: uuid.UUID, blocked_id: uuid.UUID) -> bool:
    return db.get(Block, (blocker_id, blocked_id)) is not None


def list_blocked(db: Session, me_id: uuid.UUID) -> list[User]:
    """The users I blocked, alphabetical."""
    return list(
        db.scalars(
            select(User)
            .join(Block, Block.blocked_id == User.id)
            .where(Block.blocker_id == me_id)
            .order_by(func.lower(User.display_name))
        )
    )


def blocked_ids(db: Session, me_id: uuid.UUID) -> set[uuid.UUID]:
    """Who I blocked."""
    return set(db.scalars(select(Block.blocked_id).where(Block.blocker_id == me_id)))


def blocker_ids(db: Session, user_id: uuid.UUID) -> set[uuid.UUID]:
    """Who blocked this user: the people that must NOT receive their messages."""
    return set(db.scalars(select(Block.blocker_id).where(Block.blocked_id == user_id)))
