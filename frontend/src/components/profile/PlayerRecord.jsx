import { useEffect, useState } from "react";
import { getAchievements, getProgress } from "../../api/gamification";
import { getMatches, getStats } from "../../api/matches";
import * as ui from "../../lib/ui";
import { AchievementGrid } from "../gamification/Achievements";
import { LevelBar } from "../gamification/Level";
import MatchHistory from "./MatchHistory";
import PlayerStats from "./PlayerStats";

const PAGE = 10;

// Under a profile: level (module #10), statistics (module #9), achievements
// (module #10) and match history (module #9).
export default function PlayerRecord({ displayName }) {
  const [stats, setStats] = useState(null);
  const [progress, setProgress] = useState(null);
  const [achievements, setAchievements] = useState(null);
  const [page, setPage] = useState(null); // { items, total }
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setStats(null);
    setProgress(null);
    setAchievements(null);
    setPage(null);
    setError(null);
    Promise.all([
      getStats(displayName),
      getMatches(displayName, 0, PAGE),
      getProgress(displayName),
      getAchievements(displayName),
    ])
      .then(([statsResult, pageResult, progressResult, achievementsResult]) => {
        if (cancelled) return;
        setStats(statsResult);
        setPage(pageResult);
        setProgress(progressResult);
        setAchievements(achievementsResult);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [displayName]);

  async function onMore() {
    setLoadingMore(true);
    try {
      const next = await getMatches(displayName, page.items.length, PAGE);
      // A game finished meanwhile shifts the pages: skip what is already shown.
      setPage((current) => {
        const shown = new Set(current.items.map((match) => match.id));
        return { items: [...current.items, ...next.items.filter((match) => !shown.has(match.id))], total: next.total };
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingMore(false);
    }
  }

  if (error) return <p role="alert" className={`${ui.errorText} text-center`}>{error}</p>;
  if (!stats || !page || !progress || !achievements) {
    return (
      <p className="text-center text-muted" aria-live="polite">
        Chargement des statistiques...
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="rounded-2xl border-2 border-line bg-panel p-5" aria-label="Niveau">
        <LevelBar progress={progress} />
      </section>
      <section className="flex flex-col gap-4" aria-labelledby="stats-title">
        <h2 id="stats-title" className={ui.h2}>
          Statistiques
        </h2>
        <PlayerStats stats={stats} />
      </section>
      <section className="flex flex-col gap-4" aria-labelledby="achievements-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="achievements-title" className={ui.h2}>
            Succès
          </h2>
          <span className="text-sm text-muted tabular-nums">
            {achievements.filter((a) => a.unlocked_at).length}/{achievements.length}
          </span>
        </div>
        <AchievementGrid achievements={achievements} />
      </section>
      <section className="flex flex-col gap-4" aria-labelledby="history-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="history-title" className={ui.h2}>
            Dernières parties
          </h2>
          {page.total > 0 && (
            <span className="text-sm text-muted">
              {page.total} partie{page.total > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <MatchHistory matches={page.items} total={page.total} onMore={onMore} loadingMore={loadingMore} />
      </section>
    </div>
  );
}
