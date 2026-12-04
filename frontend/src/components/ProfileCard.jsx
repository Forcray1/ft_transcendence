import Avatar from "./Avatar";

// Displays one profile. `children` is a free slot: stats (module #9),
// the friend button (module #12), etc. will be placed there by the others.
export default function ProfileCard({ profile, children }) {
  const memberSince = new Date(profile.created_at).toLocaleDateString();

  return (
    <section className="profile-card">
      <Avatar src={profile.avatar_url} name={profile.display_name} size={128} />
      <h1>{profile.display_name}</h1>
      {profile.bio ? (
        <p className="bio">{profile.bio}</p>
      ) : (
        <p className="muted">No bio yet.</p>
      )}
      <p className="muted">Member since {memberSince}</p>
      {children}
    </section>
  );
}
