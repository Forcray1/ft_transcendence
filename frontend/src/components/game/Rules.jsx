import { DIFFICULTY_LABEL } from "../../lib/labels";
import Bomb from "./Bomb";
import SyllableMatch from "./SyllableMatch";

const RULES = [
  {
    title: "Une syllabe, un mot",
    text: (
      <>
        À ton tour, tape un mot français qui contient la syllabe&nbsp;:{" "}
        <span className="font-display text-fg uppercase">
          <SyllableMatch text="chocolat" syllable="ch" className="bg-success/25 text-success!" />
        </span>{" "}
        pour «&nbsp;CH&nbsp;». Les accents et les majuscules ne comptent pas.
      </>
    ),
  },
  {
    title: "Jamais deux fois le même",
    text: "Un mot déjà joué dans la partie est refusé. Un mot refusé ne coûte rien\u00a0: réessaie tant que la bombe n'a pas explosé.",
  },
  {
    title: "Méfie-toi de la mèche",
    text: "Tant qu'elle brûle, la bombe ne peut pas exploser. Une fois l'étincelle à l'intérieur, elle peut exploser à tout moment. Personne ne sait quand.",
  },
  {
    title: "Le dernier en vie gagne",
    text: "Si la bombe explose à ton tour, tu perds une vie et le joueur suivant reçoit une nouvelle syllabe. Sans vie, tu es K.-O.",
  },
];

// The bombs next to the third rule: the fuse is burning, then it is burnt out.
const BURNING = () => ({ burn: 0.35, tension: 0 });
const BURNT = () => ({ burn: 1, tension: 0.3 });

// The rules of the game, and the room's settings if there is one.
export default function Rules({ settings }) {
  return (
    <>
      <ol className="flex flex-col gap-5">
        {RULES.map(({ title, text }, index) => (
          <li key={title} className="flex gap-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/20 font-display text-lilac" aria-hidden="true">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-medium">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
              {index === 2 && (
                <div className="mt-3 flex gap-6" aria-hidden="true">
                  <Example fuse={BURNING} label="Tranquille" className="text-lilac" />
                  <Example fuse={BURNT} label="Danger !" className="text-danger" />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {settings && (
        <p className="rounded-xl border-2 border-line bg-ink-deep px-4 py-3 text-sm text-muted">
          Dans cette room&nbsp;:{" "}
          <span className="text-fg">
            {settings.lives} vie{settings.lives > 1 ? "s" : ""}, tours de {settings.min_turn_seconds} à{" "}
            {settings.max_turn_seconds} s, difficulté {DIFFICULTY_LABEL[settings.difficulty].toLowerCase()}
          </span>
          .
        </p>
      )}
    </>
  );
}

function Example({ fuse, label, className }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <Bomb syllable="ch" size={92} fuse={fuse} />
      <span className={`text-xs font-medium ${className}`}>{label}</span>
    </div>
  );
}
