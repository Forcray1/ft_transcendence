"""
Friends (#11) and blocked users (#13).
"""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import CheckConstraint, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.models.common import Timestamp, str_enum, utcnow


class FriendshipStatus(StrEnum):
    PENDING = "pending"
    ACCEPTED = "accepted"


class Friendship(Base):
    """
    One row per pair of users, whatever the direction of the request.
    The pair is stored in order (user_low_id < user_high_id), so the primary
    key makes "A asks B" and "B asks A" the same row. requester_id says who
    sent the request. Use Friendship.pair(a, b) to build the key.
    A refused request is deleted, not stored.
    """

    __tablename__ = "friendships"
    __table_args__ = (
        CheckConstraint("user_low_id < user_high_id", name="ordered_pair"),
        CheckConstraint(
            "requester_id = user_low_id OR requester_id = user_high_id",
            name="requester_in_pair",
        ),
    )

    user_low_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # Index: the primary key already covers lookups by user_low_id.
    user_high_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    requester_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    status: Mapped[FriendshipStatus] = mapped_column(
        str_enum(FriendshipStatus, "status"), default=FriendshipStatus.PENDING
    )
    created_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)
    accepted_at: Mapped[datetime | None] = mapped_column(Timestamp)

    @staticmethod
    def pair(a: uuid.UUID, b: uuid.UUID) -> tuple[uuid.UUID, uuid.UUID]:
        """(user_low_id, user_high_id) for two user ids."""
        return (a, b) if a < b else (b, a)

    def other(self, user_id: uuid.UUID) -> uuid.UUID:
        """The friend of user_id in this pair."""
        return self.user_high_id if user_id == self.user_low_id else self.user_low_id


class Block(Base):
    """
    blocker_id no longer sees messages or invitations from blocked_id.
    """

    __tablename__ = "blocks"
    __table_args__ = (CheckConstraint("blocker_id <> blocked_id", name="not_self"),)

    blocker_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    blocked_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)
