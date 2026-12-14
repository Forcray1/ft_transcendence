# WebSocket protocol

> **Status:** sections 1, 2, 6, 7 and `system.*` are implemented by the socket layer
> (`backend/app/ws/`, day 7, zakburak). The game events (`game.*` sent by the server) are
> produced by the engine in `backend/app/game/engine.py`. Rooms, lobby, game messages and the
> reconnection grace period (sections 3 to 5) are implemented by the room layer
> (`backend/app/game/rooms.py`, handlers in `backend/app/ws/handlers/`, avauclai). Not done yet:
> saving finished matches (module #9).

## 1. Connection

- One WebSocket per browser tab: `wss://<host>/ws`.
- Authentication: the browser sends the session cookie (HttpOnly) with the handshake.
  The server uses `user_from_token()` from `app/api/deps.py`. No cookie or an invalid cookie:
  the server closes with code **4401**.
- Logging out (`POST /api/auth/logout`) also closes the user's socket with **4401**, so an open
  tab stops receiving their messages at once.
- Origin check: a browser connecting from another site is closed with code **4403**
  (only this site, and the Vite dev server in development, may open a socket). "This site" is
  the list `ALLOWED_ORIGINS` (the server: `https://transcendance.codeky.fr`); when it is empty,
  the page must have the host of the request.
- A user is identified everywhere by their **user id**, a random UUID sent as a string
  (`"5279ed31-2ad7-4b65-9844-dd13a0768807"`). The examples below show short numbers for readability. Display names and avatars
  come from `room.state` (see below), so game events only carry ids.

### 1.1 Checking the connection: `system.ping`

| Direction | Type | Payload |
|---|---|---|
| client → server | `system.ping` | `{}` |
| server → client | `system.pong` (with the request `id`) | `{ "user": { "id": 12, "display_name": "alice", "avatar_url": "..." }, "server_time": "2026-12-07T11:38:33+00:00" }` |

Useful to test the socket and to know who the server thinks you are.

## 2. Message format

Every message, in both directions, is one JSON object:

```json
{ "type": "game.submit_word", "payload": { "word": "chateau" }, "id": "c-12" }
```

| Field | Type | Rules |
|---|---|---|
| `type` | string | `<domain>.<action>`, lowercase. Unknown types are answered with an `error`. |
| `payload` | object | Always present, `{}` when empty. |
| `id` | string, optional | Set by the client on a request. The server copies it into any `error` or private reply caused by that request, so the client can match them. Broadcast events have no `id`. |

- Maximum message size: **4 KB**. Bigger messages are rejected with `error` `message_too_large`
  (frames over 64 KB are not even read: the socket is closed with code 1009).
- Invalid JSON, a missing `type`/`payload`, an `id` that is not a string of 1 to 64 characters,
  or a binary frame: `error` `bad_message`. The socket stays open.
- An invalid payload (wrong field type, unknown field) is answered with `bad_message` and a
  `details` list of the invalid fields: `[{ "loc": ["word"], "msg": "..." }]`.

### Errors

```json
{ "type": "error", "payload": { "code": "room_full", "message": "This room is full" }, "id": "c-3" }
```

`code` is stable (the frontend can test it), `message` is for humans. Same idea as the REST error format.

| Code | When |
|---|---|
| `bad_message` | Invalid JSON, missing field, wrong payload type |
| `unknown_type` | `type` not in this document |
| `internal_error` | A bug on the server (logged there); the socket stays open |
| `message_too_large` | Over 4 KB |
| `rate_limited` | Too many messages (see section 6) |
| `room_not_found` | Unknown room id |
| `room_full` | 16 players already in the room |
| `not_in_room` | Action needs to be in a room |
| `not_host` | Only the host can do this |
| `game_running` | Action impossible while a game is running (change settings, start another game) |
| `not_enough_players` | Start with fewer than 2 players |
| `invalid_settings` | Settings out of range (see `room.settings`) |

## 3. Rooms

A room is a lobby that holds members and at most one running game. Rooms live in memory on the server.
A user is in **one room at a time**: joining another room leaves the current one.

Each member has a role:
- `player`: takes part in the next game,
- `spectator`: sees everything, cannot play (module #8). Users who join while a game is running become spectators.

The **host** is the creator of the room. If the host leaves, the oldest remaining member becomes host.

Each room has a **code** (`room_id`): 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`
(no `0`/`O` or `1`/`I`/`L`, which are easy to confuse), for example `K3F9X2`. Codes are case-insensitive.
There are three ways to join a room:
- from the **public room list** (section 3.1), for rooms whose visibility is `public`,
- by typing the **code**,
- with a **link** `https://<host>/room/<code>`, which opens the room page and sends `room.join` with that code.

A `private` room is never listed, but it can be joined with its code or link.

### 3.1 Public room list

The lobby page subscribes to the list of public rooms and receives it in real time.

| Direction | Type | Payload |
|---|---|---|
| client → server | `lobby.subscribe` | `{}` |
| client → server | `lobby.unsubscribe` | `{}` (also implicit when the user joins a room or closes the socket) |
| server → client | `lobby.rooms` | the full list, see below |

The server sends `lobby.rooms` right after `lobby.subscribe`, then each time a public room is created, closed,
changes its member count, its settings or its status. To limit traffic, it sends at most **one update per second**.

```json
{
  "type": "lobby.rooms",
  "payload": {
    "rooms": [
      {
        "room_id": "K3F9X2",
        "host": { "id": 12, "display_name": "alice" },
        "players": 3,
        "max_players": 16,
        "spectators": 1,
        "status": "waiting",
        "settings": { "lives": 2, "min_turn_seconds": 10, "max_turn_seconds": 20, "difficulty": "medium" }
      }
    ]
  }
}
```

`status` is `waiting` (players can join) or `running` (a game is in progress: a user who joins becomes a spectator).

### Client → server

| Type | Payload | Effect |
|---|---|---|
| `room.create` | `{ "settings"?: Settings, "visibility"?: "public" \| "private" }` | Creates a room (default `public`), the sender joins it as host and player. |
| `room.join` | `{ "room_id": string, "as"?: "player" \| "spectator" }` | Joins a room by its code (from the public list, a typed code, a link or a chat invite). `as` defaults to `player`; during a game a newcomer is always a spectator. Sent again by a member (page refresh), it answers with `room.state` and, between games, changes their role. |
| `room.leave` | `{}` | Leaves the room. During a game, a player who leaves is eliminated. |
| `room.settings` | `Settings` (partial), and optionally `"visibility"` | Host only, not during a game. Changes the settings of the next game, or makes the room public or private. |
| `room.start` | `{}` | Host only. Starts a game with every member whose role is `player`. |

`Settings` (module #7; `GameSettings` in the engine checks the numbers, `difficulty` selects the `SyllablePool`):

| Field | Type | Default | Range |
|---|---|---|---|
| `lives` | int | 2 | 1 to 10 |
| `min_turn_seconds` | number | 10 | 3 to `max_turn_seconds` |
| `max_turn_seconds` | number | 20 | `min_turn_seconds` to 120 |
| `difficulty` | string | `"medium"` | `"easy"`, `"medium"`, `"hard"` |

### Server → client

`room.state` is the whole room state. The server sends it:
- to a user right after `room.create`, `room.join` or a reconnection,
- to the whole room each time a member joins, leaves, disconnects, reconnects, changes role, or the settings change.

```json
{
  "type": "room.state",
  "payload": {
    "room_id": "K3F9X2",
    "visibility": "public",
    "host": 12,
    "settings": { "lives": 2, "min_turn_seconds": 10, "max_turn_seconds": 20, "difficulty": "medium" },
    "members": [
      { "id": 12, "display_name": "alice", "avatar_url": "/api/media/avatars/ab12.png", "role": "player", "connected": true },
      { "id": 7,  "display_name": "bob",   "avatar_url": "/api/media/defaults/default_avatar.svg", "role": "spectator", "connected": false }
    ],
    "game": null
  }
}
```

`game` is `null` when no game is running, otherwise the game snapshot (section 4, `game.started`).
With this single message, a page refresh or a spectator arriving mid-game can redraw everything.

`room.closed` `{ "reason": "empty" }`: the room no longer exists (sent to members still connected, if any).

## 4. Game

The server is authoritative: the client only sends intentions, and **all game state comes from the server**.
The client never decides whether a word is valid or whether the bomb exploded.

### Client → server

| Type | Payload | Notes |
|---|---|---|
| `game.submit_word` | `{ "word": string }` | Max 40 characters. Case and accents do not matter (`Élève` = `eleve`). |
| `game.typing` | `{ "text": string }` | What the current player is typing, so everybody sees it live. Max 40 characters, ignored if it is not the sender's turn. Throttled by the client (see section 6). |

### Server → client

Every event below is broadcast to the whole room (players and spectators), except where marked **private**.

**`game.started`**: a game begins. Payload = game snapshot:

```json
{
  "status": "running",
  "players": [
    { "id": 12, "lives": 2, "alive": true, "words": 0 },
    { "id": 31, "lives": 2, "alive": true, "words": 0 }
  ],
  "current_player": 31,
  "syllable": "at",
  "used_words": 0,
  "winner": null
}
```

`players` is in turn order. `used_words` is a count. The same object is used as `room.state.payload.game`.

**`game.turn`**: it is someone's turn.

```json
{ "player": 31, "syllable": "at" }
```

The turn duration is **hidden** (random between `min_turn_seconds` and `max_turn_seconds`): the client must not show a countdown, only a bomb animation.

**`game.typing`**: relay of the current player's input: `{ "player": 31, "text": "cha" }`.

**`game.word_accepted`**: `{ "player": 31, "word": "chateau" }`. The word is sent normalized (lowercase, no accents). Always followed by a `game.turn`.

**`game.word_rejected`**: `{ "player": 31, "word": "chatau", "reason": "not_a_word" }`

| `reason` | Sent to | Meaning |
|---|---|---|
| `invalid` | room | Empty, too long, or not only letters and inner hyphens |
| `missing_syllable` | room | The word does not contain the syllable |
| `not_a_word` | room | Not in the dictionary |
| `already_used` | room | Already played in this game |
| `not_your_turn` | **private**, with the request `id` | It is not the sender's turn (or their word arrived after the bomb exploded) |
| `not_running` | **private**, with the request `id` | No game is running |

After a public rejection it is still the same player's turn: they can try again until the bomb explodes.

**`game.explosion`**: time is up: `{ "player": 31, "lives": 1, "syllable": "at" }`. `lives` is what remains.
Followed by `game.player_eliminated` if `lives` is 0, then by `game.turn` or `game.over`.
The next player gets a **new syllable** (the one that exploded is not kept).

**`game.player_eliminated`**: `{ "player": 31, "reason": "exploded" | "left" }`.

**`game.over`**:

```json
{
  "winner": 12,
  "ranking": [12, 44, 31],
  "players": [ { "id": 12, "lives": 1, "alive": true, "words": 9 } ]
}
```

`ranking` goes from first to last place. After `game.over` the room goes back to the lobby state (`room.state` with `game: null`), and the match is saved for the statistics (module #9).

**`game.rewards`** (**private**, module #10): sent to each player of the game, between `game.over` and the `room.state` that follows,
with the XP they won and the achievements they unlocked. Not sent to spectators, nor to anyone after a game shorter than 30 seconds
(no reward then), nor if the database fails.

```json
{
  "xp_gained": 142,
  "xp": 742,
  "level": 4,
  "level_xp": 600,
  "next_level_xp": 1000,
  "level_up": true,
  "achievements": [
    { "code": "first_win", "name": "First win", "description": "Win a game", "xp_reward": 50, "unlocked_at": null }
  ]
}
```

`xp` is the new total and `level_xp` / `next_level_xp` the bounds of the current level, to draw a progress bar.
`xp_gained` includes the `xp_reward` of the achievements. `code` is stable: the frontend shows its own label for it.

### Typical sequence

```
client (31)                 server                         whole room
room.start ───────────────►
                            ─────────────────────────────► game.started
                            ─────────────────────────────► game.turn {player: 31, syllable: "at"}
game.typing "cha" ────────► ─────────────────────────────► game.typing {player: 31, text: "cha"}
game.submit_word "chatau" ► ─────────────────────────────► game.word_rejected {reason: "not_a_word"}
game.submit_word "chateau"► ─────────────────────────────► game.word_accepted
                            ─────────────────────────────► game.turn {player: 12, syllable: "on"}
                 (time runs out for 12)
                            ─────────────────────────────► game.explosion {player: 12, lives: 1}
                            ─────────────────────────────► game.turn {player: 44, syllable: "ra"}
```

## 5. Disconnection and reconnection (module #6)

- When a socket closes, the member stays in the room with `connected: false` (a `room.state` is broadcast).
- **Grace period: 30 seconds.** During it the game continues normally: if it is the disconnected player's turn, the bomb can explode and they lose a life.
- If the user reconnects within the grace period (refresh, new tab, other machine), they get `room.state` with the current game snapshot and continue playing.
- After the grace period the player is eliminated (`game.player_eliminated` with `reason: "left"`), and removed from the room.
- If the same user opens a second tab, the new socket replaces the old one, which is closed with code **4409**.

## 6. Limits

| What | Limit | On excess |
|---|---|---|
| Any message | 20 per second per socket | `error` `rate_limited`, message dropped |
| `game.typing` | client sends at most 10 per second (throttle) | extra ones dropped silently |
| Message size | 4 KB | `error` `message_too_large` |
| Room size | 16 players, spectators unlimited | `error` `room_full` |

## 7. Close codes

| Code | Meaning | What the client should do |
|---|---|---|
| 1000 | Normal close | Nothing |
| 1001 | Server restarting (deployment) | Reconnect with backoff |
| 1009 | Frame over 64 KB | Bug in the client: do not reconnect in a loop |
| 1013 | The client did not read its messages fast enough | Reconnect with backoff |
| 4401 | Not authenticated, or logged out | Go to the login page |
| 4403 | Origin not allowed (another site) | Nothing (bug or attack) |
| 4409 | Replaced by another tab | Show "opened in another tab", do not reconnect |
| other | Network problem, server restart | Reconnect with backoff (1 s, 2 s, 4 s, max 10 s) |

## 8. Server implementation notes

The socket layer is in `backend/app/ws/`. A feature adds its messages in its own module of
`app/ws/handlers/` (imported in `app/ws/handlers/__init__.py`):

```python
from pydantic import Field
from app.ws import StrictPayload, WsContext, WsError, manager, ws_router

class SubmitWord(StrictPayload):          # unknown fields are refused
    word: str = Field(max_length=40)

@ws_router.on("game.submit_word", SubmitWord)   # payload validated before the call
async def submit_word(ctx: WsContext, data: SubmitWord) -> None:
    if room is None:
        raise WsError("not_in_room", "Join a room first")      # error to the sender, with the id
    ctx.reply("game.word_rejected", {...})                     # private answer, with the id
    manager.broadcast(f"room:{room_id}", "game.turn", {...})   # to every member of the group
```

- `manager.send(user_id, ...)`, `manager.broadcast(group, ...)`, `manager.join(group, user_id)`,
  `manager.leave(group, user_id)`, `manager.is_online(user_id)`. Sending never blocks: a client that
  does not read is disconnected (1013) instead of slowing down the others.
- Groups hold user ids, not sockets: a member who reconnects receives the group's messages again,
  which is what the grace period of section 5 needs. The feature that owns a group removes its members.
- `@manager.on_connect` / `@manager.on_disconnect` run when a user goes online or offline (a second tab
  does not count): presence (#11), reconnection grace period (#6), implicit `lobby.unsubscribe`.
- `ctx.user` (`id`, `display_name`, `avatar_url`) is read once when the socket opens.
- Handlers of one socket run one after the other. Database work must go through
  `await run_in_threadpool(...)` so that it does not block the other sockets.

- One `Game` per room. Every room operation is synchronous (no `await` inside), and the server has one event loop, so an operation runs from start to end before any other: this is what makes simultaneous submissions safe, without a lock.
- A background task per running room calls `game.tick(time.monotonic())` every **100 ms** and broadcasts the returned events.
- The engine returns `Event(type, payload, to)`. `to=None`: send to the whole room. Otherwise: send only to that user, with the `id` of the request that caused it.
- The `Dictionary` and the three `SyllablePool` (one per difficulty) are built once at startup and shared by all rooms.

## 9. Decisions and open questions

Decided (product owner, day 6):
- After an explosion, a new syllable is drawn for the next player.
- Rooms can be joined from a public room list, with a code, or with a link. A room can be public or private.

Decided (tech lead, day 7):
- Origin check on the handshake (4403), one socket per user (4409), `system.ping`, close codes 1001/1009/1013.

Still open:
- none at the protocol level.

## 10. Presence (module #11)

A user is **online** while they have a socket open. A second tab replaces the first one
(close code 4409), so it never makes the user go offline. Friends are told when it changes.

| Direction | Type | Payload |
|---|---|---|
| server → client | `presence.update` | `{ "user_id": "<uuid>", "online": true }` when a friend connects |
| server → client | `presence.update` | `{ "user_id": "<uuid>", "online": false, "last_seen_at": "2026-12-07T11:38:33+00:00" }` when their last socket closes |

- Sent only to the **accepted friends** of that user who are connected. The client never asks for it.
- There is no snapshot message: the list of friends with their status comes from
  `GET /api/friends` (`online`, `last_seen_at`). The client loads it, applies the updates it
  receives, and loads it again after each reconnection, because an update may have been missed.
- Implementation: `backend/app/ws/handlers/presence.py` (`@manager.on_connect` and
  `@manager.on_disconnect`). `last_seen_at` is stored in `users.last_seen_at`.

## 11. Friend notifications (module #11)

Friend actions push real-time messages to the other party. These are fired from both the REST
endpoints (`backend/app/api/friends.py`) and the WebSocket handlers
(`backend/app/ws/handlers/friends.py`), so a friend action taken through either path notifies
the other user immediately if they are connected.

### Server → client (push, to the other party)

The client never asks for these; the server sends them automatically.

| Type | Payload | Sent when |
|---|---|---|
| `friend.request_received` | `{ "user": FriendUser, "created_at": "<ISO>" }` | Someone sent you a friend request |
| `friend.request_accepted` | `{ "user": FriendUser }` | Your friend request was accepted |
| `friend.request_cancelled` | `{ "user_id": "<uuid>" }` | The pending request with this user was cancelled or declined |
| `friend.removed` | `{ "user_id": "<uuid>" }` | This user removed you from their friends |

`FriendUser` = `{ "id": "<uuid>", "display_name": "alice", "avatar_url": "..." }`.

There is no snapshot message: `GET /api/friends/requests` gives the current pending requests.

### Client → server (WebSocket handlers)

Friend actions can also be performed over the WebSocket as an alternative to the REST API.
Each handler pushes the same notifications as above to the other party.

| Type | Payload | Reply (with request `id`) | Error codes |
|---|---|---|---|
| `friend.send_request` | `{ "user_id": "<uuid>" }` | `friend.sent` `{ "relationship": "request_sent" \| "friends" }` | `cannot_friend_self`, `user_not_found`, `already_friends`, `request_already_sent` |
| `friend.accept_request` | `{ "user_id": "<uuid>" }` | `friend.accepted` `{}` | `request_not_found`, `cannot_accept_own_request` |
| `friend.cancel_request` | `{ "user_id": "<uuid>" }` | `friend.cancelled` `{}` | `request_not_found`, `not_pending` |
| `friend.remove` | `{ "user_id": "<uuid>" }` | `friend.unfriended` `{}` | `not_friends` |

**Crossed requests:** if both users send a request to each other, the second `friend.send_request`
auto-accepts the first one; the reply's `relationship` is `"friends"` and the other party
receives `friend.request_accepted` instead of `friend.request_received`.

## 12. Chat (module #12)

A message is **stored**, then **delivered**. Sending uses the socket; reading the history uses
REST (`GET /api/chat/messages`).

### Channels

The name of a channel, as a client writes it:

| Channel | Who receives it |
|---|---|
| `global` | every connected user |
| `room:K3F9X2` | the members of the room (players and spectators): its WebSocket group `room:K3F9X2` (upper or lower case) |
| `dm:<user id>` | a private conversation with that user |

For a private conversation, a client always names **the other person**: the same conversation
is `dm:<bob's id>` for alice and `dm:<alice's id>` for bob.

### Messages

| Direction | Type | Payload |
|---|---|---|
| client → server | `chat.send` | `{ "channel": "global", "content": "hello" }`: 1 to 500 characters, spaces around are removed |
| server → client | `chat.message` | `{ "id": "<uuid>", "channel": "...", "sender": { "id", "display_name", "avatar_url" }, "kind": "text", "content": "hello", "room_code": null, "created_at": "..." }` |

- The **sender** receives the `chat.message` as the **answer** to their `chat.send`: it carries
  the `id` of the request, and confirms that the message was stored. Everybody else receives
  the same message without an `id`. So `client.request("chat.send", ...)` resolves with the
  stored message, or rejects with the error.
- Errors answer the request `id`: `bad_message` (invalid payload), `invalid_channel`,
  `not_in_room` (a room you are not in), `cannot_message_self`, `user_not_found`,
  `rate_limited` (5 messages per 5 seconds, on top of the 20 messages per second of section 6).
- Rooms: the room layer joins every member (player or spectator) to the group `room:<CODE>`
  (`manager.join`). Chat relies on that membership: nobody writes in, or reads, a room they
  are not in. When the last member leaves, `rooms.leave` calls `chat.delete_room_history`; at
  startup, `chat.purge_room_histories` deletes the chat of rooms that no longer exist.
- `kind` is `text`, or `game_invite` (section 13).

## 13. Advanced chat (module #13)

Blocks use REST; typing and invitations use the socket, next to `chat.send` (section 12).

### Blocks

| Method | Route | What |
|---|---|---|
| GET | `/api/blocks` | the users I blocked: `[{ id, display_name, avatar_url }]` |
| GET | `/api/blocks/{user_id}` | `{ "blocked": true \| false }`: did I block this user? |
| PUT | `/api/blocks/{user_id}` | block (204, harmless when repeated; 422 `cannot_block_self`, 404 `user_not_found`) |
| DELETE | `/api/blocks/{user_id}` | unblock (204, harmless when repeated) |

What a block `A blocks B` changes:

| Where | Effect |
|---|---|
| Private message or invitation, either direction | refused. B gets `blocked_by_user`; A gets `user_blocked` ("unblock them first") |
| Global and room chat | A does not receive B's messages, and does not see them in the history (`GET /api/chat/messages`) |
| Typing signals | not delivered, silently |
| Old private messages | stay in the conversation |
| Friendship, game rooms | unchanged |

### Typing

| Direction | Type | Payload |
|---|---|---|
| client → server | `chat.typing` | `{ "channel": "dm:<user id>" \| "room:K3F9X2" }` |
| server → client | `chat.typing` | `{ "channel": "...", "user": { "id", "display_name", "avatar_url" } }` |

- Nothing is stored and nothing is answered, even on a problem: an unknown channel, a room you
  are not in, a block, the global chat (no typing there) and more than one signal per second are
  **dropped silently**. A typing signal is a hint, not a request.
- The channel is named like in section 12: the receiver of a private signal sees `dm:<sender>`.
- The client sends at most one signal every 2 seconds while the user types, and shows
  "X écrit..." for 4 seconds after the last one, or until the message arrives.

### Invitations

| Direction | Type | Payload |
|---|---|---|
| client → server | `chat.invite` | `{ "channel": "dm:<user id>" }`, with a request `id` |
| server → client | `chat.message` | the stored invitation, answered like `chat.send` |

- The invitation is a message with `kind: "game_invite"`, `room_code` set, and the fixed content
  "Invitation à jouer". It is stored in the private conversation, so it stays there.
- The room is **the sender's current room**. If the sender is in none, the server creates a
  **private** room for them (`rooms.create`), so one click is enough. The answer carries the code:
  the client goes to `/room/<code>`.
- The other person joins with the usual `room.join` and that code (private rooms are joined by code).
- Errors: `invalid_channel` (only private conversations), `cannot_message_self`, `user_not_found`,
  `blocked_by_user`, `user_blocked`, `rate_limited` (an invitation counts as a message).
- The block is checked **before** the room is created: a refused invitation leaves nothing behind.
- An invitation does not expire: when its room is closed, the code leads to "room not found".
