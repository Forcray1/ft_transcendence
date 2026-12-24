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
  blocked_by_user: "Cet utilisateur n'accepte pas tes messages.",
  user_blocked: "Tu as bloqué cet utilisateur : débloque-le pour lui écrire.",
  not_connected: "Pas de connexion au serveur. Réessaie dans un instant.",
  timeout: "Le serveur ne répond pas. Réessaie.",
};
const SOCKET_ERROR_DEFAULT = "Une erreur est survenue. Réessaie.";

export const socketErrorMessage = (error) => SOCKET_ERRORS[error?.code] ?? SOCKET_ERROR_DEFAULT;

// Achievements (module #10), by their stable `code` (backend/app/services/gamification.py).
// A code not listed here shows the server's English name and description.
export const ACHIEVEMENTS = {
  first_game: { name: "Première partie", description: "Jouer une partie" },
  first_win: { name: "Première victoire", description: "Gagner une partie" },
  wordy: { name: "Bavard", description: "Trouver 10 mots dans une partie" },
  flawless: { name: "Intouchable", description: "Gagner sans perdre une vie" },
  crowd_winner: { name: "Roi de la foule", description: "Gagner une partie à 5 joueurs ou plus" },
  hard_winner: { name: "Nerfs d'acier", description: "Gagner une partie en difficulté Difficile" },
  words_100: { name: "Artisan des mots", description: "Trouver 100 mots" },
  wins_10: { name: "Champion", description: "Gagner 10 parties" },
  games_50: { name: "Habitué", description: "Jouer 50 parties" },
  words_1000: { name: "Dictionnaire vivant", description: "Trouver 1000 mots" },
  wins_50: { name: "Légende", description: "Gagner 50 parties" },
};

export const achievementLabel = (achievement) =>
  ACHIEVEMENTS[achievement.code] ?? { name: achievement.name, description: achievement.description };

// `reason` of game.word_rejected (docs/protocol.md, section 4).
export const REJECT_REASON = {
  invalid: "mot invalide",
  missing_syllable: "il manque la syllabe",
  not_a_word: "pas dans le dictionnaire",
  already_used: "déjà joué",
  // Only happens to a word that arrives after the explosion: the input sends
  // nothing outside of the player's turn.
  not_your_turn: "trop tard, la bombe a explosé",
  not_running: "pas de partie en cours",
};
