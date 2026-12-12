import { Link } from "react-router-dom";
import { profilePath } from "../api/users";
import Avatar from "./Avatar";

// One person in a list (friends, requests, search results): avatar, name
// linking to their profile, an optional line under the name, and actions on
// the right. `online` (true or false) adds a status dot on the avatar.
export default function UserRow({ user, online, sub, children }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border-2 border-line bg-panel p-3 sm:gap-4 sm:p-4">
      <span className="relative shrink-0">
        <Avatar src={user.avatar_url} name={user.display_name} size={44} className="size-11" />
        {online !== undefined && <StatusDot online={online} />}
      </span>
      <div className="min-w-0 flex-1">
        <Link to={profilePath(user.display_name)} className="block truncate font-medium hover:text-lilac">
          {user.display_name}
        </Link>
        {sub && <div className="mt-0.5 truncate text-sm text-muted">{sub}</div>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{children}</div>}
    </li>
  );
}

// Green when online. The text next to it always says it too: the status never
// depends on the color alone. `small`: for small avatars.
export function StatusDot({ online, small = false }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute -right-0.5 -bottom-0.5 rounded-full ring-panel ${
        small ? "size-3 ring-2" : "size-3.5 ring-[3px]"
      } ${online ? "bg-success" : "bg-line"}`}
    />
  );
}
