import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { dmPath } from "../api/chat";
import { useChat } from "../context/ChatContext";
import Avatar from "./Avatar";
import { CloseIcon } from "./icons";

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

  // Flat colors and a hard shadow, like the cards and buttons of the site.
  return (
    <div className="animate-rise flex w-80 max-w-full items-start gap-3 rounded-2xl border-2 border-primary bg-panel p-3 shadow-[0_5px_0_var(--color-ink-deep)]">
      <Avatar
        src={sender?.avatar_url ?? null}
        name={sender?.display_name ?? "?"}
        size={40}
        className="size-10 shrink-0"
      />
      <Link
        to={to}
        onClick={() => onDismiss(toast.id)}
        className="group min-w-0 flex-1"
      >
        <p className="flex items-baseline gap-2">
          <span className="truncate font-medium text-fg group-hover:text-lilac">
            {sender?.display_name ?? "Utilisateur supprimé"}
          </span>
          <span className="shrink-0 text-xs text-muted">
            {message.channel === "global" ? "Chat général" : "Message privé"}
          </span>
        </p>
        <p className="line-clamp-2 text-sm text-muted [overflow-wrap:anywhere]">{preview}</p>
      </Link>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="-m-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-fg"
        aria-label="Fermer"
      >
        <CloseIcon size={16} />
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
      className="fixed bottom-4 left-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col gap-3"
      aria-live="polite"
      aria-label="Nouveaux messages"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
}
