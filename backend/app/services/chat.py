import re
import uuid
from dataclasses import dataclass

from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.chat import Channel, ChannelKind, ChannelMember, Message, MessageKind
from app.models.common import utcnow
from app.models.user import User
from app.services import blocks as blocks_service
from app.services import users as users_service

PAGE_SIZE = 50
MAX_CONTENT = 500
CONVERSATION_LIMIT = 50

# A room code is 6 characters of "ABCDEFGHJKMNPQRSTUVWXYZ23456789" (docs/protocol.md).
_ROOM_CODE = re.compile(r"^[A-HJKMNP-Z2-9]{6}$")


class InvalidChannel(ValueError):
    pass


@dataclass(frozen=True)
class ChannelRef:
    kind: ChannelKind
    room_code: str | None = None
    other_id: uuid.UUID | None = None

    @property
    def group(self) -> str:
        """The name of the WebSocket group of a room (see app/ws/manager.py)."""
        return f"room:{self.room_code}"

    def label(self) -> str:
        if self.kind is ChannelKind.GLOBAL:
            return "global"
        if self.kind is ChannelKind.ROOM:
            return f"room:{self.room_code}"
        return f"dm:{self.other_id}"


def parse_channel(text: str) -> ChannelRef:
    if text == "global":
        return ChannelRef(ChannelKind.GLOBAL)
    if text.startswith("room:"):
        code = text[len("room:") :].upper()
        if _ROOM_CODE.match(code):
            return ChannelRef(ChannelKind.ROOM, room_code=code)
    elif text.startswith("dm:"):
        try:
            return ChannelRef(ChannelKind.DM, other_id=uuid.UUID(text[len("dm:") :]))
        except ValueError:
            pass
    raise InvalidChannel(f"Invalid channel: {text!r}")


def _key(ref: ChannelRef, me_id: uuid.UUID) -> str:
    """The unique key stored in the `channels` table."""
    if ref.kind is ChannelKind.GLOBAL:
        return "global"
    if ref.kind is ChannelKind.ROOM:
        return ref.group
    return Channel.dm_key(me_id, ref.other_id)


def _find_channel(db: Session, key: str) -> Channel | None:
    return db.scalar(select(Channel).where(Channel.key == key))


def _get_or_create_channel(db: Session, kind: ChannelKind, key: str) -> Channel:
    """
    The channel with this key, created if it does not exist yet. Two first
    messages at the same moment would both try to create it: the UNIQUE key makes
    the second insert fail, and we read the channel the first one created.
    """
    channel = _find_channel(db, key)
    if channel is not None:
        return channel

    channel = Channel(kind=kind, key=key)
    db.add(channel)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        channel = _find_channel(db, key)
        if channel is None:
            raise
        return channel
    db.refresh(channel)
    return channel


