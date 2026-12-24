import { useCallback, useEffect, useRef, useState } from "react";
import { useKeyboardRoom } from "../../hooks/useKeyboardRoom";
import { play } from "../../lib/sound";
import * as ui from "../../lib/ui";
import { EyeIcon, ReplayIcon } from "../icons";
import Confetti from "./Confetti";
import GameTable from "./GameTable";
import Victory from "./Victory";
import WordForm from "./WordForm";

// The running game: the table, the words already played, and the word input
// of a living player. The server decides everything (docs/protocol.md).
//   game       the running game; game.finished: it is over, the board shows the
//              victory for a few seconds (useRoom's finale)
//   live       the rest of useRoom's state: turn, typing, rejections, streaks...
//   onSkip     goes to the waiting room now
//   onRematch  starts another game with the same settings, or null
export default function GameBoard({ game, live, settings, memberOf, meId, onSkip, onRematch }) {
  const { turn, typing, rejections, usedWords, streaks, lastWords, blast, notice, rewards } = live;
  const [word, setWord] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const formRef = useRef(null);
  const boardRef = useRef(null);

  const me = game.players.find((p) => p.id === meId);
  const amPlaying = Boolean(me?.alive);
  const over = game.finished === true;
  const myTurn = !over && game.current_player === meId;
  const turnsBefore = turnsUntil(game.players, game.current_player, meId);

  // The server draws each turn's duration between the room's min and max
  // (both public settings) and keeps it hidden. So the bomb cannot explode
  // before the min, and surely explodes by the max: the fuse shows that,
  // never the real time left. For a turn we did not see begin (startedAt is
  // null), nobody knows: the bomb can explode any moment.
  const { min_turn_seconds: minSeconds, max_turn_seconds: maxSeconds } = settings;
  const startedAt = turn?.startedAt ?? null;
  const fuse = useCallback(() => {
    if (startedAt === null) return { burn: 1, tension: 0 };
    const seconds = (performance.now() - startedAt) / 1000;
    const tension = (seconds - minSeconds) / Math.max(0.1, maxSeconds - minSeconds);
    return { burn: Math.min(1, seconds / minSeconds), tension: Math.min(1, Math.max(0, tension)) };
  }, [startedAt, minSeconds, maxSeconds]);

  // One hiss per turn, when the danger begins: the effect only depends on it.
  // Not for a turn that was already dangerous when we arrived.
  const danger = useDanger(turn, minSeconds, over);
  useEffect(() => {
    if (danger && startedAt !== null) play("danger", myTurn);
  }, [danger]);

  // On a phone the keyboard leaves little room: the table takes what is left,
  // and the page scrolls so that the bomb and the input are visible together.
  const tableHeight = useKeyboardRoom(inputFocused && amPlaying && !over, formRef);
  useEffect(() => {
    if (tableHeight) boardRef.current?.scrollIntoView({ block: "start" });
  }, [tableHeight]);

  const currentName = memberOf(game.current_player).display_name;
  const syllable = `«\u00a0${game.syllable.toUpperCase()}\u00a0»`; // \u00a0: a space that never starts a line
  let status = danger
    ? `${currentName} est sur le fil, ça peut péter\u00a0!`
    : `${currentName} cherche un mot avec ${syllable}`;
  if (myTurn) {
    status = danger
      ? `Vite, un mot avec ${syllable}\u00a0! Ça peut péter\u00a0!`
      : `À toi\u00a0! Un mot avec ${syllable}`;
  }

  return (
    <div ref={boardRef}>
      <GameTable
        game={game}
        turn={turn}
        fuse={fuse}
        text={myTurn ? word : (typing[game.current_player] ?? "")}
        rejection={rejections[game.current_player]}
        settings={settings}
        memberOf={memberOf}
        meId={meId}
        streaks={streaks}
        lastWords={lastWords}
        blast={blast}
        notice={notice}
        height={tableHeight}
      >
        <Confetti />
        <Victory winner={game.winner} memberOf={memberOf} meId={meId} rewards={rewards} />
      </GameTable>

      {!tableHeight && <UsedWords words={usedWords} total={game.used_words} />}

      {over ? (
        <div className="flex flex-wrap items-center gap-3 border-t-2 border-line px-5 py-4 text-sm">
          <span className="min-w-40 flex-1 text-muted">Partie terminée. Retour à la salle d'attente...</span>
          {onRematch && (
            <button type="button" onClick={onRematch} className={ui.buttonSmallPrimary}>
              <ReplayIcon size={16} />
              Revanche
            </button>
          )}
          <button type="button" onClick={onSkip} className={ui.buttonSmall}>
            Continuer
          </button>
        </div>
      ) : amPlaying ? (
        <WordForm
          formRef={formRef}
          meId={meId}
          word={word}
          onWord={setWord}
          myTurn={myTurn}
          turn={turn}
          syllable={game.syllable}
          usedWords={usedWords}
          danger={danger}
          status={status}
          turnsBefore={turnsBefore}
          onFocusChange={setInputFocused}
        />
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
    </div>
  );
}

// true from the moment the bomb can explode, for the turn being played.
function useDanger(turn, minSeconds, over) {
  const [dangerousTurn, setDangerousTurn] = useState(null); // key of the turn
  const key = turn?.key;
  const startedAt = turn?.startedAt ?? null;
  useEffect(() => {
    if (key === undefined || over) return undefined;
    const left = startedAt === null ? 0 : startedAt + minSeconds * 1000 - performance.now();
    const timer = setTimeout(() => setDangerousTurn(key), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [key, startedAt, minSeconds, over]);
  return !over && key !== undefined && dangerousTurn === key;
}

// How many living players play before `playerId`, the current one included.
// 0: it is their turn.
function turnsUntil(players, current, playerId) {
  const from = players.findIndex((p) => p.id === current);
  if (from < 0) return 0;
  let turns = 0;
  for (let step = 0; step < players.length; step++) {
    const player = players[(from + step) % players.length];
    if (player.id === playerId) return turns;
    if (player.alive) turns += 1;
  }
  return turns;
}

// The words already played in this game, newest first, on one line that
// scrolls sideways: to avoid an "already played" refusal. `total` comes from
// the server; the list only has the words seen since we are here. The line is
// always there, so the table never moves when the first word is played.
function UsedWords({ words, total }) {
  return (
    <div className="flex items-center gap-3 border-t-2 border-line px-5 py-2.5 text-xs">
      <span className="shrink-0 font-medium text-muted">Déjà joués ({total})</span>
      <p className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-lilac uppercase">{words.join(" · ")}</p>
    </div>
  );
}
