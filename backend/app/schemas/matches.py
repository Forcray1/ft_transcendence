import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.models.match import Match, MatchPlayer
from app.models.user import User
from app.services.avatars import avatar_url


class StatsOut(BaseModel):
    games_played: int
    wins: int
    win_rate: float  # from 0 to 1
    words_found: int
    best_words: int  # most words found in one game


class PlayerOut(BaseModel):
    id: uuid.UUID
    display_name: str
    avatar_url: str

    @classmethod
    def from_user(cls, user: User) -> "PlayerOut":
        return cls(id=user.id, display_name=user.display_name, avatar_url=avatar_url(user.avatar_path))


class MatchPlayerOut(BaseModel):
    user: PlayerOut | None  # None: the account was deleted
    rank: int
    words_found: int

    @classmethod
    def build(cls, entry: MatchPlayer) -> "MatchPlayerOut":
        return cls(
            user=PlayerOut.from_user(entry.user) if entry.user else None,
            rank=entry.rank,
            words_found=entry.words_found,
        )


class MatchOut(BaseModel):
    """One game, seen from the player whose history it is (rank, words_found)."""

    id: uuid.UUID
    started_at: datetime
    ended_at: datetime
    duration_seconds: int
    settings: dict[str, Any]
    won: bool
    rank: int
    words_found: int
    players: list[MatchPlayerOut]  # by rank, the winner first

    @classmethod
    def build(cls, match: Match, entry: MatchPlayer) -> "MatchOut":
        return cls(
            id=match.id,
            started_at=match.started_at,
            ended_at=match.ended_at,
            duration_seconds=round((match.ended_at - match.started_at).total_seconds()),
            settings=match.settings,
            won=match.winner_id is not None and match.winner_id == entry.user_id,
            rank=entry.rank,
            words_found=entry.words_found,
            players=[MatchPlayerOut.build(player) for player in match.players],
        )


class MatchPageOut(BaseModel):
    items: list[MatchOut]
    total: int
