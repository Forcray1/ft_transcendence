import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import ChatPanel from "../components/ChatPanel";
import GameBoard from "../components/game/GameBoard";
import SyllableMatch from "../components/game/SyllableMatch";
import RoomSettings from "../components/game/RoomSettings";
import WaitingRoom from "../components/game/WaitingRoom";
import { DoorIcon, EyeIcon, Heart, LinkIcon, SoundOffIcon, SoundOnIcon } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { useGameSounds, useMuted } from "../hooks/useGameSounds";
import { useRoom } from "../hooks/useRoom";
import { REJECT_REASON, socketErrorMessage } from "../lib/labels";
import { normalizeRoomCode, roomPath } from "../lib/roomCode";
import * as ui from "../lib/ui";

const DEFAULT_AVATAR = "/api/media/defaults/default_avatar.svg";

// A room: the waiting room between games, or the running game.
// The URL can say ?as=spectator to join as a spectator (the "Regarder" button).
export default function RoomPage() {
  const { code } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { client, status } = useSocket();
  const roomId = normalizeRoomCode(code);
  const role = searchParams.get("as") === "spectator" ? "spectator" : "player";

  const {
    room,
    joinError,
    closed,
    feed,
    typing,
    rejections,
    usedWords,
    lastResult,
    rewards,
    explosions,
    finale,
    endFinale,
  } = useRoom(roomId, role);
  const [actionError, setActionError] = useState(null);
  const [muted, setMuted] = useMuted();
  useGameSounds(user.id);
  const [copied, setCopied] = useState(false);

  // Errors of what this page sends (room.start, room.settings...), shown a few seconds.
  useSocketEvent("error", (payload) => setActionError(socketErrorMessage(payload)));
  useEffect(() => {
    if (!actionError) return undefined;
    const timer = setTimeout(() => setActionError(null), 4000);
    return () => clearTimeout(timer);
  }, [actionError]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  if (joinError || closed) {
    return (
      <div className={`${ui.panel} mx-auto flex max-w-md flex-col items-center gap-5 text-center`}>
        <h1 className={ui.h1}>{roomId}</h1>
        <p role="alert" className={ui.errorText}>
          {closed ? "Cette room n'existe plus." : socketErrorMessage(joinError)}
        </p>
        <Link to="/" className={ui.button}>
          Retour au lobby
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <p className="text-center text-muted" aria-live="polite">
        {status === "open" ? `Connexion à la room ${roomId}...` : "Connexion au serveur..."}
      </p>
    );
  }

  const members = Object.fromEntries(room.members.map((m) => [m.id, m]));
  // A player who left during the game is no longer a member, but still in game.players.
  const memberOf = (id) =>
    members[id] ?? { id, display_name: "Joueur parti", avatar_url: DEFAULT_AVATAR, connected: false };
  const spectators = room.members.filter((m) => m.role === "spectator");
  const isHost = room.host === user.id;
  // The running game, or for a few seconds after it ends, the final board.
  const game = room.game ?? finale;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${roomPath(roomId)}`);
      setCopied(true);
    } catch {
      // Clipboard refused (permissions): the code stays visible in the header.
    }
  }

  function leave() {
    client.send("room.leave");
    navigate("/");
  }

  function changeRole(nextRole) {
    client.send("room.join", { room_id: roomId, as: nextRole });
    // Keep the role in the URL, so a refresh joins with the same role.
    setSearchParams(nextRole === "spectator" ? { as: "spectator" } : {}, { replace: true });
  }

  function changeSettings(changes) {
    client.send("room.settings", changes);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section className="flex flex-col overflow-hidden rounded-3xl border-2 border-line bg-panel">
        <header className="flex flex-wrap items-center gap-3 border-b-2 border-line px-5 py-4">
          <h1 className="font-display text-xl tracking-[0.15em] text-lilac">
            <span className="sr-only">Room </span>
            {roomId}
          </h1>
          <button type="button" onClick={copyLink} className={ui.buttonSmall} aria-label="Copier le lien d'invitation">
            <LinkIcon size={16} />
            {/* Icon only on phones, so the header stays on one line */}
            <span className="hidden sm:inline">{copied ? "Copié !" : "Inviter"}</span>
          </button>
          {room.visibility === "private" && (
            <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">Privée</span>
          )}
          <Spectators spectators={spectators} />
          <button
            type="button"
            onClick={() => setMuted(!muted)}
            // A toggle: fixed name, its state says whether the sound is on.
            aria-pressed={!muted}
            aria-label="Son"
            title={muted ? "Activer le son" : "Couper le son"}
            className={`${ui.buttonSmall} px-3`}
          >
            {muted ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
          </button>
          <button type="button" onClick={leave} className={ui.buttonSmall}>
            <DoorIcon size={16} />
            Quitter
          </button>
        </header>

        {actionError && (
          <p role="alert" className="border-b-2 border-line bg-danger/10 px-5 py-2 text-sm text-danger">
            {actionError}
          </p>
        )}

        {game ? (
          <GameBoard
            game={game}
            onSkip={endFinale}
            settings={room.settings}
            memberOf={memberOf}
            meId={user.id}
            typing={typing}
            rejections={rejections}
            usedWords={usedWords}
            explosions={explosions}
            rewards={rewards}
          />
        ) : (
          <WaitingRoom
            room={room}
            meId={user.id}
            isHost={isHost}
            memberOf={memberOf}
            lastResult={lastResult}
            rewards={rewards}
            onRole={changeRole}
            onStart={() => client.send("room.start")}
          />
        )}
      </section>

      {/* During a game, the side column takes the game's height and never makes
          it taller (lg:absolute): the moves list scrolls inside instead. */}
      <aside className="relative">
        {game ? (
          <div className="flex flex-col gap-6 lg:absolute lg:inset-0">
            <Scoreboard game={game} memberOf={memberOf} />
            <Feed feed={feed} memberOf={memberOf} />
          </div>
        ) : (
          <RoomSettings room={room} editable={isHost} onChange={changeSettings} />
        )}
      </aside>

      {/* Module #12: the chat of the room (players and spectators). Its history is
          deleted when the room closes. */}
      <div className="lg:col-span-2">
        <ChatPanel channel={`room:${roomId}`} title="Discussion de la room" heightClass="h-56" />
      </div>
    </div>
  );
}

const SHOWN_SPECTATORS = 4;

// Who watches: a few stacked avatars and the count, every name on hover.
function Spectators({ spectators }) {
  const count = spectators.length;
  const label = `${count} spectateur${count > 1 ? "s" : ""}`;
  return (
    <span
      className="ml-auto flex items-center gap-2 text-sm text-muted"
      title={count ? spectators.map((m) => m.display_name).join(", ") : undefined}
    >
      <EyeIcon size={16} />
      {count > 0 && (
        <span className="hidden -space-x-2 sm:flex" aria-hidden="true">
          {spectators.slice(0, SHOWN_SPECTATORS).map((m) => (
            <Avatar key={m.id} src={m.avatar_url} name={m.display_name} size={24} className="ring-2 ring-panel" />
          ))}
        </span>
      )}
      {/* The number alone on phones; screen readers get the sr-only label */}
      <span className="tabular-nums" aria-hidden="true">
        <span className="sm:hidden">{count}</span>
        <span className="hidden sm:inline">{label}</span>
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Scoreboard({ game, memberOf }) {
  return (
    <section className="flex min-h-0 shrink-0 flex-col rounded-3xl border-2 border-line bg-panel p-5 lg:max-h-[60%]">
      <h2 className="mb-4 font-display text-sm tracking-widest text-muted">Joueurs</h2>
      <ol className="-mr-2 flex min-h-0 flex-col gap-3 overflow-y-auto pr-2">
        {game.players.map((player) => {
          const member = memberOf(player.id);
          return (
            <li key={player.id} className={`flex items-center gap-3 ${player.alive ? "" : "opacity-40"}`}>
              <Avatar src={member.avatar_url} name={member.display_name} size={32} />
              <span className={`flex-1 truncate text-sm font-medium ${player.alive ? "" : "line-through"}`}>
                {member.display_name}
              </span>
              <span className="flex items-center gap-1 text-sm tabular-nums text-muted" title="Vies">
                <Heart size={12} full={player.lives > 0} />
                {player.lives}
              </span>
              <span className="w-16 text-right text-sm tabular-nums text-lilac" title="Mots joués">
                {player.words} mot{player.words > 1 ? "s" : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const FEED_STYLE = {
  accepted: "font-display uppercase text-success",
  rejected: "font-display uppercase text-danger line-through",
  explosion: "text-fuse",
  eliminated: "text-muted",
};

function feedText(item) {
  if (item.kind === "explosion") return "perd une vie";
  if (item.kind === "eliminated") return item.reason === "left" ? "a quitté la partie" : "est éliminé";
  return item.text;
}

function Feed({ feed, memberOf }) {
  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-3xl border-2 border-line bg-panel p-5">
      <h2 className="mb-4 font-display text-sm tracking-widest text-muted">Derniers coups</h2>
      {feed.length === 0 ? (
        <p className="text-sm text-muted">Rien pour l'instant.</p>
      ) : (
        <ul className="-mr-2 flex max-h-72 min-h-0 flex-col gap-2.5 overflow-y-auto pr-2 text-sm lg:max-h-none">
          {feed.map((item) => (
            <li key={item.key} className="flex items-baseline gap-2">
              <span className="shrink-0 font-medium">{memberOf(item.player).display_name}</span>
              <span className={`truncate ${FEED_STYLE[item.kind]}`}>
                {item.kind === "accepted" ? (
                  <SyllableMatch text={item.text} syllable={item.syllable} className="bg-success/20" />
                ) : (
                  feedText(item)
                )}
              </span>
              {item.kind === "rejected" && (
                <span className="shrink-0 text-xs text-muted">{REJECT_REASON[item.reason]}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
