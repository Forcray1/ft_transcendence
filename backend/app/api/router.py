"""
Every REST route of the application, under /api.
To add a feature: create app/api/<feature>.py with
`router = APIRouter(prefix="/<feature>", tags=["<feature>"])`, then include it here.
"""

from fastapi import APIRouter

from app.api import auth, blocks, chat, friends, gamification, health, matches, users

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(friends.router)
api_router.include_router(chat.router)
api_router.include_router(blocks.router)
api_router.include_router(matches.router)
api_router.include_router(gamification.router)
api_router.include_router(gamification.leaderboard_router)
