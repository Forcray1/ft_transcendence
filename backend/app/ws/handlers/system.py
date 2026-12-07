"""
Messages of the socket layer itself (domain `system`).
"""

from datetime import datetime, timezone

from app.ws.router import StrictPayload, WsContext, ws_router


class Empty(StrictPayload):
    pass


@ws_router.on("system.ping", Empty)
async def ping(ctx: WsContext, _: Empty) -> None:
    """
    Check that the socket works end to end, and who the server thinks you are.
    Answer: `system.pong` with the same `id`.
    """
    ctx.reply(
        "system.pong",
        {"user": ctx.user.public(), "server_time": datetime.now(timezone.utc).isoformat()},
    )
