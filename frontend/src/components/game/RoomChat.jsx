import { useEffect, useState } from "react";
import { useSocketEvent } from "../../context/SocketContext";
import ChatPanel from "../ChatPanel";

// The card of the side column that holds the room's chat (module #12), for
// players and spectators. During a game it has a second tab, the last moves:
// both do not fit under the scores.
//   moves   the content of that tab, or null between two games
// The chat is only hidden, never removed: it keeps its messages and the text
// being written, from the waiting room to the game and back.
export default function RoomChat({ roomId, meId, moves }) {
  const channel = `room:${roomId}`;
  const [tab, setTab] = useState("chat");
  const [unread, setUnread] = useState(0); // messages received behind the other tab
  const playing = moves !== null;
  const chatHidden = playing && tab === "moves";

  useSocketEvent("chat.message", (message) => {
    if (chatHidden && message.channel === channel && message.sender?.id !== meId) setUnread((n) => n + 1);
  });
  useEffect(() => {
    if (!chatHidden) setUnread(0);
  }, [chatHidden]);

  return (
    <section
      className={`flex min-h-0 flex-col gap-3 rounded-3xl border-2 border-line bg-panel p-4 ${playing ? "lg:flex-1" : ""}`}
    >
      {playing ? (
        <div className="flex shrink-0 rounded-xl border-2 border-line bg-ink-deep p-1" role="group" aria-label="Afficher">
          <Tab active={!chatHidden} onClick={() => setTab("chat")}>
            Chat
            {unread > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-heart px-1.5 text-xs font-bold text-ink-deep tabular-nums">
                {unread > 9 ? "9+" : unread}
                <span className="sr-only"> non lu{unread > 1 ? "s" : ""}</span>
              </span>
            )}
          </Tab>
          <Tab active={chatHidden} onClick={() => setTab("moves")}>
            Coups
          </Tab>
        </div>
      ) : (
        <h2 className="px-1 font-display text-sm tracking-widest text-muted">Chat de la room</h2>
      )}

      <div hidden={chatHidden} className="flex min-h-0 flex-1 flex-col">
        <ChatPanel
          channel={channel}
          title="Chat de la room"
          compact
          // During a game on a wide screen, the list takes what the scores leave.
          heightClass={playing ? "h-64 lg:h-auto lg:min-h-0 lg:flex-1" : "h-56"}
        />
      </div>
      {chatHidden && moves}
    </section>
  );
}

function Tab({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
        active ? "bg-primary text-white" : "text-muted hover:text-fg"
      }`}
    >
      {children}
    </button>
  );
}
