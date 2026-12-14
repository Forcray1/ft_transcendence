"""
Gamification (module #10): a player's level and achievements, by display
name like their profile, and the leaderboard.
"""

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.user import User
from app.schemas.gamification import AchievementOut, LeaderboardOut, LeaderboardRow, ProgressOut
from app.services import gamification as gamification_service
from app.services import users as users_service

router = APIRouter(prefix="/users", tags=["gamification"])
leaderboard_router = APIRouter(prefix="/leaderboard", tags=["gamification"])


@router.get("/{display_name}/progress", response_model=ProgressOut)
def read_progress(
    display_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = users_service.get_user_by_name_or_404(db, display_name)
    return ProgressOut(**gamification_service.progress_of(user.xp))


@router.get("/{display_name}/achievements", response_model=list[AchievementOut])
def read_achievements(
    display_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = users_service.get_user_by_name_or_404(db, display_name)
    return gamification_service.achievements_of(db, user)


@leaderboard_router.get("", response_model=LeaderboardOut)
def read_leaderboard(
    by: Literal["xp", "wins"] = "xp",
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows, total, me = gamification_service.leaderboard(db, by, offset, limit, current_user.id)
    return LeaderboardOut(
        items=[LeaderboardRow.build(row) for row in rows],
        total=total,
        me=LeaderboardRow.build(me) if me else None,
    )
