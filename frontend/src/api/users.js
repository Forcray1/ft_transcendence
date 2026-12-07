import { request } from "./client";

// Profiles are addressed by display name (case does not matter), not by id.
export const getUser = (displayName) =>
  request(`/api/users/${encodeURIComponent(displayName)}`);

// Link to someone's profile page.
export const profilePath = (displayName) => `/profile/${encodeURIComponent(displayName)}`;

export const updateProfile = (changes) =>
  request("/api/users/me", { method: "PATCH", body: JSON.stringify(changes), headers: { "Content-Type": "application/json" } });

export function uploadAvatar(file) {
  const form = new FormData();
  form.append("file", file);
  // No Content-Type header: the browser sets it with the multipart boundary.
  return request("/api/users/me/avatar", { method: "PUT", body: form });
}

export const removeAvatar = () => request("/api/users/me/avatar", { method: "DELETE" });
