import { useCallback, useEffect, useState } from "react";
import { getFriends, getRequests } from "../api/friends";
import FriendList from "../components/FriendList";
import FriendRequests from "../components/FriendRequests";
import UserSearch from "../components/UserSearch";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import * as ui from "../lib/ui";

// Les nouvelles demandes n'ont pas encore de message en temps réel,
// donc la page recharge aussi toutes les 20 secondes.
const REFRESH_MS = 20_000;

export default function FriendsPage() {
  const { status } = useSocket();
  const [friends, setFriends] = useState(null);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [friendList, requestList] = await Promise.all([getFriends(), getRequests()]);
      setFriends(friendList);
      setRequests(requestList);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  // Charge maintenant, puis toutes les 20 secondes.
  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  // À chaque (re)connexion du socket, recharge : une mise à jour a pu être manquée.
  useEffect(() => {
    if (status === "open") load();
  }, [status, load]);

  // Un ami vient de se connecter ou déconnecter (docs/protocol.md, section 10).
  useSocketEvent("presence.update", () => {
    load();
  });

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className={ui.h1}>Amis</h1>
      {error && <p role="alert" className={ui.errorText}>{error}</p>}
      {status === "replaced" && (
        <p className={ui.muted}>
          Votre compte est ouvert dans un autre onglet : les mises à jour en direct sont suspendues
          ici. Rechargez cette page pour reprendre.
        </p>
      )}

      <div className="mt-6 flex flex-col gap-8">
        <UserSearch onChange={load} />
        <FriendRequests requests={requests} onChange={load} />
        {friends === null ? (
          <p className={ui.muted}>Chargement...</p>
        ) : (
          <FriendList friends={friends} onChange={load} />
        )}
      </div>
    </div>
  );
}
