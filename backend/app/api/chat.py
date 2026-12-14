import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.core.errors import AppError
from app.models.chat import ChannelKind
from app.models.user import User
from app.schemas.chat import ChatUser, ConversationOut, MessageOut, MessagesOut
from app.services import chat as chat_service
from app.ws.manager import manager

router = APIRouter(prefix="/chat", tags=["chat"])


@router.get("/messages", response_model=MessagesOut)
def read_messages(
    channel: str = Query(max_length=80),
    before: uuid.UUID | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    The stored messages of a channel, 50 at a time, oldest first.
    Sending happens over the WebSocket (`chat.send`), not here.
    """
    try:
        ref = chat_service.parse_channel(channel)
    except chat_service.InvalidChannel as error:
        raise AppError(422, "invalid_channel", str(error))

    # Only the people in a room may read its chat. "In the room" means "in its
    # WebSocket group": a plain read, safe from this worker thread.
    if ref.kind is ChannelKind.ROOM and user.id not in manager.members(ref.group):
        raise AppError(403, "not_in_room", "Join the room to read its chat")

    # One extra row tells whether older messages exist.
    rows = chat_service.history(db, user.id, ref, before, chat_service.PAGE_SIZE + 1)
    has_more = len(rows) > chat_service.PAGE_SIZE
    if has_more:
        rows = rows[1:]  # drop the oldest one: it belongs to the next page

    senders = chat_service.users_by_id(db, {m.sender_id for m in rows if m.sender_id})
    label = ref.label()
    return MessagesOut(
        messages=[
            MessageOut.build(
                row,
                label,
                ChatUser.from_user(senders[row.sender_id]) if row.sender_id in senders else None,
            )
            for row in rows
        ],
        has_more=has_more,
    )


@router.get("/conversations", response_model=list[ConversationOut])
def read_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    My private conversations, the most recent first, with the unread count.
    """
    result = []
    for partner, last, unread in chat_service.list_conversations(db, user):
        # The last message was written by me or by the other person: both are known.
        authors = {user.id: user, partner.id: partner}
        author = authors.get(last.sender_id)
        result.append(
            ConversationOut(
                user=ChatUser.from_user(partner),
                last_message=MessageOut.build(
                    last,
                    f"dm:{partner.id}",
                    ChatUser.from_user(author) if author else None,
                ),
                unread=unread,
            )
        )
    return result


@router.post("/dm/{other_id}/read", status_code=204)
def mark_conversation_read(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat_service.mark_read(db, user, other_id)
