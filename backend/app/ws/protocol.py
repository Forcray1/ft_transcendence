"""
Message format and limits of the WebSocket protocol (docs/protocol.md,
sections 2, 6 and 7). Every message, in both directions, is one JSON object:

    {"type": "<domain>.<action>", "payload": {...}, "id": "c-12"}
"""

import json
import re
from dataclasses import dataclass
from typing import Any

# Section 6: limits.
MAX_MESSAGE_BYTES = 4 * 1024
RATE_LIMIT_MESSAGES = 20  # per second and per socket
MAX_ID_LENGTH = 64
# Messages waiting to be written to one socket. A client that does not read
# fast enough is disconnected instead of slowing down the others.
OUTBOX_SIZE = 256

# Section 7: close codes.
CLOSE_NORMAL = 1000
CLOSE_GOING_AWAY = 1001  # server shutdown or restart: the client reconnects
CLOSE_TRY_AGAIN_LATER = 1013  # client too slow to read its messages
CLOSE_NOT_AUTHENTICATED = 4401
CLOSE_FORBIDDEN_ORIGIN = 4403
CLOSE_REPLACED = 4409

TYPE_PATTERN = re.compile(r"^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$")


class WsError(Exception):
    """
    Raise from a handler to answer the sender with an `error` message.
    `code` is stable (the frontend tests it), `message` is for humans.
    """

    def __init__(self, code: str, message: str, details: Any = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.details = details
        # Set by parse() when the request id could be read before the error.
        self.request_id: str | None = None


def _bad(code: str, message: str, request_id: str | None = None) -> WsError:
    error = WsError(code, message)
    error.request_id = request_id
    return error


@dataclass(frozen=True)
class Incoming:
    type: str
    payload: dict[str, Any]
    id: str | None


def encode(type_: str, payload: dict[str, Any] | None = None, id_: str | None = None) -> str:
    message: dict[str, Any] = {"type": type_, "payload": payload if payload is not None else {}}
    if id_ is not None:
        message["id"] = id_
    return json.dumps(message, separators=(",", ":"), ensure_ascii=False, default=str)


def error_payload(code: str, message: str, details: Any = None) -> dict[str, Any]:
    payload: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        payload["details"] = details
    return payload


def parse(text: str) -> Incoming:
    """
    Check the envelope of a client message. Raises WsError: the caller
    answers with an `error`, keeping the request id when it could be read.
    """
    if len(text.encode("utf-8")) > MAX_MESSAGE_BYTES:
        raise _bad("message_too_large", f"Messages are limited to {MAX_MESSAGE_BYTES} bytes")
    try:
        data = json.loads(text)
    except ValueError:
        raise _bad("bad_message", "Invalid JSON")
    if not isinstance(data, dict):
        raise _bad("bad_message", "A message must be a JSON object")

    id_ = data.get("id")
    if id_ is not None and (not isinstance(id_, str) or not 0 < len(id_) <= MAX_ID_LENGTH):
        raise _bad("bad_message", f"`id` must be a string of 1 to {MAX_ID_LENGTH} characters")
    type_ = data.get("type")
    if not isinstance(type_, str) or not TYPE_PATTERN.match(type_):
        raise _bad("bad_message", "`type` must look like `domain.action`", id_)
    payload = data.get("payload")
    if not isinstance(payload, dict):
        raise _bad("bad_message", "`payload` must be an object (`{}` when empty)", id_)
    return Incoming(type=type_, payload=payload, id=id_)
