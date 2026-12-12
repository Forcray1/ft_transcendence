import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.social import FriendshipStatus
from app.models.user import User
from app.schemas.friends import (
    FriendOut,
    RelationshipOut,
    RequestOut,
    RequestsOut,
    SearchResultOut,
    SendRequestIn,
)
from app.services import friends as friends_service
from app.ws.handlers.friends import (
    notify_removed,
    notify_request_accepted,
    notify_request_cancelled,
    notify_request_received,
)
from app.ws.manager import manager

router = APIRouter(prefix="/friends", tags=["friends"])


@router.get("", response_model=list[FriendOut])
def read_friends(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    friends = [
        FriendOut.build(friend, friendship, manager.is_online(friend.id))
        for friend, friendship in friends_service.list_friends(db, user)
    ]
    # Online friends first, then alphabetical (the list is already alphabetical).
    friends.sort(key=lambda friend: not friend.online)
    return friends


@router.get("/requests", response_model=RequestsOut)
def read_requests(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    incoming, outgoing = friends_service.list_requests(db, user)
    return RequestsOut(
        incoming=[RequestOut.build(other, row) for other, row in incoming],
        outgoing=[RequestOut.build(other, row) for other, row in outgoing],
    )


@router.post("/requests", response_model=RelationshipOut, status_code=201)
def send_friend_request(
    data: SendRequestIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    friendship = friends_service.send_request(db, user, data.user_id)
    if friendship.status == FriendshipStatus.ACCEPTED:
        # Cross-request: the target had already sent us a request, now auto-accepted.
        notify_request_accepted(data.user_id, user)
    else:
        notify_request_received(data.user_id, user, friendship)
    return RelationshipOut(relationship=friends_service.relationship_of(user.id, friendship))


@router.post("/requests/{other_id}/accept", response_model=RelationshipOut)
def accept_friend_request(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    friendship = friends_service.accept_request(db, user, other_id)
    notify_request_accepted(other_id, user)
    return RelationshipOut(relationship=friends_service.relationship_of(user.id, friendship))


@router.delete("/requests/{other_id}", status_code=204)
def cancel_friend_request(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    friends_service.cancel_request(db, user, other_id)
    notify_request_cancelled(other_id, user.id)


@router.get("/search", response_model=list[SearchResultOut])
def search_users(
    q: str = Query(min_length=2, max_length=30),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return [
        SearchResultOut.build(found, relationship)
        for found, relationship in friends_service.search_users(db, user, q)
    ]


@router.get("/relationship/{other_id}", response_model=RelationshipOut)
def read_relationship(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return RelationshipOut(relationship=friends_service.get_relationship(db, user, other_id))


@router.delete("/{other_id}", status_code=204)
def delete_friend(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    friends_service.remove_friend(db, user, other_id)
    notify_removed(other_id, user.id)
