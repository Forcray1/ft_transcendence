import { request } from "./client";

// The users I blocked: [{ id, display_name, avatar_url }].
export const getBlocked = () => request("/api/blocks");

// Did I block this user? -> { blocked: true | false }
export const getBlock = (userId) => request(`/api/blocks/${userId}`);

// Both are harmless when repeated (204, no body).
export const blockUser = (userId) => request(`/api/blocks/${userId}`, { method: "PUT" });
export const unblockUser = (userId) => request(`/api/blocks/${userId}`, { method: "DELETE" });
