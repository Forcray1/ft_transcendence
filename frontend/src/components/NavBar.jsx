import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";
import { DoorIcon, LogoMark } from "./icons";
import { profilePath } from "../api/users";
import { APP_NAME } from "../lib/app";
import * as ui from "../lib/ui";


const navLink = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? "bg-raised text-fg" : "text-muted hover:text-fg"
  }`;

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  async function onLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header className="border-b-2 border-line bg-panel">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6">
        <Link to="/" className="mr-2 flex items-center gap-2.5 rounded-lg sm:mr-4">
          <LogoMark />
          <span className="hidden font-display text-lg sm:inline">{APP_NAME}</span>
        </Link>

        <nav className="mr-auto flex items-center gap-1" aria-label="Navigation principale">
          <NavLink to="/" end className={navLink}>
            Jouer
          </NavLink>
          <NavLink to="/friends" className={navLink}>
            Amis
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
