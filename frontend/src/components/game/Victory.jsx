import Avatar from "../Avatar";
import { CrownIcon } from "../icons";

// Center of the table when the game is over: who won. It pops in once the
// last explosion has been seen (animate-pop has a delay).
export default function Victory({ winner, memberOf, meId, rewards }) {
  const member = winner ? memberOf(winner) : null;
  const iWon = Boolean(winner) && winner === meId;
  let title = "Personne ne gagne";
  if (member) title = iWon ? "Tu as gagné\u00a0!" : `${member.display_name} gagne\u00a0!`;

  return (
    <div className="absolute top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2">
      <div
        role="status"
        className="flex w-72 animate-pop flex-col items-center gap-3 rounded-3xl border-2 border-fuse bg-panel px-6 py-6 text-center shadow-[0_6px_0_var(--color-ink-deep)] motion-reduce:animate-none sm:w-80"
      >
        <p className="text-sm font-medium tracking-[0.25em] text-fuse uppercase">{iWon ? "Victoire" : "Partie terminée"}</p>
        {member && (
          <div className="flex flex-col items-center">
            <CrownIcon size={40} className="mb-1 text-fuse" />
            <Avatar
              src={member.avatar_url}
              name={member.display_name}
              size={80}
              className="ring-4 ring-fuse ring-offset-4 ring-offset-panel"
            />
          </div>
        )}
        <p className="mt-1 max-w-full font-display text-2xl break-words sm:text-3xl">{title}</p>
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