def _ensure_dm_members(db: Session, channel: Channel, user_ids: list[uuid.UUID]) -> None:
    existing = set(
        db.scalars(select(ChannelMember.user_id).where(ChannelMember.channel_id == channel.id))
    )
    missing = [user_id for user_id in user_ids if user_id not in existing]
    if not missing:
        return
    for user_id in missing:
        db.add(ChannelMember(channel_id=channel.id, user_id=user_id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # a simultaneous message added them first: nothing to do


def ensure_can_dm(db: Session, sender_id: uuid.UUID, other_id: uuid.UUID) -> None:
    """
    May `sender_id` write privately to `other_id`? Refused when the recipient does
    not exist, is the sender, or when EITHER of them blocked the other (module #13).
    """
    if other_id == sender_id:
        raise AppError(422, "cannot_message_self", "You cannot message yourself")
    users_service.get_user_or_404(db, other_id)
    if blocks_service.is_blocking(db, other_id, sender_id):
        raise AppError(403, "blocked_by_user", "This user does not accept your messages")
    if blocks_service.is_blocking(db, sender_id, other_id):
        raise AppError(403, "user_blocked", "You blocked this user: unblock them first")


def post_message(
    db: Session,
    sender_id: uuid.UUID,
    ref: ChannelRef,
    content: str,
    kind: MessageKind = MessageKind.TEXT,
    room_code: str | None = None,
) -> Message:
    """
    Store a message (a text, or a game invitation that carries a room code). The
    caller has already checked, for a room, that the sender is in it (that
    knowledge lives in the WebSocket layer).
    """
    content = content.strip()
    if not content or len(content) > MAX_CONTENT:
        raise AppError(422, "invalid_content", f"A message has 1 to {MAX_CONTENT} characters")

    if ref.kind is ChannelKind.DM:
        ensure_can_dm(db, sender_id, ref.other_id)

    channel = _get_or_create_channel(db, ref.kind, _key(ref, sender_id))
    if ref.kind is ChannelKind.DM:
        _ensure_dm_members(db, channel, [sender_id, ref.other_id])

    message = Message(
        channel_id=channel.id,
        sender_id=sender_id,
        kind=kind,
        content=content,
        room_code=room_code,
    )
    db.add(message)

    if ref.kind is ChannelKind.DM:
        # What you write yourself is "read".
        member = db.get(ChannelMember, (channel.id, sender_id))
        if member is not None:
            member.last_read_at = utcnow()

    db.commit()
    db.refresh(message)
    return message


def delete_room_history(db: Session, room_code: str) -> None:
    """
    Forget the chat of a room. To be called when the room is closed: a room code
    can be drawn again later, and its next players must not read old messages.
    """
    channel = _find_channel(db, f"room:{room_code.upper()}")
    if channel is None:
        return
    db.execute(delete(Message).where(Message.channel_id == channel.id))
    db.delete(channel)
    db.commit()


def purge_room_histories(db: Session) -> None:
    """
    Rooms live in memory: after a restart none exists, so no stored room chat
    belongs to a live room. Called once at startup.
    """
    room_ids = select(Channel.id).where(Channel.kind == ChannelKind.ROOM)
    db.execute(delete(Message).where(Message.channel_id.in_(room_ids)))
    db.execute(delete(Channel).where(Channel.kind == ChannelKind.ROOM))
    db.commit()


def history(
    db: Session,
    me_id: uuid.UUID,
    ref: ChannelRef,
    before_id: uuid.UUID | None = None,
    limit: int = PAGE_SIZE,
) -> list[Message]:
    """
    A page of messages, oldest first. `before_id` is the id of the oldest message
    already shown: the page is made of the messages written before it (a keyset
    cursor, which stays correct when new messages arrive).
    """
    channel = _find_channel(db, _key(ref, me_id))
    if channel is None:
        return []

    query = select(Message).where(Message.channel_id == channel.id)
    if ref.kind is not ChannelKind.DM:
        # Global and room chat: the messages of the people I blocked stay hidden.
        hidden = blocks_service.blocked_ids(db, me_id)
        if hidden:
            query = query.where(or_(Message.sender_id.is_(None), Message.sender_id.not_in(hidden)))
    if before_id is not None:
        cursor = db.get(Message, before_id)
        if cursor is None or cursor.channel_id != channel.id:
            raise AppError(404, "message_not_found", "Message not found")
        query = query.where(
            or_(
                Message.created_at < cursor.created_at,
                and_(Message.created_at == cursor.created_at, Message.id < cursor.id),
            )
        )
    rows = db.scalars(
        query.order_by(Message.created_at.desc(), Message.id.desc()).limit(limit)
    ).all()
    rows.reverse()
    return rows


def users_by_id(db: Session, ids: set[uuid.UUID]) -> dict[uuid.UUID, User]:
    """
    Load several users with ONE query.
    """
    if not ids:
        return {}
    return {user.id: user for user in db.scalars(select(User).where(User.id.in_(ids)))}


def list_conversations(
    db: Session, me: User
) -> list[tuple[User, Message, int]]:
    """
    My private conversations, the most recent first: (the other user, the last
    message, how many messages I have not read).

    One small query per conversation, bounded by CONVERSATION_LIMIT. A single
    grouped query would be faster, and harder to read: not needed at this size.
    """
    rows = db.execute(
        select(ChannelMember, Channel)
        .join(Channel, ChannelMember.channel_id == Channel.id)
        .where(ChannelMember.user_id == me.id, Channel.kind == ChannelKind.DM)
        .limit(CONVERSATION_LIMIT)
    ).all()
    if not rows:
        return []

    channel_ids = [channel.id for _, channel in rows]
    partner_by_channel = {
        channel_id: user_id
        for channel_id, user_id in db.execute(
            select(ChannelMember.channel_id, ChannelMember.user_id).where(
                ChannelMember.channel_id.in_(channel_ids), ChannelMember.user_id != me.id
            )
        )
    }
    partners = users_by_id(db, set(partner_by_channel.values()))

    conversations = []
    for member, channel in rows:
        partner = partners.get(partner_by_channel.get(channel.id))
        last = db.scalar(
            select(Message)
            .where(Message.channel_id == channel.id)
            .order_by(Message.created_at.desc(), Message.id.desc())
            .limit(1)
        )
        if partner is None or last is None:
            continue
        unread_query = (
            select(func.count())
            .select_from(Message)
            .where(Message.channel_id == channel.id, Message.sender_id != me.id)
        )
        if member.last_read_at is not None:
            unread_query = unread_query.where(Message.created_at > member.last_read_at)
        conversations.append((partner, last, db.scalar(unread_query) or 0))

    conversations.sort(key=lambda item: item[1].created_at, reverse=True)
    return conversations


def mark_read(db: Session, me: User, other_id: uuid.UUID) -> None:
    """
    I have read my conversation with `other_id`. Nothing to do if there is none.
    """
    channel = _find_channel(db, Channel.dm_key(me.id, other_id))
    if channel is None:
        return
    member = db.get(ChannelMember, (channel.id, me.id))
    if member is not None:
        member.last_read_at = utcnow()
        db.commit()




def post_system_message(db: Session, room_code: str, content: str) -> Message:
    """
    Post a server-generated notification in a room's chat channel (module #13:
    game notifications in chat). The message has no sender and kind='system'.
    """
    key = f"room:{room_code.upper()}"
    channel = _get_or_create_channel(db, ChannelKind.ROOM, key)
    message = Message(
        channel_id=channel.id,
        sender_id=None,
        kind=MessageKind.SYSTEM,
        content=content,
    )
    db.add(message)
    db.commit()
    db.refresh(message)
    return message


def was_read_by(db: Session, message: Message, by_user_id: uuid.UUID, me_id: uuid.UUID) -> bool:
    """
    Check if a message in a DM channel was read by another user.
    For DMs: a message is "read" if it was created before the other user's last_read_at.
    Module #13: used to determine if "Lu ✓" should show on page load.
    """
    channel = db.get(Channel, message.channel_id)
    if channel is None or channel.kind != ChannelKind.DM:
        return False
    
    # Get the other user's last_read_at timestamp for this channel
    member = db.query(ChannelMember).filter(
        ChannelMember.channel_id == channel.id,
        ChannelMember.user_id == by_user_id,
    ).first()
    
    if member is None or member.last_read_at is None:
        return False
    
    # Message is read if it was created before the other user read the channel
    return message.created_at <= member.last_read_at

