import { useEffect, useState } from "react";
import {
  acceptRequest,
  cancelRequest,
  getRelationship,
  removeFriend,
  sendRequest,
} from "../api/friends";
import { useFriends } from "../context/FriendsContext";
import * as ui from "../lib/ui";
import { CheckIcon, PlusIcon } from "./icons";

// The friend button of a profile page. What it shows depends on how the
// logged-in user relates to the profile's owner:
// "self" | "none" | "request_sent" | "request_received" | "friends".
export default function FriendButton({ userId }) {
  const [relationship, setRelationship] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);
  const { reload } = useFriends();

  useEffect(() => {
    let cancelled = false;
    setRelationship(null);
    setError(null);
    setConfirming(false);
    getRelationship(userId)
      .then((result) => {
        if (!cancelled) setRelationship(result.relationship);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Runs an action that returns the new relationship, then reloads the shared
  // friend lists (navbar badge, lobby).
  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      setRelationship(await action());
      setConfirming(false);
      reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const add = () => run(async () => (await sendRequest(userId)).relationship);
  const accept = () => run(async () => (await acceptRequest(userId)).relationship);
  const cancel = () =>
    run(async () => {
      await cancelRequest(userId);
      return "none";
    });
  const remove = () =>
    run(async () => {
      await removeFriend(userId);
      return "none";
    });

  if (relationship === null) return error ? <p role="alert" className={`${ui.errorText} w-full`}>{error}</p> : null;
  if (relationship === "self") return null;

  // `contents`: the buttons join the row of the profile page (next to "Message").
  return (
    <div className="contents">
      {relationship === "none" && (
        <button type="button" className={ui.button} onClick={add} disabled={busy}>
          <PlusIcon />
          Ajouter en ami
        </button>
      )}

      {relationship === "request_sent" && (
        <>
          <span className={ui.muted}>Demande envoyée</span>
          <button type="button" className={ui.buttonSecondary} onClick={cancel} disabled={busy}>
            Annuler la demande
          </button>
        </>
      )}

      {relationship === "request_received" && (
        <>
          <button type="button" className={ui.button} onClick={accept} disabled={busy}>
            <CheckIcon />
            Accepter la demande
          </button>
          <button type="button" className={ui.buttonSecondary} onClick={cancel} disabled={busy}>
            Refuser
          </button>
        </>
      )}

      {relationship === "friends" && !confirming && (
        <>
          <span className="rounded-full bg-success/15 px-3 py-1 text-sm font-medium text-success">
            Vous êtes amis
          </span>
          <button
            type="button"
            className={ui.buttonSecondary}
            onClick={() => setConfirming(true)}
            disabled={busy}
          >
            Retirer des amis
          </button>
        </>
      )}

      {relationship === "friends" && confirming && (
        <>
          <span>Retirer cet ami ?</span>
          <button type="button" className={ui.buttonSecondary} onClick={remove} disabled={busy}>
            Oui, retirer
          </button>
          <button
            type="button"
            className={ui.buttonSecondary}
            onClick={() => setConfirming(false)}
            disabled={busy}
          >
            Annuler
          </button>
        </>
      )}

      {error && <p role="alert" className={`${ui.errorText} w-full`}>{error}</p>}
    </div>
  );
}
