"""
Helpers shared by the models.
"""

from datetime import datetime, timezone
from enum import StrEnum

from sqlalchemy import DateTime, Enum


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
