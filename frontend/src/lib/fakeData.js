// TEMPORARY fake data, used until the pages are wired to the WebSocket.
// Every object has exactly the shape of the matching server message in
// docs/protocol.md, so wiring only replaces where the data comes from.

const DEFAULT_AVATAR = "/api/media/defaults/default_avatar.svg";

// Payload of `lobby.rooms` (protocol section 3.1).
export const FAKE_LOBBY_ROOMS = {
  rooms: [
    {
      room_id: "K3F9X2",
      host: { id: "u-kiwi", display_name: "kiwi" },
      players: 3,
      max_players: 16,
      spectators: 1,
      status: "waiting",
      settings: { lives: 2, min_turn_seconds: 10, max_turn_seconds: 20, difficulty: "medium" },
    },
    {
      room_id: "PX7M4Q",
      host: { id: "u-nox", display_name: "nox" },
      players: 6,
      max_players: 8,
      spectators: 3,
      status: "running",
      settings: { lives: 3, min_turn_seconds: 5, max_turn_seconds: 12, difficulty: "hard" },
    },
    {
      room_id: "B4ZR8T",
      host: { id: "u-pixel", display_name: "pixel" },
      players: 1,
      max_players: 16,
      spectators: 0,
      status: "waiting",
      settings: { lives: 2, min_turn_seconds: 10, max_turn_seconds: 20, difficulty: "easy" },
    },
    {
      room_id: "HQ2W9N",
      host: { id: "u-baguette", display_name: "baguette" },
      players: 4,
      max_players: 4,
      spectators: 0,
      status: "running",
      settings: { lives: 1, min_turn_seconds: 8, max_turn_seconds: 15, difficulty: "medium" },
    },
  ],
};

// Payload of `room.state` with a running game (protocol sections 3 and 4).
// `me` is the logged-in user: they are placed in the room so the page looks real.
export function fakeRoomState(roomId, me) {
  return {
    room_id: roomId,
    visibility: "public",
    host: "u-kiwi",
    settings: { lives: 3, min_turn_seconds: 10, max_turn_seconds: 20, difficulty: "medium" },
    members: [
      { id: "u-kiwi", display_name: "kiwi", avatar_url: DEFAULT_AVATAR, role: "player", connected: true },
      { id: me.id, display_name: me.display_name, avatar_url: me.avatar_url, role: "player", connected: true },
      { id: "u-nox", display_name: "nox", avatar_url: DEFAULT_AVATAR, role: "player", connected: true },
      { id: "u-pixel", display_name: "pixel", avatar_url: DEFAULT_AVATAR, role: "player", connected: false },
      { id: "u-baguette", display_name: "baguette", avatar_url: DEFAULT_AVATAR, role: "player", connected: true },
      { id: "u-mochi", display_name: "mochi", avatar_url: DEFAULT_AVATAR, role: "spectator", connected: true },
    ],
    game: {
      status: "running",
      players: [
        { id: "u-kiwi", lives: 3, alive: true, words: 7 },
        { id: me.id, lives: 2, alive: true, words: 5 },
        { id: "u-nox", lives: 1, alive: true, words: 6 },
        { id: "u-pixel", lives: 2, alive: true, words: 3 },
        { id: "u-baguette", lives: 0, alive: false, words: 2 },
      ],
      current_player: me.id,
      syllable: "our",
      used_words: 23,
      winner: null,
    },
  };
}

// Last game events, newest first, as the page will build them from
// `game.word_accepted`, `game.word_rejected`, `game.explosion`... messages.
export const FAKE_FEED = [
  { kind: "accepted", player: "u-nox", text: "cartouche" },
  { kind: "explosion", player: "u-pixel", text: "perd une vie" },
  { kind: "accepted", player: "u-kiwi", text: "fourchette" },
  { kind: "rejected", player: "u-nox", text: "chouxfleur" },
  { kind: "eliminated", player: "u-baguette", text: "est éliminé" },
  { kind: "accepted", player: "u-kiwi", text: "tambour" },
];

// Syllables used by the fake turn loop in the room page.
export const FAKE_SYLLABLES = ["our", "ant", "eau", "ion", "pre", "ch", "ille", "ment"];
