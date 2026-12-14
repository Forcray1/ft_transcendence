import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getLeaderboard } from "../api/gamification";
import { profilePath } from "../api/users";
import Avatar from "../components/Avatar";
import { LevelBadge } from "../components/gamification/Level";
import { TrophyIcon } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import * as ui from "../lib/ui";

const PAGE = 20;

const TABS = [
  { by: "xp", label: "XP" },
  { by: "wins", label: "Victoires" },
];

// Leaderboard (module #10): every player with at least one game, by XP or by wins.
// Equal values share a rank. My row stays visible even when it is further down.
export default function LeaderboardPage() {
  const { user } = useAuth();
  const [by, setBy] = useState("xp");
  const [board, setBoard] = useState(null); // { items, total, me }
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setBoard(null);
    setError(null);
    getLeaderboard(by, 0, PAGE)
      .then((result) => {
        if (!cancelled) setBoard(result);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [by]);

  async function onMore() {
    setLoadingMore(true);
    try {
      const next = await getLeaderboard(by, board.items.length, PAGE);
      setBoard((current) => {
        const shown = new Set(current.items.map((row) => row.user.id));
        return { ...next, items: [...current.items, ...next.items.filter((row) => !shown.has(row.user.id))] };
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingMore(false);
    }
  }

  const meShown = board?.me && board.items.some((row) => row.user.id === board.me.user.id);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className={ui.h1}>Classement</h1>
        <div className="flex rounded-xl border-2 border-line bg-ink-deep p-1" role="group" aria-label="Classer par">
          {TABS.map((tab) => (
            <button
              key={tab.by}
              type="button"
              onClick={() => setBy(tab.by)}
              aria-pressed={by === tab.by}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                by === tab.by ? "bg-primary text-white" : "text-muted hover:text-fg"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className={ui.errorText}>
          {error}
        </p>
      )}
      {!board && !error && (
        <p className="text-muted" aria-live="polite">
          Chargement du classement...
        </p>
      )}

      {board && board.items.length === 0 && (
        <p className={`${ui.panel} text-center text-muted`}>
          Personne n'a encore joué. Lance une partie pour entrer dans le classement !
        </p>
      )}

      {board && board.items.length > 0 && (
        <>
          <ol className="flex flex-col gap-2">
            {board.items.map((row) => (
              <Row key={row.user.id} row={row} by={by} isMe={row.user.id === user.id} />
            ))}
          </ol>

          {board.items.length < board.total && (
            <button type="button" onClick={onMore} disabled={loadingMore} className={`${ui.buttonSecondary} self-center`}>
              {loadingMore ? "Chargement..." : "Voir plus"}
            </button>
          )}

          {board.me && !meShown && (
            <div className="flex flex-col gap-2 border-t-2 border-line pt-4">
              <p className="text-sm text-muted">Ta place</p>
              <ol>
                <Row row={board.me} by={by} isMe />
              </ol>
            </div>
          )}
          {!board.me && (
            <p className="text-center text-sm text-muted">Joue une partie pour apparaître dans le classement.</p>
          )}
        </>
      )}
    </div>
  );
}

const PODIUM = ["text-fuse", "text-lilac", "text-heart"];

function Row({ row, by, isMe }) {
  const value = by === "xp" ? `${row.xp.toLocaleString("fr-FR")} XP` : `${row.wins} victoire${row.wins > 1 ? "s" : ""}`;
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl border-2 bg-panel px-4 py-3 sm:gap-4 ${
        isMe ? "border-primary" : "border-line"
      }`}
    >
      <span className={`flex w-8 shrink-0 justify-center font-display text-lg tabular-nums ${PODIUM[row.rank - 1] ?? "text-muted"}`}>
        {row.rank <= 3 ? (
          <>
            <TrophyIcon size={20} />
            <span className="sr-only">{row.rank}</span>
          </>
        ) : (
          row.rank
        )}
      </span>
      <Avatar src={row.user.avatar_url} name={row.user.display_name} size={40} />
      <span className="flex min-w-0 flex-1 flex-col">
        <Link to={profilePath(row.user.display_name)} className="truncate font-medium hover:text-lilac">
          {row.user.display_name}
          {isMe && <span className="text-muted"> (toi)</span>}
        </Link>
        <span className="text-xs text-muted">
          {row.games_played} partie{row.games_played > 1 ? "s" : ""}
        </span>
      </span>
      {/* A wrapper hides it on phones: hidden and LevelBadge's inline-flex would conflict */}
      <span className="hidden sm:block">
        <LevelBadge level={row.level} />
      </span>
      <span className="shrink-0 text-right font-medium tabular-nums sm:w-28">{value}</span>
    </li>
  );
}
