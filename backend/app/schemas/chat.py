import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.chat import Message
from app.models.user import User
from app.services.avatars import avatar_url


class ChatUser(BaseModel):
    """
    Who wrote a message: enough to show the name and the avatar, and to link to
    the profile page.
    """

    id: uuid.UUID
    display_name: str
    avatar_url: str

    @classmethod
    def from_user(cls, user: User) -> "ChatUser":
        return cls(
            id=user.id,
            display_name=user.display_name,
            avatar_url=avatar_url(user.avatar_path),
        )


class MessageOut(BaseModel):
    id: uuid.UUID
    channel: str  # "global", "room:K3F9X2" or "dm:<the other user's id>"
    sender: ChatUser | None  # None once the sender deleted their account
    kind: str
    content: str
    room_code: str | None
    created_at: datetime
    read_by_other: bool = False  # module #13: has the other person read this message?

    @classmethod
    def build(cls, message: Message, channel: str, sender: ChatUser | None, read_by_other: bool = False) -> "MessageOut":
        return cls(
            id=message.id,
            channel=channel,
            sender=sender,
            kind=message.kind.value,
            content=message.content,
            room_code=message.room_code,
            created_at=message.created_at,
            read_by_other=read_by_other,
        )
                                

class MessagesOut(BaseModel):
    messages: list[MessageOut]  # oldest first
    has_more: bool  # older messages exist: ask again with before=<id of the first one>


class ConversationOut(BaseModel):
    user: ChatUser  # the other person
    last_message: MessageOut
    unread: int
