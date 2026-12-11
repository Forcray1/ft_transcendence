import { useCallback, useEffect, useRef, useState } from "react";
import { useSocket, useSocketEvent } from "../../context/SocketContext";
import { REJECT_REASON } from "../../lib/labels";
import Avatar from "../Avatar";
import { EyeIcon } from "../icons";
import * as ui from "../../lib/ui";
import Bomb from "./Bomb";
import Confetti from "./Confetti";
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
// `game.finished`: the game is over, the board shows the victory moment
// for a few seconds (useRoom's finale); onSkip goes to the waiting room now.
export default function GameBoard({ game, settings, memberOf, meId, typing, explosions, onSkip }) {
  const { client } = useSocket();
  const [word, setWord] = useState("");
  const [rejection, setRejection] = useState(null);
  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  const myTurn = game.current_player === meId;
  const me = game.players.find((p) => p.id === meId);
  const amPlaying = Boolean(me?.alive);
  const currentName = memberOf(game.current_player).display_name;
  const over = game.finished === true; // set by useRoom after game.over

  // A new turn: the last refusal no longer applies. If it is mine, the input
  // is emptied and focused, ready to type.
  useEffect(() => {
    setRejection(null);
    if (!myTurn) return;
    setWord("");
    inputRef.current?.focus();
  }, [myTurn, game.current_player, game.syllable]);

  // The server draws each turn's duration between the room's min and max
  // (both public settings) and keeps it hidden. So the bomb cannot explode
  // before the min, and surely explodes by the max: the fuse shows that,
  // never the real time left. A new turn always comes with a new syllable.
  const turnStart = useRef(performance.now());
  const [danger, setDanger] = useState(false);
  const { min_turn_seconds: minSeconds, max_turn_seconds: maxSeconds } = settings;
  useEffect(() => {
    turnStart.current = performance.now();
    setDanger(false);
    const timer = setTimeout(() => setDanger(true), minSeconds * 1000);
    return () => clearTimeout(timer);
  }, [game.current_player, game.syllable, minSeconds]);

  // 0 until the min, then up to 1 at the max.
  const tension = useCallback(() => {
    const seconds = (performance.now() - turnStart.current) / 1000;
    if (seconds <= minSeconds) return 0;
    return Math.min(1, (seconds - minSeconds) / Math.max(0.1, maxSeconds - minSeconds));
  }, [minSeconds, maxSeconds]);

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

  const syllable = `« ${game.syllable.toUpperCase()} »`;
  let status = danger ? `${currentName} est sur le fil, ça peut péter !` : `${currentName} est en train de jouer...`;
  if (myTurn) status = danger ? `Vite ! Un mot avec ${syllable}, ça peut péter !` : `À toi ! Un mot avec ${syllable}`;

  return (
    <>
      <div className="relative h-[440px] sm:h-[540px]">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          {/* A new key replays the shake animation on each explosion */}
          <div key={explosions} className={explosions ? "animate-boom motion-reduce:animate-none" : ""}>
            <Bomb syllable={game.syllable} tension={over ? null : tension} spinning={!over} />
          </div>
        </div>
        {over && (
          <>
            <Confetti />
            <Victory winner={game.winner} memberOf={memberOf} meId={meId} />
          </>
        )}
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
              isWinner={over && player.id === game.winner}
              isMe={player.id === meId}
              typing={player.id === meId ? word : (typing[player.id] ?? "")}
            />
          </div>
        ))}
      </div>

      {over ? (
        <div className="flex items-center gap-3 border-t-2 border-line px-5 py-4 text-sm">
          <span className="flex-1 text-muted">Partie terminée. Retour à la salle d'attente...</span>
          <button type="button" onClick={onSkip} className={ui.buttonSmall}>
            Continuer
          </button>
        </div>
      ) : amPlaying ? (
        <form onSubmit={onSubmit} className="flex flex-col gap-3 border-t-2 border-line px-5 py-4">
          <p
            className={`text-sm font-medium ${myTurn ? (danger ? "text-danger" : "text-fuse") : "text-muted"}`}
            aria-live="polite"
          >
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
        // Spectators, and players already eliminated: nothing to type.
        <div className="flex flex-wrap items-center gap-3 border-t-2 border-line px-5 py-4 text-sm">
          <span className="flex items-center gap-1.5 rounded-full bg-primary/20 px-3 py-1 font-medium text-lilac">
            <EyeIcon size={16} />
            {me ? "Éliminé" : "Mode spectateur"}
          </span>
          <span className="text-muted" aria-live="polite">
            {me ? "Tu regardes la fin de la partie. " : ""}
            {status}
          </span>
        </div>
      )}
    </>
  );
}

// Center of the board when the game is over: who won. It pops in once the
// last explosion has been seen (animate-pop has a delay).
function Victory({ winner, memberOf, meId }) {
  const member = winner ? memberOf(winner) : null;
  let title = "Personne ne gagne";
  if (member) title = winner === meId ? "Tu as gagné !" : `${member.display_name} gagne !`;
  return (
    <div className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
      <div
        role="status"
        className="flex w-72 animate-pop flex-col items-center gap-4 rounded-3xl border-2 border-fuse bg-panel px-6 py-7 text-center shadow-[0_6px_0_var(--color-ink-deep)] motion-reduce:animate-none sm:w-80"
      >
        <p className="text-sm font-medium tracking-[0.25em] text-fuse uppercase">Victoire</p>
        {member && (
          <Avatar
            src={member.avatar_url}
            name={member.display_name}
            size={80}
            className="ring-4 ring-fuse ring-offset-4 ring-offset-panel"
          />
        )}
        <p className="max-w-full font-display text-2xl break-words sm:text-3xl">{title}</p>
      </div>
    </div>
  );
}
