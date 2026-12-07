from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.common import Timestamp, utcnow

if TYPE_CHECKING:
    from app.models.achievement import UserAchievement
    from app.models.match import MatchPlayer


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("xp >= 0", name="xp_not_negative"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(30), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    avatar_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    bio: Mapped[str | None] = mapped_column(String(280), nullable=True)
    created_at: Mapped[datetime] = mapped_column(Timestamp, default=utcnow)

    # Gamification (#10). The level is computed from the XP, not stored.
    xp: Mapped[int] = mapped_column(default=0, server_default="0")
    # Online status comes from the WebSocket presence; this is only
    # "last seen" for users who are offline.
    last_seen_at: Mapped[datetime | None] = mapped_column(Timestamp)

    match_entries: Mapped[list[MatchPlayer]] = relationship(back_populates="user")
    achievements: Mapped[list[UserAchievement]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
