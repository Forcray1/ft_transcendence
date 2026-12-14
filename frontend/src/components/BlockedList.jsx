import { useEffect, useState } from "react";
import { getBlocked, unblockUser } from "../api/blocks";
import * as ui from "../lib/ui";
import UserRow from "./UserRow";

// The users I blocked, each with a "Débloquer" button. Nothing is shown when the
// list is empty: most people never block anybody.
export default function BlockedList() {
  const [blocked, setBlocked] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    getBlocked()
      .then(setBlocked)
      .catch((e) => setError(e.message));
  }, []);

  async function onUnblock(user) {
    setError(null);
    try {
      await unblockUser(user.id);
      setBlocked((current) => current.filter((other) => other.id !== user.id));
    } catch (e) {
      setError(e.message);
    }
  }

  if (blocked.length === 0 && !error) return null;

  return (
    <section className="flex flex-col gap-4">
      <h2 className={ui.h2}>Utilisateurs bloqués</h2>
      {error && (
        <p role="alert" className={ui.errorText}>
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {blocked.map((user) => (
          <UserRow key={user.id} user={user}>
            <button type="button" className={ui.buttonSmall} onClick={() => onUnblock(user)}>
              Débloquer
            </button>
          </UserRow>
        ))}
      </ul>
    </section>
  );
}
