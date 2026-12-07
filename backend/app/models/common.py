"""
Helpers shared by the models.
"""

from datetime import datetime, timezone
from enum import StrEnum

from sqlalchemy import DateTime, Enum

# Primary keys are random UUIDs (uuid4), never sequential numbers: an id seen
# in a URL or a message tells nothing about how many rows exist and cannot be
# guessed. Declare them as
#     id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
# (SQLAlchemy stores them as UUID on PostgreSQL, CHAR(32) on SQLite).


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


# Every timestamp is stored with its time zone, in UTC.
Timestamp = DateTime(timezone=True)


def str_enum(enum_cls: type[StrEnum], name: str) -> Enum:
    """
    A Python enum stored as a short string with a CHECK constraint.
    Not a native PostgreSQL enum: adding a value later is a simple migration,
    and the same schema works on SQLite (local runs and tests).
    """
    return Enum(
        enum_cls,
        name=name,
        native_enum=False,
        create_constraint=True,
        length=16,
        values_callable=lambda e: [member.value for member in e],
        validate_strings=True,
    )
