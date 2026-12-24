import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import ChatPanel from "../components/ChatPanel";
import GameBoard from "../components/game/GameBoard";
import SyllableMatch from "../components/game/SyllableMatch";
import RoomSettings from "../components/game/RoomSettings";
import WaitingRoom from "../components/game/WaitingRoom";
import SoundControl from "../components/game/SoundControl";
import RulesButton from "../components/game/RulesButton";
import { CheckIcon, DoorIcon, EyeIcon, FlameIcon, Heart, LinkIcon } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { useGameSounds } from "../hooks/useGameSounds";
import { useRoom } from "../hooks/useRoom";
import { useTitle } from "../hooks/useTitle";
import { formatSeconds } from "../lib/dates";
import { MIN_STREAK } from "../lib/highlights";
import { REJECT_REASON, socketErrorMessage } from "../lib/labels";
import { normalizeRoomCode, roomPath } from "../lib/roomCode";
import * as ui from "../lib/ui";

const MIN_PLAYERS = 2; // the server refuses room.start below this (not_enough_players)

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

  const live = useRoom(roomId, role);
  const { room, joinError, closed, known, feed, lastResult, rewards, finale, endFinale } = live;
  const [actionError, setActionError] = useState(null);
  const [copied, setCopied] = useState(false);
  useGameSounds(user.id, live.notice);

  // The tab says when it is my turn: the game is often played next to a chat.
  const running = room?.game;
  const myTurn = running?.current_player === user.id;
  useTitle(
    running ? `Partie en cours · ${roomId}` : `Room ${roomId}`,
    myTurn ? `À toi ! « ${running.syllable.toUpperCase()} »` : null,
  );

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
  // A player who left is no longer a member, but still in the game and its
  // ranking: drawn as last seen. Unknown only if they left before we came.
  const memberOf = (id) =>
    members[id] ?? { id, display_name: "Joueur parti", ...known[id], connected: false, left: true };
  const spectators = room.members.filter((m) => m.role === "spectator");
  const isHost = room.host === user.id;
  const canStart = room.members.filter((m) => m.role === "player").length >= MIN_PLAYERS;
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

  function start() {
    client.send("room.start");
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section className="flex flex-col overflow-hidden rounded-3xl border-2 border-line bg-panel">
        {/* One line on a 360 px phone: icons only, and no spectators when there are none */}
        <header className="flex flex-wrap items-center gap-1 border-b-2 border-line px-3 py-4 sm:gap-3 sm:px-5">
          <h1 className="font-display tracking-[0.1em] text-lilac sm:text-xl sm:tracking-[0.15em]">
            <span className="sr-only">Room </span>
            {roomId}
          </h1>
          <button
            type="button"
            onClick={copyLink}
            className={`${ui.buttonSmall} max-sm:px-2.5`}
            aria-label="Copier le lien d'invitation"
          >
            {copied ? <CheckIcon size={16} className="text-success" /> : <LinkIcon size={16} />}
            <span className="hidden sm:inline">{copied ? "Copié !" : "Inviter"}</span>
          </button>
          {room.visibility === "private" && (
            <span className="hidden rounded-full bg-raised px-2.5 py-1 text-xs text-muted sm:inline">Privée</span>
          )}
          <Spectators spectators={spectators} />
          <RulesButton settings={room.settings} />
          <SoundControl />
          <button
            type="button"
            onClick={leave}
            className={`${ui.buttonSmall} max-sm:px-2.5`}
            aria-label="Quitter la room"
          >
            <DoorIcon size={16} />
            <span className="hidden sm:inline">Quitter</span>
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
            live={live}
            settings={room.settings}
            memberOf={memberOf}
            meId={user.id}
            onSkip={endFinale}
            onRematch={isHost && canStart ? start : null}
          />
        ) : (
          <WaitingRoom
            room={room}
            meId={user.id}
            isHost={isHost}
            canStart={canStart}
            memberOf={memberOf}
            lastResult={lastResult}
            rewards={rewards}
            onRole={changeRole}
            onStart={start}
          />
        )}
      </section>

      {/* During a game, the side column takes the game's height and never makes
          it taller (lg:absolute): the moves list scrolls inside instead. */}
      <aside className="relative">
        {game ? (
          <div className="flex flex-col gap-6 lg:absolute lg:inset-0">
            <Scoreboard game={game} streaks={live.streaks} memberOf={memberOf} meId={user.id} />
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
      className={`ml-auto flex items-center gap-1 text-sm text-muted sm:gap-2 ${count === 0 ? "max-sm:w-0 max-sm:overflow-hidden" : ""}`}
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

// The players in the order of play; the one who is playing is highlighted.
function Scoreboard({ game, streaks, memberOf, meId }) {
  const listRef = useRef(null);
  const currentRef = useRef(null);

  // Many players: the list scrolls to the one who is playing. Only the list,
  // never the page (scrollIntoView would move both).
  useEffect(() => {
    const [list, row] = [listRef.current, currentRef.current];
    if (!row || list.scrollHeight <= list.clientHeight) return;
    const top = row.offsetTop - list.offsetTop;
    const hidden = top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight;
    if (hidden) list.scrollTo({ top: top - list.clientHeight / 2 + row.offsetHeight / 2, behavior: "smooth" });
  }, [game.current_player]);

  return (
    <section className="flex min-h-0 shrink-0 flex-col rounded-3xl border-2 border-line bg-panel p-5 lg:max-h-[60%]">
      <h2 className="mb-3 font-display text-sm tracking-widest text-muted">Joueurs</h2>
      <ol ref={listRef} className="-mx-2 flex min-h-0 flex-col gap-1 overflow-y-auto">
        {game.players.map((player) => {
          const member = memberOf(player.id);
          const current = player.id === game.current_player;
          const streak = streaks[player.id] ?? 0;
          return (
            <li
              key={player.id}
              ref={current ? currentRef : undefined}
              aria-current={current || undefined}
              className={`flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors ${player.alive ? "" : "opacity-40"} ${
                current ? "bg-raised" : ""
              }`}
            >
              <Avatar
                src={member.avatar_url}
                name={member.display_name}
                size={32}
                className={current ? "ring-2 ring-fuse ring-offset-2 ring-offset-raised" : ""}
              />
              <span
                className={`min-w-0 flex-1 truncate text-sm ${player.alive ? "" : "line-through"} ${
                  player.id === meId ? "font-bold" : "font-medium"
                }`}
              >
                {member.display_name}
              </span>
              {streak >= MIN_STREAK && player.alive && (
                <span
                  className="flex items-center text-xs font-bold text-fuse tabular-nums"
                  title={`${streak} mots d'affilée`}
                >
                  <FlameIcon size={13} />
                  {streak}
                </span>
              )}
              <span className="flex items-center gap-1 text-sm tabular-nums text-muted" title="Vies">
                <Heart size={12} full={player.lives > 0} />
                {player.lives}
              </span>
              <span className="w-14 text-right text-sm tabular-nums text-lilac" title="Mots joués">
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
              {item.kind === "accepted" && item.ms !== null && (
                <span className="ml-auto shrink-0 text-xs text-muted tabular-nums" title="Temps de réponse">
                  {formatSeconds(item.ms)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
