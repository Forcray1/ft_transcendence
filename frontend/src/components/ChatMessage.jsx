import { Link } from "react-router-dom";
import { profilePath } from "../api/users";
import { parseServerDate } from "../lib/dates";
import Avatar from "./Avatar";

// One message: the avatar, the author (a link to their profile) and the time.
// `mine` puts your own messages on the right.
export default function ChatMessage({ message, mine }) {
  const { sender } = message; // null once the sender deleted their account
  const date = parseServerDate(message.created_at);
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  return (
    <li className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
      <Avatar
        src={sender ? sender.avatar_url : null}
        name={sender ? sender.display_name : "utilisateur supprimé"}
        size={32}
        className="size-8"
      />
      <div
        className={`min-w-0 max-w-[80%] rounded-2xl px-3 py-2 ${
          mine ? "bg-primary/25" : "bg-raised"
        }`}
      >
        <div className={`flex items-baseline gap-2 text-xs text-muted ${mine ? "justify-end" : ""}`}>
          {sender ? (
            <Link to={profilePath(sender.display_name)} className="font-medium hover:text-lilac">
              {sender.display_name}
            </Link>
          ) : (
            <span className="italic">Utilisateur supprimé</span>
          )}
          <time dateTime={date.toISOString()}>{time}</time>
        </div>
        {/* Plain text: React escapes it, so a message can never inject HTML. */}
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.content}</p>
      </div>
    </li>
  );
}
