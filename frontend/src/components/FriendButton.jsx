import { useEffect, useState } from "react";
import {
  acceptRequest,
  cancelRequest,
  getRelationship,
  removeFriend,
  sendRequest,
} from "../api/friends";
import * as ui from "../lib/ui";

// Le bouton ami d'une page de profil. Ce qu'il affiche dépend de la relation
// entre l'utilisateur connecté et le propriétaire du profil :
// "self" | "none" | "request_sent" | "request_received" | "friends".
export default function FriendButton({ userId }) {
  const [relationship, setRelationship] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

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

  // Lance une action qui retourne la nouvelle relation, avec indicateur de chargement et gestion d'erreur.
  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      setRelationship(await action());
      setConfirming(false);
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

  if (relationship === null) return error ? <p role="alert" className={ui.errorText}>{error}</p> : null;
  if (relationship === "self") return null;

  return (
    <div className="friend-actions">
      {relationship === "none" && (
        <button type="button" className={ui.buttonSecondary} onClick={add} disabled={busy}>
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
          <button type="button" className={ui.buttonSecondary} onClick={accept} disabled={busy}>
            Accepter la demande
          </button>
          <button type="button" className={ui.buttonSecondary} onClick={cancel} disabled={busy}>
            Refuser
          </button>
        </>
      )}

      {relationship === "friends" && !confirming && (
        <>
          <span className={ui.muted}>Vous êtes amis</span>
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

      {error && <p role="alert" className={ui.errorText}>{error}</p>}
    </div>
  );
}
