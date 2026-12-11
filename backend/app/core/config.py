"""
Application settings, read once from the environment (and .env through make
or docker compose). Every other module reads them from here: `config.X`.
"""

import os
from pathlib import Path


def _bool(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    if value is None or value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str, default: list[str]) -> list[str]:
    value = os.environ.get(name)
    if value is None:
        return default
    return [item.strip() for item in value.split(",") if item.strip()]


def normalize_origin(value: str) -> str:
    """`HTTPS://Site.example/` and `https://site.example` are one origin."""
    return value.strip().rstrip("/").lower()


# "development" (local, default) or "production" (Docker).
APP_ENV = os.environ.get("APP_ENV", "development").strip().lower()
IS_PRODUCTION = APP_ENV == "production"

LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO").strip().upper()

_DEV_SECRET_KEY = "dev-only-change-me"
SECRET_KEY = os.environ.get("SECRET_KEY") or _DEV_SECRET_KEY
ALGORITHM = "HS256"

SESSION_COOKIE_NAME = "session"
SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7  # 7 days

COOKIE_SECURE = _bool("COOKIE_SECURE", default=IS_PRODUCTION)

DATABASE_URL = os.environ.get("DATABASE_URL") or "sqlite:///./spike.db"

# Origins allowed to call the API from another origin, with cookies.
# Only needed in development (Vite on :5173 calling the API on :8000);
# behind nginx the frontend and the API share one origin.
CORS_ORIGINS = _list(
    "CORS_ORIGINS",
    [] if IS_PRODUCTION else ["http://localhost:5173", "http://127.0.0.1:5173"],
)

# Origins the site is served from (scheme://host[:port], as a browser sends
# them in Origin). A browser WebSocket from any other page is refused (4403).
# Empty: the Origin must have the host of the request instead, which relies
# on the reverse proxy forwarding the public Host. Local runs can leave it
# empty; the server sets its public domain.
ALLOWED_ORIGINS = [normalize_origin(origin) for origin in _list("ALLOWED_ORIGINS", [])]

# Interactive API documentation, under /api so nginx serves it too.
API_DOCS = _bool("API_DOCS", default=True)

# Media / avatars
# User-uploaded files (this folder must be a Docker volume in the real project)
MEDIA_DIR = Path(os.environ.get("MEDIA_DIR", "./media")).resolve()
AVATAR_DIR = MEDIA_DIR / "avatars"
# Default images shipped with the code (not user data)
DEFAULTS_DIR = Path(__file__).resolve().parent.parent / "static" / "defaults"

# Served under /api so the reverse proxy needs no extra rule
MEDIA_URL_PREFIX = "/api/media"
DEFAULT_AVATAR_URL = f"{MEDIA_URL_PREFIX}/defaults/default_avatar.svg"

AVATAR_MAX_BYTES = 2 * 1024 * 1024  # 2 MB
AVATAR_SIZE = 256
AVATAR_MAX_PIXELS = 25_000_000
AVATAR_ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}


def check() -> None:
    """
    Refuse to start in production with an unsafe configuration.
    Called once when the application is created.
    """
    if APP_ENV not in {"development", "production"}:
        raise RuntimeError(f"APP_ENV must be 'development' or 'production', not {APP_ENV!r}")
    if not IS_PRODUCTION:
        return
    problems = []
    if SECRET_KEY == _DEV_SECRET_KEY or len(SECRET_KEY) < 32:
        problems.append("SECRET_KEY must be set to a random value of at least 32 characters")
    if not COOKIE_SECURE:
        problems.append("COOKIE_SECURE must be true (the site is served over HTTPS)")
    if DATABASE_URL.startswith("sqlite"):
        problems.append("DATABASE_URL must point to PostgreSQL, not SQLite")
    if problems:
        raise RuntimeError("Unsafe production configuration: " + "; ".join(problems))
