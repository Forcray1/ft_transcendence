from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api import auth, users
from app.core import config
from app.core.db import Base, engine
from app.core.errors import register_error_handlers
from app.models import user  # noqa: F401  (registers the model on Base)

# Spike only. The real project uses Alembic migrations instead.
Base.metadata.create_all(bind=engine)

# StaticFiles refuses to start on a missing folder.
config.AVATAR_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Auth spike")

# CORS middleware for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_error_handlers(app)
app.include_router(auth.router)
app.include_router(users.router)

# Uploaded avatars (user data) and the default image.
app.mount(
    f"{config.MEDIA_URL_PREFIX}/avatars",
    StaticFiles(directory=config.AVATAR_DIR),
    name="avatars",
)
app.mount(
    f"{config.MEDIA_URL_PREFIX}/defaults",
    StaticFiles(directory=config.DEFAULTS_DIR),
    name="defaults",
)
