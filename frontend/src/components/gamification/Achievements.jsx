import { useState } from "react";
import { parseServerDate, timeAgo } from "../../lib/dates";
import { achievementLabel } from "../../lib/labels";
import { CheckIcon, LockIcon, TrophyIcon } from "../icons";
import Modal from "../Modal";

// One achievement: unlocked (trophy, date) or still locked (grey, with its
// condition). A click opens its details.
// compact: just won, in the rewards of a game (no date yet).
export function AchievementBadge({ achievement, compact = false }) {
  const [open, setOpen] = useState(false);
  const { name, description } = achievementLabel(achievement);
  const unlocked = compact || Boolean(achievement.unlocked_at);

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`flex size-full items-start gap-3 rounded-2xl border-2 p-3 text-left transition ${
          unlocked ? "border-fuse/40 bg-fuse/5 hover:border-fuse" : "border-line bg-panel opacity-60 hover:border-primary hover:opacity-100"
        }`}
      >
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
            unlocked ? "bg-fuse/15 text-fuse" : "bg-raised text-muted"
          }`}
        >
          {unlocked ? <TrophyIcon size={20} /> : <LockIcon size={18} />}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="font-medium">
            {name}
            {!unlocked && <span className="sr-only"> (pas encore débloqué)</span>}
          </span>
          <span className="text-sm text-muted">{description}</span>
          <span className="mt-1 text-xs text-muted">
            +{achievement.xp_reward} XP
            {achievement.unlocked_at && !compact && ` · débloqué ${timeAgo(achievement.unlocked_at)}`}
          </span>
        </span>
      </button>
      {open && (
        <AchievementDetails
          name={name}
          description={description}
          xp={achievement.xp_reward}
          unlocked={unlocked}
          unlockedAt={achievement.unlocked_at}
          onClose={() => setOpen(false)}
        />
      )}
    </li>
  );
}

// The details of one achievement, in a window: what it is, how to get it, and
// whether it is already unlocked.
function AchievementDetails({ name, description, xp, unlocked, unlockedAt, onClose }) {
  const date = unlockedAt && parseServerDate(unlockedAt).toLocaleDateString("fr-FR", { dateStyle: "long" });
  return (
    <Modal title={name} onClose={onClose}>
      <div className="flex items-center gap-5">
        <span
          className={`flex size-20 shrink-0 items-center justify-center rounded-2xl border-2 ${
            unlocked ? "border-fuse/40 bg-fuse/15 text-fuse" : "border-line bg-raised text-muted"
          }`}
        >
          {unlocked ? <TrophyIcon size={40} /> : <LockIcon size={34} />}
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-lg leading-snug">{description}</p>
          <p className="font-display text-lilac">+{xp} XP</p>
        </div>
      </div>
      <p
        className={`flex items-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-medium ${
          unlocked ? "border-success/40 bg-success/10 text-success" : "border-line bg-ink-deep text-muted"
        }`}
      >
        {unlocked ? <CheckIcon size={18} /> : <LockIcon size={16} />}
        {unlocked ? `Obtenu${date ? ` le ${date}` : ""}` : "Pas encore obtenu"}
      </p>
    </Modal>
  );
}

// The whole catalog of one player: unlocked first, then the locked ones.
export function AchievementGrid({ achievements }) {
  const sorted = [...achievements.filter((a) => a.unlocked_at), ...achievements.filter((a) => !a.unlocked_at)];
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {sorted.map((a) => (
        <AchievementBadge key={a.code} achievement={a} />
      ))}
    </ul>
  );
}
