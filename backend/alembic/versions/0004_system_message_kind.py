"""add 'system' to messages.kind (game notifications)

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-25 00:00:00

Adds the value 'system' to the CHECK constraint on messages.kind, which
previously allowed only 'text' and 'game_invite'. System messages are
server-generated room notifications (game start, game over) with no sender.
"""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("messages", schema=None) as batch_op:
        # "kind" → naming convention → "ck_messages_kind".
        batch_op.drop_constraint("kind", type_="check")
        batch_op.create_check_constraint(
            "kind",
            "kind IN ('text', 'game_invite', 'system')",
        )


def downgrade() -> None:
    # Remove any system messages before reverting: they would violate the
    # narrower constraint.
    op.execute("DELETE FROM messages WHERE kind = 'system'")
    with op.batch_alter_table("messages", schema=None) as batch_op:
        batch_op.drop_constraint("kind", type_="check")
        batch_op.create_check_constraint(
            "kind",
            "kind IN ('text', 'game_invite')",
        )
