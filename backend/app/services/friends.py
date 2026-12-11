import uuid
from datetime import datetime, timezone

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.social import Friendship, FriendshipStatus
from app.models.user import User
from app.services import users as users_service

SEARCH_LIMIT = 10

# --- Small helpers -------------------------------------------------------------


def _find(db: Session, user_id: uuid.UUID, other_id: uuid.UUID) -> Friendship | None:
    """
    The friendship row of two users, if any. The primary key is the ordered pair,
    so it is found whoever sent the request. Because the pair always contains
    the logged-in user, nobody can reach a row that does not concern them.
    """
    return db.get(Friendship, Friendship.pair(user_id, other_id))


def _my_friendships(db: Session, user_id: uuid.UUID) -> dict[uuid.UUID, Friendship]:
    """
    Every friendship row of this user, indexed by the id of the OTHER user.
    """
    rows = db.scalars(
        select(Friendship).where(
            or_(Friendship.user_low_id == user_id, Friendship.user_high_id == user_id)
        )
    ).all()
    return {row.other(user_id): row for row in rows}


def _users_by_id(db: Session, ids: list[uuid.UUID]) -> dict[uuid.UUID, User]:
    """
    Load several users with ONE query (instead of one query per user).
    """
    if not ids:
        return {}
    return {user.id: user for user in db.scalars(select(User).where(User.id.in_(ids)))}


def _like_pattern(text: str) -> str:
    """
    Turn user input into a safe 'contains' pattern: % and _ typed by the user must
    be taken literally, not as wildcards (and '_' is allowed in display names).
    """
    escaped = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def relationship_of(user_id: uuid.UUID, friendship: Friendship | None) -> str:
    if friendship is None:
        return "none"
    if friendship.status == FriendshipStatus.ACCEPTED:
        return "friends"
    return "request_sent" if friendship.requester_id == user_id else "request_received"


def _accept(db: Session, friendship: Friendship) -> Friendship:
    friendship.status = FriendshipStatus.ACCEPTED
    friendship.accepted_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(friendship)
    return friendship


# --- Reading -------------------------------------------------------------------


def list_friends(db: Session, me: User) -> list[tuple[User, Friendship]]:
    """
    My friends, alphabetically. (Putting the online ones first needs the
    WebSocket manager, so the API layer does it.)
    """
    accepted = {
        other_id: row
        for other_id, row in _my_friendships(db, me.id).items()
        if row.status == FriendshipStatus.ACCEPTED
    }
    users = _users_by_id(db, list(accepted))
    result = [(users[other_id], row) for other_id, row in accepted.items() if other_id in users]
    result.sort(key=lambda item: item[0].display_name_key)
    return result


def list_friend_ids(db: Session, user_id: uuid.UUID) -> list[uuid.UUID]:
    """
    Ids of the accepted friends of a user. Used to tell them when the user goes
    online or offline (app/ws/handlers/presence.py).
    """
    return [
        other_id
        for other_id, row in _my_friendships(db, user_id).items()
        if row.status == FriendshipStatus.ACCEPTED
    ]


def list_requests(
    db: Session, me: User
) -> tuple[list[tuple[User, Friendship]], list[tuple[User, Friendship]]]:
    """
    (requests received, requests sent), most recent first.
    """
    pending = {
        other_id: row
        for other_id, row in _my_friendships(db, me.id).items()
        if row.status == FriendshipStatus.PENDING
    }
    users = _users_by_id(db, list(pending))
    incoming, outgoing = [], []
    for other_id, row in pending.items():
        if other_id not in users:
            continue
        (outgoing if row.requester_id == me.id else incoming).append((users[other_id], row))
    incoming.sort(key=lambda item: item[1].created_at, reverse=True)
    outgoing.sort(key=lambda item: item[1].created_at, reverse=True)
    return incoming, outgoing


def get_relationship(db: Session, me: User, other_id: uuid.UUID) -> str:
    if other_id == me.id:
        return "self"
    users_service.get_user_or_404(db, other_id)  # 404 for an unknown user
    return relationship_of(me.id, _find(db, me.id, other_id))


def search_users(db: Session, me: User, query: str) -> list[tuple[User, str]]:
    """
    Users whose display name contains `query` (case does not matter), with my
    relationship to each. Never me.
    """
    query = query.strip().lower()
    if len(query) < 2:
        return []
    users = db.scalars(
        select(User)
        .where(User.display_name_key.like(_like_pattern(query), escape="\\"), User.id != me.id)
        .order_by(User.display_name_key)
        .limit(SEARCH_LIMIT)
    ).all()
    mine = _my_friendships(db, me.id)
    return [(user, relationship_of(me.id, mine.get(user.id))) for user in users]


# --- Changing ------------------------------------------------------------------


def _answer_existing(db: Session, me: User, existing: Friendship) -> Friendship:
    """
    What happens when `me` sends a request and a row already exists for the pair.
    """
    if existing.status == FriendshipStatus.ACCEPTED:
        raise AppError(409, "already_friends", "You are already friends")
    if existing.requester_id == me.id:
        raise AppError(409, "request_already_sent", "You already sent a request")
    # The other person had already asked us: sending a request means "yes".
    return _accept(db, existing)


def send_request(db: Session, me: User, target_id: uuid.UUID) -> Friendship:
    if target_id == me.id:
        raise AppError(422, "cannot_friend_self", "You cannot add yourself as a friend")
    users_service.get_user_or_404(db, target_id)

    existing = _find(db, me.id, target_id)
    if existing is not None:
        return _answer_existing(db, me, existing)

    low, high = Friendship.pair(me.id, target_id)
    friendship = Friendship(user_low_id=low, user_high_id=high, requester_id=me.id)
    db.add(friendship)
    try:
        db.commit()
    except IntegrityError:
        # Someone else created the pair between our check and our insert
        # (for example both users clicked "add" at the same moment).
        db.rollback()
        existing = _find(db, me.id, target_id)
        if existing is None:
            raise
        return _answer_existing(db, me, existing)
    db.refresh(friendship)
    return friendship


def accept_request(db: Session, me: User, other_id: uuid.UUID) -> Friendship:
    friendship = _find(db, me.id, other_id)
    if friendship is None:
        raise AppError(404, "request_not_found", "Friend request not found")
    if friendship.status == FriendshipStatus.ACCEPTED:
        return friendship  # accepting twice is harmless
    if friendship.requester_id == me.id:
        raise AppError(403, "cannot_accept_own_request", "You cannot accept your own request")
    return _accept(db, friendship)


def cancel_request(db: Session, me: User, other_id: uuid.UUID) -> None:
    """
    Decline (if you received it) or cancel (if you sent it) a pending request.
    A refused request is deleted, not stored.
    """
    friendship = _find(db, me.id, other_id)
    if friendship is None:
        raise AppError(404, "request_not_found", "Friend request not found")
    if friendship.status != FriendshipStatus.PENDING:
        raise AppError(409, "not_pending", "This request is no longer pending")
    db.delete(friendship)
    db.commit()


def remove_friend(db: Session, me: User, other_id: uuid.UUID) -> None:
    friendship = _find(db, me.id, other_id)
    if friendship is None or friendship.status != FriendshipStatus.ACCEPTED:
        raise AppError(404, "not_friends", "You are not friends with this user")
    db.delete(friendship)
    db.commit()
