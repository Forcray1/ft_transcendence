import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { getFriends, getRequests } from "../api/friends";
import { useAuth } from "./AuthContext";
import { useSocket, useSocketEvent } from "./SocketContext";

// New friend requests have no real-time message yet: they are loaded again
// every 20 seconds (only while the tab is visible).
const REFRESH_MS = 20_000;
const NO_REQUESTS = { incoming: [], outgoing: [] };

const FriendsContext = createContext(null);

// Online friends first, then alphabetical.
function sortFriends(list) {
  return [...list].sort(
    (a, b) => Number(b.online) - Number(a.online) || a.display_name.localeCompare(b.display_name, "fr"),
  );
}

// The logged-in user's friends (with their online status) and friend requests,
// shared by the navbar badge, the lobby and the friends page.
export function FriendsProvider({ children }) {
  const { user } = useAuth();
  const { status } = useSocket();
  const userId = user?.id;
  const [friends, setFriends] = useState(null); // null: not loaded yet
  const [requests, setRequests] = useState(NO_REQUESTS);
  const [error, setError] = useState(null);

  // An answer that arrives after a logout (or a change of account) is ignored.
  const currentUser = useRef(userId);
  currentUser.current = userId;

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const [friendList, requestList] = await Promise.all([getFriends(), getRequests()]);
      if (currentUser.current !== userId) return;
      setFriends(sortFriends(friendList));
      setRequests(requestList);
      setError(null);
    } catch (e) {
      if (currentUser.current === userId) setError(e.message);
    }
  }, [userId]);

  useEffect(() => {
    setFriends(null);
    setRequests(NO_REQUESTS);
    setError(null);
    if (!userId) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) reload();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [userId, reload]);

  // Load at each (re)connection: a presence update may have been missed
  // while the socket was closed (docs/protocol.md, section 10).
  useEffect(() => {
    if (status === "open") reload();
  }, [status, reload]);

  // A friend came online or went offline.
  useSocketEvent("presence.update", (payload) => {
    setFriends((list) =>
      list
        ? sortFriends(
            list.map((friend) =>
              friend.id === payload.user_id
                ? { ...friend, online: payload.online, last_seen_at: payload.last_seen_at ?? friend.last_seen_at }
                : friend,
            ),
          )
        : list,
    );
  });

  return (
    <FriendsContext.Provider value={{ friends, requests, error, reload }}>{children}</FriendsContext.Provider>
  );
}

// { friends, requests: { incoming, outgoing }, error, reload }
export function useFriends() {
  return useContext(FriendsContext);
}
