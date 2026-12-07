from fastapi import APIRouter, Depends, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.user import User
from app.schemas.user import ProfileUpdate, UserMe, UserPublic
from app.services import avatars
from app.services import users as users_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserMe)
def read_me(user: User = Depends(get_current_user)):
    return UserMe.from_user(user)


@router.patch("/me", response_model=UserMe)
def update_me(
    data: ProfileUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updated = users_service.update_profile(db, user, data.model_dump(exclude_unset=True))
    return UserMe.from_user(updated)


@router.put("/me/avatar", response_model=UserMe)
def upload_avatar(
    file: UploadFile,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw = avatars.read_limited(file.file)
    png = avatars.process_avatar(raw)
    return UserMe.from_user(users_service.set_avatar(db, user, png))


@router.delete("/me/avatar", response_model=UserMe)
def delete_avatar(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return UserMe.from_user(users_service.remove_avatar(db, user))


# Declared AFTER the /me routes. Profiles are addressed by display name, not
# by their sequential id, so the URLs do not reveal how many users exist or
# let anyone walk through every account. "me" cannot be a display name
# (3 characters minimum).
@router.get("/{display_name}", response_model=UserPublic)
def read_user(
    display_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return UserPublic.from_user(users_service.get_user_by_name_or_404(db, display_name))
