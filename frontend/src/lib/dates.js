// Dates from the server. They are UTC; with SQLite (local development) they
// come without a time zone, which the browser would read as local time.
export function parseServerDate(text) {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`);
}

const relative = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

// Units from seconds up: each step is how many of this unit make the next one.
const STEPS = [
  [60, "second"],
  [60, "minute"],
  [24, "hour"],
  [7, "day"],
  [4.35, "week"],
  [12, "month"],
  [Infinity, "year"],
];

// "il y a 5 minutes", "hier", "le mois dernier"... or "à l'instant".
export function timeAgo(text, now = Date.now()) {
  let value = (parseServerDate(text).getTime() - now) / 1000;
  for (const [size, unit] of STEPS) {
    if (Math.abs(value) < size) return unit === "second" ? "à l'instant" : relative.format(Math.round(value), unit);
    value /= size;
  }
  return "";
}

// 95 -> "1 min 35 s", 42 -> "42 s".
export function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} s`;
  return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
}

// Time to answer in a game: 1840 -> "1,8 s".
export function formatSeconds(ms) {
  return `${(ms / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
}
