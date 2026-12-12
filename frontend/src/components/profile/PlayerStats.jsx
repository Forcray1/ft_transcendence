// A player's totals (GET /api/users/{name}/stats), as a row of stat tiles.
// The numbers keep the text color; only the win rate meter uses the accent.
export default function PlayerStats({ stats }) {
  const percent = Math.round(stats.win_rate * 100);

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      <Tile label="Parties jouées" value={stats.games_played} />
      <Tile label="Victoires" value={stats.wins}>
        <div
          className="mt-3 flex items-center gap-2 text-xs text-muted"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label="Taux de victoire"
        >
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
            {percent > 0 && <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />}
          </span>
          <span className="tabular-nums">{percent} %</span>
        </div>
      </Tile>
      <Tile label="Mots trouvés" value={stats.words_found} />
      <Tile label="Record en une partie" value={stats.best_words} unit={stats.best_words > 1 ? "mots" : "mot"} />
    </ul>
  );
}

function Tile({ label, value, unit, children }) {
  return (
    <li className="flex flex-col rounded-2xl border-2 border-line bg-panel p-4 sm:p-5">
      <span className="text-sm text-muted">{label}</span>
      <span className="mt-1 font-display text-3xl text-fg tabular-nums">
        {value.toLocaleString("fr-FR")}
        {unit && <span className="ml-1.5 font-sans text-sm font-medium text-muted">{unit}</span>}
      </span>
      {children}
    </li>
  );
}
