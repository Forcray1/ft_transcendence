import { useSocket } from "../context/SocketContext";
import * as ui from "../lib/ui";

// A line under the nav bar when the game connection is not working.
// Nothing is shown while it works (or before the first connection).
export default function ConnectionBanner() {
  const { client, status } = useSocket();

  if (status === "reconnecting") {
    return <Banner>Connexion perdue. Reconnexion...</Banner>;
  }
  if (status === "replaced") {
    // The server keeps one connection per user: another tab took it.
    return (
      <Banner>
        Le jeu est ouvert dans un autre onglet.
        <button type="button" onClick={() => client.connect()} className={ui.buttonSmall}>
          Jouer ici
        </button>
      </Banner>
    );
  }
  if (status === "failed") {
    return (
      <Banner>
        Impossible de joindre le serveur de jeu.
        <button type="button" onClick={() => client.connect()} className={ui.buttonSmall}>
          Réessayer
        </button>
      </Banner>
    );
  }
  return null;
}

function Banner({ children }) {
  return (
    <div role="status" className="border-b-2 border-fuse/40 bg-fuse/10">
      <p className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm text-fuse sm:px-6">
        {children}
      </p>
    </div>
  );
}
