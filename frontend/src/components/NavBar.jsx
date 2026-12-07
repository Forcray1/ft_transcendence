import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";
import { profilePath } from "../api/users";

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  async function onLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header className="navbar">
      <Link to={profilePath(user.display_name)} className="navbar-user">
        <Avatar src={user.avatar_url} name={user.display_name} size={32} />
        <span>{user.display_name}</span>
      </Link>
      <Link to="/settings/profile">Edit profile</Link>
      <button type="button" onClick={onLogout}>
        Log out
      </button>
    </header>
  );
}
