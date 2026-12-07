"""
Every model, imported here so that `import app.models` registers all the
tables on Base.metadata (needed by Alembic and by the relationships).
Add new model modules to this list.
"""

from app.models.achievement import Achievement, UserAchievement
from app.models.chat import Channel, ChannelKind, ChannelMember, Message, MessageKind
from app.models.match import Match, MatchPlayer
from app.models.social import Block, Friendship, FriendshipStatus
from app.models.user import User

__all__ = [
    "Achievement",
    "Block",
    "Channel",
    "ChannelKind",
    "ChannelMember",
    "Friendship",
    "FriendshipStatus",
    "Match",
    "MatchPlayer",
    "Message",
    "MessageKind",
    "User",
    "UserAchievement",
]
