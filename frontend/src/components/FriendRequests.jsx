import { useState } from "react";
import { Link } from "react-router-dom";
import { acceptRequest, cancelRequest } from "../api/friends";
import { profilePath } from "../api/users";
import * as ui from "../lib/ui";
import Avatar from "./Avatar";

// Demandes reçues (accepter ou refuser) et demandes envoyées (annuler).
export default function FriendRequests({ requests, onChange }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  async function run(userId, action) {
    setBusyId(userId);
    setError(null);
    try {
      await action(userId);
      onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const { incoming, outgoing } = requests;
  if (incoming.length === 0 && outgoing.length === 0) return null;

  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">Demandes d'amis</h2>
      {error && <p role="alert" className={ui.errorText}>{error}</p>}

      {incoming.length > 0 && (
        <>
          <h3 className="mb-2 font-medium text-muted">Reçues</h3>
          <ul className="user-list">
            {incoming.map((item) => (
              <li key={item.user.id}>
                <Avatar src={item.user.avatar_url} name={item.user.display_name} size={40} />
                <Link to={profilePath(item.user.display_name)} className={ui.link}>
                  {item.user.display_name}
                </Link>
                <span className="spacer" />
                <div className="row-actions">
                  <button
                    type="button"
                    className={ui.buttonSecondary}
                    onClick={() => run(item.user.id, acceptRequest)}
                    disabled={busyId === item.user.id}
                  >
                    Accepter
                  </button>
                  <button
                    type="button"
                    className={ui.buttonSecondary}
                    onClick={() => run(item.user.id, cancelRequest)}
                    disabled={busyId === item.user.id}
                  >
                    Refuser
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {outgoing.length > 0 && (
        <>
          <h3 className="mb-2 font-medium text-muted">Envoyées</h3>
          <ul className="user-list">
            {outgoing.map((item) => (
              <li key={item.user.id}>
                <Avatar src={item.user.avatar_url} name={item.user.display_name} size={40} />
                <Link to={profilePath(item.user.display_name)} className={ui.link}>
                  {item.user.display_name}
                </Link>
                <span className="spacer" />
                <button
                  type="button"
                  className={ui.buttonSecondary}
                  onClick={() => run(item.user.id, cancelRequest)}
                  disabled={busyId === item.user.id}
                >
                  Annuler
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
