import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DemoRound from "../components/game/DemoRound";
import RulesButton from "../components/game/RulesButton";
import { ArrowRightIcon, EyeIcon, Heart, PlusIcon, UsersIcon } from "../components/icons";
import Avatar from "../components/Avatar";
import { StatusDot } from "../components/UserRow";
import { profilePath } from "../api/users";
import { useFriends } from "../context/FriendsContext";
import { useOnConnect, useSocket, useSocketEvent } from "../context/SocketContext";
import { DIFFICULTY_LABEL, socketErrorMessage } from "../lib/labels";
import { isRoomCode, normalizeRoomCode, roomPath } from "../lib/roomCode";
import * as ui from "../lib/ui";

// Home page: create a room, join one with its code, or pick a public room.
// The list comes from the server: lobby.subscribe, then a lobby.rooms at each change.
export default function LobbyPage() {
  const navigate = useNavigate();
  const { client, status } = useSocket();
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [rooms, setRooms] = useState(null); // null: list not received yet
  const [createError, setCreateError] = useState(null);
  const [creating, setCreating] = useState(false);

  // Subscribe again after each reconnection: the server forgets it with the connection.
  useOnConnect(() => {
    client.send("lobby.subscribe");
    return () => client.send("lobby.unsubscribe");
  }, []);
  useSocketEvent("lobby.rooms", (payload) => setRooms(payload.rooms));

  async function onCreate() {
    setCreating(true);
    setCreateError(null);
    try {
      const state = await client.request("room.create", {});
      navigate(roomPath(state.room_id));
    } catch (err) {
      setCreateError(socketErrorMessage(err));
      setCreating(false);
    }
  }

  function onJoin(event) {
    event.preventDefault();
    if (!isRoomCode(code)) {
      setError("Un code de room fait 6 lettres ou chiffres, par exemple K3F9X2.");
      return;
    }
    navigate(roomPath(normalizeRoomCode(code)));
  }

  return (
    <div className="flex flex-col gap-16">
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          <p className="text-sm font-medium tracking-[0.2em] text-lilac uppercase">Jeu de mots multijoueur</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.05] text-balance sm:text-6xl">
            Trouve un mot avant que la mèche <span className="text-fuse">s'éteigne.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            À chaque tour, une syllabe. Tape vite un mot qui la contient. Trop lent, tu perds une vie.
            Le dernier en vie gagne.
          </p>
          <div className="mt-5">
            <RulesButton label="Règles du jeu" />
          </div>
          {/* Too wide for a phone: the text above already explains the game */}
          <div className="mt-10 hidden sm:block">
            <DemoRound />
          </div>
        </div>

        <div className={`${ui.panel} flex flex-col gap-6`}>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onCreate}
              disabled={creating || status !== "open"}
              className={`${ui.button} w-full`}
            >
              <PlusIcon />
              {creating ? "Création..." : "Créer une room"}
            </button>
            {createError && (
              <p role="alert" className={`text-sm ${ui.errorText}`}>
                {createError}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs tracking-widest text-muted uppercase">
            <span className="h-0.5 flex-1 bg-line" />
            ou rejoindre avec un code
            <span className="h-0.5 flex-1 bg-line" />
          </div>

          <form onSubmit={onJoin} noValidate className="flex flex-col gap-3">
            <label htmlFor="room-code" className="sr-only">
              Code de la room
            </label>
            <div className="flex gap-3">
              <input
                id="room-code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError(null);
                }}
                placeholder="K3F9X2"
                maxLength={6}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                className={`${ui.input} font-display tracking-[0.2em] uppercase placeholder:text-line`}
              />
              <button type="submit" className={ui.buttonSecondary}>
                Rejoindre
              </button>
            </div>
            {error && (
              <p role="alert" className={`text-sm ${ui.errorText}`}>
                {error}
              </p>
            )}
          </form>

          {rooms?.length > 0 && <LiveCount rooms={rooms} />}
          <OnlineFriends />
        </div>
      </section>

      <section>
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl">Rooms publiques</h2>
          {rooms && (
            <span className="text-sm text-muted">
              {rooms.length} room{rooms.length > 1 ? "s" : ""}
            </span>
          )}
        </div>

        {rooms === null ? (
          <p className={`${ui.panel} text-center text-muted`} aria-live="polite">
            {status === "open" ? "Chargement des rooms..." : "Connexion au serveur..."}
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {rooms.map((room) => (
              <RoomCard key={room.room_id} room={room} />
            ))}
            <NewRoomCard empty={rooms.length === 0} onCreate={onCreate} disabled={creating || status !== "open"} />
          </ul>
        )}
      </section>
    </div>
  );
}

// How many people are in the public rooms right now (from lobby.rooms).
function LiveCount({ rooms }) {
  const people = rooms.reduce((sum, room) => sum + room.players + room.spectators, 0);
  return (
    <p className="flex items-center gap-2.5 border-t-2 border-line pt-5 text-sm text-muted">
      <span className="size-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
      <span>
        <span className="font-medium text-fg tabular-nums">{people}</span> joueur{people > 1 ? "s" : ""} dans{" "}
        <span className="font-medium text-fg tabular-nums">{rooms.length}</span> room{rooms.length > 1 ? "s" : ""}{" "}
        publique{rooms.length > 1 ? "s" : ""}
      </span>
    </p>
  );
}

