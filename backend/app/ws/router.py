"""
Message handlers: one function per message type a client can send.

Each feature declares its handlers in its own module of app/ws/handlers/:

    from pydantic import Field
    from app.ws.router import StrictPayload, WsContext, ws_router

    class SubmitWord(StrictPayload):
        word: str = Field(max_length=40)

    @ws_router.on("game.submit_word", SubmitWord)
    async def submit_word(ctx: WsContext, data: SubmitWord) -> None:
        ...
        ctx.reply("game.word_accepted", {...})     # to the sender, with the request id
        manager.broadcast("room:K3F9X2", ...)      # to a whole group
        raise WsError("not_in_room", "Join a room first")   # error to the sender

Without a model, the handler receives the payload as a dict. With one, the
payload is validated first and an invalid payload is answered with
`bad_message` (the handler is not called). Models based on StrictPayload
refuse unknown fields.

Handlers of one socket run one after the other, in the order the messages
arrived. A handler that needs the database must not block the event loop:
use `await run_in_threadpool(function, ...)` (fastapi.concurrency).
"""

import logging
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, ConfigDict, ValidationError

from app.ws import protocol
from app.ws.connection import Connection, WsUser
from app.ws.protocol import WsError

logger = logging.getLogger("app.ws")


@dataclass
class WsContext:
    """What a handler knows about the message it is handling."""

    connection: Connection
    request_id: str | None

    @property
    def user(self) -> WsUser:
        return self.connection.user

    @property
    def user_id(self) -> uuid.UUID:
        return self.connection.user_id

    def reply(self, type_: str, payload: dict[str, Any] | None = None) -> bool:
        """Private answer to the sender, carrying the id of their request."""
        return self.connection.send(type_, payload, self.request_id)

    def error(self, code: str, message: str, details: Any = None) -> bool:
        return self.connection.send_error(code, message, self.request_id, details)


Handler = Callable[[WsContext, Any], Awaitable[None]]


@dataclass(frozen=True)
class _Route:
    handler: Handler
    model: type[BaseModel] | None


class StrictPayload(BaseModel):
    """Base for payload models: unknown fields are an error, not ignored."""

    model_config = ConfigDict(extra="forbid")


class WsRouter:
    def __init__(self) -> None:
        self._routes: dict[str, _Route] = {}

    def on(self, type_: str, model: type[BaseModel] | None = None) -> Callable[[Handler], Handler]:
        if not protocol.TYPE_PATTERN.match(type_):
            raise ValueError(f"invalid message type {type_!r}: expected `domain.action`")

        def register(handler: Handler) -> Handler:
            if type_ in self._routes:
                raise ValueError(f"a handler for {type_!r} already exists")
            self._routes[type_] = _Route(handler, model)
            return handler

        return register

    def types(self) -> list[str]:
        return sorted(self._routes)

    async def dispatch(self, connection: Connection, text: str) -> None:
        """Parse one client message and run its handler. Errors go back to the sender."""
        try:
            message = protocol.parse(text)
        except WsError as error:
            connection.send_error(error.code, error.message, error.request_id)
            return

        ctx = WsContext(connection, message.id)
        route = self._routes.get(message.type)
        if route is None:
            ctx.error("unknown_type", f"Unknown message type {message.type!r}")
            return

        data: Any = message.payload
        if route.model is not None:
            try:
                data = route.model.model_validate(message.payload)
            except ValidationError as exc:
                details = [
                    {"loc": list(e["loc"]), "msg": e["msg"]}
                    for e in exc.errors(include_url=False, include_context=False)
                ]
                ctx.error("bad_message", "Invalid payload", details)
                return

        try:
            await route.handler(ctx, data)
        except WsError as error:
            ctx.error(error.code, error.message, error.details)
        except Exception:
            logger.exception("WebSocket handler for %s failed (user %s)", message.type, ctx.user_id)
            ctx.error("internal_error", "Something went wrong on the server")


ws_router = WsRouter()
