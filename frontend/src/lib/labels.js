// French labels for values that come from the server in English.

// Room setting `difficulty` (docs/protocol.md, Settings).
export const DIFFICULTY_LABEL = { easy: "Facile", medium: "Moyen", hard: "Difficile" };

// `error` messages of the WebSocket, by code (docs/protocol.md, section 2 and
// backend/app/game/rooms.py). A code not listed here gets SOCKET_ERROR_DEFAULT.
const SOCKET_ERRORS = {
  room_not_found: "Aucune room avec ce code.",
  room_full: "Cette room est pleine.",
  not_host: "Seul l'hôte peut faire ça.",
  game_running: "Impossible pendant une partie.",
  not_enough_players: "Il faut au moins 2 joueurs pour lancer la partie.",
  invalid_settings: "Ces réglages ne sont pas valides.",
  not_in_room: "Tu n'es dans aucune room.",
  rate_limited: "Doucement ! Trop de messages d'un coup.",
  invalid_channel: "Cette conversation n'existe pas.",
  invalid_content: "Un message fait de 1 à 500 caractères.",
  cannot_message_self: "Tu ne peux pas t'écrire à toi-même.",
  user_not_found: "Utilisateur introuvable.",
  not_connected: "Pas de connexion au serveur. Réessaie dans un instant.",
  timeout: "Le serveur ne répond pas. Réessaie.",
};
const SOCKET_ERROR_DEFAULT = "Une erreur est survenue. Réessaie.";

export const socketErrorMessage = (error) => SOCKET_ERRORS[error?.code] ?? SOCKET_ERROR_DEFAULT;

// `reason` of game.word_rejected (docs/protocol.md, section 4).
export const REJECT_REASON = {
  invalid: "mot invalide",
  missing_syllable: "il manque la syllabe",
  not_a_word: "pas dans le dictionnaire",
  already_used: "déjà joué",
  not_your_turn: "ce n'est pas ton tour",
  not_running: "pas de partie en cours",
};
