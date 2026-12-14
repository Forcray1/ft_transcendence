import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { dmPath } from "../api/chat";
import { useChat } from "../context/ChatContext";
import Avatar from "./Avatar";

const AUTO_DISMISS_MS = 5000;

function ToastItem({ toast, onDismiss }) {
  const { message } = toast;
  const { sender } = message;

  // Auto-dismiss after 5 seconds.
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  // Link to the right page: global → /chat, DM → /chat/dm/<name>.
  const to =
    message.channel === "global"
      ? "/chat"
      : sender
      ? dmPath(sender.display_name)
      : "/chat";

  const preview =
    message.content.length > 60 ? `${message.content.slice(0, 60)}…` : message.content;

  return (
    <div className="animate-rise flex max-w-xs items-start gap-3 rounded-2xl border-2 border-line bg-panel p-3 shadow-[0_4px_16px_#0a0613]">
      <Avatar
        src={sender?.avatar_url ?? null}
        name={sender?.display_name ?? "?"}
        size={36}
        className="size-9 shrink-0"
      />
      <Link
        to={to}
        onClick={() => onDismiss(toast.id)}
        className="min-w-0 flex-1 hover:opacity-80 transition-opacity"
      >
        <p className="truncate text-sm font-medium text-fg">
          {sender?.display_name ?? "Utilisateur supprimé"}
        </p>
        <p className="line-clamp-2 text-xs text-muted">{preview}</p>
      </Link>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 text-muted transition hover:text-fg"
        aria-label="Fermer"
      >
        <span aria-hidden="true" className="text-xs">✕</span>
      </button>
    </div>
  );
}

// Fixed bottom-left toasts: one per new chat message (global or DM), up to 3 at once.
// Automatically hidden on /chat pages (the message is already shown inline).
export default function ChatToast() {
  const { toasts, dismissToast } = useChat();
  const { pathname } = useLocation();

  if (pathname.startsWith("/chat") || toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex flex-col gap-2"
      aria-live="polite"
      aria-label="Nouveaux messages"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
}
