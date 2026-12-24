import { useCallback, useEffect, useReducer } from "react";
import { useOnConnect, useSocket, useSocketEvent } from "../context/SocketContext";
import { gameHighlights } from "../lib/highlights";

// Live state of one room, built from the server's messages (docs/protocol.md,
// sections 3 and 4): room.state gives the whole room, then the game.* events
// change it until the next room.state. The server decides everything; this
// only keeps what it said.

const FEED_SIZE = 30;
// After game.over, the final board stays on screen this long (the victory
// moment) before the waiting room. The players can skip it.
const FINALE_MS = 4000;

const initialState = {
  room: null, // payload of the last room.state for this room
  joinError: null, // { code, message } if room.join was refused
  closed: false, // room.closed received
  known: {}, // id -> member, everyone seen here: a player who left keeps their name and avatar
  feed: [], // last game events, newest first: { key, kind, player, text, reason, ms }
  typing: {}, // player id -> what they are typing (game.typing)
  rejections: {}, // player id -> { word, reason } of their last refused word, this turn
  usedWords: [], // words accepted in this game since we are here, newest first
  // The turn being played: { key, startedAt, bomb }. startedAt: null when we did
  // not see it begin; bomb: changes after each explosion, for a new bomb.
  turn: null,
  moves: [], // words and explosions of this game, oldest first (lib/highlights.js)
  sawAll: true, // false: we arrived during the game, `moves` misses its beginning
  streaks: {}, // player id -> their words in a row since their last explosion
  lastWords: {}, // player id -> { word, syllable, key }, their last accepted word
  blast: null, // the last explosion: { player, key }
  notice: null, // a moment to announce over the table: { key, kind: "duel" | "eliminated", player }
  lastResult: null, // payload of the last game.over plus { highlights, sawAll }, shown until the next game
  rewards: null, // my game.rewards (private, module #10) of the last game, shown with lastResult
  finale: null, // the finished game, drawn a few seconds after game.over: { ...game, winner, finished: true }
  nextKey: 1,
};

// What a new game (or one we arrive in the middle of) starts from.
const freshGame = {
  feed: [],
  typing: {},
  rejections: {},
  usedWords: [],
  moves: [],
  streaks: {},
  lastWords: {},
  blast: null,
  notice: null,
};

// Refusals only sent to the sender: not part of the game the room sees.
const PRIVATE_REASONS = ["not_your_turn", "not_running"];

// Changes one player of the running game.
function updatePlayer(room, playerId, change) {
  return {
    ...room,
    game: {
      ...room.game,
      players: room.game.players.map((p) => (p.id === playerId ? { ...p, ...change(p) } : p)),
    },
  };
}

function addFeed(state, item) {
  return {
    ...state,
    feed: [{ key: state.nextKey, ...item }, ...state.feed].slice(0, FEED_SIZE),
    nextKey: state.nextKey + 1,
  };
}

