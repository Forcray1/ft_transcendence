import os
from pathlib import Path

SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-change-me")
ALGORITHM = "HS256"

SESSION_COOKIE_NAME = "session"
SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7  # 7 days

COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "false").lower() == "true"

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./spike.db")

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
