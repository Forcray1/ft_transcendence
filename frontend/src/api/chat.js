import { request } from "./client";

// A page of messages, oldest first: { messages, has_more }.
// `channel` is "global", "room:K3F9X2" or "dm:<the other user's id>".
// `beforeId`: the id of the oldest message already shown, to get the page before it.
export function getMessages(channel, beforeId) {
  const params = new URLSearchParams({ channel });
  if (beforeId) params.set("before", beforeId);
  return request(`/api/chat/messages?${params}`);
}

export const getConversations = () => request("/api/chat/conversations");

export const markConversationRead = (userId) =>
  request(`/api/chat/dm/${userId}/read`, { method: "POST" });

// The page of a private conversation: profiles are addressed by display name too.
export const dmPath = (displayName) => `/chat/dm/${encodeURIComponent(displayName)}`;
