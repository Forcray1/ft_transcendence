"""
Finished games, for statistics and match history (#9).
A match is saved once, when the engine sends game.over.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, CheckConstraint, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.common import Timestamp
from app.models.user import User


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (CheckConstraint("ended_at >= started_at", name="ends_after_start"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    room_code: Mapped[str | None] = mapped_column(String(8))
    # The room settings used for this game (lives, turn durations, difficulty),
    # as in the WebSocket protocol.
    settings: Mapped[dict[str, Any]] = mapped_column(JSON)
    started_at: Mapped[datetime] = mapped_column(Timestamp)
    # Indexed: the history and the leaderboard sort by it.
    ended_at: Mapped[datetime] = mapped_column(Timestamp, index=True)
    # NULL if nobody won, or once the winner deletes their account.
    winner_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )

    winner: Mapped[User | None] = relationship()
    players: Mapped[list[MatchPlayer]] = relationship(
        back_populates="match",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="MatchPlayer.rank",
    )


class MatchPlayer(Base):
    """
    One player of one match. rank 1 is the winner, then the others from the
    last eliminated to the first (the engine's game.over "ranking").
    """

    __tablename__ = "match_players"
    __table_args__ = (
        UniqueConstraint("match_id", "user_id"),
        UniqueConstraint("match_id", "rank"),
        CheckConstraint("rank >= 1", name="rank_positive"),
        CheckConstraint("words_found >= 0", name="words_not_negative"),
        CheckConstraint("xp_gained >= 0", name="xp_not_negative"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    match_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"))
    # NULL once the player deletes their account: the other players keep the match.
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    rank: Mapped[int]
    words_found: Mapped[int] = mapped_column(default=0, server_default="0")
    xp_gained: Mapped[int] = mapped_column(default=0, server_default="0")

    match: Mapped[Match] = relationship(back_populates="players")
    user: Mapped[User | None] = relationship(back_populates="match_entries")
