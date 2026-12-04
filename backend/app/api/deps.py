from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core import config
from app.core.db import get_db
from app.core.errors import AppError
from app.core.security import decode_session_token
from app.models.user import User


def user_from_token(db: Session, token: str | None) -> User | None:
    """
    Shared by REST and WebSocket code. Returns None when not authenticated.
    """
    if not token:
        return None
    user_id = decode_session_token(token)
    if user_id is None:
        return None
    return db.get(User, user_id)


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    user = user_from_token(db, request.cookies.get(config.SESSION_COOKIE_NAME))
    if user is None:
        raise AppError(401, "not_authenticated", "Authentication required")
    return user
