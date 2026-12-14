import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.schemas.matches import PlayerOut
from app.services.avatars import avatar_url


class ProgressOut(BaseModel):
    xp: int
    level: int
    level_xp: int  # total XP at the start of this level
    next_level_xp: int  # total XP needed for the next level


class AchievementOut(BaseModel):
    code: str  # stable: the frontend picks its French label with it
    name: str
    description: str
    xp_reward: int
    unlocked_at: datetime | None  # None: still locked


class LeaderboardRow(BaseModel):
    rank: int  # equal values share a rank
    user: PlayerOut
    xp: int
    level: int
    wins: int
    games_played: int

    @classmethod
    def build(cls, row: dict[str, Any]) -> "LeaderboardRow":
        return cls(
            rank=row["rank"],
            user=PlayerOut(
                id=uuid.UUID(str(row["id"])),
                display_name=row["display_name"],
                avatar_url=avatar_url(row["avatar_path"]),
            ),
            xp=row["xp"],
            level=row["level"],
            wins=row["wins"],
            games_played=row["games_played"],
        )


class LeaderboardOut(BaseModel):
    items: list[LeaderboardRow]
    total: int  # ranked players: everyone with at least one game
    me: LeaderboardRow | None  # the logged-in user's row, None if they never played
