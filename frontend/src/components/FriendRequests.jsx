import { useState } from "react";
import { acceptRequest, cancelRequest } from "../api/friends";
import * as ui from "../lib/ui";
import { CheckIcon } from "./icons";
import UserRow from "./UserRow";

// Requests received (accept or decline) and sent (cancel). Hidden when there are none.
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
    <section className="flex flex-col gap-6">
      {error && <p role="alert" className={ui.errorText}>{error}</p>}

      {incoming.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className={`${ui.h2} flex items-center gap-3`}>
            Demandes reçues
            <span className="rounded-full bg-heart px-2.5 py-0.5 font-sans text-sm font-bold text-ink-deep tabular-nums">
              {incoming.length}
            </span>
          </h2>
          <ul className="flex flex-col gap-3">
            {incoming.map((item) => (
              <UserRow key={item.user.id} user={item.user} sub="veut être ton ami">
                <button
                  type="button"
                  className={ui.buttonSmallPrimary}
                  onClick={() => run(item.user.id, acceptRequest)}
                  disabled={busyId === item.user.id}
                >
                  <CheckIcon size={16} />
                  Accepter
                </button>
                <button
                  type="button"
                  className={ui.buttonSmall}
                  onClick={() => run(item.user.id, cancelRequest)}
                  disabled={busyId === item.user.id}
                >
                  Refuser
                </button>
              </UserRow>
            ))}
          </ul>
        </div>
      )}

      {outgoing.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className={ui.h2}>Demandes envoyées</h2>
          <ul className="flex flex-col gap-3">
            {outgoing.map((item) => (
              <UserRow key={item.user.id} user={item.user} sub="En attente de réponse">
                <button
                  type="button"
                  className={ui.buttonSmall}
                  onClick={() => run(item.user.id, cancelRequest)}
                  disabled={busyId === item.user.id}
                >
                  Annuler
                </button>
              </UserRow>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
