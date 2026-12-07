"""
Real-time layer (module #1): the /ws endpoint, the connection manager and the
message handlers. What the features need:

    from app.ws import manager, ws_router, WsContext, WsError, StrictPayload

See manager.py (send, groups, broadcast, presence hooks) and router.py
(declaring a message handler). The protocol is in docs/protocol.md.
"""

from app.ws.manager import manager
from app.ws.protocol import WsError
from app.ws.router import StrictPayload, WsContext, ws_router

__all__ = ["StrictPayload", "WsContext", "WsError", "manager", "ws_router"]
