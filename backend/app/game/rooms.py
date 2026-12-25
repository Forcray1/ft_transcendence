"""
Room layer: rooms in memory, their members, the public room list, the
reconnection grace period and one running Game per room
(docs/protocol.md, sections 3 to 5).

The message handlers (app/ws/handlers/rooms.py and game.py) only validate
payloads and call the `rooms` registry below; everything that changes a room
happens here.

Concurrency: the server runs one asyncio event loop, and every method of
RoomRegistry that reads or changes a room is synchronous (no `await`
inside). A call therefore runs from start to end without any other handler
or task running in between: each room has one authoritative state, and two
words submitted at the same time are handled one after the other. The only
awaits are in the background tasks (bomb ticks, grace periods, lobby
updates), which check the room again after each sleep.
"""

import asyncio
import dataclasses
import logging
import secrets
import time
import uuid
from collections.abc import Coroutine
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from app.core.db import SessionLocal
from app.game.engine import Event, Game, GameSettings
from app.game.resources import get_dictionary, get_syllable_pool
from app.game.syllables import DIFFICULTY_BANDS
from app.models.common import utcnow
from app.services import chat as chat_service
from app.services import gamification as gamification_service
from app.services import matches as matches_service
from app.ws.connection import WsUser
from app.ws.manager import manager
from app.ws.protocol import WsError

logger = logging.getLogger("app.rooms")

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L
CODE_LENGTH = 6
MAX_PLAYERS = 16
GRACE_SECONDS = 30.0  # a disconnected member keeps their place this long
TICK_SECONDS = 0.1  # how often a running game checks its bomb
LOBBY_INTERVAL = 1.0  # at most one lobby.rooms update per second
LOBBY_GROUP = "lobby"

PLAYER = "player"
SPECTATOR = "spectator"


def clock() -> float:
    """
    Game time given to the engine. Tests replace it to make the bomb explode
    without waiting.
    """
    return time.monotonic()


def normalize_code(text: str) -> str:
    return text.strip().upper()


@dataclass(frozen=True)
class RoomSettings:
    """
    What the host can change (module #7). Invalid values raise ValueError.
    """

    lives: int = 2
    min_turn_seconds: float = 10.0
    max_turn_seconds: float = 20.0
    difficulty: str = "medium"

    def __post_init__(self) -> None:
        if self.difficulty not in DIFFICULTY_BANDS:
            raise ValueError(f"difficulty must be one of {', '.join(DIFFICULTY_BANDS)}")
        self.game_settings()  # checks the numbers

    def game_settings(self) -> GameSettings:
        return GameSettings(
            lives=self.lives,
            min_turn_seconds=self.min_turn_seconds,
            max_turn_seconds=self.max_turn_seconds,
        )

    def updated(self, changes: dict[str, Any]) -> "RoomSettings":
        try:
            return dataclasses.replace(self, **changes)
        except (TypeError, ValueError) as error:
            raise WsError("invalid_settings", str(error)) from None

    def to_dict(self) -> dict[str, Any]:
        return dataclasses.asdict(self)


@dataclass
class Member:
    user: WsUser
    role: str  # PLAYER or SPECTATOR
    connected: bool = True

    def to_dict(self) -> dict[str, Any]:
        return {**self.user.public(), "role": self.role, "connected": self.connected}


@dataclass
class Room:
    id: str
    host: uuid.UUID
    settings: RoomSettings
    visibility: str  # "public" or "private"
    members: dict[uuid.UUID, Member] = field(default_factory=dict)  # in joining order
    game: Game | None = None  # None between games
    game_started_at: datetime | None = None  # wall clock, for the saved match (#9)

    @property
    def group(self) -> str:
        return f"room:{self.id}"

    def count(self, role: str) -> int:
        return sum(1 for m in self.members.values() if m.role == role)

    def state(self) -> dict[str, Any]:
        """Payload of room.state: enough to redraw the whole room page."""
        return {
            "room_id": self.id,
            "visibility": self.visibility,
            "host": self.host,
            "settings": self.settings.to_dict(),
            "members": [m.to_dict() for m in self.members.values()],
            "game": self.game.snapshot() if self.game else None,
        }

    def summary(self) -> dict[str, Any]:
        """One entry of lobby.rooms."""
        return {
            "room_id": self.id,
            "host": {"id": self.host, "display_name": self.members[self.host].user.display_name},
            "players": self.count(PLAYER),
            "max_players": MAX_PLAYERS,
            "spectators": self.count(SPECTATOR),
            "status": "running" if self.game else "waiting",
            "settings": self.settings.to_dict(),
        }


