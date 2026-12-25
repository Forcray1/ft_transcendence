import Avatar from "../Avatar";
import { CrownIcon, Heart } from "../icons";
import Highlights from "./Highlights";

const plural = (count, word) => `${count} ${word}${count > 1 ? "s" : ""}`;

// The last game, in the waiting room: the podium, the other players, and the
// highlights. result: payload of game.over, plus { highlights, sawAll } (useRoom).
export default function GameResult({ result, memberOf, meId }) {
  const stats = Object.fromEntries(result.players.map((p) => [p.id, p]));
  const winner = result.winner ? memberOf(result.winner) : null;
  const myRank = result.ranking.indexOf(meId) + 1;

  let title = "Personne ne gagne";
  if (winner) title = result.winner === meId ? "Tu as gagné\u00a0!" : `${winner.display_name} gagne\u00a0!`;

  return (
    <section className="flex animate-rise flex-col gap-6 rounded-2xl border-2 border-fuse/40 bg-ink-deep p-5 motion-reduce:animate-none">
      <header className="text-center">
        <p className="text-sm font-medium tracking-[0.2em] text-fuse uppercase">Partie terminée</p>
        <p className="mt-2 font-display text-2xl break-words sm:text-3xl">{title}</p>
        {myRank > 1 && (
          <p className="mt-1 text-sm text-muted">
            Tu finis {myRank}e sur {result.ranking.length} avec {plural(stats[meId]?.words ?? 0, "mot")}.
          </p>
        )}
      </header>
      <Podium ranking={result.ranking} stats={stats} memberOf={memberOf} meId={meId} />
      <Highlights highlights={result.highlights} sawAll={result.sawAll} memberOf={memberOf} meId={meId} />
    </section>
  );
}

// Look of the three steps, by rank; the first one is in the middle.
const STEPS = [
  { order: "order-2", step: "h-24 bg-fuse text-ink-deep", avatar: 68, ring: "ring-4 ring-fuse", delay: 500 },
  { order: "order-1", step: "h-16 bg-lilac text-ink-deep", avatar: 54, ring: "ring-3 ring-lilac", delay: 300 },
  { order: "order-3", step: "h-11 bg-primary-deep text-fg", avatar: 46, ring: "ring-3 ring-primary-deep", delay: 100 },
];

function Podium({ ranking, stats, memberOf, meId }) {
  const others = ranking.slice(STEPS.length);
  return (
    <div className="flex flex-col gap-4">
      {/* In the page (and for screen readers) the winner comes first; only the
          drawing puts them in the middle. The steps rise from the last to the first. */}
      <ol className="flex items-end justify-center gap-2 border-b-4 border-line sm:gap-4">
        {ranking.slice(0, STEPS.length).map((id, index) => {
          const { order, step, avatar, ring, delay } = STEPS[index];
          const member = memberOf(id);
          return (
            <li key={id} className={`flex w-28 min-w-0 flex-col items-center sm:w-36 ${order}`}>
              <div
                className="flex max-w-full animate-rise flex-col items-center gap-2 pb-3 motion-reduce:animate-none"
                style={{ animationDelay: `${delay + 250}ms` }}
              >
                {index === 0 && <CrownIcon size={32} className="-mb-1 text-fuse" />}
                <Avatar
                  src={member.avatar_url}
                  name={member.display_name}
                  size={avatar}
                  className={`${ring} ring-offset-3 ring-offset-ink-deep`}
                />
                <span className="mt-1 max-w-full truncate text-sm font-medium">
                  {member.display_name}
                  {id === meId && <span className="text-muted"> (toi)</span>}
                </span>
                <PlayerNumbers stats={stats[id]} />
              </div>
              <div
                className={`flex w-full origin-bottom animate-grow items-start justify-center rounded-t-xl pt-1.5 font-display text-2xl motion-reduce:animate-none ${step}`}
                style={{ animationDelay: `${delay}ms` }}
              >
                {index + 1}
              </div>
            </li>
          );
        })}
      </ol>
      {others.length > 0 && (
        <ol className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2" start={STEPS.length + 1}>
          {others.map((id, index) => {
            const member = memberOf(id);
            return (
              <li
                key={id}
                className={`flex min-w-0 items-center gap-3 rounded-lg px-2 py-1 text-sm ${
                  id === meId ? "bg-raised font-bold" : ""
                }`}
              >
                <span className="w-6 font-display text-lilac">{index + STEPS.length + 1}</span>
                <Avatar src={member.avatar_url} name={member.display_name} size={26} />
                <span className="min-w-0 flex-1 truncate">{member.display_name}</span>
                <PlayerNumbers stats={stats[id]} />
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

// Lives left (the winner only) and words of a player at the end of the game.
function PlayerNumbers({ stats }) {
  const lives = stats?.lives ?? 0;
  return (
    <span className="flex shrink-0 items-center gap-2 text-xs text-muted tabular-nums">
      {lives > 0 && (
        <span className="flex items-center gap-1" title="Vies restantes">
          <Heart size={12} />
          {lives}
        </span>
      )}
      <span className="text-lilac">{plural(stats?.words ?? 0, "mot")}</span>
    </span>
  );
}
