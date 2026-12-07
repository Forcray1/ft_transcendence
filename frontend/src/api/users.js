import { request } from "./client";

export const getUser = (id) => request(`/api/users/${id}`);

export const updateProfile = (changes) =>
  request("/api/users/me", { method: "PATCH", body: JSON.stringify(changes), headers: { "Content-Type": "application/json" } });

export function uploadAvatar(file) {
  const form = new FormData();
  form.append("file", file);
  // No Content-Type header: the browser sets it with the multipart boundary.
  return request("/api/users/me/avatar", { method: "PUT", body: form });
}

export const removeAvatar = () => request("/api/users/me/avatar", { method: "DELETE" });
