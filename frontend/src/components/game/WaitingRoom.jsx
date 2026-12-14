import Avatar from "../Avatar";
import { EyeIcon, Heart, UsersIcon } from "../icons";
import * as ui from "../../lib/ui";
import RewardCard from "../gamification/RewardCard";

const MIN_PLAYERS = 2; // the server refuses room.start below this (not_enough_players)
const MAX_PLAYERS = 16;

// The room between two games: who is there, the result of the last game,
// and the start button for the host.
export default function WaitingRoom({ room, meId, isHost, memberOf, lastResult, rewards, onRole, onStart }) {
  const players = room.members.filter((m) => m.role === "player");
  const spectators = room.members.filter((m) => m.role === "spectator");
  const myRole = room.members.find((m) => m.id === meId)?.role;
  const canStart = players.length >= MIN_PLAYERS;
  const hostName = memberOf(room.host).display_name;

  return (
    <div className="flex flex-col gap-8 p-5 sm:p-8">
      {lastResult && <GameResult result={lastResult} memberOf={memberOf} meId={meId} />}
      {lastResult && rewards && <RewardCard rewards={rewards} />}

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-xl">Salle d'attente</h2>
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <UsersIcon size={16} />
            {players.length}/{MAX_PLAYERS} joueurs
          </span>
        </div>
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
          {players.map((member) => (
            <li key={member.id} className={`flex flex-col items-center gap-2 text-center ${member.connected ? "" : "opacity-50"}`}>
              <Avatar
                src={member.avatar_url}
                name={member.display_name}
                size={56}
                className={member.id === meId ? "ring-2 ring-primary ring-offset-2 ring-offset-panel" : ""}
              />
              <span className="max-w-full truncate text-sm font-medium">{member.display_name}</span>
              {member.id === room.host && (
                <span className="rounded-full bg-fuse/15 px-2 py-0.5 text-xs font-medium text-fuse">Hôte</span>
              )}
              {!member.connected && <span className="text-xs text-muted">hors ligne</span>}
            </li>
          ))}
        </ul>
        {spectators.length > 0 && (
          <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
            <EyeIcon size={16} />
            Spectateurs : {spectators.map((m) => m.display_name).join(", ")}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-4 border-t-2 border-line pt-6 sm:flex-row sm:items-center">
        <div className="flex rounded-xl border-2 border-line bg-ink-deep p-1" role="group" aria-label="Ton rôle">
          {[
            { role: "player", label: "Jouer" },
            { role: "spectator", label: "Regarder" },
          ].map((option) => (
            <button
              key={option.role}
              type="button"
              onClick={() => onRole(option.role)}
              aria-pressed={myRole === option.role}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                myRole === option.role ? "bg-primary text-white" : "text-muted hover:text-fg"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="flex flex-1 flex-col items-stretch gap-2 sm:items-end">
          {isHost ? (
            <>
              <button type="button" onClick={onStart} disabled={!canStart} className={ui.button}>
                Lancer la partie
              </button>
              {!canStart && <p className="text-sm text-muted">Il faut au moins {MIN_PLAYERS} joueurs.</p>}
            </>
          ) : (
            <p className="text-sm text-muted">En attente de {hostName}, l'hôte, pour lancer la partie...</p>
          )}
        </div>
      </section>
    </div>
  );
}

// Final ranking of the last game (payload of game.over).
function GameResult({ result, memberOf, meId }) {
  const stats = Object.fromEntries(result.players.map((p) => [p.id, p]));
  const winner = memberOf(result.winner);
  const iWon = result.winner === meId;

  return (
    <section className="animate-rise rounded-2xl border-2 border-fuse/40 bg-ink-deep p-5 motion-reduce:animate-none">
      <p className="text-sm font-medium tracking-[0.2em] text-fuse uppercase">Partie terminée</p>
      <div className="mt-4 flex items-center gap-4">
        <Avatar
          src={winner.avatar_url}
          name={winner.display_name}
          size={64}
          className="ring-4 ring-fuse ring-offset-4 ring-offset-ink-deep"
        />
        <p className="font-display text-2xl sm:text-3xl">
          {iWon ? "Tu as gagné !" : `${winner.display_name} gagne !`}
        </p>
      </div>
      <ol className="mt-5 flex flex-col gap-2">
        {result.ranking.map((playerId, index) => (
          <li
            key={playerId}
            // The rows arrive one after the other, after the card itself.
            className="flex animate-rise items-center gap-3 text-sm motion-reduce:animate-none"
            style={{ animationDelay: `${200 + index * 90}ms` }}
          >
            <span className="w-6 font-display text-lilac">{index + 1}</span>
            <span className={`flex-1 truncate ${playerId === meId ? "font-bold" : ""}`}>
              {memberOf(playerId).display_name}
            </span>
            <span className="flex items-center gap-1 tabular-nums text-muted">
              <Heart size={12} full={(stats[playerId]?.lives ?? 0) > 0} />
              {stats[playerId]?.lives ?? 0}
            </span>
            <span className="w-16 text-right tabular-nums text-lilac">
              {stats[playerId]?.words ?? 0} mot{(stats[playerId]?.words ?? 0) > 1 ? "s" : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
