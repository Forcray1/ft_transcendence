import { useRef, useSyncExternalStore } from "react";
import { useSocketEvent } from "../context/SocketContext";
import { isMuted, play, setMuted, subscribeMuted } from "../lib/sound";

// The server sends game.started, or game.explosion, immediately followed by
// the next game.turn: the "my turn" ding then waits a little, so the start
// jingle or the blast does not cover it.
const LOUD_MS = 400;
const DING_DELAY = 0.45; // seconds

// Plays the game's sounds from the server's events, for the user `meId`
// (player or spectator). No fuse ticking: it can only follow the longest
// possible turn, not the hidden real one, so it felt wrong near the end.
export function useGameSounds(meId) {
  const lastLoud = useRef(0);
  useSocketEvent("game.started", () => {
    lastLoud.current = performance.now();
    play("start");
  });
  useSocketEvent("game.turn", (payload) => {
    if (payload.player !== meId) return;
    play("myTurn", performance.now() - lastLoud.current < LOUD_MS ? DING_DELAY : 0);
  });
  useSocketEvent("game.word_accepted", (payload) => play("accepted", payload.player === meId));
  useSocketEvent("game.word_rejected", (payload) => {
    if (payload.player === meId) play("rejected");
  });
  useSocketEvent("game.explosion", () => {
    lastLoud.current = performance.now();
    play("explosion");
  });
  useSocketEvent("game.player_eliminated", () => play("eliminated"));
  useSocketEvent("game.over", (payload) => {
    const lost = payload.winner !== meId && payload.ranking.includes(meId);
    play(lost ? "defeat" : "victory");
  });
}

// [muted, setMuted] for the sound button.
export function useMuted() {
  return [useSyncExternalStore(subscribeMuted, isMuted), setMuted];
}
