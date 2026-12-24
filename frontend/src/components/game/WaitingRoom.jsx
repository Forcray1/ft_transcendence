import Avatar from "../Avatar";
import { EyeIcon, ReplayIcon, UsersIcon } from "../icons";
import * as ui from "../../lib/ui";
import RewardCard from "../gamification/RewardCard";
import GameResult from "./GameResult";

const MAX_PLAYERS = 16;

// The room between two games: who is there, the result of the last game,
// and the start button for the host. canStart: there are enough players.
export default function WaitingRoom({ room, meId, isHost, canStart, memberOf, lastResult, rewards, onRole, onStart }) {
  const players = room.members.filter((m) => m.role === "player");
  const spectators = room.members.filter((m) => m.role === "spectator");
  const myRole = room.members.find((m) => m.id === meId)?.role;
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
                {lastResult && canStart && <ReplayIcon size={18} />}
                {lastResult && canStart ? "Revanche" : "Lancer la partie"}
              </button>
              {!canStart && <p className="text-sm text-muted">Il faut au moins 2 joueurs.</p>}
            </>
          ) : (
            <p className="text-sm text-muted">En attente de {hostName}, l'hôte, pour lancer la partie...</p>
          )}
        </div>
      </section>
    </div>
  );
}
