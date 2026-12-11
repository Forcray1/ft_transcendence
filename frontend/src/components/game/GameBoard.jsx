import { useEffect, useRef, useState } from "react";
import { useSocket, useSocketEvent } from "../../context/SocketContext";
import { REJECT_REASON } from "../../lib/labels";
import * as ui from "../../lib/ui";
import Bomb from "./Bomb";
import PlayerSeat from "./PlayerSeat";

const TYPING_INTERVAL = 100; // game.typing: at most 10 per second (protocol section 6)

// Position of seat `index` out of `count` on an ellipse around the bomb,
// starting at the top and going clockwise. Values are % of the table.
function seatPosition(index, count) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return { left: `${50 + 40 * Math.cos(angle)}%`, top: `${50 + 36 * Math.sin(angle)}%` };
}

// The running game: the table, and the word input for the current player.
// The server decides: the input only sends game.submit_word and game.typing.
export default function GameBoard({ game, settings, memberOf, meId, typing, explosions }) {
  const { client } = useSocket();
  const [word, setWord] = useState("");
  const [rejection, setRejection] = useState(null);
  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  const myTurn = game.current_player === meId;
  const amPlaying = game.players.some((p) => p.id === meId && p.alive);
  const currentName = memberOf(game.current_player).display_name;

  // A new turn: the last refusal no longer applies. If it is mine, the input
  // is emptied and focused, ready to type.
  useEffect(() => {
    setRejection(null);
    if (!myTurn) return;
    setWord("");
    inputRef.current?.focus();
  }, [myTurn, game.current_player, game.syllable]);

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  useSocketEvent("game.word_rejected", (payload) => {
    if (payload.player === meId) setRejection(payload);
  });

  // Sends what I type, at most every TYPING_INTERVAL ms, and always the last value.
  function sendTyping(text) {
    clearTimeout(typingTimer.current);
    const wait = TYPING_INTERVAL - (Date.now() - lastTypingSent.current);
    const send = () => {
      lastTypingSent.current = Date.now();
      client.send("game.typing", { text });
    };
    if (wait <= 0) send();
    else typingTimer.current = setTimeout(send, wait);
  }

  function onChange(event) {
    const text = event.target.value;
    setWord(text);
    setRejection(null);
    if (myTurn) sendTyping(text);
  }

  function onSubmit(event) {
    event.preventDefault();
    const played = word.trim();
    if (!played || !myTurn) return;
    client.send("game.submit_word", { word: played });
  }

  let status = `${currentName} est en train de jouer...`;
  if (myTurn) status = `À toi ! Un mot avec « ${game.syllable.toUpperCase()} »`;
  else if (!amPlaying) status = `Tu regardes la partie. ${currentName} est en train de jouer...`;

  return (
    <>
      <div className="relative h-[440px] sm:h-[540px]">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          {/* A new key replays the shake animation on each explosion */}
          <div key={explosions} className={explosions ? "animate-boom motion-reduce:animate-none" : ""}>
            <Bomb syllable={game.syllable} />
          </div>
        </div>
        {game.players.map((player, index) => (
          <div
            key={player.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={seatPosition(index, game.players.length)}
          >
            <PlayerSeat
              member={memberOf(player.id)}
              player={player}
              maxLives={settings.lives}
              isCurrent={player.id === game.current_player}
              isMe={player.id === meId}
              typing={player.id === meId ? word : (typing[player.id] ?? "")}
            />
          </div>
        ))}
      </div>

      {amPlaying ? (
        <form onSubmit={onSubmit} className="flex flex-col gap-3 border-t-2 border-line px-5 py-4">
          <p className={`text-sm font-medium ${myTurn ? "text-fuse" : "text-muted"}`} aria-live="polite">
            {rejection
              ? `« ${rejection.word} » : ${REJECT_REASON[rejection.reason] ?? "refusé"}`
              : status}
          </p>
          <div className="flex gap-3">
            <label htmlFor="word" className="sr-only">
              Ton mot
            </label>
            <input
              id="word"
              ref={inputRef}
              value={word}
              onChange={onChange}
              disabled={!myTurn}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={myTurn ? "Tape ton mot..." : "Attends ton tour"}
              aria-invalid={Boolean(rejection)}
              className={`${ui.input} text-lg disabled:opacity-50`}
            />
            <button type="submit" disabled={!myTurn} className={ui.button}>
              Valider
            </button>
          </div>
        </form>
      ) : (
        <p className="border-t-2 border-line px-5 py-4 text-sm text-muted" aria-live="polite">
          {status}
        </p>
      )}
    </>
  );
}
