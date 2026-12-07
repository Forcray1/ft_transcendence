import uuid
from datetime import datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)

from app.models.user import User
from app.services.avatars import avatar_url

DISPLAY_NAME_PATTERN = r"^[A-Za-z0-9_-]+$"


class UserPublic(BaseModel):
    """
    What any logged-in user may see about another user. No email.
    """

    id: uuid.UUID
    display_name: str
    bio: str | None
    avatar_url: str
    created_at: datetime

    @classmethod
    def from_user(cls, user: User) -> "UserPublic":
        return cls(
            id=user.id,
            display_name=user.display_name,
            bio=user.bio,
            avatar_url=avatar_url(user.avatar_path),
            created_at=user.created_at,
        )


class UserMe(UserPublic):
    """
    What a user sees about themselves.
    """

    email: EmailStr

    @classmethod
    def from_user(cls, user: User) -> "UserMe":
        return cls(**UserPublic.from_user(user).model_dump(), email=user.email)


class ProfileUpdate(BaseModel):
    """
    Body of PATCH /users/me. Only the fields that are sent are changed.
    """

    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(
        default=None, min_length=3, max_length=30, pattern=DISPLAY_NAME_PATTERN
    )
    bio: str | None = Field(default=None, max_length=280)

    @field_validator("bio")
    @classmethod
    def clean_bio(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None

    @model_validator(mode="after")
    def display_name_not_null(self):
        if "display_name" in self.model_fields_set and self.display_name is None:
            raise ValueError("display_name cannot be null")
        return self
