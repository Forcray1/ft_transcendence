"""
Gamification (module #10): XP and levels, achievements, leaderboard.

Every saved game (module #9) gives its players XP and may unlock
achievements. The level is computed from the XP, never stored.

The catalog of achievements is defined here, in code, and copied into the
`achievements` table when the server starts (sync_catalog): adding one needs
no migration. The names are in English like the rest of the API; the
frontend shows French labels chosen by `code`.
"""

import logging
import math
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models.achievement import Achievement, UserAchievement
from app.models.match import Match, MatchPlayer
from app.models.user import User
from app.services import matches as matches_service

logger = logging.getLogger("app.gamification")

# ---------------------------------------------------------------- XP rules

XP_PER_GAME = 10
XP_PER_WORD = 3
XP_PER_WIN = 50
# A game shorter than this gives nothing (no XP, no achievement): starting and
# ending games on purpose must not be a way to farm XP.
MIN_GAME_SECONDS = 30
# A player who found no word gets no XP for the game itself (achievements still count).
LEVEL_STEP = 50  # XP needed for level N: LEVEL_STEP * N * (N - 1)


def xp_for_level(level: int) -> int:
    """Total XP needed to reach `level`: 0, 100, 300, 600, 1000..."""
    return LEVEL_STEP * level * (level - 1)


def level_of(xp: int) -> int:
    """The highest level whose threshold is reached (level 1 at 0 XP)."""
    # Solves LEVEL_STEP * n * (n - 1) <= xp, then fixes any rounding.
    level = max(1, int((1 + math.sqrt(1 + 4 * xp / LEVEL_STEP)) / 2))
    while xp_for_level(level + 1) <= xp:
        level += 1
    while level > 1 and xp_for_level(level) > xp:
        level -= 1
    return level


def progress_of(xp: int) -> dict[str, int]:
    level = level_of(xp)
    return {
        "xp": xp,
        "level": level,
        "level_xp": xp_for_level(level),  # XP at the start of this level
        "next_level_xp": xp_for_level(level + 1),  # XP needed for the next one
    }


def game_xp(*, words: int, won: bool) -> int:
    """XP of one game, before achievements."""
    if words == 0:
        return 0
    return XP_PER_GAME + XP_PER_WORD * words + (XP_PER_WIN if won else 0)


# ---------------------------------------------------------------- achievements


@dataclass(frozen=True)
class PlayerGame:
    """What the achievement checks know about one player after one game."""

    won: bool
    words: int  # found in this game
    lives_left: int
    max_lives: int
    players: int  # in this game
    difficulty: str
    # Totals over every saved game, this one included.
    games_played: int
    wins: int
    words_found: int


@dataclass(frozen=True)
class AchievementDef:
    code: str
    name: str
    description: str
    xp_reward: int
    unlocked: Callable[[PlayerGame], bool]


# In display order. Never change a `code`: it is what players have unlocked.
CATALOG: list[AchievementDef] = [
    AchievementDef("first_game", "First game", "Play a game", 20, lambda g: g.games_played >= 1),
    AchievementDef("first_win", "First win", "Win a game", 50, lambda g: g.wins >= 1),
    AchievementDef("wordy", "Wordy", "Find 10 words in one game", 75, lambda g: g.words >= 10),
    AchievementDef(
        "flawless", "Flawless", "Win without losing a life", 100, lambda g: g.won and g.lives_left == g.max_lives
    ),
    AchievementDef("crowd_winner", "Crowd winner", "Win a game with 5 players or more", 100, lambda g: g.won and g.players >= 5),
    AchievementDef("hard_winner", "Hard as nails", "Win a game in hard difficulty", 100, lambda g: g.won and g.difficulty == "hard"),
    AchievementDef("words_100", "Wordsmith", "Find 100 words", 100, lambda g: g.words_found >= 100),
    AchievementDef("wins_10", "Champion", "Win 10 games", 150, lambda g: g.wins >= 10),
    AchievementDef("games_50", "Regular", "Play 50 games", 150, lambda g: g.games_played >= 50),
    AchievementDef("words_1000", "Living dictionary", "Find 1000 words", 300, lambda g: g.words_found >= 1000),
    AchievementDef("wins_50", "Legend", "Win 50 games", 300, lambda g: g.wins >= 50),
]
CATALOG_BY_CODE = {a.code: a for a in CATALOG}


def sync_catalog(db: Session) -> dict[str, Achievement]:
    """
    Make the `achievements` table match CATALOG (insert or update by code).
    Rows whose code left the catalog are kept: players keep what they unlocked.
    Returns the rows by code.
    """
    rows = {row.code: row for row in db.scalars(select(Achievement))}
    changed = False
    for a in CATALOG:
        row = rows.get(a.code)
        if row is None:
            row = rows[a.code] = Achievement(code=a.code)
            db.add(row)
        if (row.name, row.description, row.xp_reward) != (a.name, a.description, a.xp_reward):
            row.name, row.description, row.xp_reward = a.name, a.description, a.xp_reward
            changed = True
    if changed or db.new:
        db.commit()
    return rows


def _unlocked_codes(db: Session, user_id: uuid.UUID) -> set[str]:
    return set(
        db.scalars(
            select(Achievement.code)
            .join(UserAchievement, UserAchievement.achievement_id == Achievement.id)
            .where(UserAchievement.user_id == user_id)
        )
    )


