import { useEffect, useState } from "react";
import { getMatches, getStats } from "../../api/matches";
import * as ui from "../../lib/ui";
import MatchHistory from "./MatchHistory";
import PlayerStats from "./PlayerStats";

const PAGE = 10;

// Statistics and match history of one player (module #9), under their profile.
export default function PlayerRecord({ displayName }) {
  const [stats, setStats] = useState(null);
  const [page, setPage] = useState(null); // { items, total }
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setStats(null);
    setPage(null);
    setError(null);
    Promise.all([getStats(displayName), getMatches(displayName, 0, PAGE)])
      .then(([statsResult, pageResult]) => {
        if (cancelled) return;
        setStats(statsResult);
        setPage(pageResult);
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
  if (!stats || !page) {
    return (
      <p className="text-center text-muted" aria-live="polite">
        Chargement des statistiques...
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4" aria-labelledby="stats-title">
        <h2 id="stats-title" className={ui.h2}>
          Statistiques
        </h2>
        <PlayerStats stats={stats} />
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
