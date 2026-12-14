import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { profilePath } from "../api/users";
import { useSocket } from "../context/SocketContext";
import { socketErrorMessage } from "../lib/labels";
import { roomPath } from "../lib/roomCode";
import * as ui from "../lib/ui";
import Avatar from "./Avatar";
import BlockButton from "./BlockButton";

// The top of a private conversation: who it is (a link to their profile), the
// invitation to play, and the block button. `block` is the result of useBlocked.
export default function ConversationHeader({ partner, block }) {
  const { client, status } = useSocket();
  const navigate = useNavigate();
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState(null);

  // The server answers with the stored invitation, which carries the room code:
  // it is my room (the one I was in, or a new private one). Go there.
  async function invite() {
    setInviting(true);
    setError(null);
    try {
      const message = await client.request("chat.invite", { channel: `dm:${partner.id}` });
      navigate(roomPath(message.room_code));
    } catch (e) {
      setError(socketErrorMessage(e));
    } finally {
      setInviting(false);
    }
  }

  return (
    <header className={`${ui.panel} flex flex-wrap items-center gap-3 p-4! sm:p-4!`}>
      <Link
        to={profilePath(partner.display_name)}
        className="flex min-w-0 flex-1 items-center gap-3 hover:text-lilac"
      >
        <Avatar src={partner.avatar_url} name={partner.display_name} size={44} className="size-11" />
        <span className="min-w-0">
          <span className="block truncate font-medium">{partner.display_name}</span>
          <span className="block text-sm text-muted">Voir le profil</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={invite}
        disabled={status !== "open" || inviting || block.blocked !== false}
        className={ui.buttonSmallPrimary}
      >
        Inviter à jouer
      </button>
      <BlockButton block={block} />
      {error && (
        <p role="alert" className={`${ui.errorText} w-full text-sm`}>
          {error}
        </p>
      )}
    </header>
  );
}
