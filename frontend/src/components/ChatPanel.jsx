import { useEffect, useRef, useState } from "react";
import { getMessages, markConversationRead } from "../api/chat";
import { useAuth } from "../context/AuthContext";
import { useSocket, useSocketEvent } from "../context/SocketContext";
import { parseServerDate } from "../lib/dates";
import { socketErrorMessage } from "../lib/labels";
import * as ui from "../lib/ui";
import ChatMessage from "./ChatMessage";
import { ArrowRightIcon } from "./icons";

const MAX_LENGTH = 500;
const TYPING_SEND_MS = 2000; // at most one "I am typing" signal every 2 s
const TYPING_SHOW_MS = 4000; // "alice écrit..." disappears 4 s after the last signal

// "alice écrit...", "alice et bob écrivent...", "Plusieurs personnes écrivent...".
function typingLabel(names) {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} écrit...`;
  if (names.length === 2) return `${names[0]} et ${names[1]} écrivent...`;
  return "Plusieurs personnes écrivent...";
}

// Adds messages to a list without duplicates, oldest first. A message can arrive
// twice (in the history AND live), so every message is identified by its id.
function mergeMessages(current, incoming) {
  const byId = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => byId.set(message.id, message));
  return [...byId.values()].sort(
    (a, b) => parseServerDate(a.created_at) - parseServerDate(b.created_at) || a.id.localeCompare(b.id),
  );
}

function dayKey(date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(text) {
  return parseServerDate(text).toLocaleDateString("fr-FR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// One conversation: the stored history, the live messages, and the send box.
//   channel      "global", "room:K3F9X2" or "dm:<other user's id>"
//   title        the heading (and the name of the message list for screen readers)
//   header       optional: shown in place of the title (the private conversation's header)
//   partnerId    for a private conversation: the other user's id (to mark it as read)
//   onActivity   called when the unread counts may have changed
//   heightClass  height of the message list (Tailwind classes)
//   compact      for a narrow column, inside a card that has its own frame and
//                heading: one line per message, smaller send box (game/RoomChat)
export default function ChatPanel({
  channel,
  title,
  header = null,
  partnerId,
  onActivity,
  heightClass = "h-[50vh] min-h-72",
  compact = false,
  disabledReason = null, // when set, it replaces the send box (for example a blocked user)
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

  // Who is typing in this channel: user id -> display name, each one forgotten
  // 4 s after their last signal.
  const [typing, setTyping] = useState({});
  const typingTimers = useRef(new Map());

  // Read receipt flag: True when partner has read the last message (we sent it).
  // This is set by the WebSocket "chat.read" event but also checked on page load
  // by examining the message.read_by_other flag from the server.
  const lastReadFlag = useRef(false);
  const lastTypingSent = useRef(0);

  // Compute whether "Lu ✓" should be shown:
  // 1. We must have received a "chat.read" event (lastReadFlag = true) OR
  //    the last message has read_by_other=true from the server
  // 2. The last message in the conversation must be from us
  // 3. NOT in compact mode
  const shouldShowReadReceipt = () => {
    if (compact || !partnerId || messages.length === 0) return false;
    const lastMessage = messages[messages.length - 1];
    // Check both: WebSocket flag OR server-persisted flag
    const isRead = lastReadFlag.current || lastMessage.read_by_other;
    return isRead && lastMessage.sender?.id === user.id;
  };

  function stopTyping(userId) {
    clearTimeout(typingTimers.current.get(userId));
    typingTimers.current.delete(userId);
    setTyping((current) => {
      const next = { ...current };
      delete next[userId];
      return next;
    });
  }

  function clearTypingTimers() {
    typingTimers.current.forEach((timer) => clearTimeout(timer));
    typingTimers.current.clear();
    setTyping({});
  }

  // Tell the others I am typing: not in the global chat, and not too often.
  function onDraftChange(event) {
    const value = event.target.value;
    setDraft(value);
    const now = Date.now();
    if (
      value.trim() &&
      channel !== "global" &&
      status === "open" &&
      now - lastTypingSent.current > TYPING_SEND_MS
    ) {
      lastTypingSent.current = now;
      client.send("chat.typing", { channel });
    }
  }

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
    // Reset the read flag when switching channels (new conversation)
    lastReadFlag.current = false;
    clearTypingTimers();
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
      clearTypingTimers();
    };
    // eslint-disable-next-line
  }, [channel, partnerId]);

  // Live messages of this channel. Your own message comes back too: it is the
  // proof that the server stored it.
  useSocketEvent("chat.message", (message) => {
    if (message.channel !== channel) return;
    setMessages((current) => mergeMessages(current, [message]));
    // If partner sends a message, reset the read flag (new message is unread)
    if (partnerId && message.sender?.id === partnerId) {
      lastReadFlag.current = false;
      markRead();
    }
    if (message.sender) stopTyping(message.sender.id); // they sent it: they stopped typing
  });

  // Read receipt (module #13): the other person has read our messages.
  // Set the flag so "Lu ✓" can be shown based on the last message being ours.
  useSocketEvent("chat.read", ({ channel: readChannel }) => {
    console.log("[chat.read] received", { readChannel, myChannel: channel, match: readChannel === channel });
    if (readChannel !== channel) return;
    lastReadFlag.current = true;
    // Force a re-render to show "Lu ✓" (empty state update)
    setMessages((current) => current);
  });

  // Somebody is typing here (private conversation or room).
  useSocketEvent("chat.typing", ({ channel: typingChannel, user: typist }) => {
    if (typingChannel !== channel) return;
    clearTimeout(typingTimers.current.get(typist.id));
    typingTimers.current.set(typist.id, setTimeout(() => stopTyping(typist.id), TYPING_SHOW_MS));
    setTyping((current) => ({ ...current, [typist.id]: typist.display_name }));
  });

  // Scroll down when a message arrives, if the user was at the bottom.
  useEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages]);

  // Same when the list changes size, or is shown again after being hidden (the
  // room's tabs): a hidden list cannot scroll.
  useEffect(() => {
    const list = listRef.current;
    const observer = new ResizeObserver(() => {
      if (stickToBottom.current) list.scrollTop = list.scrollHeight;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  function onScroll() {
    const list = listRef.current;
    if (list.clientHeight === 0) return; // hidden: the user did not scroll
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
  const typingText = typingLabel(Object.values(typing));
  const messageItems = [];
  let previousDay = "";
  messages.forEach((message) => {
    const key = dayKey(parseServerDate(message.created_at));
    // No dates in a room: its chat only lives as long as the room.
    if (key !== previousDay && !compact) {
      messageItems.push(
        <li key={`day-${key}-${message.id}`} className="my-1 text-center">
          <span className="inline-flex rounded-full border border-line bg-panel px-3 py-1 text-xs text-muted">
            {dayLabel(message.created_at)}
          </span>
        </li>,
      );
      previousDay = key;
    }
    messageItems.push(
      <ChatMessage key={message.id} message={message} mine={message.sender?.id === user.id} compact={compact} />,
    );
  });

  return (
    <section
      className={compact ? "flex min-h-0 flex-1 flex-col gap-3" : `${ui.panel} flex flex-col gap-4 p-4! sm:p-5!`}
    >
      {!compact && (header ?? <h2 className={ui.h2}>{title}</h2>)}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <ul
          ref={listRef}
          onScroll={onScroll}
          aria-live="polite"
          aria-label={`Messages : ${title}`}
          className={`${heightClass} flex flex-col overflow-y-auto border-2 border-line bg-ink-deep p-3 ${
            compact ? "gap-1.5 rounded-xl text-sm" : "gap-3 rounded-2xl"
          }`}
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
            <li className="m-auto text-center text-muted">
              {disabledReason ? "Aucun message." : "Aucun message pour l'instant. Dis bonjour !"}
            </li>
          )}
          {messageItems}
        </ul>

        {/* Over the bottom of the list, so nothing moves when it appears. */}
        <p aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
          {typingText && (
            <span className="rounded-full border border-line bg-raised px-3 py-1 text-xs text-muted">
              {typingText}
            </span>
          )}
        </p>
      </div>

      {/* Read receipt: shown below the message list when the partner has read the last message (which is ours). */}
      {shouldShowReadReceipt() && (
        <p className="text-right text-xs text-muted pr-1 -mt-2">Lu ✓</p>
      )}

      {error && (
        <p role="alert" className={ui.errorText}>
          {error}
        </p>
      )}
      {!connected && <p className="text-sm text-muted">Connexion au serveur...</p>}

      {disabledReason ? (
        <p className="rounded-xl border-2 border-dashed border-line p-3 text-center text-muted">
          {disabledReason}
        </p>
      ) : (
        <form onSubmit={onSubmit} className={`flex ${compact ? "gap-2" : "gap-3"}`}>
          <label htmlFor={`chat-input-${channel}`} className="sr-only">
            Message
          </label>
          <input
            id={`chat-input-${channel}`}
            value={draft}
            onChange={onDraftChange}
            maxLength={MAX_LENGTH}
            placeholder="Écris un message"
            autoComplete="off"
            disabled={!connected}
            // Never under 16 px on a phone: iOS would zoom on the page.
            className={`${ui.input} ${compact ? "min-w-0 px-3! py-2! lg:text-sm" : ""}`}
          />
          {/* Same height as the input, like the "Rejoindre" form of the lobby. On
              phones and in a narrow column, only an arrow: the word would leave no
              room to type. */}
          <button
            type="submit"
            disabled={!connected || !draft.trim()}
            className={compact ? `${ui.buttonSmallPrimary} shrink-0 px-3!` : `${ui.button} shrink-0 max-sm:px-4`}
          >
            <span className={compact ? "sr-only" : "max-sm:sr-only"}>Envoyer</span>
            <ArrowRightIcon size={compact ? 18 : 20} className={compact ? "" : "sm:hidden"} />
          </button>
        </form>
      )}
    </section>
  );
}
