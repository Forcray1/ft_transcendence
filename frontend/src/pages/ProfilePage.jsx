import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { getUser, profilePath } from "../api/users";
import ProfileCard from "../components/ProfileCard";
import { useAuth } from "../context/AuthContext";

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

  if (loading) return <p>Loading...</p>;
  if (error) {
    return <p role="alert">{error.status === 404 ? "User not found." : error.message}</p>;
  }

  const profile = isMe ? user : fetched;
  if (!profile) return null;
  // One address per profile: /profile/ALICE becomes /profile/alice.
  if (profile.display_name !== name) {
    return <Navigate to={profilePath(profile.display_name)} replace />;
  }

  return (
    <ProfileCard profile={profile}>
      {isMe && <Link to="/settings/profile">Edit profile</Link>}
    </ProfileCard>
  );
}
