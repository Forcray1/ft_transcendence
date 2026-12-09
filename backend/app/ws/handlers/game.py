"""
Game messages sent by the clients (docs/protocol.md, section 4): domain
`game`. The server is authoritative: the engine (app/game/engine.py) decides,
through the room the sender is in (app/game/rooms.py).
"""

from pydantic import Field

from app.game.rooms import rooms
from app.ws.router import StrictPayload, WsContext, ws_router


class SubmitWord(StrictPayload):
    word: str = Field(max_length=40)


class Typing(StrictPayload):
    text: str = Field(max_length=40)


@ws_router.on("game.submit_word", SubmitWord)
async def submit_word(ctx: WsContext, data: SubmitWord) -> None:
    rooms.submit_word(ctx.user_id, data.word, ctx.request_id)


@ws_router.on("game.typing", Typing)
async def typing(ctx: WsContext, data: Typing) -> None:
    rooms.typing(ctx.user_id, data.text)