# ---------------------------------------------------------------- rewards


def reward_match(db: Session, match: Match, result: dict[str, Any]) -> dict[uuid.UUID, dict[str, Any]]:
    """
    Give the players of a just-saved match their XP and achievements.
    `result` is the payload of game.over (it has the lives left).
    Returns, for each player who still has an account, the payload of
    their game.rewards message. A too-short game gives nothing.
    """
    duration = (match.ended_at - match.started_at).total_seconds()
    if duration < MIN_GAME_SECONDS:
        return {}

    lives_left = {uuid.UUID(str(p["id"])): p.get("lives", 0) for p in result["players"]}
    settings = match.settings or {}
    rows = sync_catalog(db)
    rewards: dict[uuid.UUID, dict[str, Any]] = {}

    for entry in match.players:
        if entry.user_id is None:
            continue  # account deleted during the game
        user = db.get(User, entry.user_id)
        if user is None:
            continue
        won = match.winner_id == entry.user_id
        stats = matches_service.stats_of(db, user)
        game = PlayerGame(
            won=won,
            words=entry.words_found,
            lives_left=lives_left.get(entry.user_id, 0),
            max_lives=int(settings.get("lives", 0)),
            players=len(match.players),
            difficulty=settings.get("difficulty", ""),
            games_played=stats["games_played"],
            wins=stats["wins"],
            words_found=stats["words_found"],
        )

        already = _unlocked_codes(db, entry.user_id)
        new = [a for a in CATALOG if a.code not in already and a.unlocked(game)]
        for a in new:
            db.add(UserAchievement(user_id=entry.user_id, achievement_id=rows[a.code].id, unlocked_at=match.ended_at))

        gained = game_xp(words=entry.words_found, won=won) + sum(a.xp_reward for a in new)
        entry.xp_gained = gained
        # Added in the database, not in Python: two games ending at the same
        # time for the same player cannot lose XP.
        db.execute(update(User).where(User.id == entry.user_id).values(xp=User.xp + gained))
        db.flush()
        db.refresh(user, ["xp"])

        before = level_of(user.xp - gained)
        rewards[entry.user_id] = {
            "xp_gained": gained,
            **progress_of(user.xp),
            "level_up": level_of(user.xp) > before,
            "achievements": [achievement_out(a) for a in new],
        }
    db.commit()
    return rewards


def achievement_out(a: AchievementDef, unlocked_at: datetime | None = None) -> dict[str, Any]:
    return {
        "code": a.code,
        "name": a.name,
        "description": a.description,
        "xp_reward": a.xp_reward,
        "unlocked_at": unlocked_at,
    }


# ---------------------------------------------------------------- reading


def achievements_of(db: Session, user: User) -> list[dict[str, Any]]:
    """The whole catalog, in order, with when this user unlocked each one (or None)."""
    unlocked = dict(
        db.execute(
            select(Achievement.code, UserAchievement.unlocked_at)
            .join(UserAchievement, UserAchievement.achievement_id == Achievement.id)
            .where(UserAchievement.user_id == user.id)
        ).all()
    )
    return [achievement_out(a, unlocked.get(a.code)) for a in CATALOG]


LEADERBOARD_ORDERS = ("xp", "wins")


def leaderboard(
    db: Session, by: str, offset: int, limit: int, me: uuid.UUID
) -> tuple[list[dict[str, Any]], int, dict[str, Any] | None]:
    """
    Players with at least one game, best first, by XP or by wins.
    Equal values share a rank (1, 2, 2, 4). Returns the page, the number of
    ranked players, and the row of `me` (None if they never played).
    """
    games = (
        select(MatchPlayer.user_id, func.count(MatchPlayer.id).label("games"))
        .where(MatchPlayer.user_id.is_not(None))
        .group_by(MatchPlayer.user_id)
        .subquery()
    )
    wins = (
        select(Match.winner_id.label("user_id"), func.count(Match.id).label("wins"))
        .where(Match.winner_id.is_not(None))
        .group_by(Match.winner_id)
        .subquery()
    )
    wins_col = func.coalesce(wins.c.wins, 0)
    value = User.xp if by == "xp" else wins_col
    ranked = (
        select(
            User.id,
            User.display_name,
            User.display_name_key,
            User.avatar_path,
            User.xp,
            games.c.games.label("games_played"),
            wins_col.label("wins"),
            func.rank().over(order_by=value.desc()).label("rank"),
        )
        .join(games, games.c.user_id == User.id)
        .outerjoin(wins, wins.c.user_id == User.id)
        .subquery()
    )

    total = db.scalar(select(func.count()).select_from(ranked))
    page = db.execute(
        select(ranked).order_by(ranked.c.rank, ranked.c.display_name_key).offset(offset).limit(limit)
    ).all()
    mine = db.execute(select(ranked).where(ranked.c.id == me)).first()
    return [_row(r) for r in page], total, (_row(mine) if mine else None)


def _row(r) -> dict[str, Any]:
    return {
        "rank": r.rank,
        "id": r.id,
        "display_name": r.display_name,
        "avatar_path": r.avatar_path,
        "xp": r.xp,
        "level": level_of(r.xp),
        "wins": r.wins,
        "games_played": r.games_played,
    }
