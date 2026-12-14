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
const SEAT_RX = 0.4; // ellipse radii, as a share of the table's width and height
const SEAT_RY = 0.36;

function seatAngle(index, count) {
  return -Math.PI / 2 + (index * 2 * Math.PI) / count;
}

function seatPosition(index, count) {
  const angle = seatAngle(index, count);
  return { left: `${100 * (0.5 + SEAT_RX * Math.cos(angle))}%`, top: `${100 * (0.5 + SEAT_RY * Math.sin(angle))}%` };
}

// The running game: the table, and the word input for the current player.
// The server decides: the input only sends game.submit_word and game.typing.
// `game.finished`: the game is over, the board shows the victory moment
// for a few seconds (useRoom's finale); onSkip goes to the waiting room now.
// rejections: each player's last refused word this turn; usedWords: words
// accepted in this game (useRoom).
export default function GameBoard({
  game,
  settings,
  memberOf,
  meId,
  typing,
  rejections,
  usedWords,
  explosions,
  onSkip,
  rewards,
}) {
  const { client } = useSocket();
  const [word, setWord] = useState("");
  const [rejection, setRejection] = useState(null);
  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  const me = game.players.find((p) => p.id === meId);
  const amPlaying = Boolean(me?.alive);
  const currentName = memberOf(game.current_player).display_name;
  const over = game.finished === true; // set by useRoom after game.over
  const myTurn = game.current_player === meId;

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

  // The needle in the bomb points to the current player. Its angle only ever
  // turns by the shortest way (never a full turn backwards): computed from
  // the previous one, the same result however many times React renders.
  const boardRef = useRef(null);
  const [board, setBoard] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setBoard({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(boardRef.current);
    return () => observer.disconnect();
  }, []);
  const currentIndex = game.players.findIndex((p) => p.id === game.current_player);
  const needle = useRef(0);
  if (currentIndex >= 0 && board.w) {
    const angle = seatAngle(currentIndex, game.players.length);
    const target =
      (Math.atan2(SEAT_RY * board.h * Math.sin(angle), SEAT_RX * board.w * Math.cos(angle)) * 180) / Math.PI + 90;
    needle.current += ((((target - needle.current) % 360) + 540) % 360) - 180;
  }

  // 0 until the min, then up to 1 at the max.
  const tension = useCallback(() => {
    const seconds = (performance.now() - turnStart.current) / 1000;
    if (seconds <= minSeconds) return 0;
    return Math.min(1, (seconds - minSeconds) / Math.max(0.1, maxSeconds - minSeconds));
  }, [minSeconds, maxSeconds]);

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  // My word refused: the input shakes and turns red; accepted: a green flash.
  useSocketEvent("game.word_rejected", (payload) => {
    if (payload.player !== meId) return;
    setRejection({ ...payload, key: performance.now() });
    flashInput(inputRef.current, false);
  });
  useSocketEvent("game.word_accepted", (payload) => {
    if (payload.player !== meId) return;
    flashInput(inputRef.current, true);
    setWord(""); // played: the input is ready for my next turn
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
      <div ref={boardRef} className="relative h-[440px] sm:h-[540px]">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          {/* A new key replays the shake animation on each explosion */}
          <div key={explosions} className={explosions ? "animate-boom motion-reduce:animate-none" : ""}>
            <Bomb syllable={game.syllable} tension={over ? null : tension} spinning={!over} />
          </div>
          {!over && currentIndex >= 0 && board.w > 0 && (
            // The needle: a small triangle inside the ring, turned toward the current player.
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{ transform: `rotate(${needle.current}deg)` }}
            >
              <span className="absolute top-[10%] left-1/2 -translate-x-1/2 border-x-[7px] border-b-[10px] border-x-transparent border-b-fuse" />
            </div>
          )}
        </div>
        {over && (
          <>
            <Confetti />
            <Victory winner={game.winner} memberOf={memberOf} meId={meId} rewards={rewards} />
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
              syllable={game.syllable}
              // Mine is cleared as soon as I type again; the others' when their typing arrives.
              rejection={player.id === meId ? rejection : rejections[player.id]}
            />
          </div>
        ))}
      </div>

      {!over && usedWords.length > 0 && <UsedWords words={usedWords} total={game.used_words} />}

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

// The words already played in this game, newest first, on one line that
// scrolls sideways: to avoid an "already played" refusal. `total` comes from
// the server; the list only has the words seen since we are here.
function UsedWords({ words, total }) {
  return (
    <div className="flex items-center gap-3 border-t-2 border-line px-5 py-2.5 text-xs">
      <span className="shrink-0 font-medium text-muted">Déjà joués ({total})</span>
      <p className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-lilac uppercase">{words.join(" · ")}</p>
    </div>
  );
}

const REDUCE_MOTION = "(prefers-reduced-motion: reduce)";

// Feedback on the input after Enter, with the Web Animations API (replays
// every time, without touching React state): a colored ring, and a shake
// when the word is refused (no shake with "reduce motion").
function flashInput(input, accepted) {
  if (!input?.animate) return;
  const color = getComputedStyle(document.documentElement).getPropertyValue(
    accepted ? "--color-success" : "--color-danger",
  );
  input.animate([{ borderColor: color, boxShadow: `0 0 0 3px ${color}` }, {}], { duration: 700, easing: "ease-out" });
  if (!accepted && !window.matchMedia(REDUCE_MOTION).matches) {
    input.animate(
      [
        { transform: "none" },
        { transform: "translateX(-6px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(-3px)" },
        { transform: "none" },
      ],
      { duration: 320, easing: "ease-in-out" },
    );
  }
}

// Center of the board when the game is over: who won. It pops in once the
// last explosion has been seen (animate-pop has a delay).
function Victory({ winner, memberOf, meId, rewards }) {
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
        {/* My XP of this game (game.rewards, module #10); the details are in the waiting room. */}
        {rewards && (
          <p className="font-display text-lg text-lilac">
            +{rewards.xp_gained} XP
            {rewards.level_up && <span className="text-fuse"> · Niveau {rewards.level} !</span>}
          </p>
        )}
      </div>
    </div>
  );
}