class RoomRegistry:
    def __init__(self) -> None:
        self.rooms: dict[str, Room] = {}
        self._user_room: dict[uuid.UUID, str] = {}
        self._grace: dict[uuid.UUID, asyncio.Task] = {}
        self._lobby_task: asyncio.Task | None = None
        self._lobby_sent = 0.0
        # Strong references: the event loop only keeps weak ones.
        self._tasks: set[asyncio.Task] = set()

    # ------------------------------------------------------------- lookup

    def room_of(self, user_id: uuid.UUID) -> Room | None:
        room_id = self._user_room.get(user_id)
        return self.rooms.get(room_id) if room_id else None

    def _require_room(self, user_id: uuid.UUID) -> Room:
        room = self.room_of(user_id)
        if room is None:
            raise WsError("not_in_room", "Join a room first")
        return room

    @staticmethod
    def _require_host(room: Room, user_id: uuid.UUID) -> None:
        if room.host != user_id:
            raise WsError("not_host", "Only the host can do this")

    @staticmethod
    def _require_no_game(room: Room) -> None:
        if room.game is not None:
            raise WsError("game_running", "Not possible while a game is running")

    # ------------------------------------------------------------- rooms

    def create(self, user: WsUser, settings: dict[str, Any], visibility: str) -> Room:
        room_settings = RoomSettings().updated(settings)
        self.leave(user.id)
        room = Room(self._new_code(), user.id, room_settings, visibility)
        self.rooms[room.id] = room
        self._add(room, user, PLAYER)
        self._lobby_changed()
        logger.info("room %s created by %s", room.id, user.id)
        return room

    def join(self, user: WsUser, room_id: str, role: str) -> Room:
        """
        Join a room, or come back to it. The caller sends room.state to `user`;
        the other members get it here.
        """
        room = self.rooms.get(normalize_code(room_id))
        if room is None:
            raise WsError("room_not_found", "No room with this code")

        member = room.members.get(user.id)
        if member is not None:
            # Already a member: a refresh, a second tab, or a change of role.
            if room.game is None and role != member.role:
                if role == PLAYER and room.count(PLAYER) >= MAX_PLAYERS:
                    raise WsError("room_full", "This room is full")
                member.role = role
            self._cancel_grace(user.id)
            member.user = user
            member.connected = True
        else:
            if room.game is not None:
                role = SPECTATOR  # nobody joins a game in progress
            elif role == PLAYER and room.count(PLAYER) >= MAX_PLAYERS:
                raise WsError("room_full", "This room is full")
            self.leave(user.id)
            self._add(room, user, role)

        self._broadcast_state(room, exclude=user.id)
        self._lobby_changed()
        return room

    def leave(self, user_id: uuid.UUID) -> None:
        """
        Leave the current room, if any. A player of a running game is
        eliminated. The last member out closes the room.
        """
        room = self.room_of(user_id)
        if room is None:
            return
        self._cancel_grace(user_id)
        del self._user_room[user_id]
        del room.members[user_id]
        manager.leave(room.group, user_id)

        if room.game is not None:
            self._play(room, room.game.remove_player(user_id, clock()))
        if not room.members:
            del self.rooms[room.id]
            room.game = None  # stops its tick task
            self._forget_chat(room.id)
            logger.info("room %s closed", room.id)
        else:
            if room.host == user_id:
                room.host = next(iter(room.members))  # the oldest member
            self._broadcast_state(room)
        self._lobby_changed()

    def update_settings(
        self, user_id: uuid.UUID, changes: dict[str, Any], visibility: str | None
    ) -> None:
        room = self._require_room(user_id)
        self._require_host(room, user_id)
        self._require_no_game(room)
        room.settings = room.settings.updated(changes)
        if visibility is not None:
            room.visibility = visibility
        self._broadcast_state(room)
        self._lobby_changed()

    def _add(self, room: Room, user: WsUser, role: str) -> None:
        room.members[user.id] = Member(user, role)
        self._user_room[user.id] = room.id
        manager.join(room.group, user.id)
        manager.leave(LOBBY_GROUP, user.id)  # implicit lobby.unsubscribe

    def _new_code(self) -> str:
        while True:
            code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))
            if code not in self.rooms:
                return code

    def _broadcast_state(self, room: Room, exclude: uuid.UUID | None = None) -> None:
        manager.broadcast(room.group, "room.state", room.state(), exclude=[exclude] if exclude else ())

    # ------------------------------------------------------------- game

    def start(self, user_id: uuid.UUID) -> None:
        """
        Start a game with every member whose role is player. The dictionary
        and syllable pools must already be loaded (resources.preload).
        """
        room = self._require_room(user_id)
        self._require_host(room, user_id)
        self._require_no_game(room)
        players = [uid for uid, m in room.members.items() if m.role == PLAYER]
        if len(players) < 2:
            raise WsError("not_enough_players", "A game needs at least 2 players")

        game = Game(
            players,
            get_dictionary(),
            get_syllable_pool(room.settings.difficulty),
            room.settings.game_settings(),
        )
        room.game = game
        room.game_started_at = utcnow()
        logger.info("room %s: game started with %d players", room.id, len(players))
        self._play(room, game.start(clock()))
        self._spawn(self._tick_loop(room, game), f"room-tick-{room.id}")
        self._post_game_notification(room, "La partie commence !")
        self._lobby_changed()

    def submit_word(self, user_id: uuid.UUID, word: str, request_id: str | None) -> None:
        room = self._require_room(user_id)
        if room.game is None:
            manager.send(
                user_id,
                "game.word_rejected",
                {"player": user_id, "word": word, "reason": "not_running"},
                request_id,
            )
            return
        self._play(room, room.game.submit_word(user_id, word, clock()), request_id)

    def typing(self, user_id: uuid.UUID, text: str) -> None:
        """Relay what the current player types. Ignored from anyone else."""
        room = self.room_of(user_id)
        if room is None or room.game is None or room.game.current_player != user_id:
            return
        manager.broadcast(room.group, "game.typing", {"player": user_id, "text": text}, exclude=[user_id])

    def _play(self, room: Room, events: list[Event], request_id: str | None = None) -> None:
        """
        Send the engine's events: to the room, or privately to one player
        with the id of the request that caused them. Ends the game on game.over.
        """
        result = None  # the payload of game.over
        for event in events:
            if event.to is None:
                manager.broadcast(room.group, event.type, event.payload)
            else:
                manager.send(event.to, event.type, event.payload, request_id)
            if event.type == "game.over":
                result = event.payload
        if result is not None:
            winner_id = result.get("winner")
            if winner_id is not None and winner_id in room.members:
                winner_name = room.members[winner_id].user.display_name
                notif = f"{winner_name} remporte la partie !"
            else:
                notif = "Tout le monde a perdu !"
            self._save_match(room, result)
            room.game = None
            logger.info("room %s: game over", room.id)
            self._post_game_notification(room, notif)
            if room.members:
                self._broadcast_state(room)  # back to the lobby state, game: null
            self._lobby_changed()

    @staticmethod
    def _forget_chat(room_code: str) -> None:
        """
        Module #12: a room code can be drawn again later, so the chat of a room
        that closes is deleted. A database error is logged and never breaks the room.
        """
        try:
            with SessionLocal() as db:
                chat_service.delete_room_history(db, room_code)
        except Exception:
            logger.exception("room %s: its chat could not be deleted", room_code)

    def _post_game_notification(self, room: Room, content: str) -> None:
        """
        Module #13: post a system message in the room's chat and broadcast it
        live as chat.message so every member's chat panel updates immediately.
        A failure is logged and never breaks the room.
        """
        try:
            with SessionLocal() as db:
                message = chat_service.post_system_message(db, room.id, content)
            manager.broadcast(
                room.group,
                "chat.message",
                {
                    "id": str(message.id),
                    "channel": f"room:{room.id}",
                    "sender": None,
                    "kind": "system",
                    "content": content,
                    "room_code": None,
                    "created_at": message.created_at.isoformat(),
                },
            )
        except Exception:
            logger.exception("room %s: could not post game notification", room.id)

    def _save_match(self, room: Room, result: dict[str, Any]) -> None:
        """
        Module #9: keep the finished game for the statistics and match history.
        Module #10: then give the players their XP and achievements, and tell
        each one privately (game.rewards). A database error is logged and never
        breaks the room; a failed reward never loses the saved match.
        """
        try:
            with SessionLocal() as db:
                match = matches_service.save_match(
                    db,
                    room_code=room.id,
                    settings=room.settings.to_dict(),
                    started_at=room.game_started_at or utcnow(),
                    ended_at=utcnow(),
                    result=result,
                )
                try:
                    rewards = gamification_service.reward_match(db, match, result)
                except Exception:
                    db.rollback()
                    logger.exception("room %s: the rewards could not be given", room.id)
                    return
        except Exception:
            logger.exception("room %s: the match could not be saved", room.id)
            return
        for user_id, payload in rewards.items():
            manager.send(user_id, "game.rewards", payload)

    async def _tick_loop(self, room: Room, game: Game) -> None:
        """Make the bomb explode on time. Stops when the game is over or gone."""
        while room.game is game:
            await asyncio.sleep(TICK_SECONDS)
            if room.game is not game:
                return
            try:
                self._play(room, game.tick(clock()))
            except Exception:
                # Keep ticking: one failed send must not freeze the bomb.
                logger.exception("room %s: tick failed", room.id)

    # ------------------------------------------------------------- connection

    def disconnected(self, user_id: uuid.UUID) -> None:
        """
        The user's socket closed: they keep their place for GRACE_SECONDS.
        During that time a running game goes on (their bomb can explode).
        """
        manager.leave(LOBBY_GROUP, user_id)
        room = self.room_of(user_id)
        if room is None:
            return
        room.members[user_id].connected = False
        self._broadcast_state(room)
        self._cancel_grace(user_id)
        self._grace[user_id] = self._spawn(self._expire(user_id), f"room-grace-{user_id}")

    def reconnected(self, user: WsUser) -> None:
        """The user is back within the grace period: they get the room again."""
        room = self.room_of(user.id)
        if room is None:
            return
        self._cancel_grace(user.id)
        member = room.members[user.id]
        member.user = user
        member.connected = True
        manager.send(user.id, "room.state", room.state())
        self._broadcast_state(room, exclude=user.id)

    async def _expire(self, user_id: uuid.UUID) -> None:
        await asyncio.sleep(GRACE_SECONDS)
        self._grace.pop(user_id, None)  # before leave(), which would cancel this task
        logger.info("user %s did not come back: removed from their room", user_id)
        self.leave(user_id)

    def _cancel_grace(self, user_id: uuid.UUID) -> None:
        task = self._grace.pop(user_id, None)
        if task is not None:
            task.cancel()

    # ------------------------------------------------------------- lobby

    def lobby_rooms(self) -> dict[str, Any]:
        return {"rooms": [r.summary() for r in self.rooms.values() if r.visibility == "public"]}

    def subscribe_lobby(self, user_id: uuid.UUID) -> dict[str, Any]:
        manager.join(LOBBY_GROUP, user_id)
        return self.lobby_rooms()

    def unsubscribe_lobby(self, user_id: uuid.UUID) -> None:
        manager.leave(LOBBY_GROUP, user_id)

    def _lobby_changed(self) -> None:
        """Schedule a lobby.rooms update, at most one per LOBBY_INTERVAL."""
        if self._lobby_task is not None:
            return  # one is already on its way and will include this change
        delay = max(0.0, self._lobby_sent + LOBBY_INTERVAL - time.monotonic())
        self._lobby_task = self._spawn(self._send_lobby(delay), "lobby-update")

    async def _send_lobby(self, delay: float) -> None:
        await asyncio.sleep(delay)
        self._lobby_task = None
        self._lobby_sent = time.monotonic()
        manager.broadcast(LOBBY_GROUP, "lobby.rooms", self.lobby_rooms())

    # ------------------------------------------------------------- tasks

    def _spawn(self, coro: Coroutine[Any, Any, None], name: str) -> asyncio.Task:
        task = asyncio.create_task(coro, name=name)
        self._tasks.add(task)
        task.add_done_callback(self._task_done)
        return task

    def _task_done(self, task: asyncio.Task) -> None:
        self._tasks.discard(task)
        if not task.cancelled() and task.exception() is not None:
            logger.error("background task %s failed", task.get_name(), exc_info=task.exception())

    async def shutdown(self) -> None:
        """Server shutdown: stop every background task, forget every room."""
        tasks = list(self._tasks)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        self.reset()

    def reset(self) -> None:
        """Forget every room (tests; shutdown)."""
        self.rooms.clear()
        self._user_room.clear()
        self._grace.clear()
        self._tasks.clear()
        self._lobby_task = None
        self._lobby_sent = 0.0


rooms = RoomRegistry()
