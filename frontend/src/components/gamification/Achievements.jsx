import { timeAgo } from "../../lib/dates";
import { achievementLabel } from "../../lib/labels";
import { LockIcon, TrophyIcon } from "../icons";

// One achievement: unlocked (trophy, date) or still locked (grey, with its condition).
export function AchievementBadge({ achievement, compact = false }) {
  const { name, description } = achievementLabel(achievement);
  const unlocked = compact || Boolean(achievement.unlocked_at);

  return (
    <li
      className={`flex items-start gap-3 rounded-2xl border-2 p-3 ${
        unlocked ? "border-fuse/40 bg-fuse/5" : "border-line bg-panel opacity-60"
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
    </li>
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