// `at`: when the message arrived (performance.now()). A reducer never reads the
// clock itself: React may run it twice.
function reducer(state, { type, payload, at }) {
  const { room } = state;
  // My rewards arrive after game.over: kept whatever is drawn.
  if (type === "game.rewards") return { ...state, rewards: payload };
  // Game events only make sense while a game is drawn.
  if (type.startsWith("game.") && type !== "game.started" && !room?.game) return state;

  switch (type) {
    case "room.state": {
      const known = { ...state.known, ...Object.fromEntries(payload.members.map((m) => [m.id, m])) };
      const next = { ...state, room: payload, known, joinError: null, closed: false };
      const { game } = payload;
      if (!game) return next;
      const before = room?.game;
      // The server also sends this during a game, when a member comes or goes:
      // the turn goes on. But after a lost connection, or when we arrive in the
      // middle of a game, it is a turn we did not see begin.
      const sameTurn = game.current_player === before?.current_player && game.syllable === before?.syllable;
      if (sameTurn && game.used_words === before.used_words) return next;
      return {
        ...next,
        ...(before ? { typing: {}, rejections: {} } : freshGame),
        turn: { key: state.nextKey, startedAt: null, bomb: state.nextKey },
        sawAll: false,
        nextKey: state.nextKey + 1,
      };
    }
    case "join_failed":
      return { ...state, joinError: payload };
    case "room.closed":
      return { ...state, closed: true };

    case "game.started":
      return {
        ...state,
        ...freshGame,
        room: { ...room, game: payload },
        sawAll: true,
        lastResult: null,
        rewards: null,
        finale: null,
      };
    case "game.turn":
      return {
        ...state,
        room: { ...room, game: { ...room.game, current_player: payload.player, syllable: payload.syllable } },
        turn: { key: state.nextKey, startedAt: at, bomb: state.blast?.key ?? 0 },
        typing: {},
        rejections: {},
        nextKey: state.nextKey + 1,
      };
    case "game.typing": {
      // Typing again: their last refusal no longer applies.
      const { [payload.player]: _done, ...rejections } = state.rejections;
      return { ...state, typing: { ...state.typing, [payload.player]: payload.text }, rejections };
    }
    case "game.word_accepted": {
      const { player, word } = payload;
      const { syllable } = room.game; // the one it was played on, to highlight it in the word
      const startedAt = state.turn?.startedAt ?? null;
      const ms = startedAt === null ? null : Math.max(0, at - startedAt);
      const next = updatePlayer(room, player, (p) => ({ words: p.words + 1 }));
      next.game.used_words += 1;
      return addFeed(
        {
          ...state,
          room: next,
          usedWords: [word, ...state.usedWords],
          moves: [...state.moves, { kind: "word", player, word, syllable, ms }],
          streaks: { ...state.streaks, [player]: (state.streaks[player] ?? 0) + 1 },
          lastWords: { ...state.lastWords, [player]: { word, syllable, key: state.nextKey } },
        },
        { kind: "accepted", player, text: word, syllable, ms },
      );
    }
    case "game.word_rejected":
      if (PRIVATE_REASONS.includes(payload.reason)) return state;
      return addFeed(
        {
          ...state,
          // key: a new one per refusal, to replay the shake under the seat.
          rejections: {
            ...state.rejections,
            [payload.player]: { word: payload.word, reason: payload.reason, key: state.nextKey },
          },
        },
        { kind: "rejected", player: payload.player, text: payload.word, reason: payload.reason },
      );
    case "game.explosion": {
      const { player, syllable } = payload;
      return addFeed(
        {
          ...state,
          room: updatePlayer(room, player, () => ({ lives: payload.lives })),
          moves: [...state.moves, { kind: "boom", player, syllable }],
          streaks: { ...state.streaks, [player]: 0 },
          blast: { player, key: state.nextKey },
        },
        { kind: "explosion", player },
      );
    }
    case "game.player_eliminated": {
      const { player, reason } = payload;
      const next = updatePlayer(room, player, () => ({ alive: false, lives: 0 }));
      const alive = next.game.players.filter((p) => p.alive).length;
      // One player left: the victory follows at once, nothing else to announce.
      const kind = alive === 2 ? "duel" : "eliminated";
      const notice = alive > 1 ? { key: state.nextKey, kind, player } : null;
      return addFeed({ ...state, room: next, notice }, { kind: "eliminated", player, reason });
    }
    case "game.over":
      return {
        ...state,
        lastResult: { ...payload, highlights: gameHighlights(state.moves), sawAll: state.sawAll },
        // The room.state that follows sets game to null (back to the waiting
        // room): keep the final board for the victory moment.
        finale: { ...room.game, players: payload.players, current_player: null, winner: payload.winner, finished: true },
        typing: {},
        rejections: {},
        notice: null,
      };
    case "finale_end":
      return { ...state, finale: null };
    default:
      return state;
  }
}

const GAME_EVENTS = [
  "game.started",
  "game.turn",
  "game.typing",
  "game.word_accepted",
  "game.word_rejected",
  "game.explosion",
  "game.player_eliminated",
  "game.over",
  "game.rewards",
];

// role: "player" or "spectator", asked when joining (between games only;
// during a game the server makes newcomers spectators).
export function useRoom(roomId, role) {
  const { client } = useSocket();
  const [state, dispatch] = useReducer(reducer, initialState);

  // (Re)join on every connection: the server sends room.state back. A member
  // who refreshes the page keeps their place (30-second grace period).
  useOnConnect(() => {
    client
      .request("room.join", { room_id: roomId, as: role })
      .catch((error) => dispatch({ type: "join_failed", payload: error }));
  }, [roomId, role]);

  useSocketEvent("room.state", (payload) => {
    // After a reconnection the server may first send the user's previous room.
    if (payload.room_id === roomId) dispatch({ type: "room.state", payload });
  });
  useSocketEvent("room.closed", (payload) => dispatch({ type: "room.closed", payload }));
  for (const type of GAME_EVENTS) {
    // GAME_EVENTS never changes, so the hooks are always called in the same order.
    useSocketEvent(type, (payload) => dispatch({ type, payload, at: performance.now() }));
  }

  // The victory moment ends by itself.
  const endFinale = useCallback(() => dispatch({ type: "finale_end" }), []);
  useEffect(() => {
    if (!state.finale) return undefined;
    const timer = setTimeout(endFinale, FINALE_MS);
    return () => clearTimeout(timer);
  }, [state.finale, endFinale]);

  return { ...state, endFinale };
}
