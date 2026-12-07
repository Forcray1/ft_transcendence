export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Backend API base URL. Empty string (Docker build): same origin, behind nginx.
const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

// One place that knows how to talk to the backend.
export async function request(path, options = {}) {
  // If path starts with /, prepend the API base URL
  const url = path.startsWith("/") ? `${API_BASE}${path}` : path;
  const response = await fetch(url, { credentials: "include", ...options });
  if (response.status === 204) return null;

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = body?.error ?? {};
    throw new ApiError(
      response.status,
      err.code ?? "unknown_error",
      err.message ?? "Request failed",
      err.details,
    );
  }
  return body;
}

export const jsonBody = (method, data) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
