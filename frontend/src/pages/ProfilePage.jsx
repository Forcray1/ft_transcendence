import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { dmPath } from "../api/chat";
import { getUser, profilePath } from "../api/users";
import BlockButton from "../components/BlockButton";
import FriendButton from "../components/FriendButton";
import ProfileCard from "../components/ProfileCard";
import { ChatIcon } from "../components/icons";
import PlayerRecord from "../components/profile/PlayerRecord";
import { useAuth } from "../context/AuthContext";
import * as ui from "../lib/ui";

export default function ProfilePage() {
  const { name } = useParams(); // "alice" from /profile/alice
  const { user } = useAuth();
  // Display names are unique whatever the case: /profile/ALICE is alice.
  const isMe = user.display_name.toLowerCase() === name.toLowerCase();

  const [fetched, setFetched] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!isMe);

  useEffect(() => {
    if (isMe) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setFetched(null);
    getUser(name)
      .then((profile) => {
        if (!cancelled) setFetched(profile);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [name, isMe]);

  if (loading) return <p className={ui.muted}>Chargement...</p>;
  if (error) {
    return (
      <p role="alert" className={ui.errorText}>
        {error.status === 404 ? "Utilisateur introuvable." : error.message}
      </p>
    );
  }

  // Right after a click on another profile (a player of the match history, for
  // example), `fetched` still holds the previous profile for one render. Never use
  // it: the redirect below would send back to that previous profile.
  const fetchedIsThisName = fetched?.display_name.toLowerCase() === name.toLowerCase();
  const profile = isMe ? user : fetchedIsThisName ? fetched : null;
  if (!profile) return <p className={ui.muted}>Chargement...</p>;
  // One address per profile: /profile/ALICE becomes /profile/alice.
  if (profile.display_name !== name) {
    return <Navigate to={profilePath(profile.display_name)} replace />;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <ProfileCard profile={profile}>
        {isMe ? (
          <Link to="/settings/profile" className={ui.link}>
            Modifier le profil
          </Link>
        ) : (
          // One row: the friend action first, then the message, then blocking (discreet).
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <FriendButton userId={profile.id} />
            <Link to={dmPath(profile.display_name)} className={ui.buttonSecondary}>
              <ChatIcon />
              Message
            </Link>
            <BlockButton userId={profile.id} className={ui.buttonQuiet} />
          </div>
        )}
      </ProfileCard>
      <PlayerRecord displayName={profile.display_name} />
    </div>
  );
}
