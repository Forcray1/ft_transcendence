"""random UUID primary keys instead of sequential integers

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-07 13:45:00

Every id becomes a random UUID (uuid4): an id seen in a URL, an API answer or
a WebSocket message no longer tells how many rows exist, and the next one
cannot be guessed.

Changing the type of a primary key referenced by every other table cannot be
done column by column, so the tables are rebuilt:
- the accounts (users) are kept, each one gets a new random id;
- the other tables must be empty (no feature writes to them yet). If one is
  not, the migration stops before changing anything, with the table's name.
Existing sessions become invalid (they carried the old id): users log in again.
"""

from typing import Sequence, Union
import uuid

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Children first, so that they can be dropped in this order.
OTHER_TABLES = [
    "match_players",
    "user_achievements",
    "messages",
    "channel_members",
    "friendships",
    "blocks",
    "matches",
    "channels",
    "achievements",
]
USER_COLUMNS = [
    "email",
    "display_name",
    "display_name_key",
    "password_hash",
    "avatar_path",
    "bio",
    "created_at",
    "xp",
    "last_seen_at",
]


def _create_schema(id_type: sa.types.TypeEngine, channel_key_length: int) -> None:
    """The whole schema of revision 0002, with `id_type` for every id."""

    def pk() -> sa.Column:
        return sa.Column("id", id_type, nullable=False)

    def fk(name: str, nullable: bool = False) -> sa.Column:
        return sa.Column(name, id_type, nullable=nullable)

    op.create_table(
        "users",
        pk(),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("display_name", sa.String(length=30), nullable=False),
        sa.Column("display_name_key", sa.String(length=30), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("avatar_path", sa.String(length=255), nullable=True),
        sa.Column("bio", sa.String(length=280), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("xp", sa.Integer(), server_default="0", nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("xp >= 0", name=op.f("ck_users_xp_not_negative")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
        sa.UniqueConstraint("display_name", name=op.f("uq_users_display_name")),
        sa.UniqueConstraint("display_name_key", name=op.f("uq_users_display_name_key")),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)

    op.create_table(
        "achievements",
        pk(),
        sa.Column("code", sa.String(length=50), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("xp_reward", sa.Integer(), server_default="0", nullable=False),
        sa.CheckConstraint("xp_reward >= 0", name=op.f("ck_achievements_xp_not_negative")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_achievements")),
        sa.UniqueConstraint("code", name=op.f("uq_achievements_code")),
    )
    op.create_table(
        "channels",
        pk(),
        sa.Column(
            "kind",
            sa.Enum("global", "room", "dm", name="kind", native_enum=False,
                    create_constraint=True, length=16),
            nullable=False,
        ),
        sa.Column("key", sa.String(length=channel_key_length), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_channels")),
        sa.UniqueConstraint("key", name=op.f("uq_channels_key")),
    )
    op.create_table(
        "blocks",
        fk("blocker_id"),
        fk("blocked_id"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("blocker_id <> blocked_id", name=op.f("ck_blocks_not_self")),
        sa.ForeignKeyConstraint(["blocked_id"], ["users.id"], name=op.f("fk_blocks_blocked_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["blocker_id"], ["users.id"], name=op.f("fk_blocks_blocker_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("blocker_id", "blocked_id", name=op.f("pk_blocks")),
    )
    op.create_index(op.f("ix_blocks_blocked_id"), "blocks", ["blocked_id"], unique=False)

    op.create_table(
        "channel_members",
        fk("channel_id"),
        fk("user_id"),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_read_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["channel_id"], ["channels.id"], name=op.f("fk_channel_members_channel_id_channels"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_channel_members_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("channel_id", "user_id", name=op.f("pk_channel_members")),
    )
    op.create_index(op.f("ix_channel_members_user_id"), "channel_members", ["user_id"], unique=False)

    op.create_table(
        "friendships",
        fk("user_low_id"),
        fk("user_high_id"),
        fk("requester_id"),
        sa.Column(
            "status",
            sa.Enum("pending", "accepted", name="status", native_enum=False,
                    create_constraint=True, length=16),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("requester_id = user_low_id OR requester_id = user_high_id", name=op.f("ck_friendships_requester_in_pair")),
        sa.CheckConstraint("user_low_id < user_high_id", name=op.f("ck_friendships_ordered_pair")),
        sa.ForeignKeyConstraint(["requester_id"], ["users.id"], name=op.f("fk_friendships_requester_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_high_id"], ["users.id"], name=op.f("fk_friendships_user_high_id_users"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_low_id"], ["users.id"], name=op.f("fk_friendships_user_low_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_low_id", "user_high_id", name=op.f("pk_friendships")),
    )
    op.create_index(op.f("ix_friendships_user_high_id"), "friendships", ["user_high_id"], unique=False)

    op.create_table(
        "matches",
        pk(),
        sa.Column("room_code", sa.String(length=8), nullable=True),
        sa.Column("settings", sa.JSON(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=False),
        fk("winner_id", nullable=True),
        sa.CheckConstraint("ended_at >= started_at", name=op.f("ck_matches_ends_after_start")),
        sa.ForeignKeyConstraint(["winner_id"], ["users.id"], name=op.f("fk_matches_winner_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_matches")),
    )
    op.create_index(op.f("ix_matches_ended_at"), "matches", ["ended_at"], unique=False)
    op.create_index(op.f("ix_matches_winner_id"), "matches", ["winner_id"], unique=False)

    op.create_table(
        "messages",
        pk(),
        fk("channel_id"),
        fk("sender_id", nullable=True),
        sa.Column(
            "kind",
            sa.Enum("text", "game_invite", name="kind", native_enum=False,
                    create_constraint=True, length=16),
            nullable=False,
        ),
        sa.Column("content", sa.String(length=500), nullable=False),
        sa.Column("room_code", sa.String(length=8), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("kind <> 'game_invite' OR room_code IS NOT NULL", name=op.f("ck_messages_invite_has_room")),
        sa.ForeignKeyConstraint(["channel_id"], ["channels.id"], name=op.f("fk_messages_channel_id_channels"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["sender_id"], ["users.id"], name=op.f("fk_messages_sender_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_messages")),
    )
    op.create_index("ix_messages_channel_id_created_at", "messages", ["channel_id", "created_at"], unique=False)
    op.create_index(op.f("ix_messages_sender_id"), "messages", ["sender_id"], unique=False)

    op.create_table(
        "user_achievements",
        fk("user_id"),
        fk("achievement_id"),
        sa.Column("unlocked_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["achievement_id"], ["achievements.id"], name=op.f("fk_user_achievements_achievement_id_achievements"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_user_achievements_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "achievement_id", name=op.f("pk_user_achievements")),
    )
    op.create_index(op.f("ix_user_achievements_achievement_id"), "user_achievements", ["achievement_id"], unique=False)

    op.create_table(
        "match_players",
        pk(),
        fk("match_id"),
        fk("user_id", nullable=True),
        sa.Column("rank", sa.Integer(), nullable=False),
        sa.Column("words_found", sa.Integer(), server_default="0", nullable=False),
        sa.Column("xp_gained", sa.Integer(), server_default="0", nullable=False),
        sa.CheckConstraint("rank >= 1", name=op.f("ck_match_players_rank_positive")),
        sa.CheckConstraint("words_found >= 0", name=op.f("ck_match_players_words_not_negative")),
        sa.CheckConstraint("xp_gained >= 0", name=op.f("ck_match_players_xp_not_negative")),
        sa.ForeignKeyConstraint(["match_id"], ["matches.id"], name=op.f("fk_match_players_match_id_matches"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_match_players_user_id_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_match_players")),
        sa.UniqueConstraint("match_id", "rank", name=op.f("uq_match_players_match_id_rank")),
        sa.UniqueConstraint("match_id", "user_id", name=op.f("uq_match_players_match_id_user_id")),
    )
    op.create_index(op.f("ix_match_players_user_id"), "match_players", ["user_id"], unique=False)


def _rebuild(id_type: sa.types.TypeEngine, channel_key_length: int, new_id) -> None:
    connection = op.get_bind()
    for table in OTHER_TABLES:
        count = connection.execute(sa.text(f'SELECT COUNT(*) FROM "{table}"')).scalar()
        if count:
            raise RuntimeError(
                f"Table {table!r} has {count} row(s): this migration only keeps the "
                "accounts. Empty it, or write the conversion of its ids, first."
            )
    users = connection.execute(
        sa.text("SELECT " + ", ".join(USER_COLUMNS) + " FROM users ORDER BY created_at")
    ).mappings().all()

    for table in OTHER_TABLES:
        op.drop_table(table)
    op.drop_table("users")

    _create_schema(id_type, channel_key_length)

    if users:
        table = sa.table("users", sa.column("id", id_type), *(sa.column(c) for c in USER_COLUMNS))
        op.bulk_insert(table, [{"id": new_id(i), **row} for i, row in enumerate(users, 1)])
        if connection.dialect.name == "postgresql" and isinstance(id_type, sa.Integer):
            # Downgrade only: the next account must not reuse an inserted id.
            connection.execute(
                sa.text("SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT MAX(id) FROM users))")
            )


def upgrade() -> None:
    _rebuild(sa.Uuid(), 80, lambda _: uuid.uuid4())


def downgrade() -> None:
    _rebuild(sa.Integer(), 64, lambda position: position)
