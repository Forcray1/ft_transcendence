"""display names unique whatever the case (users.display_name_key)

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-07 13:20:00

Profiles are now found by display name (/profile/<name>), and "Alice" and
"alice" may no longer coexist. Existing accounts get their key; if two of
them only differ by case, the most recent one gets "_<id>" appended to its
name, so the migration never fails on existing data.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

NAME_MAX = 30


def upgrade() -> None:
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.add_column(sa.Column("display_name_key", sa.String(length=30), nullable=True))

    users = sa.table(
        "users",
        sa.column("id", sa.Integer),
        sa.column("display_name", sa.String),
        sa.column("display_name_key", sa.String),
    )
    connection = op.get_bind()
    rows = connection.execute(sa.select(users.c.id, users.c.display_name).order_by(users.c.id))
    taken: set[str] = set()
    for user_id, name in rows.fetchall():
        key = name.lower()
        if key in taken:
            suffix = f"_{user_id}"
            name = name[: NAME_MAX - len(suffix)] + suffix
            key = name.lower()
        taken.add(key)
        connection.execute(
            users.update()
            .where(users.c.id == user_id)
            .values(display_name=name, display_name_key=key)
        )

    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.alter_column("display_name_key", existing_type=sa.String(length=30), nullable=False)
        batch_op.create_unique_constraint(batch_op.f("uq_users_display_name_key"), ["display_name_key"])


def downgrade() -> None:
    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.drop_constraint(batch_op.f("uq_users_display_name_key"), type_="unique")
        batch_op.drop_column("display_name_key")
