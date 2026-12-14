import { useEffect, useState } from "react";

// Level and XP (module #10). The server sends { xp, level, level_xp, next_level_xp }:
// the bar shows how far the player is between level_xp and next_level_xp.

const percentOf = ({ xp, level_xp, next_level_xp }) =>
  Math.max(0, Math.min(100, ((xp - level_xp) / (next_level_xp - level_xp)) * 100));

// "Niv. 4" in a small chip.
export function LevelBadge({ level, className = "" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-primary/20 px-2 py-0.5 font-display text-xs text-lilac tabular-nums ${className}`}
      title={`Niveau ${level}`}
    >
      <span aria-hidden="true">Niv. {level}</span>
      <span className="sr-only">Niveau {level}</span>
    </span>
  );
}

// The progress bar toward the next level.
// `from`: an earlier progress (before a game) to animate from; the bar then fills up.
export function LevelBar({ progress, from = null }) {
  const target = percentOf(progress);
  // A level up starts the bar from 0, since the new level starts there.
  const start = from && from.level === progress.level ? percentOf(from) : from ? 0 : target;
  const [width, setWidth] = useState(start);

  useEffect(() => {
    setWidth(start);
    // Next frame: the CSS transition animates from start to target.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setWidth(target)));
    return () => cancelAnimationFrame(frame);
  }, [start, target]);

  const remaining = progress.next_level_xp - progress.xp;
  return (
    <div className="flex flex-col gap-2">
      {/* On a narrow screen the XP line goes under the level instead of squeezing it */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <span className="font-display text-lg whitespace-nowrap">Niveau {progress.level}</span>
        <span className="text-muted tabular-nums">
          {progress.xp.toLocaleString("fr-FR")} XP · encore {remaining.toLocaleString("fr-FR")} pour le niveau{" "}
          {progress.level + 1}
        </span>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-raised"
        role="progressbar"
        aria-label={`Progression vers le niveau ${progress.level + 1}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(target)}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-1000 ease-out motion-reduce:transition-none"
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
