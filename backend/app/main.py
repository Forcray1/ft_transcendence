"""
Entry point of the backend: `uvicorn app.main:app`.

The tables are created and updated by Alembic migrations (make migrate,
or automatically when the Docker container starts), not here.
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.core import config
from app.core.db import SessionLocal
from app.core.errors import register_error_handlers
from app.game.resources import preload as preload_game_data
from app.game.rooms import rooms
from app.services import chat as chat_service
from app.services import gamification as gamification_service
from app.ws.endpoint import router as ws_endpoint
from app.ws.manager import manager as ws_manager

logger = logging.getLogger("app")


def _purge_room_chats() -> None:
    try:
        with SessionLocal() as db:
            chat_service.purge_room_histories(db)
    except Exception:
        logger.exception("could not delete the chat of the old rooms")


def _sync_achievements() -> None:
    try:
        with SessionLocal() as db:
            gamification_service.sync_catalog(db)
    except Exception:
        logger.exception("could not update the achievement catalog")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Rooms live in memory: after a restart none exists, so the chat of the old
    # rooms (module #12) is deleted. A failure here must never stop the server.
    await run_in_threadpool(_purge_room_chats)
    # Module #10: the achievements defined in code, copied into the database.
    await run_in_threadpool(_sync_achievements)
    # Dictionary and syllable pools (about 1.5 s, once per process), so the
    # first room.start does not wait for them.
    await run_in_threadpool(preload_game_data)
    yield
    await rooms.shutdown()
    # Shutdown (deploy, restart): close the sockets with 1001 so that the
    # clients reconnect to the new server on their own.
    await ws_manager.close_all()


def create_app() -> FastAPI:
    config.check()
    logging.basicConfig(
        level=config.LOG_LEVEL,
        format="%(levelname)s:     [%(name)s] %(message)s",
    )

    app = FastAPI(
        title="ft_transcendence API",
        summary="Multiplayer word game: accounts, profiles, chat and games.",
        version="0.1.0",
        docs_url="/api/docs" if config.API_DOCS else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if config.API_DOCS else None,
        lifespan=lifespan,
    )

    # Development only: the Vite server is another origin. Behind nginx,
    # the frontend and the API share one origin and CORS is not needed.
    if config.CORS_ORIGINS:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=config.CORS_ORIGINS,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    register_error_handlers(app)
    app.include_router(api_router)
    # Real-time messages: wss://<host>/ws (docs/protocol.md).
    app.include_router(ws_endpoint)

    # Uploaded avatars (user data) and the default image.
    # StaticFiles refuses to start on a missing folder.
    config.AVATAR_DIR.mkdir(parents=True, exist_ok=True)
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
    return app


app = create_app()
