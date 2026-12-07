import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.user import User, name_key
from app.services import avatars


def get_user_or_404(db: Session, user_id: uuid.UUID) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise AppError(404, "user_not_found", "User not found")
    return user


def get_user_by_name_or_404(db: Session, display_name: str) -> User:
    """Find a user by display name, whatever the case ("Alice" = "alice")."""
    user = db.scalar(select(User).where(User.display_name_key == name_key(display_name)))
    if user is None:
        raise AppError(404, "user_not_found", "User not found")
    return user


def update_profile(db: Session, user: User, updates: dict) -> User:
    for field, value in updates.items():
        setattr(user, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(409, "display_name_taken", "This display name is already used")
    db.refresh(user)
    return user


def set_avatar(db: Session, user: User, png_bytes: bytes) -> User:
    old_filename = user.avatar_path
    new_filename = avatars.save_avatar(png_bytes)
    user.avatar_path = new_filename
    try:
        db.commit()
    except Exception:
        db.rollback()
        avatars.delete_avatar_file(new_filename)  # do not leave an orphan file
        raise
    avatars.delete_avatar_file(old_filename)  # only after the DB is safe
    db.refresh(user)
    return user


def remove_avatar(db: Session, user: User) -> User:
    old_filename = user.avatar_path
    user.avatar_path = None
    db.commit()
    avatars.delete_avatar_file(old_filename)
    db.refresh(user)
    return user
