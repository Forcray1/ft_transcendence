import { useState } from "react";
import { Link } from "react-router-dom";
import { removeFriend } from "../api/friends";
import { profilePath } from "../api/users";
import * as ui from "../lib/ui";
import Avatar from "./Avatar";
import OnlineStatus from "./OnlineStatus";

// La liste des amis, avec leur statut en ligne et un bouton "retirer"
// qui demande une confirmation (sans pop-up navigateur).
export default function FriendList({ friends, onChange }) {
  const [confirmingId, setConfirmingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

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
    <section>
      <h2 className="mb-3 text-lg font-bold">Mes amis ({friends.length})</h2>
      {error && <p role="alert" className={ui.errorText}>{error}</p>}
      {friends.length === 0 && (
        <p className={ui.muted}>Pas encore d'amis. Cherchez des utilisateurs ci-dessus.</p>
      )}

      <ul className="user-list">
        {friends.map((friend) => (
          <li key={friend.id}>
            <Avatar src={friend.avatar_url} name={friend.display_name} size={40} />
            <Link to={profilePath(friend.display_name)} className={ui.link}>
              {friend.display_name}
            </Link>
            <OnlineStatus online={friend.online} lastSeenAt={friend.last_seen_at} />
            <span className="spacer" />

            {confirmingId === friend.id ? (
              <div className="row-actions">
                <button
                  type="button"
                  className={ui.buttonSecondary}
                  onClick={() => onRemove(friend)}
                  disabled={busyId === friend.id}
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  className={ui.buttonSecondary}
                  onClick={() => setConfirmingId(null)}
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={ui.buttonSecondary}
                onClick={() => setConfirmingId(friend.id)}
              >
                Retirer
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
