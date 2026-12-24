import { useCallback, useEffect, useState } from "react";
import { prefersReducedMotion } from "../../lib/motion";
import Bomb from "./Bomb";
import SyllableMatch from "./SyllableMatch";

// The example turns played: the syllable, then a word that contains it.
// Played once only, then it stops on the last word: a loop on a page where
// people wait would end up tiring.
const ROUNDS = [
  { syllable: "ion", word: "camion" },
  { syllable: "ch", word: "chocolat" },
];

const TYPE_MS = 110; // one letter typed
const THINK_MS = 700; // pause before typing
const SHOW_MS = 1400; // the accepted word stays on screen
const FUSE_MS = 6000; // the fuse burns slowly: the word always comes in time

// Plays a few example turns when the page opens, to show how the game works
// at a glance. Decorative only (hidden from screen readers: the text next to
// it explains the rules). With "reduce motion", it starts on the last turn, done.
export default function DemoRound() {
  const still = prefersReducedMotion();
  const [round, setRound] = useState(still ? ROUNDS.length - 1 : 0);
  const [typed, setTyped] = useState(0); // letters of the word typed so far
  const [startedAt, setStartedAt] = useState(() => performance.now()); // of this round

  const { syllable, word } = ROUNDS[round];
  const done = still || typed === word.length;
  const finished = done && round === ROUNDS.length - 1; // the demo is over: everything stops

  useEffect(() => {
    if (still || finished) return undefined;
    let delay = TYPE_MS;
    if (typed === 0) delay = THINK_MS;
    if (typed === word.length) delay = SHOW_MS;
    const timer = setTimeout(() => {
      if (typed < word.length) {
        setTyped(typed + 1);
      } else {
        setTyped(0);
        setRound(round + 1);
        setStartedAt(performance.now());
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [still, finished, round, typed, word.length]);

  const fuse = useCallback(
    () => ({ burn: Math.min(0.9, (performance.now() - startedAt) / FUSE_MS), tension: 0 }),
    [startedAt],
  );

  const shown = still ? word : word.slice(0, typed);

  return (
    <div className="flex items-center gap-6" aria-hidden="true">
      <div className="shrink-0">
        <Bomb syllable={syllable} size={152} fuse={fuse} lit={!finished} />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <p className={`text-sm font-medium ${done ? "text-success" : "text-fuse"}`}>
          {done ? "Mot accepté !" : `Un mot avec « ${syllable.toUpperCase()} »...`}
        </p>
        <p
          className={`flex h-12 w-60 items-center rounded-xl border-2 px-4 font-display text-2xl tracking-wide uppercase transition-colors ${
            done ? "border-success bg-success/10 text-success" : "border-line bg-ink-deep text-fg"
          }`}
        >
          <SyllableMatch text={shown} syllable={syllable} className={done ? "bg-success/25" : "bg-fuse/25"} />
          {!done && <span className="ml-0.5 h-6 w-0.5 animate-caret bg-lilac" />}
        </p>
      </div>
    </div>
  );
}
