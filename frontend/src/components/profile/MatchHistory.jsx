import { Link } from "react-router-dom";
import { profilePath } from "../../api/users";
import { formatDuration, parseServerDate, timeAgo } from "../../lib/dates";
import { DIFFICULTY_LABEL } from "../../lib/labels";
import * as ui from "../../lib/ui";
import Avatar from "../Avatar";
import { Heart } from "../icons";

const SHOWN_AVATARS = 4;

// A player's last games (GET /api/users/{name}/matches), the most recent
// first. Each game opens on its full ranking. `onMore` loads the next page.
export default function MatchHistory({ matches, total, onMore, loadingMore }) {
  if (matches.length === 0) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-muted">
        Aucune partie terminée pour l'instant.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {matches.map((match) => (
          <MatchRow key={match.id} match={match} />
        ))}
      </ul>
      {matches.length < total && (
        <button type="button" className={`${ui.buttonSecondary} self-center`} onClick={onMore} disabled={loadingMore}>
          {loadingMore ? "Chargement..." : `Voir plus (${total - matches.length})`}
        </button>
      )}
    </div>
  );
}

function ordinal(rank) {
  return rank === 1 ? "1er" : `${rank}e`;
}

function MatchRow({ match }) {
  const count = match.players.length;
  const ended = parseServerDate(match.ended_at);

  return (
    <li>
      <details className="group rounded-2xl border-2 border-line bg-panel transition open:border-primary">
        <summary className="flex cursor-pointer list-none items-center gap-3 p-3 sm:gap-4 sm:p-4 [&::-webkit-details-marker]:hidden">
          {/* The result: a label, never the color alone */}
          <span
            className={`w-24 shrink-0 rounded-xl px-2 py-2 text-center text-sm font-medium ${
              match.won ? "bg-success/15 text-success" : "bg-raised text-muted"
            }`}
          >
            {match.won ? "Victoire" : `${ordinal(match.rank)} sur ${count}`}
          </span>

          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">
              {match.words_found} mot{match.words_found > 1 ? "s" : ""} trouvé{match.words_found > 1 ? "s" : ""}
            </span>
            <span className="block truncate text-sm text-muted" title={ended.toLocaleString("fr-FR")}>
              {timeAgo(match.ended_at)} · {formatDuration(match.duration_seconds)} · {DIFFICULTY_LABEL[match.settings.difficulty] ?? ""}
            </span>
          </span>

          <span className="hidden shrink-0 -space-x-2 sm:flex" aria-hidden="true">
            {match.players.slice(0, SHOWN_AVATARS).map((player, i) => (
              <Avatar
                key={player.user?.id ?? `gone-${i}`}
                src={player.user?.avatar_url}
                name={player.user?.display_name ?? "compte supprimé"}
                size={32}
                className="size-8 ring-2 ring-panel"
              />
            ))}
            {count > SHOWN_AVATARS && (
              <span className="flex size-8 items-center justify-center rounded-full bg-raised text-xs text-muted ring-2 ring-panel">
                +{count - SHOWN_AVATARS}
              </span>
            )}
          </span>
          <span className="shrink-0 text-muted transition group-open:rotate-90" aria-hidden="true">
            ›
          </span>
        </summary>

        <div className="border-t-2 border-line p-3 sm:p-4">
          <ol className="flex flex-col gap-1">
            {match.players.map((player, i) => (
              <li key={player.user?.id ?? `gone-${i}`} className="flex items-center gap-3 rounded-xl px-2 py-1.5">
                <span className="w-8 shrink-0 text-sm font-bold text-muted tabular-nums">{ordinal(player.rank)}</span>
                <Avatar
                  src={player.user?.avatar_url}
                  name={player.user?.display_name ?? "compte supprimé"}
                  size={28}
                  className="size-7"
                />
                {player.user ? (
                  <Link to={profilePath(player.user.display_name)} className="min-w-0 flex-1 truncate hover:text-lilac">
                    {player.user.display_name}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-muted italic">Compte supprimé</span>
                )}
                <span className="shrink-0 text-sm text-muted tabular-nums">
                  {player.words_found} mot{player.words_found > 1 ? "s" : ""}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-2 text-xs text-muted">
            <span className="flex items-center gap-1">
              <Heart size={11} /> {match.settings.lives} vie{match.settings.lives > 1 ? "s" : ""}
            </span>
            <span>
              Tours de {match.settings.min_turn_seconds} à {match.settings.max_turn_seconds} s
            </span>
            <span>{ended.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</span>
          </p>
        </div>
      </details>
    </li>
  );
}
