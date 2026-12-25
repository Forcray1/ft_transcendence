import { formatSeconds } from "../../lib/dates";
import { letterCount } from "../../lib/highlights";
import { findSyllable } from "../../lib/words";
import Avatar from "../Avatar";
import { BoltIcon, BombIcon, FlameIcon, RulerIcon } from "../icons";

const RISE = "animate-rise motion-reduce:animate-none";
const FIRST_DELAY = 900; // ms: once the podium is up (GameResult)

// What was remarkable in a game (lib/highlights.js). The longest word comes
// first, letter by letter, so its length is seen before it is read; the others
// are one big value each, with the player and what they did under it.
//   sawAll   false: we arrived during the game, its beginning is missing
export default function Highlights({ highlights: { longest, fastest, streak, fatal }, sawAll, memberOf, meId }) {
  if (!longest) return null; // the game ended without a word
  const player = (id) => ({ ...memberOf(id), isMe: id === meId });

  const facts = [
    fastest && {
      icon: <BoltIcon size={18} />,
      title: "Réponse la plus rapide",
      value: formatSeconds(fastest.ms),
      player: player(fastest.player),
      you: "as trouvé",
      other: "a trouvé",
      word: fastest.word,
    },
    streak && {
      icon: <FlameIcon size={18} />,
      title: "Meilleure série",
      value: `${streak.count} mots`,
      player: player(streak.player),
      you: "les as enchaînés sans exploser",
      other: "les a enchaînés sans exploser",
    },
    fatal && {
      icon: <BombIcon size={18} />,
      title: "Dernière explosion",
      value: fatal.syllable,
      player: player(fatal.player),
      you: "n'as rien trouvé avec cette syllabe",
      other: "n'a rien trouvé avec cette syllabe",
    },
  ].filter(Boolean);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="highlights-title">
      <h3 id="highlights-title" className="font-display text-lg">
        Faits marquants
        {!sawAll && <span className="font-sans text-sm text-muted"> (depuis ton arrivée)</span>}
      </h3>
      <LongestWord move={longest} player={player(longest.player)} />
      {/* As many columns as facts: a game has no streak, or no measured time */}
      <ul className="grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
        {facts.map((fact, index) => (
          <Fact key={fact.title} fact={fact} delay={FIRST_DELAY + (index + 1) * 120} />
        ))}
      </ul>
    </section>
  );
}

const CARD = "min-w-0 rounded-xl border-2 border-line bg-panel p-4";

function LongestWord({ move, player }) {
  const letters = letterCount(move.word);
  return (
    <div className={`${CARD} ${RISE} flex flex-col gap-3`} style={{ animationDelay: `${FIRST_DELAY}ms` }}>
      <div className="flex items-baseline justify-between gap-3">
        <Title icon={<RulerIcon size={18} />}>Mot le plus long</Title>
        <span className="shrink-0 font-display text-lg text-fuse">{letters} lettres</span>
      </div>
      <LetterTiles word={move.word} syllable={move.syllable} />
      <Who player={player} you="as trouvé ce mot" other="a trouvé ce mot" />
    </div>
  );
}

// The word in tiles, one per letter, the ones of the syllable in lilac.
// Screen readers get the word itself.
function LetterTiles({ word, syllable }) {
  const [start, end] = findSyllable(word, syllable) ?? [0, 0];
  return (
    <p>
      <span className="sr-only">{word}</span>
      <span aria-hidden="true" className="flex flex-wrap gap-x-1 gap-y-2 font-display uppercase">
        {[...word].map((letter, index) => (
          <span
            key={index}
            className={`flex h-8 w-6 items-center justify-center rounded-md text-sm sm:h-10 sm:w-8 sm:text-lg ${RISE} ${
              letter === "-"
                ? "text-muted"
                : index >= start && index < end
                  ? "bg-lilac text-ink-deep shadow-[0_3px_0_var(--color-primary-deep)]"
                  : "bg-raised text-fg shadow-[0_3px_0_var(--color-ink-deep)]"
            }`}
            style={{ animationDelay: `${FIRST_DELAY + 150 + index * 35}ms` }}
          >
            {letter}
          </span>
        ))}
      </span>
    </p>
  );
}

// On a phone the value is on the right of the text; on wider screens the cards
// are side by side, each with its value in the middle.
function Fact({ fact: { icon, title, value, player, you, other, word }, delay }) {
  return (
    <li
      className={`${CARD} ${RISE} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-1 sm:content-start`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <Title icon={icon}>{title}</Title>
      <span className="row-span-2 font-display text-2xl text-fuse uppercase sm:row-span-1 sm:text-3xl">{value}</span>
      <Who player={player} you={you} other={other} word={word} />
    </li>
  );
}

function Title({ icon, children }) {
  return (
    <h4 className="flex min-w-0 items-center gap-2 text-sm font-bold">
      <span className="shrink-0 text-lilac">{icon}</span>
      {children}
    </h4>
  );
}

// "Tu as trouvé CAMION" or "axel a trouvé CAMION", next to the player's avatar.
function Who({ player, you, other, word }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-muted">
      <Avatar src={player.avatar_url} name={player.display_name} size={28} />
      <p className="min-w-0 leading-snug [overflow-wrap:anywhere]">
        <strong className="font-bold text-fg">{player.isMe ? "Tu" : player.display_name}</strong>{" "}
        {player.isMe ? you : other}
        {word && <span className="font-medium text-fg uppercase"> {word}</span>}
      </p>
    </div>
  );
}
