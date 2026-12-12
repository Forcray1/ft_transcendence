import { parseServerDate, timeAgo } from "../lib/dates";

// "Vu il y a 5 minutes", "Vu hier"... from the time of the last disconnection.
export function lastSeenLabel(lastSeenAt, now = Date.now()) {
  if (!lastSeenAt) return "Hors ligne";
  return `Vu ${timeAgo(lastSeenAt, now)}`;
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