const SHOWN_FRIENDS = 4;

// The friends online right now (FriendsContext, kept live by presence.update).
function OnlineFriends() {
  const { friends } = useFriends();
  if (friends === null) return null;
  const online = friends.filter((friend) => friend.online);

  let empty = null;
  if (friends.length === 0) empty = "Ajoute des amis pour les voir ici quand ils sont en ligne.";
  else if (online.length === 0) empty = "Aucun ami en ligne pour l'instant.";

  return (
    <div className="flex flex-col gap-3 border-t-2 border-line pt-5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-muted">
          Amis en ligne{online.length > 0 && <span className="text-success tabular-nums"> · {online.length}</span>}
        </span>
        <Link to="/friends" className={ui.link}>
          {friends.length === 0 ? "Ajouter" : "Voir tout"}
        </Link>
      </div>
      {empty ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {online.slice(0, SHOWN_FRIENDS).map((friend) => (
            <li key={friend.id}>
              <Link
                to={profilePath(friend.display_name)}
                className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-raised"
              >
                <span className="relative shrink-0">
                  <Avatar src={friend.avatar_url} name={friend.display_name} size={32} className="size-8" />
                  <StatusDot online small />
                </span>
                <span className="truncate font-medium">{friend.display_name}</span>
              </Link>
            </li>
          ))}
          {online.length > SHOWN_FRIENDS && (
            <li className="pt-1 text-sm text-muted">
              et {online.length - SHOWN_FRIENDS} autre{online.length - SHOWN_FRIENDS > 1 ? "s" : ""}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

// Last card of the list: creates a room. Alone (no public room), it takes the
// whole row and says so.
function NewRoomCard({ empty, onCreate, disabled }) {
  return (
    <li className={empty ? "sm:col-span-2" : ""}>
      <button
        type="button"
        onClick={onCreate}
        disabled={disabled}
        className="flex size-full min-h-44 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line p-5 text-muted transition hover:border-primary hover:text-fg disabled:pointer-events-none disabled:opacity-50"
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-raised text-lilac">
          <PlusIcon size={22} />
        </span>
        <span className="font-display text-lg">{empty ? "Aucune room publique" : "Nouvelle room"}</span>
        <span className="text-sm">{empty ? "Crée la première, les autres te rejoindront ici." : "Lance la tienne, elle apparaîtra ici."}</span>
      </button>
    </li>
  );
}

const DIFFICULTY_STYLE = {
  easy: "bg-success/15 text-success",
  medium: "bg-primary/20 text-lilac",
  hard: "bg-fuse/15 text-fuse",
};

function RoomCard({ room }) {
  const running = room.status === "running";
  const full = room.players >= room.max_players;
  const watchOnly = running || full;
  const fill = Math.min(100, (room.players / room.max_players) * 100);

  let status = { label: "Ouverte", style: "bg-success/15 text-success" };
  if (running) status = { label: "En jeu", style: "bg-fuse/15 text-fuse" };
  else if (full) status = { label: "Pleine", style: "bg-raised text-muted" };

  return (
    <li className="flex flex-col gap-5 rounded-2xl border-2 border-line bg-panel p-5 transition hover:border-primary">
      <div className="flex items-center justify-between gap-3">
        <span className="font-display text-xl tracking-[0.15em] text-lilac">{room.room_id}</span>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${status.style}`}>{status.label}</span>
      </div>

      <div className="flex items-center gap-3">
        <UsersIcon className="shrink-0 text-muted" />
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-deep">
          <div className="h-full rounded-full bg-primary" style={{ width: `${fill}%` }} />
        </div>
        <span className="text-sm tabular-nums">
          {room.players}/{room.max_players}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">
          Hôte <span className="font-medium text-fg">{room.host.display_name}</span>
        </span>
        <span className="flex items-center gap-1 rounded-full bg-raised px-2.5 py-1">
          <Heart size={12} />
          {room.settings.lives}
        </span>
        <span className={`rounded-full px-2.5 py-1 ${DIFFICULTY_STYLE[room.settings.difficulty]}`}>
          {DIFFICULTY_LABEL[room.settings.difficulty]}
        </span>
        {room.spectators > 0 && (
          <span className="flex items-center gap-1 text-muted" title="Spectateurs">
            <EyeIcon size={16} />
            {room.spectators}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          {/* An open room can also be watched without playing */}
          {!watchOnly && (
            <Link
              to={`${roomPath(room.room_id)}?as=spectator`}
              className={ui.buttonSmall}
              aria-label={`Regarder la room ${room.room_id}`}
              title="Regarder"
            >
              <EyeIcon size={16} />
            </Link>
          )}
          <Link
            to={watchOnly ? `${roomPath(room.room_id)}?as=spectator` : roomPath(room.room_id)}
            className={ui.buttonSmall}
          >
            {watchOnly ? "Regarder" : "Rejoindre"}
            <ArrowRightIcon size={16} />
          </Link>
        </div>
      </div>
    </li>
  );
}
