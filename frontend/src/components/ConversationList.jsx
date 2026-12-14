import { NavLink } from "react-router-dom";
import { dmPath } from "../api/chat";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";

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
    <nav aria-label="Conversations">
      <ul className="flex flex-col gap-2">
        <li className="flex">
          <NavLink to="/chat" end className={linkClass}>
            <span className="font-medium">Chat général</span>
          </NavLink>
        </li>
        {conversations.map((conversation) => (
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
