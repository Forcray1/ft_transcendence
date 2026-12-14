import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getConversations } from "../api/chat";
import { getUser } from "../api/users";
import ChatPanel from "../components/ChatPanel";
import ConversationHeader from "../components/ConversationHeader";
import ConversationList from "../components/ConversationList";
import { useAuth } from "../context/AuthContext";
import { useSocketEvent } from "../context/SocketContext";
import { useBlocked } from "../hooks/useBlocked";
import * as ui from "../lib/ui";

// Two routes use this page: /chat (the global chat) and /chat/dm/:name (a private conversation).
export default function ChatPage() {
  const { name } = useParams(); // undefined on /chat
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [partner, setPartner] = useState(null);
  const [partnerError, setPartnerError] = useState(null);
  // Did I block the other person? (Nothing is loaded on the global chat.)
  const block = useBlocked(partner?.id);

  const loadConversations = useCallback(() => {
    getConversations()
      .then(setConversations)
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // A private message arrived, or I sent one: refresh the list and its unread counts.
  useSocketEvent("chat.message", (message) => {
    if (message.channel.startsWith("dm:")) loadConversations();
  });

  // Who is the other person of this conversation? (The URL only holds their name.)
  useEffect(() => {
    setPartner(null);
    setPartnerError(null);
    if (!name) return undefined;

    let cancelled = false;
    getUser(name)
      .then((found) => {
        if (!cancelled) setPartner(found);
      })
      .catch((e) => {
        if (!cancelled) setPartnerError(e.status === 404 ? "Utilisateur introuvable." : e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [name]);

  let panel;
  if (!name) {
    panel = <ChatPanel channel="global" title="Chat général" onActivity={loadConversations} />;
  } else if (partnerError) {
    panel = (
      <p role="alert" className={ui.errorText}>
        {partnerError}
      </p>
    );
  } else if (!partner) {
    panel = <p className={ui.muted}>Chargement...</p>;
  } else if (partner.id === user.id) {
    panel = (
      <p role="alert" className={ui.errorText}>
        Tu ne peux pas t'écrire à toi-même.
      </p>
    );
  } else {
    panel = (
      <div className="flex flex-col gap-4">
        <ConversationHeader partner={partner} block={block} />
        <ChatPanel
          key={partner.id}
          channel={`dm:${partner.id}`}
          title={`Discussion avec ${partner.display_name}`}
          partnerId={partner.id}
          onActivity={loadConversations}
          disabledReason={
            block.blocked ? "Tu as bloqué cet utilisateur : débloque-le pour lui écrire." : null
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className={ui.h1}>Chat</h1>
      <div className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
        <ConversationList conversations={conversations} />
        <div className="min-w-0">{panel}</div>
      </div>
    </div>
  );
}
