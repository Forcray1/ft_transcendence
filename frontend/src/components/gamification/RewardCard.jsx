import { AchievementBadge } from "./Achievements";
import { LevelBar } from "./Level";

// What I won in the last game (game.rewards, private, module #10): the XP,
// the bar filling up from where it was before the game, a level up, and the
// achievements unlocked.
export default function RewardCard({ rewards }) {
  // Before the game: same level and bounds, fewer XP. After a level up the
  // bar starts from empty (LevelBar), since the new level starts there.
  const before = rewards.level_up ? { level: rewards.level - 1 } : { ...rewards, xp: rewards.xp - rewards.xp_gained };

  return (
    <section
      className="flex animate-rise flex-col gap-4 rounded-2xl border-2 border-primary/50 bg-ink-deep p-5 motion-reduce:animate-none"
      aria-label="Tes récompenses"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="font-display text-2xl text-lilac">+{rewards.xp_gained} XP</p>
        {rewards.level_up && (
          <p role="status" className="animate-pop font-display text-lg text-fuse motion-reduce:animate-none">
            Niveau {rewards.level} !
          </p>
        )}
      </div>
      <LevelBar progress={rewards} from={before} />
      {rewards.achievements.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted">
            Succès débloqué{rewards.achievements.length > 1 ? "s" : ""}
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {rewards.achievements.map((a) => (
              <AchievementBadge key={a.code} achievement={a} compact />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
