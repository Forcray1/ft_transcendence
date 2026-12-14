import { request } from "./client";

// Gamification (module #10): a player's level and achievements, by display name,
// and the leaderboard.
const base = (displayName) => `/api/users/${encodeURIComponent(displayName)}`;

// { xp, level, level_xp, next_level_xp }
export const getProgress = (displayName) => request(`${base(displayName)}/progress`);

// The whole catalog, in order: [{ code, name, description, xp_reward, unlocked_at | null }]
export const getAchievements = (displayName) => request(`${base(displayName)}/achievements`);

// by: "xp" or "wins". { items: [{ rank, user, xp, level, wins, games_played }], total, me | null }
export const getLeaderboard = (by = "xp", offset = 0, limit = 20) =>
  request(`/api/leaderboard?by=${by}&offset=${offset}&limit=${limit}`);
