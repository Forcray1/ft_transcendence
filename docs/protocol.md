# WebSocket protocol

> **Status: draft (day 6), to be validated by zakburak (socket layer) and elsahin (game UI).**
> The game events (`game.*` sent by the server) are already produced by the engine
> in `backend/app/game/engine.py`. The room messages (`room.*`) are a proposal.

## 1. Connection

- One WebSocket per browser tab: `wss://<host>/ws`.
- Authentication: the browser sends the session cookie (HttpOnly) with the handshake.
  The server uses `user_from_token()` from `app/api/deps.py`. No cookie or an invalid cookie:
  the server closes with code **4401**.
- A user is identified everywhere by their **user id** (integer). Display names and avatars
  come from `room.state` (see below), so game events only carry ids.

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

- Maximum message size: **4 KB**. Bigger messages are rejected with `error` `message_too_large`.
- Invalid JSON or a missing `type`/`payload`: `error` `bad_message`.

### Errors

```json
{ "type": "error", "payload": { "code": "room_full", "message": "This room is full" }, "id": "c-3" }
```

`code` is stable (the frontend can test it), `message` is for humans. Same idea as the REST error format.

| Code | When |
|---|---|
| `bad_message` | Invalid JSON, missing field, wrong payload type |
| `unknown_type` | `type` not in this document |
| `message_too_large` | Over 4 KB |
| `rate_limited` | Too many messages (see section 6) |
| `room_not_found` | Unknown room id |
| `room_full` | 16 players already in the room |
| `not_in_room` | Action needs to be in a room |
| `not_host` | Only the host can do this |
| `game_running` | Action impossible while a game is running (join as player, change settings) |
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
| `room.join` | `{ "room_id": string, "as": "player" \| "spectator" }` | Joins a room by its code (from the public list, a typed code, a link or a chat invite). |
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
| 4401 | Not authenticated | Go to the login page |
| 4409 | Replaced by another tab | Show "opened in another tab", do not reconnect |
| other | Network problem, server restart | Reconnect with backoff (1 s, 2 s, 4 s, max 10 s) |

## 8. Server implementation notes

- One `Game` per room, every call protected by one `asyncio.Lock` per room: this is what makes simultaneous submissions safe.
- A background task per running room calls `game.tick(time.monotonic())` every **100 ms** and broadcasts the returned events.
- The engine returns `Event(type, payload, to)`. `to=None`: send to the whole room. Otherwise: send only to that user, with the `id` of the request that caused it.
- The `Dictionary` and the three `SyllablePool` (one per difficulty) are built once at startup and shared by all rooms.

## 9. Decisions and open questions

Decided (product owner, day 6):
- After an explosion, a new syllable is drawn for the next player.
- Rooms can be joined from a public room list, with a code, or with a link. A room can be public or private.

Still open:
- Chat (`chat.*`), presence and game invites (modules #12 and #13) will be added here by their owners, in the same format.
