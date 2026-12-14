import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { getProgress } from "../api/gamification";
import { useAuth } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";
import { useFriends } from "../context/FriendsContext";
import { useSocketEvent } from "../context/SocketContext";
import { LevelBadge } from "./gamification/Level";
import Avatar from "./Avatar";
import { DoorIcon, LogoMark } from "./icons";
import { profilePath } from "../api/users";
import { APP_NAME } from "../lib/app";
import * as ui from "../lib/ui";


const navLink = ({ isActive }) =>
  `rounded-lg px-2 py-2 text-sm font-medium transition sm:px-3 ${
    isActive ? "bg-raised text-fg" : "text-muted hover:text-fg"
  }`;

export default function NavBar() {
  const { user, logout } = useAuth();
  const { requests } = useFriends();
  const { unread: chatUnread } = useChat();
  const navigate = useNavigate();
  const pending = requests.incoming.length;
  const level = useMyLevel(user?.display_name);

  if (!user) return null;

  async function onLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header className="border-b-2 border-line bg-panel">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-lg sm:mr-4">
          <LogoMark />
          <span className="hidden font-display text-lg sm:inline">{APP_NAME}</span>
        </Link>

        <nav className="mr-auto flex items-center sm:gap-1" aria-label="Navigation principale">
          <NavLink to="/" end className={navLink}>
            Jouer
          </NavLink>
          <NavLink to="/friends" className={navLink}>
            <span className="relative">
              Amis
              {pending > 0 && (
                <span className="absolute -top-2.5 -right-4 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-heart px-1 text-[11px] leading-none font-bold text-ink-deep tabular-nums ring-2 ring-panel">
                  {pending > 9 ? "9+" : pending}
                  <span className="sr-only"> demande{pending > 1 ? "s" : ""} d'ami</span>
                </span>
              )}
            </span>
          </NavLink>
          <NavLink to="/chat" className={navLink}>
            <span className="relative">
              Chat
              {chatUnread > 0 && (
                <span className="absolute -top-2.5 -right-4 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-heart px-1 text-[11px] leading-none font-bold text-ink-deep tabular-nums ring-2 ring-panel">
                  {chatUnread > 9 ? "9+" : chatUnread}
                  <span className="sr-only"> message{chatUnread > 1 ? "s" : ""} non lu{chatUnread > 1 ? "s" : ""}</span>
                </span>
              )}
            </span>
          </NavLink>
          <NavLink to="/leaderboard" className={navLink}>
            {/* Short word on phones: the bar must fit on a 360 px screen */}
            <span className="sm:hidden">Top</span>
            <span className="hidden sm:inline">Classement</span>
          </NavLink>
          <NavLink to="/settings/profile" className={navLink}>
            Paramètres
          </NavLink>
        </nav>

        <Link
          to={profilePath(user.display_name)}
          className="flex items-center gap-2.5 rounded-xl font-medium hover:text-lilac"
        >
          <Avatar src={user.avatar_url} name={user.display_name} size={36} />
          <span className="hidden sm:inline">{user.display_name}</span>
          {level && (
            <span className="hidden md:block">
              <LevelBadge level={level} />
            </span>
          )}
        </Link>
        {/* Icon only on phones: the bar must fit on a 360 px screen */}
        <button type="button" onClick={onLogout} className={ui.buttonSmall} aria-label="Déconnexion">
          <DoorIcon size={16} className="sm:hidden" />
          <span className="hidden sm:inline">Déconnexion</span>
        </button>
      </div>
    </header>
  );
}

// My level (module #10): loaded once, then updated by my game.rewards after each game.
function useMyLevel(displayName) {
  const [level, setLevel] = useState(null);
  useEffect(() => {
    if (!displayName) return undefined;
    let cancelled = false;
    getProgress(displayName)
      .then((progress) => {
        if (!cancelled) setLevel(progress.level);
      })
      .catch(() => {}); // only a badge: no error shown
    return () => {
      cancelled = true;
    };
  }, [displayName]);
  useSocketEvent("game.rewards", (rewards) => setLevel(rewards.level));
  return level;
}
