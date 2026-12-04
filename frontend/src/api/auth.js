import { jsonBody, request } from "./client";

export const getSession = () => request("/api/auth/session");
export const login = (email, password) =>
  request("/api/auth/login", jsonBody("POST", { email, password }));
export const register = (email, display_name, password) =>
  request("/api/auth/register", jsonBody("POST", { email, display_name, password }));
export const logout = () => request("/api/auth/logout", { method: "POST" });
