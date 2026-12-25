"""
Chat (#12) and advanced chat (#13): channels, members and stored messages.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import CheckConstraint, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.common import Timestamp, str_enum, utcnow
from app.models.user import User


class ChannelKind(StrEnum):
    GLOBAL = "global"
    ROOM = "room"
    DM = "dm"


class Channel(Base):
    """
    A place where messages are posted. `key` is unique and built from the
    kind, so the same channel is never created twice:
      - "global"
      - "room:<room code>"           e.g. "room:K3F9X2"
      - "dm:<low id>:<high id>"      two user UUIDs, see Channel.dm_key()
    """

    __tablename__ = "channels"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kind: Mapped[ChannelKind] = mapped_column(str_enum(ChannelKind, "kind"))
    key: Mapped[str] = mapped_column(String(80), unique=True)
    created_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)

    members: Mapped[list[ChannelMember]] = relationship(
        back_populates="channel", cascade="all, delete-orphan", passive_deletes=True
    )

    @staticmethod
    def dm_key(a: uuid.UUID, b: uuid.UUID) -> str:
        low, high = (a, b) if a < b else (b, a)
        return f"dm:{low}:{high}"


class ChannelMember(Base):
    """
    Who belongs to a DM channel (the global and room channels need no rows).
    last_read_at gives the unread count.
    """

    __tablename__ = "channel_members"

    channel_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("channels.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    joined_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)
    last_read_at: Mapped[datetime | None] = mapped_column(Timestamp)

    channel: Mapped[Channel] = relationship(back_populates="members")
    user: Mapped[User] = relationship()


class MessageKind(StrEnum):
    TEXT = "text"
    GAME_INVITE = "game_invite"
    SYSTEM = "system"  # server-generated room notifications (game start, game over)


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (
        # History of a channel, newest first.
        Index("ix_messages_channel_id_created_at", "channel_id", "created_at"),
        CheckConstraint(
            "kind <> 'game_invite' OR room_code IS NOT NULL", name="invite_has_room"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    channel_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("channels.id", ondelete="CASCADE"))
    # NULL once the sender deletes their account: the conversation stays readable.
    sender_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    kind: Mapped[MessageKind] = mapped_column(
        str_enum(MessageKind, "kind"), default=MessageKind.TEXT
    )
    content: Mapped[str] = mapped_column(String(500))
    # Game invitation (#13): the room to join.
    room_code: Mapped[str | None] = mapped_column(String(8))
    created_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)

    channel: Mapped[Channel] = relationship()
    sender: Mapped[User | None] = relationship()
