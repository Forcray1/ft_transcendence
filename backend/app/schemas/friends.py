import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.models.social import Friendship
from app.models.user import User
from app.services.avatars import avatar_url

# How the logged-in user relates to another user.
Relationship = Literal["self", "none", "friends", "request_sent", "request_received"]


class FriendUser(BaseModel):
    """
    The minimum needed to display someone in a list.
    """

    id: uuid.UUID
    display_name: str
    avatar_url: str

    @classmethod
    def from_user(cls, user: User) -> "FriendUser":
        return cls(
            id=user.id,
            display_name=user.display_name,
            avatar_url=avatar_url(user.avatar_path),
        )


class FriendOut(FriendUser):
    """
    A friend. Only this schema carries the online status, so it is only ever
    shown to the friends of the user.
    """

    online: bool
    last_seen_at: datetime | None
    since: datetime | None

    @classmethod
    def build(cls, user: User, friendship: Friendship, online: bool) -> "FriendOut":
        return cls(
            **FriendUser.from_user(user).model_dump(),
            online=online,
            last_seen_at=user.last_seen_at,
            since=friendship.accepted_at,
        )


class RequestOut(BaseModel):
    user: FriendUser  # the other person
    created_at: datetime

    @classmethod
    def build(cls, user: User, friendship: Friendship) -> "RequestOut":
        return cls(user=FriendUser.from_user(user), created_at=friendship.created_at)


class RequestsOut(BaseModel):
    incoming: list[RequestOut]
    outgoing: list[RequestOut]


class SendRequestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: uuid.UUID


class RelationshipOut(BaseModel):
    relationship: Relationship


class SearchResultOut(FriendUser):
    relationship: Relationship

    @classmethod
    def build(cls, user: User, relationship: str) -> "SearchResultOut":
        return cls(**FriendUser.from_user(user).model_dump(), relationship=relationship)
