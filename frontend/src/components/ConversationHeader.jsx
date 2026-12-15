import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { profilePath } from "../api/users";
import { useSocket } from "../context/SocketContext";
import { socketErrorMessage } from "../lib/labels";
import { roomPath } from "../lib/roomCode";
import * as ui from "../lib/ui";
import Avatar from "./Avatar";
import BlockButton from "./BlockButton";

// The top of a private conversation, inside the chat card (ChatPanel's `header`):
// who it is (a link to their profile), the invitation to play, and the block
// button. `block` is the result of useBlocked.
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
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Link to={profilePath(partner.display_name)} className="shrink-0" tabIndex={-1} aria-hidden="true">
          <Avatar src={partner.avatar_url} name={partner.display_name} size={44} className="size-11" />
        </Link>
        <div className="min-w-0">
          <h2 className={`${ui.h2} truncate`}>{partner.display_name}</h2>
          <Link to={profilePath(partner.display_name)} className="text-sm text-muted hover:text-lilac">
            Voir le profil
          </Link>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={invite}
          disabled={status !== "open" || inviting || block.blocked !== false}
          className={ui.buttonSmallPrimary}
        >
          Inviter à jouer
        </button>
        <BlockButton block={block} />
      </div>
      {error && (
        <p role="alert" className={`${ui.errorText} text-sm`}>
          {error}
        </p>
      )}
    </header>
  );
}
