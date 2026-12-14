import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useSocketEvent } from "./SocketContext";

const ChatContext = createContext(null);

// Global chat notification state: unread count and toast queue.
// Resets when the user visits any /chat page.
export function ChatProvider({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(0);

  const onChatPage = pathname.startsWith("/chat");

  // Entering the chat section clears all pending notifications.
  useEffect(() => {
    if (onChatPage) {
      setUnread(0);
      setToasts([]);
    }
  }, [onChatPage]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Listen for every incoming chat.message; handlerRef in useSocketEvent keeps
  // the closure fresh, so `onChatPage` is always the current value.
  useSocketEvent("chat.message", (message) => {
    // Own messages are confirmed inline; room messages are contextual to the room.
    if (message.sender?.id === user?.id) return;
    if (message.channel.startsWith("room:")) return;
    // On any /chat page the message is already shown: no overlay needed.
    if (onChatPage) return;

    setUnread((n) => n + 1);
    const id = ++toastIdRef.current;
    // Keep at most 3 toasts at once: drop the oldest when a 4th arrives.
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
  });

  return (
    <ChatContext.Provider value={{ unread, toasts, dismissToast }}>
      {children}
    </ChatContext.Provider>
  );
}

// { unread, toasts, dismissToast }
export function useChat() {
  return useContext(ChatContext);
}
