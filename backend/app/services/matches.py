"""
Finished games (module #9): saving a match when the engine sends game.over,
then a player's statistics and match history.
"""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.match import Match, MatchPlayer
from app.models.user import User


def save_match(
    db: Session,
    *,
    room_code: str,
    settings: dict[str, Any],
    started_at: datetime,
    ended_at: datetime,
    result: dict[str, Any],
) -> Match:
    """
    Save one finished game from the payload of game.over:
    {"winner", "ranking" (first to last), "players" ({"id", "words", ...})}.
    A player whose account was deleted during the game is kept, without user.
    """
    words = {player["id"]: player["words"] for player in result["players"]}
    ranking = list(result["ranking"])
    # Players not in the ranking (none today) go last, in turn order.
    ranking += [pid for pid in words if pid not in ranking]
    existing = set(db.scalars(select(User.id).where(User.id.in_(ranking))))

    match = Match(
        room_code=room_code,
        settings=settings,
        started_at=started_at,
        ended_at=ended_at,
        winner_id=result["winner"] if result["winner"] in existing else None,
    )
    match.players = [
        MatchPlayer(
            user_id=pid if pid in existing else None,
            rank=rank,
            words_found=words.get(pid, 0),
        )
        for rank, pid in enumerate(ranking, start=1)
    ]
    db.add(match)
    db.commit()
    return match


def stats_of(db: Session, user: User) -> dict[str, Any]:
    """Totals over every saved game of this user."""
    games, words, best_words = db.execute(
        select(
            func.count(MatchPlayer.id),
            func.coalesce(func.sum(MatchPlayer.words_found), 0),
            func.coalesce(func.max(MatchPlayer.words_found), 0),
        ).where(MatchPlayer.user_id == user.id)
    ).one()
    wins = db.scalar(select(func.count(Match.id)).where(Match.winner_id == user.id))
    return {
        "games_played": games,
        "wins": wins,
        "win_rate": wins / games if games else 0.0,
        "words_found": words,
        "best_words": best_words,
    }


def history_of(db: Session, user: User, offset: int, limit: int) -> tuple[list[Match], int]:
    """This user's games, the most recent first, with every player of each."""
    mine = select(MatchPlayer.match_id).where(MatchPlayer.user_id == user.id)
    total = db.scalar(select(func.count()).select_from(mine.subquery()))
    matches = db.scalars(
        select(Match)
        .where(Match.id.in_(mine))
        .order_by(Match.ended_at.desc(), Match.id)
        .offset(offset)
        .limit(limit)
        .options(selectinload(Match.players).selectinload(MatchPlayer.user))
    ).all()
    return list(matches), total


def entry_of(match: Match, user_id: uuid.UUID) -> MatchPlayer | None:
    return next((player for player in match.players if player.user_id == user_id), None)
