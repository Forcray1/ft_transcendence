// Un point coloré ET du texte, pour que le statut ne dépende jamais de la couleur seule.
export default function OnlineStatus({ online, lastSeenAt }) {
  let label = "Hors ligne";
  if (online) label = "En ligne";
  else if (lastSeenAt)
    label = `Hors ligne, vu le ${new Date(lastSeenAt).toLocaleString("fr-FR")}`;

  return (
    <span className={online ? "status status-online" : "status"}>
      <span className="status-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
