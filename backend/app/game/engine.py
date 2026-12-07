"""
Game engine: pure game rules, no network, no database, no asyncio.

The engine is server-authoritative: clients only send intentions
(submit a word, leave), and the engine decides what happens. Every method
returns a list of Events that the room layer sends over the WebSocket, in
the {type, payload} format of docs/protocol.md.

Time is passed in by the caller (`now`, in seconds, e.g. time.monotonic()).
The engine never sleeps or reads the clock, which keeps it deterministic and
easy to test. The room layer calls `tick(now)` regularly to detect an
exploded bomb.

The engine is not thread-safe on purpose: the room layer owns one Game per
room and serializes every call to it (one asyncio.Lock per room). That is
the "one authoritative state per room" rule.

Rules:
- Players play in a fixed order. On their turn, a player must type a word
  that contains the current syllable, exists in the dictionary and has not
  been used yet in this game.
- Each turn has a hidden duration, random between min and max seconds.
- A valid word passes the bomb to the next living player, with a new syllable.
- If the time runs out, the bomb explodes: the player loses a life, a new
  syllable is drawn and the next living player plays.
- A player with no lives left is eliminated. The last player alive wins.
"""

import random
from collections.abc import Hashable, Iterable
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Protocol

from app.game.dictionary import Dictionary, is_well_formed, normalize

PlayerId = Hashable  # the user id (a UUID) in practice


class GameStatus(str, Enum):
    WAITING = "waiting"
    RUNNING = "running"
    FINISHED = "finished"


class RejectReason(str, Enum):
    # Private: only the sender is told.
    NOT_RUNNING = "not_running"
    NOT_YOUR_TURN = "not_your_turn"
    # Public: part of the game, everyone (players and spectators) sees them.
    INVALID = "invalid"
    MISSING_SYLLABLE = "missing_syllable"
    NOT_A_WORD = "not_a_word"
    ALREADY_USED = "already_used"


_PRIVATE_REJECTIONS = {RejectReason.NOT_RUNNING, RejectReason.NOT_YOUR_TURN}


class GameError(Exception):
    """
    Misuse of the engine by the server code (not a player mistake).
    """


@dataclass(frozen=True)
class Event:
    type: str
    payload: dict[str, Any] = field(default_factory=dict)
    to: PlayerId | None = None  # None: broadcast to the whole room


@dataclass(frozen=True)
class GameSettings:
    """
    Customizable per room (module #7). The defaults are a normal game.
    """

    lives: int = 2
    min_turn_seconds: float = 10.0
    max_turn_seconds: float = 20.0
    min_players: int = 2
    max_players: int = 16

    def __post_init__(self) -> None:
        if not 1 <= self.lives <= 10:
            raise ValueError("lives must be between 1 and 10")
        if not 3 <= self.min_turn_seconds <= self.max_turn_seconds <= 120:
            raise ValueError("turn duration must satisfy 3 <= min <= max <= 120")
        if not 2 <= self.min_players <= self.max_players <= 16:
            raise ValueError("players must satisfy 2 <= min <= max <= 16")


class SyllableSource(Protocol):
    def pick(self, rng: random.Random, exclude: str | None = None) -> str: ...


@dataclass
class PlayerState:
    id: PlayerId
    lives: int
    words: int = 0  # accepted words, for match statistics

    @property
    def alive(self) -> bool:
        return self.lives > 0

    def to_dict(self) -> dict[str, Any]:
        return {"id": self.id, "lives": self.lives, "alive": self.alive, "words": self.words}


