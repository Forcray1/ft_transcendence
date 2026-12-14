import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models.user import User
from app.schemas.chat import ChatUser
from app.services import blocks as blocks_service

router = APIRouter(prefix="/blocks", tags=["blocks"])


class BlockedOut(BaseModel):
    blocked: bool


@router.get("", response_model=list[ChatUser])
def read_blocked(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The users I blocked."""
    return [ChatUser.from_user(blocked) for blocked in blocks_service.list_blocked(db, user.id)]


@router.get("/{other_id}", response_model=BlockedOut)
def read_block(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Did I block this user?"""
    return BlockedOut(blocked=blocks_service.is_blocking(db, user.id, other_id))


@router.put("/{other_id}", status_code=204)
def block_user(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    blocks_service.block(db, user.id, other_id)


@router.delete("/{other_id}", status_code=204)
def unblock_user(
    other_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    blocks_service.unblock(db, user.id, other_id)
