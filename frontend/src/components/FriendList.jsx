import { useState } from "react";
import { Link } from "react-router-dom";
import { dmPath } from "../api/chat";
import { removeFriend } from "../api/friends";
import * as ui from "../lib/ui";
import OnlineStatus from "./OnlineStatus";
import UserRow from "./UserRow";

// The friends, online first, each with their status and a "Retirer" button
// that asks for confirmation in the row itself (no browser pop-up).
export default function FriendList({ friends, onChange }) {
  const [confirmingId, setConfirmingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const online = friends.filter((friend) => friend.online).length;

  async function onRemove(friend) {
    setBusyId(friend.id);
    setError(null);
    try {
      await removeFriend(friend.id);
      setConfirmingId(null);
      onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <h2 className={ui.h2}>Mes amis</h2>
        {friends.length > 0 && (
          <span className="text-sm text-muted">
            <span className="font-medium text-success tabular-nums">{online}</span> en ligne sur{" "}
            <span className="tabular-nums">{friends.length}</span>
          </span>
        )}
      </div>
      {error && <p role="alert" className={ui.errorText}>{error}</p>}

      {friends.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-muted">
          Pas encore d'amis. Cherche un pseudo ci-dessus pour envoyer une demande.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {friends.map((friend) => (
            <UserRow
              key={friend.id}
              user={friend}
              online={friend.online}
              sub={<OnlineStatus online={friend.online} lastSeenAt={friend.last_seen_at} />}
            >
              {confirmingId === friend.id ? (
                <>
                  <span className="hidden text-sm text-muted sm:inline">Retirer ?</span>
                  <button
                    type="button"
                    className={ui.buttonSmall}
                    onClick={() => onRemove(friend)}
                    disabled={busyId === friend.id}
                  >
                    Oui, retirer
                  </button>
                  <button type="button" className={ui.buttonSmall} onClick={() => setConfirmingId(null)}>
                    Annuler
                  </button>
                </>
              ) : (
                <>
                  <Link to={dmPath(friend.display_name)} className={ui.buttonSmall}>
                    Message
                  </Link>
                  <button type="button" className={ui.buttonSmall} onClick={() => setConfirmingId(friend.id)}>
                    Retirer
                  </button>
                </>
              )}
            </UserRow>
          ))}
        </ul>
      )}
    </section>
  );
}
