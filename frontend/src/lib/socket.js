// WebSocket client: one connection per tab to the server's /ws
// (docs/protocol.md). It sends and receives `{ type, payload, id }` messages,
// reconnects on its own, and follows the close codes of the protocol.
// React code uses it through src/context/SocketContext.jsx.

// Wait before each new attempt after a lost connection (protocol section 7).
const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 10000];
const REQUEST_TIMEOUT = 10000;

// Close codes sent by the server (backend/app/ws/protocol.py).
const CLOSE_NORMAL = 1000;
const CLOSE_TOO_BIG = 1009;
const CLOSE_NOT_AUTHENTICATED = 4401;
const CLOSE_FORBIDDEN_ORIGIN = 4403;
const CLOSE_REPLACED = 4409;

// Same server as the REST API: VITE_API_URL in development (the API on
// :8000), the page's own origin behind nginx (VITE_API_URL is "").
export function socketUrl() {
  const api = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
  const base = api ? new URL(api) : window.location;
  const protocol = base.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${base.host}/ws`;
}

// Connection status, as seen by the pages:
//   idle          not connected and not trying (logged out)
//   connecting    first attempt
//   open          connected
//   reconnecting  the connection was lost, a new attempt is planned
//   replaced      the game was opened in another tab (4409): no automatic retry
//   unauthorized  the session is no longer valid (4401)
//   failed        refused for good (4403) or client bug (1009): no retry
export class SocketClient {
  #ws = null;
  #status = "idle";
  #wanted = false; // should we be connected?
  #attempt = 0;
  #retryTimer = null;
  #nextId = 1;
  #pending = new Map(); // request id -> { resolve, reject, timer }
  #handlers = new Map(); // message type -> Set of functions
  #statusListeners = new Set();

  get status() {
    return this.#status;
  }

  // Calls fn(status) on every change. Returns a function that stops it.
  onStatus(fn) {
    this.#statusListeners.add(fn);
    return () => this.#statusListeners.delete(fn);
  }

  // Calls fn(payload, message) for every message of this type
  // ("room.state", "game.turn", "error"...). Returns a function that stops it.
  on(type, fn) {
    if (!this.#handlers.has(type)) this.#handlers.set(type, new Set());
    this.#handlers.get(type).add(fn);
    return () => this.#handlers.get(type)?.delete(fn);
  }

  // Safe to call several times: a connection that exists or is being opened is kept.
  connect() {
    this.#wanted = true;
    clearTimeout(this.#retryTimer);
    if (this.#ws) return;
    this.#open();
  }

  disconnect() {
    this.#wanted = false;
    clearTimeout(this.#retryTimer);
    const ws = this.#ws;
    this.#ws = null;
    if (ws) {
      // Closing a socket that is still connecting prints a browser warning:
      // let it open first, then close it.
      if (ws.readyState === WebSocket.CONNECTING) ws.onopen = () => ws.close(CLOSE_NORMAL);
      else ws.close(CLOSE_NORMAL);
    }
    this.#failPending("not_connected");
    this.#attempt = 0;
    this.#setStatus("idle");
  }

  // Sends a message. Returns its id, or null when not connected (the message is dropped).
  send(type, payload = {}) {
    if (this.#ws?.readyState !== WebSocket.OPEN) return null;
    const id = `c-${this.#nextId++}`;
    this.#ws.send(JSON.stringify({ type, payload, id }));
    return id;
  }

  // Sends a message that the server answers privately (for example
  // room.create -> room.state). Resolves with the answer's payload, or rejects
  // with { code, message } if the server answers with an error.
  request(type, payload = {}) {
    return new Promise((resolve, reject) => {
      const id = this.send(type, payload);
      if (id === null) {
        reject({ code: "not_connected" });
        return;
      }
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject({ code: "timeout" });
      }, REQUEST_TIMEOUT);
      this.#pending.set(id, { resolve, reject, timer });
    });
  }

  #open() {
    this.#setStatus(this.#attempt === 0 ? "connecting" : "reconnecting");
    const ws = new WebSocket(socketUrl());
    this.#ws = ws;

    ws.onopen = () => {
      this.#attempt = 0;
      this.#setStatus("open");
    };
    ws.onmessage = (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return; // the server always sends JSON: ignore anything else
      }
      this.#dispatch(message);
    };
    ws.onclose = (event) => {
      if (this.#ws !== ws) return; // an old socket we already replaced or closed
      this.#ws = null;
      this.#failPending("not_connected");
      this.#closed(event.code);
    };
  }

  #closed(code) {
    if (code === CLOSE_NOT_AUTHENTICATED) return this.#stop("unauthorized");
    if (code === CLOSE_REPLACED) return this.#stop("replaced");
    if (code === CLOSE_FORBIDDEN_ORIGIN || code === CLOSE_TOO_BIG) return this.#stop("failed");
    if (!this.#wanted) return this.#setStatus("idle");
    // Anything else (network, server restart 1001, too slow 1013): try again later.
    const delay = RECONNECT_DELAYS[Math.min(this.#attempt, RECONNECT_DELAYS.length - 1)];
    this.#attempt += 1;
    this.#setStatus("reconnecting");
    this.#retryTimer = setTimeout(() => this.#open(), delay);
  }

  #stop(status) {
    this.#wanted = false;
    this.#attempt = 0;
    this.#setStatus(status);
  }

  #dispatch(message) {
    const { type, payload, id } = message;
    const pending = id ? this.#pending.get(id) : null;
    if (pending) {
      this.#pending.delete(id);
      clearTimeout(pending.timer);
      if (type === "error") {
        pending.reject(payload);
        return; // the caller handles this error, the "error" listeners do not see it
      }
      pending.resolve(payload);
    }
    for (const fn of this.#handlers.get(type) ?? []) fn(payload, message);
  }

  #failPending(code) {
    for (const { reject, timer } of this.#pending.values()) {
      clearTimeout(timer);
      reject({ code });
    }
    this.#pending.clear();
  }

  #setStatus(status) {
    if (status === this.#status) return;
    this.#status = status;
    for (const fn of this.#statusListeners) fn(status);
  }
}
