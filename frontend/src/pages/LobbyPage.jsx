import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRightIcon, EyeIcon, Heart, PlusIcon, UsersIcon } from "../components/icons";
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
        ) : rooms.length === 0 ? (
          <p className={`${ui.panel} text-center text-muted`}>Aucune room publique pour l'instant. Crée la tienne !</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {rooms.map((room) => (
              <RoomCard key={room.room_id} room={room} />
            ))}
          </ul>
        )}
      </section>
    </div>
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
        <Link
          to={watchOnly ? `${roomPath(room.room_id)}?as=spectator` : roomPath(room.room_id)}
          className={`${ui.buttonSmall} ml-auto`}
        >
          {watchOnly ? "Regarder" : "Rejoindre"}
          <ArrowRightIcon size={16} />
        </Link>
      </div>
    </li>
  );
}
