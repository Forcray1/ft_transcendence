import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import Bomb from "../components/game/Bomb";
import PlayerSeat from "../components/game/PlayerSeat";
import { DoorIcon, EyeIcon, Heart, LinkIcon } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import { FAKE_FEED, FAKE_SYLLABLES, fakeRoomState } from "../lib/fakeData";
import { normalizeRoomCode } from "../lib/roomCode";
import * as ui from "../lib/ui";
import { DIFFICULTY_LABEL } from "../lib/labels";

// Same rule as the server: case and accents do not matter ("Élève" = "eleve").
const normalizeWord = (word) =>
  word.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Position of seat `index` out of `count` on an ellipse around the bomb,
// starting at the top and going clockwise. Values are % of the table.
function seatPosition(index, count) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return { left: `${50 + 40 * Math.cos(angle)}%`, top: `${50 + 36 * Math.sin(angle)}%` };
}

// A running game in a room.
// TODO (sockets): send room.join with the code, draw from room.state, then update
// from the game.* messages. Submitting sends game.submit_word, typing sends
// game.typing: the server decides, the page only shows what it says.
export default function RoomPage() {
  const { code } = useParams();
  const { user } = useAuth();
  const roomId = normalizeRoomCode(code);

  const room = useMemo(() => fakeRoomState(roomId, user), [roomId, user]);
  const [syllable, setSyllable] = useState(room.game.syllable);
  const [word, setWord] = useState("");
  const [feed, setFeed] = useState(FAKE_FEED);
  const [copied, setCopied] = useState(false);

  const { game, settings } = room;
  const members = Object.fromEntries(room.members.map((m) => [m.id, m]));
  const spectators = room.members.filter((m) => m.role === "spectator");
  const myTurn = game.current_player === user.id;

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      // Clipboard refused (permissions): the code stays visible in the header.
    }
  }

  function onSubmit(event) {
    event.preventDefault();
    const played = normalizeWord(word);
    if (!played) return;
    // FAKE: the server answers with game.word_accepted or game.word_rejected.
    // Here any word containing the syllable is accepted.
    const accepted = played.includes(syllable);
    setFeed((items) =>
      [{ kind: accepted ? "accepted" : "rejected", player: user.id, text: played }, ...items].slice(0, 20),
    );
    if (accepted) {
      setWord("");
      setSyllable(FAKE_SYLLABLES[(FAKE_SYLLABLES.indexOf(syllable) + 1) % FAKE_SYLLABLES.length]);
    }
  }

  const currentName = members[game.current_player]?.display_name;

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
          <span className="hidden items-center gap-1.5 text-sm text-muted sm:ml-auto sm:flex">
            <EyeIcon size={16} />
            {spectators.length} spectateur{spectators.length > 1 ? "s" : ""}
          </span>
          <Link to="/" className={`${ui.buttonSmall} ml-auto sm:ml-0`}>
            <DoorIcon size={16} />
            Quitter
          </Link>
        </header>

        <div className="relative h-[440px] sm:h-[540px]">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <Bomb syllable={syllable} />
          </div>
          {game.players.map((player, index) => (
            <div
              key={player.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={seatPosition(index, game.players.length)}
            >
              <PlayerSeat
                member={members[player.id]}
                player={player}
                maxLives={settings.lives}
                isCurrent={player.id === game.current_player}
                isMe={player.id === user.id}
                typing={player.id === user.id ? word : ""}
              />
            </div>
          ))}
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-3 border-t-2 border-line px-5 py-4">
          <p className={`text-sm font-medium ${myTurn ? "text-fuse" : "text-muted"}`} aria-live="polite">
            {myTurn ? `À toi ! Un mot avec « ${syllable.toUpperCase()} »` : `${currentName} est en train de jouer...`}
          </p>
          <div className="flex gap-3">
            <label htmlFor="word" className="sr-only">
              Ton mot
            </label>
            <input
              id="word"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              disabled={!myTurn}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={myTurn ? "Tape ton mot..." : "Attends ton tour"}
              className={`${ui.input} text-lg disabled:opacity-50`}
            />
            <button type="submit" disabled={!myTurn} className={ui.button}>
              Valider
            </button>
          </div>
        </form>
      </section>

      <aside className="flex flex-col gap-6">
        <section className="rounded-3xl border-2 border-line bg-panel p-5">
          <h2 className="mb-4 font-display text-sm tracking-widest text-muted">Joueurs</h2>
          <ol className="flex flex-col gap-3">
            {game.players.map((player) => {
              const member = members[player.id];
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

        <section className="rounded-3xl border-2 border-line bg-panel p-5">
          <h2 className="mb-4 font-display text-sm tracking-widest text-muted">Derniers coups</h2>
          <ul className="flex flex-col gap-2.5 text-sm">
            {feed.map((item, index) => (
              <FeedItem key={`${feed.length - index}`} item={item} name={members[item.player]?.display_name} />
            ))}
          </ul>
        </section>

        <p className="flex flex-wrap gap-2 text-xs text-muted">
          <span className="rounded-full bg-raised px-2.5 py-1">{settings.lives} vie{settings.lives > 1 ? "s" : ""}</span>
          <span className="rounded-full bg-raised px-2.5 py-1">{DIFFICULTY_LABEL[settings.difficulty]}</span>
          <span className="rounded-full bg-raised px-2.5 py-1">
            {settings.min_turn_seconds} à {settings.max_turn_seconds} s par tour
          </span>
        </p>
      </aside>
    </div>
  );
}

const FEED_STYLE = {
  accepted: "text-success",
  rejected: "text-danger line-through",
  explosion: "text-fuse",
  eliminated: "text-muted",
};

function FeedItem({ item, name }) {
  const isWord = item.kind === "accepted" || item.kind === "rejected";
  return (
    <li className="flex items-baseline gap-2">
      <span className="shrink-0 font-medium">{name}</span>
      <span className={`truncate ${isWord ? "font-display uppercase" : ""} ${FEED_STYLE[item.kind]}`}>
        {item.text}
      </span>
    </li>
  );
}
