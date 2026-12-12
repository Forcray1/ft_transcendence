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

// The server's dates are UTC. With SQLite (local development) they come
// without a time zone, which the browser would read as local time.
function parseServerDate(text) {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`);
}

// "Vu il y a 5 minutes", "Vu hier"... from the time of the last disconnection.
export function lastSeenLabel(lastSeenAt, now = Date.now()) {
  if (!lastSeenAt) return "Hors ligne";
  let value = (parseServerDate(lastSeenAt).getTime() - now) / 1000;
  for (const [size, unit] of STEPS) {
    if (Math.abs(value) < size) {
      return unit === "second" ? "Vu à l'instant" : `Vu ${relative.format(Math.round(value), unit)}`;
    }
    value /= size;
  }
  return "Hors ligne";
}

// A friend's status in words. The exact date of the last visit is in the tooltip.
export default function OnlineStatus({ online, lastSeenAt }) {
  if (online) return <span className="font-medium text-success">En ligne</span>;
  return (
    <span title={lastSeenAt ? parseServerDate(lastSeenAt).toLocaleString("fr-FR") : undefined}>
      {lastSeenLabel(lastSeenAt)}
    </span>
  );
}
