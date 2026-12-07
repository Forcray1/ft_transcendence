from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.errors import AppError

router = APIRouter(tags=["health"])


@router.get("/health")
def health(db: Session = Depends(get_db)):
    """
    Used by the Docker health check: the API answers and the database too.
    """
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise AppError(503, "database_unavailable", "The database does not answer")
    return {"status": "ok"}
