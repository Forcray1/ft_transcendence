"""
Database rules enforced by the schema itself (constraints, cascades), and a
query across relationships (match history), as the ORM module requires.
"""

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.db import Base, engine
from app.models import (
    Achievement,
    Block,
    Channel,
    ChannelKind,
    Friendship,
    FriendshipStatus,
    Match,
    MatchPlayer,
    Message,
    MessageKind,
    User,
    UserAchievement,
)

T0 = datetime(2026, 12, 1, 20, 0, tzinfo=timezone.utc)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with Session(engine) as session:
        yield session


def make_users(db, *names):
    users = [User(email=f"{n}@example.com", display_name=n, password_hash="x") for n in names]
    db.add_all(users)
    db.commit()
    return users


def add_match(db, ranking, minutes_ago=0):
    """ranking: users from winner to first eliminated."""
    started = T0 - timedelta(minutes=minutes_ago + 5)
    match = Match(
        room_code="K3F9X2",
        settings={"lives": 2, "min_turn_seconds": 10, "max_turn_seconds": 20, "difficulty": "medium"},
        started_at=started,
        ended_at=started + timedelta(minutes=5),
        winner=ranking[0],
        players=[MatchPlayer(user=u, rank=i + 1, words_found=10 - i) for i, u in enumerate(ranking)],
    )
    db.add(match)
    db.commit()
    return match


def test_new_user_defaults(db):
    (alice,) = make_users(db, "alice")
    assert alice.xp == 0
    assert alice.last_seen_at is None


def test_friendship_is_one_row_per_pair(db):
    alice, bob = make_users(db, "alice", "bob")
    low, high = Friendship.pair(bob.id, alice.id)
    db.add(Friendship(user_low_id=low, user_high_id=high, requester_id=bob.id))
    db.commit()
    friendship = db.get(Friendship, Friendship.pair(alice.id, bob.id))
    assert friendship.status == FriendshipStatus.PENDING
    assert friendship.other(alice.id) == bob.id

    # The same pair in the other direction is the same primary key.
    db.expunge_all()
    db.add(Friendship(user_low_id=low, user_high_id=high, requester_id=alice.id))
    with pytest.raises(IntegrityError):
        db.commit()


def test_friendship_pair_must_be_ordered(db):
    alice, bob = make_users(db, "alice", "bob")
    low, high = Friendship.pair(alice.id, bob.id)
    db.add(Friendship(user_low_id=high, user_high_id=low, requester_id=alice.id))
    with pytest.raises(IntegrityError):
        db.commit()


def test_cannot_block_yourself(db):
    (alice,) = make_users(db, "alice")
    db.add(Block(blocker_id=alice.id, blocked_id=alice.id))
    with pytest.raises(IntegrityError):
        db.commit()


def test_game_invite_needs_a_room(db):
    (alice,) = make_users(db, "alice")
    channel = Channel(kind=ChannelKind.GLOBAL, key="global")
    db.add(channel)
    db.commit()
    db.add(Message(channel_id=channel.id, sender_id=alice.id, kind=MessageKind.GAME_INVITE, content="join!"))
    with pytest.raises(IntegrityError):
        db.commit()


def test_two_players_cannot_share_a_rank(db):
    alice, bob = make_users(db, "alice", "bob")
    db.add(
        Match(
            settings={},
            started_at=T0,
            ended_at=T0,
            players=[MatchPlayer(user=alice, rank=1), MatchPlayer(user=bob, rank=1)],
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()


def test_match_history_query(db):
    """The query behind a profile's match history, through the relationships."""
    alice, bob, carol = make_users(db, "alice", "bob", "carol")
    add_match(db, [alice, bob, carol], minutes_ago=60)
    add_match(db, [bob, alice], minutes_ago=0)

    history = db.scalars(
        select(MatchPlayer)
        .join(MatchPlayer.match)
        .where(MatchPlayer.user_id == alice.id)
        .order_by(Match.ended_at.desc())
    ).all()

    assert [entry.rank for entry in history] == [2, 1]
    latest = history[0].match
    assert latest.winner.display_name == "bob"
    assert [p.user.display_name for p in latest.players] == ["bob", "alice"]
    assert latest.settings["difficulty"] == "medium"


def test_deleting_a_user_keeps_the_others_history(db):
    alice, bob = make_users(db, "alice", "bob")
    match = add_match(db, [alice, bob])
    db.add(Friendship(user_low_id=min(alice.id, bob.id), user_high_id=max(alice.id, bob.id), requester_id=alice.id))
    achievement = Achievement(code="first_win", name="First win", description="Win a game", xp_reward=50)
    db.add(UserAchievement(user=alice, achievement=achievement))
    db.commit()
    match_id, bob_id = match.id, bob.id

    db.delete(alice)
    db.commit()
    db.expire_all()

    match = db.get(Match, match_id)
    assert match.winner_id is None
    assert [(p.user_id, p.rank) for p in match.players] == [(None, 1), (bob_id, 2)]
    assert db.scalars(select(Friendship)).all() == []
    assert db.scalars(select(UserAchievement)).all() == []
    assert db.get(Achievement, achievement.id) is not None
