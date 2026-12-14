import { useCallback, useEffect, useReducer } from "react";
import { useOnConnect, useSocket, useSocketEvent } from "../context/SocketContext";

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
  feed: [], // last game events, newest first: { key, kind, player, text, reason }
  typing: {}, // player id -> what they are typing (game.typing)
  rejections: {}, // player id -> { word, reason } of their last refused word, this turn
  usedWords: [], // words accepted in this game since we are here, newest first
  lastResult: null, // payload of the last game.over, shown until the next game
  rewards: null, // my game.rewards (private, module #10) of the last game, shown with lastResult
  finale: null, // the finished game, drawn a few seconds after game.over: { ...game, winner, finished: true }
  explosions: 0, // counts game.explosion, to replay the bomb animation
  nextKey: 1,
};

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

function reducer(state, { type, payload }) {
  const { room } = state;
  // My rewards arrive after game.over: kept whatever is drawn.
  if (type === "game.rewards") return { ...state, rewards: payload };
  // Game events only make sense while a game is drawn.
  if (type.startsWith("game.") && type !== "game.started" && !room?.game) return state;

  switch (type) {
    case "room.state": {
      const joinedRunningGame = payload.game && !room?.game;
      return {
        ...state,
        room: payload,
        joinError: null,
        closed: false,
        feed: joinedRunningGame ? [] : state.feed,
        usedWords: joinedRunningGame ? [] : state.usedWords,
        rejections: joinedRunningGame ? {} : state.rejections,
      };
    }
    case "join_failed":
      return { ...state, joinError: payload };
    case "room.closed":
      return { ...state, closed: true };

    case "game.started":
      return {
        ...state,
        room: { ...room, game: payload },
        feed: [],
        typing: {},
        rejections: {},
        usedWords: [],
        lastResult: null,
        rewards: null,
        finale: null,
      };
    case "game.turn":
      return {
        ...state,
        room: { ...room, game: { ...room.game, current_player: payload.player, syllable: payload.syllable } },
        typing: {},
        rejections: {},
      };
    case "game.typing": {
      // Typing again: their last refusal no longer applies.
      const { [payload.player]: _done, ...rejections } = state.rejections;
      return { ...state, typing: { ...state.typing, [payload.player]: payload.text }, rejections };
    }
    case "game.word_accepted": {
      const next = updatePlayer(room, payload.player, (p) => ({ words: p.words + 1 }));
      next.game.used_words += 1;
      return addFeed(
        { ...state, room: next, usedWords: [payload.word, ...state.usedWords] },
        // The syllable it was played on, to highlight it in the word.
        { kind: "accepted", player: payload.player, text: payload.word, syllable: room.game.syllable },
      );
    }
    case "game.word_rejected":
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
      const next = updatePlayer(room, payload.player, () => ({ lives: payload.lives }));
      return addFeed(
        { ...state, room: next, explosions: state.explosions + 1 },
        { kind: "explosion", player: payload.player },
      );
    }
    case "game.player_eliminated": {
      const next = updatePlayer(room, payload.player, () => ({ alive: false }));
      return addFeed({ ...state, room: next }, { kind: "eliminated", player: payload.player, reason: payload.reason });
    }
    case "game.over":
      // The room.state that follows sets game to null (back to the waiting
      // room): keep the final board for the victory moment.
      return {
        ...state,
        lastResult: payload,
        finale: { ...room.game, players: payload.players, current_player: null, winner: payload.winner, finished: true },
        typing: {},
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
    useSocketEvent(type, (payload) => dispatch({ type, payload }));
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