class Game:
    def __init__(
        self,
        player_ids: Iterable[PlayerId],
        dictionary: Dictionary,
        syllables: SyllableSource,
        settings: GameSettings | None = None,
        rng: random.Random | None = None,
    ):
        self.settings = settings or GameSettings()
        order = list(player_ids)
        if len(set(order)) != len(order):
            raise GameError("duplicate player id")
        if not self.settings.min_players <= len(order) <= self.settings.max_players:
            raise GameError(
                f"a game needs {self.settings.min_players} to "
                f"{self.settings.max_players} players, got {len(order)}"
            )

        self._dictionary = dictionary
        self._syllables = syllables
        self._rng = rng or random.Random()

        self._order: list[PlayerId] = order  # fixed: dead players are skipped
        self.players: dict[PlayerId, PlayerState] = {
            pid: PlayerState(pid, self.settings.lives) for pid in order
        }
        self._turn_index = 0
        self._eliminated: list[PlayerId] = []  # in elimination order

        self.status = GameStatus.WAITING
        self.syllable: str | None = None
        self.deadline: float | None = None  # hidden from clients
        self.used_words: set[str] = set()
        self.winner: PlayerId | None = None

    # ------------------------------------------------------------------ state

    @property
    def current_player(self) -> PlayerId | None:
        if self.status is not GameStatus.RUNNING:
            return None
        return self._order[self._turn_index]

    @property
    def alive_players(self) -> list[PlayerId]:
        return [pid for pid in self._order if self.players[pid].alive]

    def snapshot(self) -> dict[str, Any]:
        """
        Full public state, for a player who (re)joins or a spectator.
        The deadline is not included: the bomb timer is hidden.
        """
        return {
            "status": self.status.value,
            "players": [self.players[pid].to_dict() for pid in self._order],
            "current_player": self.current_player,
            "syllable": self.syllable,
            "used_words": len(self.used_words),
            "winner": self.winner,
        }

    # --------------------------------------------------------------- commands

    def start(self, now: float) -> list[Event]:
        if self.status is not GameStatus.WAITING:
            raise GameError("the game has already started")
        self.status = GameStatus.RUNNING
        self._turn_index = self._rng.randrange(len(self._order))
        self.syllable = self._syllables.pick(self._rng)
        events = [Event("game.started", self.snapshot())]
        events += self._begin_turn(now)
        return events

    def tick(self, now: float) -> list[Event]:
        """
        Call regularly. Makes the bomb explode once the turn time is over.
        """
        if self.status is not GameStatus.RUNNING or self.deadline is None:
            return []
        if now < self.deadline:
            return []
        return self._explode(now)

    def submit_word(self, player_id: PlayerId, word: str, now: float) -> list[Event]:
        # Time first: a word arriving after the deadline is too late.
        events = self.tick(now)

        if self.status is not GameStatus.RUNNING:
            return events + [self._reject(player_id, word, RejectReason.NOT_RUNNING)]
        if player_id != self.current_player:
            return events + [self._reject(player_id, word, RejectReason.NOT_YOUR_TURN)]

        normalized = normalize(word)
        reason = self._check_word(normalized)
        if reason is not None:
            return events + [self._reject(player_id, normalized, reason)]

        self.used_words.add(normalized)
        self.players[player_id].words += 1
        events.append(
            Event("game.word_accepted", {"player": player_id, "word": normalized})
        )
        self.syllable = self._syllables.pick(self._rng, exclude=self.syllable)
        self._advance()
        events += self._begin_turn(now)
        return events

    def remove_player(self, player_id: PlayerId, now: float) -> list[Event]:
        """
        A player leaves or forfeits: eliminated immediately.
        (Reconnection with a grace period is handled by the room layer,
        which only calls this once the grace period is over.)
        """
        events = self.tick(now)
        player = self.players.get(player_id)
        if self.status is not GameStatus.RUNNING or player is None or not player.alive:
            return events

        was_current = player_id == self.current_player
        player.lives = 0
        events += self._eliminate(player_id, reason="left")
        if self.status is GameStatus.RUNNING and was_current:
            self._advance()
            events += self._begin_turn(now)
        return events

    # ---------------------------------------------------------------- helpers

    def _check_word(self, word: str) -> RejectReason | None:
        if not is_well_formed(word):
            return RejectReason.INVALID
        if self.syllable not in word:
            return RejectReason.MISSING_SYLLABLE
        if word not in self._dictionary:
            return RejectReason.NOT_A_WORD
        if word in self.used_words:
            return RejectReason.ALREADY_USED
        return None

    def _reject(self, player_id: PlayerId, word: str, reason: RejectReason) -> Event:
        private = reason in _PRIVATE_REJECTIONS
        return Event(
            "game.word_rejected",
            {"player": player_id, "word": word, "reason": reason.value},
            to=player_id if private else None,
        )

    def _begin_turn(self, now: float) -> list[Event]:
        s = self.settings
        self.deadline = now + self._rng.uniform(s.min_turn_seconds, s.max_turn_seconds)
        return [
            Event("game.turn", {"player": self.current_player, "syllable": self.syllable})
        ]

    def _advance(self) -> None:
        """
        Move the turn to the next living player after the current one.
        """
        n = len(self._order)
        for step in range(1, n + 1):
            index = (self._turn_index + step) % n
            if self.players[self._order[index]].alive:
                self._turn_index = index
                return
        raise GameError("no living player left")  # unreachable: game ends first

    def _explode(self, now: float) -> list[Event]:
        player_id = self.current_player
        player = self.players[player_id]
        player.lives -= 1
        events = [
            Event(
                "game.explosion",
                {"player": player_id, "lives": player.lives, "syllable": self.syllable},
            )
        ]
        if not player.alive:
            events += self._eliminate(player_id, reason="exploded")
        if self.status is GameStatus.RUNNING:
            self.syllable = self._syllables.pick(self._rng, exclude=self.syllable)
            self._advance()
            events += self._begin_turn(now)
        return events

    def _eliminate(self, player_id: PlayerId, reason: str) -> list[Event]:
        self._eliminated.append(player_id)
        events = [Event("game.player_eliminated", {"player": player_id, "reason": reason})]
        if len(self.alive_players) <= 1:
            events.append(self._finish())
        return events

    def _finish(self) -> Event:
        alive = self.alive_players
        self.winner = alive[0] if alive else None
        self.status = GameStatus.FINISHED
        self.deadline = None
        # Winner first, then the others from last eliminated to first.
        ranking = ([self.winner] if self.winner is not None else []) + self._eliminated[::-1]
        return Event(
            "game.over",
            {
                "winner": self.winner,
                "ranking": ranking,
                "players": [self.players[pid].to_dict() for pid in self._order],
            },
        )
