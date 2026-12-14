import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { dmPath } from "../api/chat";
import { getUser, profilePath } from "../api/users";
import BlockButton from "../components/BlockButton";
import FriendButton from "../components/FriendButton";
import ProfileCard from "../components/ProfileCard";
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

  const profile = isMe ? user : fetched;
  if (!profile) return null;
  // One address per profile: /profile/ALICE becomes /profile/alice.
  if (profile.display_name !== name) {
    return <Navigate to={profilePath(profile.display_name)} replace />;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <ProfileCard profile={profile}>
        {isMe && (
          <Link to="/settings/profile" className={ui.link}>
            Modifier le profil
          </Link>
        )}
        {!isMe && <FriendButton userId={profile.id} />}
        {!isMe && (
          <Link to={dmPath(profile.display_name)} className={ui.buttonSmall}>
            Envoyer un message
          </Link>
        )}
        {!isMe && <BlockButton userId={profile.id} />}
      </ProfileCard>
      <PlayerRecord displayName={profile.display_name} />
    </div>
  );
}
