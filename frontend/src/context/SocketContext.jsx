import { createContext, useContext, useEffect, useRef, useState } from "react";
import { SocketClient } from "../lib/socket";
import { useAuth } from "./AuthContext";

// One WebSocket for the whole app, open while a user is logged in.
const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user, setUser } = useAuth();
  const [client] = useState(() => new SocketClient());
  const [status, setStatus] = useState(client.status);
  const userId = user?.id;

  useEffect(() => client.onStatus(setStatus), [client]);

  // Connect after login, disconnect after logout. No disconnect in a cleanup
  // function: React's development mode runs effects twice, and a socket closed
  // and reopened at once could be taken for a second tab.
  useEffect(() => {
    if (userId) client.connect();
    else client.disconnect();
  }, [client, userId]);

  // The server says the session is no longer valid: back to the login page.
  useEffect(() => {
    if (status === "unauthorized") setUser(null);
  }, [status, setUser]);

  return <SocketContext.Provider value={{ client, status }}>{children}</SocketContext.Provider>;
}

// { client, status }: client.send(type, payload), client.request(type, payload)...
export function useSocket() {
  return useContext(SocketContext);
}

// Calls handler(payload, message) for every message of this type while the
// component is on screen. The handler can change between renders.
export function useSocketEvent(type, handler) {
  const { client } = useSocket();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => client.on(type, (...args) => handlerRef.current(...args)), [client, type]);
}

// Runs fn each time the socket (re)connects, and once at once if it is already
// open: the place to send lobby.subscribe or room.join, which the server
// forgets when the connection is lost. fn may return a cleanup function, run
// when the connection is lost, the deps change or the component leaves.
export function useOnConnect(fn, deps) {
  const { status } = useSocket();
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (status !== "open") return undefined;
    const cleanup = fnRef.current();
    return typeof cleanup === "function" ? cleanup : undefined;
  }, [status, ...deps]);
}
