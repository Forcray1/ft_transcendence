"""
Statistics and match history of a player (module #9). Players are addressed
by display name, like their profile (/api/users/{display_name}).
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.user import User
from app.schemas.matches import MatchOut, MatchPageOut, StatsOut
from app.services import matches as matches_service
from app.services import users as users_service

router = APIRouter(prefix="/users", tags=["matches"])


@router.get("/{display_name}/stats", response_model=StatsOut)
def read_stats(
    display_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = users_service.get_user_by_name_or_404(db, display_name)
    return StatsOut(**matches_service.stats_of(db, user))


@router.get("/{display_name}/matches", response_model=MatchPageOut)
def read_matches(
    display_name: str,
    offset: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = users_service.get_user_by_name_or_404(db, display_name)
    matches, total = matches_service.history_of(db, user, offset, limit)
    return MatchPageOut(
        items=[MatchOut.build(match, matches_service.entry_of(match, user.id)) for match in matches],
        total=total,
    )
