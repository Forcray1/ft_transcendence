import { jsonBody, request } from "./client";

export const getFriends = () => request("/api/friends");
export const getRequests = () => request("/api/friends/requests");
export const searchUsers = (text) => request(`/api/friends/search?q=${encodeURIComponent(text)}`);
export const getRelationship = (userId) => request(`/api/friends/relationship/${userId}`);

export const sendRequest = (userId) =>
  request("/api/friends/requests", jsonBody("POST", { user_id: userId }));
export const acceptRequest = (userId) =>
  request(`/api/friends/requests/${userId}/accept`, { method: "POST" });
// Décline une demande reçue, ou annule une demande envoyée.
export const cancelRequest = (userId) =>
  request(`/api/friends/requests/${userId}`, { method: "DELETE" });
export const removeFriend = (userId) => request(`/api/friends/${userId}`, { method: "DELETE" });
