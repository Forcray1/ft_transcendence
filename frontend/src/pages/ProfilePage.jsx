import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getUser } from "../api/users";
import ProfileCard from "../components/ProfileCard";
import { useAuth } from "../context/AuthContext";

export default function ProfilePage() {
  const { id } = useParams(); // "3" from /profile/3 (always a string)
  const { user } = useAuth();
  const isMe = String(user.id) === id;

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
    getUser(id)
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
  }, [id, isMe]);

  if (loading) return <p>Loading...</p>;
  if (error) {
    return <p role="alert">{error.status === 404 ? "User not found." : error.message}</p>;
  }

  const profile = isMe ? user : fetched;
  if (!profile) return null;

  return (
    <ProfileCard profile={profile}>
      {isMe && <Link to="/settings/profile">Edit profile</Link>}
    </ProfileCard>
  );
}
