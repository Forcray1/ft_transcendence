import { NavLink } from "react-router-dom";
import { dmPath } from "../api/chat";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";
import { ChatIcon } from "./icons";

const linkClass = ({ isActive }) =>
  `flex min-w-0 flex-1 items-center gap-3 rounded-2xl border-2 p-3 transition ${
    isActive ? "border-primary bg-raised" : "border-line bg-panel hover:bg-raised"
  }`;

function preview(message, myId) {
  const text = message.content.length > 40 ? `${message.content.slice(0, 40)}...` : message.content;
  return message.sender?.id === myId ? `Toi : ${text}` : text;
}

// The sidebar: the global chat, then my private conversations (most recent first).
export default function ConversationList({ conversations }) {
  const { user } = useAuth();

  return (
    // self-start: the grid of the page would stretch the list to the chat's height.
    <nav aria-label="Conversations" className="flex flex-col gap-2 self-start">
      <NavLink to="/chat" end className={linkClass}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/20 text-lilac">
          <ChatIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">Chat général</span>
          <span className="block truncate text-sm text-muted">Tous les joueurs</span>
        </span>
      </NavLink>

      <h2 className="mt-3 px-1 text-sm font-medium text-muted">Messages privés</h2>
      {conversations?.length === 0 && (
        <p className="px-1 text-sm text-muted">
          Pour écrire à un joueur, ouvre son profil et clique sur « Message ».
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {conversations?.map((conversation) => (
          <li key={conversation.user.id} className="flex">
            <NavLink to={dmPath(conversation.user.display_name)} className={linkClass}>
              <Avatar
                src={conversation.user.avatar_url}
                name={conversation.user.display_name}
                size={36}
                className="size-9"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{conversation.user.display_name}</span>
                <span className="block truncate text-sm text-muted">
                  {preview(conversation.last_message, user.id)}
                </span>
              </span>
              {conversation.unread > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-heart px-1.5 text-xs font-bold text-ink-deep tabular-nums">
                  {conversation.unread > 9 ? "9+" : conversation.unread}
                  <span className="sr-only"> message{conversation.unread > 1 ? "s" : ""} non lu{conversation.unread > 1 ? "s" : ""}</span>
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
