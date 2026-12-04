import { request } from "./client";

export const getUser = (id) => request(`/api/users/${id}`);

export const updateProfile = (changes) =>
  request("/api/users/me", { method: "PATCH", body: JSON.stringify(changes), headers: { "Content-Type": "application/json" } });

export function uploadAvatar(file) {
  const form = new FormData();
  form.append("file", file);
  // For FormData, we must NOT set Content-Type header; the browser will set it
  // with the correct boundary. We pass credentials but skip our custom headers.
  return fetch("http://localhost:8000/api/users/me/avatar", {
    method: "PUT",
    body: form,
    credentials: "include",
  }).then(async (response) => {
    if (response.status === 204) return null;
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const err = body?.error ?? {};
      throw new Error(err.message ?? "Upload failed");
    }
    return body;
  });
}

export const removeAvatar = () => request("/api/users/me/avatar", { method: "DELETE" });
