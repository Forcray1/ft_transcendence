import BlockedList from "../components/BlockedList";
import FriendList from "../components/FriendList";
import FriendRequests from "../components/FriendRequests";
import UserSearch from "../components/UserSearch";
import { useFriends } from "../context/FriendsContext";
import * as ui from "../lib/ui";

// Search users, answer friend requests, see the friends and who is online.
// The data comes from FriendsContext (loaded once, online status kept live).
export default function FriendsPage() {
  const { friends, requests, error, reload } = useFriends();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <header>
        <h1 className={ui.h1}>Amis</h1>
        <p className="mt-2 text-muted">Ajoute des joueurs pour voir quand ils sont en ligne.</p>
      </header>

      {error && <p role="alert" className={ui.errorText}>{error}</p>}

      <UserSearch onChange={reload} />
      <FriendRequests requests={requests} onChange={reload} />
      {friends === null ? (
        <p className={`${ui.panel} text-center text-muted`} aria-live="polite">
          Chargement des amis...
        </p>
      ) : (
        <FriendList friends={friends} onChange={reload} />
      )}
      <BlockedList />
    </div>
  );
}
