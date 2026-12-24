import { useEffect, useRef, useSyncExternalStore } from "react";
import { useSocketEvent } from "../context/SocketContext";
import { getVolume, isMuted, play, setMuted, setVolume, subscribeSound } from "../lib/sound";

// The server sends game.started, or game.explosion, immediately followed by
// the next game.turn: the "my turn" ding then waits a little, so the start
// jingle or the blast does not cover it.
const LOUD_MS = 400;
const DING_DELAY = 0.45; // seconds

// Plays the game's sounds from the server's events, for the user `meId`
// (player or spectator). No fuse ticking: it can only follow the longest
// possible turn, not the hidden real one, so it felt wrong near the end.
// notice: useRoom's moment to announce, for the final duel.
export function useGameSounds(meId, notice) {
  const lastLoud = useRef(0);
  const streaks = useRef({}); // player id -> words in a row, to raise the pitch
  useSocketEvent("game.started", () => {
    lastLoud.current = performance.now();
    streaks.current = {};
    play("start");
  });
  useSocketEvent("game.turn", (payload) => {
    if (payload.player !== meId) return;
    play("myTurn", performance.now() - lastLoud.current < LOUD_MS ? DING_DELAY : 0);
  });
  useSocketEvent("game.word_accepted", ({ player }) => {
    streaks.current[player] = (streaks.current[player] ?? 0) + 1;
    play("accepted", player === meId, streaks.current[player]);
  });
  useSocketEvent("game.word_rejected", (payload) => {
    if (payload.player === meId) play("rejected");
  });
  useSocketEvent("game.explosion", ({ player }) => {
    lastLoud.current = performance.now();
    streaks.current[player] = 0;
    play("explosion");
  });
  useSocketEvent("game.player_eliminated", () => play("eliminated"));
  useSocketEvent("game.over", (payload) => {
    const lost = payload.winner !== meId && payload.ranking.includes(meId);
    play(lost ? "defeat" : "victory");
  });
  useEffect(() => {
    if (notice?.kind === "duel") play("duel");
  }, [notice]);
}

// { muted, volume, setMuted, setVolume } for the sound controls. volume: 0 to 100.
export function useSoundSettings() {
  return {
    muted: useSyncExternalStore(subscribeSound, isMuted),
    volume: useSyncExternalStore(subscribeSound, getVolume),
    setMuted,
    setVolume,
  };
}
