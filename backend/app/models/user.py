from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.core.db import Base
from app.models.common import Timestamp, utcnow

if TYPE_CHECKING:
    from app.models.achievement import UserAchievement
    from app.models.match import MatchPlayer


def name_key(display_name: str) -> str:
    """How display names are compared: case does not matter."""
    return display_name.lower()


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("xp >= 0", name="xp_not_negative"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(30), unique=True)
    # The display name in lowercase, set automatically. Unique: "Alice" and
    # "alice" cannot both exist (nobody can impersonate someone in a chat),
    # and profiles are found by name whatever the case (/profile/<name>).
    display_name_key: Mapped[str] = mapped_column(String(30), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    avatar_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    bio: Mapped[str | None] = mapped_column(String(280), nullable=True)
    created_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)

    # Gamification (#10). The level is computed from the XP, not stored.
    xp: Mapped[int] = mapped_column(default=0, server_default="0")
    # Online status comes from the WebSocket presence; this is only
    # "last seen" for users who are offline.
    last_seen_at: Mapped[datetime | None] = mapped_column(Timestamp)

    @validates("display_name")
    def _sync_display_name_key(self, _key: str, value: str) -> str:
        self.display_name_key = name_key(value)
        return value

    match_entries: Mapped[list[MatchPlayer]] = relationship(back_populates="user")
    achievements: Mapped[list[UserAchievement]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
