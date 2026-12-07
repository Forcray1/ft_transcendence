import uuid

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, user_from_token
from app.core import config
from app.core.db import get_db
from app.core.errors import AppError
from app.core.security import (
    DUMMY_HASH,
    create_session_token,
    decode_session_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import LoginIn, RegisterIn
from app.schemas.user import UserMe
from app.ws.manager import manager as ws_manager
from app.ws.protocol import CLOSE_NOT_AUTHENTICATED

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, user_id: uuid.UUID) -> None:
    response.set_cookie(
        key=config.SESSION_COOKIE_NAME,
        value=create_session_token(user_id),
        max_age=config.SESSION_MAX_AGE_SECONDS,
        httponly=True,
        secure=config.COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


@router.post("/register", response_model=UserMe, status_code=201)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    user = User(
        email=data.email.lower(),
        display_name=data.display_name,
        password_hash=hash_password(data.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(409, "user_already_exists", "Email or display name already used")
    db.refresh(user)
    return UserMe.from_user(user)


@router.post("/login", response_model=UserMe)
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    stored_hash = user.password_hash if user else DUMMY_HASH
    password_ok = verify_password(data.password, stored_hash)
    if user is None or not password_ok:
        raise AppError(401, "invalid_credentials", "Invalid email or password")
    _set_session_cookie(response, user.id)
    return UserMe.from_user(user)


@router.post("/logout", status_code=204)
async def logout(request: Request, response: Response):
    response.delete_cookie(key=config.SESSION_COOKIE_NAME, path="/")
    # An open tab must stop receiving the user's real-time messages too:
    # close their WebSocket with 4401 (the client goes to the login page).
    user_id = decode_session_token(request.cookies.get(config.SESSION_COOKIE_NAME) or "")
    if user_id is not None:
        await ws_manager.disconnect_user(user_id, CLOSE_NOT_AUTHENTICATED, "Logged out")


@router.get("/me", response_model=UserMe)
def me(user: User = Depends(get_current_user)):
    return UserMe.from_user(user)


@router.get("/session", response_model=UserMe | None)
def session(request: Request, db: Session = Depends(get_db)):
    """
    Who is logged in? Answers 200 with the user, or 200 with null.
    """
    user = user_from_token(db, request.cookies.get(config.SESSION_COOKIE_NAME))
    return UserMe.from_user(user) if user else None
