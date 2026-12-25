import { Link } from "react-router-dom";
import { profilePath } from "../api/users";
import { parseServerDate } from "../lib/dates";
import { roomPath } from "../lib/roomCode";
import * as ui from "../lib/ui";
import Avatar from "./Avatar";

// One message: the avatar, the author (a link to their profile) and the time.
// `mine` puts your own messages on the right.
// `compact`: one line, "alice bien joué", for the narrow chat next to a game.
export default function ChatMessage({ message, mine, compact = false }) {
  // System notifications (game start, game over) are centered and have no sender.
  if (message.kind === "system") {
    return (
      <li className="my-0.5 text-center text-xs text-muted italic">
        {message.content}
      </li>
    );
  }

  const { sender } = message; // null once the sender deleted their account
  const date = parseServerDate(message.created_at);
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  if (compact) {
    return (
      <li className="[overflow-wrap:anywhere]" title={time}>
        {sender ? (
          <Link
            to={profilePath(sender.display_name)}
            className={`font-bold hover:underline ${mine ? "text-muted" : "text-lilac"}`}
          >
            {mine ? "Toi" : sender.display_name}
          </Link>
        ) : (
          <span className="text-muted italic">Utilisateur supprimé</span>
        )}{" "}
        {message.kind === "game_invite" ? (
          <Link to={roomPath(message.room_code)} className={ui.link}>
            Rejoindre la room {message.room_code}
          </Link>
        ) : (
          <span className="whitespace-pre-wrap">{message.content}</span>
        )}
      </li>
    );
  }

  return (
    <li className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
      {/* The avatar leads to the profile too (module #13: access to profiles from the chat). */}
      {sender ? (
        <Link to={profilePath(sender.display_name)} className="shrink-0" tabIndex={-1} aria-hidden="true">
          <Avatar src={sender.avatar_url} name={sender.display_name} size={32} className="size-8" />
        </Link>
      ) : (
        <Avatar src={null} name="utilisateur supprimé" size={32} className="size-8" />
      )}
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
        {message.kind === "game_invite" ? (
          // An invitation carries the code of the room: one click to join it.
          <div className="mt-1 flex flex-col items-start gap-2">
            <p>{mine ? "Tu as invité à jouer." : "T'invite à jouer !"}</p>
            <Link to={roomPath(message.room_code)} className={ui.buttonSmallPrimary}>
              Rejoindre la room {message.room_code}
            </Link>
          </div>
        ) : (
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.content}</p>
        )}
      </div>
    </li>
  );
}
