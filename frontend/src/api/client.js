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

// The API answers in English; the UI shows these French messages instead,
// chosen by the error `code` (see backend/app/core/errors.py and AppError calls).
// A code that is not listed here gets DEFAULT_MESSAGE.
const MESSAGES = {
  network_error: "Impossible de joindre le serveur. Vérifie ta connexion.",
  user_already_exists: "Cet email ou ce pseudo est déjà utilisé.",
  invalid_credentials: "Email ou mot de passe incorrect.",
  not_authenticated: "Tu dois être connecté.",
  forbidden: "Tu n'as pas le droit de faire ça.",
  user_not_found: "Utilisateur introuvable.",
  not_found: "Introuvable.",
  display_name_taken: "Ce pseudo est déjà pris.",
  file_too_large: "L'image est trop lourde (2 Mo maximum).",
  payload_too_large: "Le fichier est trop lourd.",
  empty_file: "Le fichier envoyé est vide.",
  invalid_image: "Ce fichier n'est pas une image valide (JPEG, PNG, WebP ou GIF).",
  validation_error: "Certaines informations ne sont pas valides.",
  too_many_requests: "Trop de tentatives. Réessaie dans un moment.",
  database_unavailable: "Le serveur a un problème. Réessaie plus tard.",
  internal_error: "Le serveur a un problème. Réessaie plus tard.",
  cannot_friend_self: "Tu ne peux pas t'ajouter toi-même.",
  request_already_sent: "Tu as déjà envoyé une demande à cet utilisateur.",
  already_friends: "Tu es déjà ami avec cet utilisateur.",
  request_not_found: "Demande d'ami introuvable.",
  cannot_accept_own_request: "Tu ne peux pas accepter ta propre demande.",
  not_pending: "Cette demande n'est plus en attente.",
  not_friends: "Vous n'êtes pas amis.",
  invalid_channel: "Cette conversation n'existe pas.",
  not_in_room: "Tu n'es pas dans cette room.",
  message_not_found: "Message introuvable.",
  cannot_block_self: "Tu ne peux pas te bloquer toi-même.",
};
const DEFAULT_MESSAGE = "Une erreur est survenue. Réessaie.";

// One place that knows how to talk to the backend.
export async function request(path, options = {}) {
  // If path starts with /, prepend the API base URL
  const url = path.startsWith("/") ? `${API_BASE}${path}` : path;
  let response;
  try {
    response = await fetch(url, { credentials: "include", ...options });
  } catch {
    // Server down or no network: fetch itself fails, there is no response.
    throw new ApiError(0, "network_error", MESSAGES.network_error);
  }
  if (response.status === 204) return null;

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = body?.error ?? {};
    const code = err.code ?? "unknown_error";
    throw new ApiError(response.status, code, MESSAGES[code] ?? DEFAULT_MESSAGE, err.details);
  }
  return body;
}

export const jsonBody = (method, data) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
