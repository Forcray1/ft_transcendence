import { request } from "./client";

// Statistics and match history of a player (module #9), by display name.
const base = (displayName) => `/api/users/${encodeURIComponent(displayName)}`;

export const getStats = (displayName) => request(`${base(displayName)}/stats`);

// { items, total }: the most recent games first.
export const getMatches = (displayName, offset = 0, limit = 10) =>
  request(`${base(displayName)}/matches?offset=${offset}&limit=${limit}`);
