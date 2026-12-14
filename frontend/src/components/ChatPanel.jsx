import { useEffect, useRef, useState } from "react";
import { getMessages, markConversationRead } from "../api/chat";
import { useAuth } from "../context/AuthContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { parseServerDate } from "../lib/dates";
import { socketErrorMessage } from "../lib/labels";
import * as ui from "../lib/ui";
import ChatMessage from "./ChatMessage";

const MAX_LENGTH = 500;

// Adds messages to a list without duplicates, oldest first. A message can arrive
// twice (in the history AND live), so every message is identified by its id.
function mergeMessages(current, incoming) {
  const byId = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => byId.set(message.id, message));
  return [...byId.values()].sort(
    (a, b) => parseServerDate(a.created_at) - parseServerDate(b.created_at) || a.id.localeCompare(b.id),
  );
}

// One conversation: the stored history, the live messages, and the send box.
//   channel      "global", "room:K3F9X2" or "dm:<other user's id>"
//   title        the heading
//   partnerId    for a private conversation: the other user's id (to mark it as read)
//   onActivity   called when the unread counts may have changed
//   heightClass  height of the message list (Tailwind classes)
// The room page uses it as it is: <ChatPanel channel={`room:${code}`} title="..." />
export default function ChatPanel({
  channel,
  title,
  partnerId,
  onActivity,
  heightClass = "h-[50vh] min-h-72",
}) {
  const { user } = useAuth();
  const { client, status } = useSocket();
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState("");

  const listRef = useRef(null);
  const stickToBottom = useRef(true); // follow the newest message, unless the user scrolled up
  const sending = useRef(false);

  function markRead() {
    if (!partnerId) return;
    markConversationRead(partnerId)
      .then(() => onActivity?.())
      .catch(() => {});
  }

  // Load the history each time the channel changes.
  useEffect(() => {
    let cancelled = false;
    setMessages([]);
    setHasMore(false);
    setLoading(true);
    setError(null);
    setDraft("");
    stickToBottom.current = true;

    getMessages(channel)
      .then((page) => {
        if (cancelled) return;
        setMessages((current) => mergeMessages(current, page.messages));
        setHasMore(page.has_more);
        markRead();
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, partnerId]);

  // Live messages of this channel. Your own message comes back too: it is the
  // proof that the server stored it.
  useSocketEvent("chat.message", (message) => {
    if (message.channel !== channel) return;
    setMessages((current) => mergeMessages(current, [message]));
    if (partnerId && message.sender?.id === partnerId) markRead();
  });

  // Scroll down when a message arrives, if the user was at the bottom.
  useEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages]);

  function onScroll() {
    const list = listRef.current;
    stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  }

  async function loadOlder() {
    const list = listRef.current;
    const heightBefore = list.scrollHeight;
    stickToBottom.current = false;
    try {
      const page = await getMessages(channel, messages[0].id);
      setMessages((current) => mergeMessages(current, page.messages));
      setHasMore(page.has_more);
      // Keep the same message in view after adding messages above it.
      requestAnimationFrame(() => {
        list.scrollTop = list.scrollHeight - heightBefore;
      });
    } catch (e) {
      setError(e.message);
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending.current) return;
    sending.current = true;
    setError(null);
    setDraft("");
    stickToBottom.current = true;
    try {
      // Resolves with the stored message (the server's answer), rejects with the
      // server's error. The message itself is added by the "chat.message" listener above.
      await client.request("chat.send", { channel, content: text });
    } catch (e) {
      setError(socketErrorMessage(e));
      setDraft((current) => current || text); // give the text back
    } finally {
      sending.current = false;
    }
  }

  const connected = status === "open";

  return (
    <section className={`${ui.panel} flex flex-col gap-4 p-4! sm:p-5!`}>
      <h2 className={ui.h2}>{title}</h2>

      <ul
        ref={listRef}
        onScroll={onScroll}
        aria-live="polite"
        aria-label={`Messages : ${title}`}
        className={`${heightClass} flex flex-col gap-3 overflow-y-auto rounded-2xl border-2 border-line bg-ink-deep p-3`}
      >
        {hasMore && (
          <li className="text-center">
            <button type="button" onClick={loadOlder} className={ui.link}>
              Charger les messages plus anciens
            </button>
          </li>
        )}
        {loading && <li className="text-center text-muted">Chargement...</li>}
        {!loading && !error && messages.length === 0 && (
          <li className="m-auto text-center text-muted">Aucun message pour l'instant. Dis bonjour !</li>
        )}
        {messages.map((message) => (
          <ChatMessage key={message.id} message={message} mine={message.sender?.id === user.id} />
        ))}
      </ul>

      {error && (
        <p role="alert" className={ui.errorText}>
          {error}
        </p>
      )}
      {!connected && <p className="text-sm text-muted">Connexion au serveur...</p>}

      <form onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor={`chat-input-${channel}`} className="sr-only">
          Message
        </label>
        <input
          id={`chat-input-${channel}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_LENGTH}
          placeholder="Écris un message"
          autoComplete="off"
          disabled={!connected}
          className={ui.input}
        />
        <button type="submit" disabled={!connected || !draft.trim()} className={ui.buttonSmallPrimary}>
          Envoyer
        </button>
      </form>
    </section>
  );
}
