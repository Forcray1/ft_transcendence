"""
Every module of this package registers its message handlers on ws_router
when it is imported. To add a feature (rooms, game, chat, presence...):
create app/ws/handlers/<feature>.py, then import it below.
"""

from app.ws.handlers import chat, chat_advanced, friends, game, presence, rooms, system  # noqa: F401
