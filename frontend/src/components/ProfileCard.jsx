import * as ui from "../lib/ui";
import Avatar from "./Avatar";

// Displays one profile. `children` is a free slot: stats (module #9),
// the friend button (module #12), etc. will be placed there by the others.
export default function ProfileCard({ profile, children }) {
  const memberSince = new Date(profile.created_at).toLocaleDateString("fr-FR");

  return (
    <section className={`${ui.panel} mx-auto flex w-full max-w-2xl flex-col items-center gap-4 text-center`}>
      <Avatar
        src={profile.avatar_url}
        name={profile.display_name}
        size={128}
        className="ring-4 ring-primary ring-offset-4 ring-offset-panel"
      />
      <h1 className={ui.h1}>{profile.display_name}</h1>
      {/* whitespace-pre-wrap keeps the line breaks of the bio */}
      {profile.bio ? (
        <p className="whitespace-pre-wrap">{profile.bio}</p>
      ) : (
        <p className={ui.muted}>Pas encore de bio.</p>
      )}
      <p className={ui.muted}>Membre depuis le {memberSince}</p>
      {children}
    </section>
  );
}
