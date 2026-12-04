from fastapi import FastAPI

from app.api import auth
from app.core.db import Base, engine
from app.core.errors import register_error_handlers
from app.models import user  # noqa: F401  (registers the model on Base)

# Spike only. The real project uses Alembic migrations instead.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Auth spike")
register_error_handlers(app)
app.include_router(auth.router)