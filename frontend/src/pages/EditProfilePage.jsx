import { Link } from "react-router-dom";
import AvatarUploader from "../components/AvatarUploader";
import ProfileForm from "../components/ProfileForm";
import { useAuth } from "../context/AuthContext";
import { profilePath } from "../api/users";

export default function EditProfilePage() {
  const { user } = useAuth();

  return (
    <section>
      <h1>Edit profile</h1>
      <AvatarUploader />
      <ProfileForm />
      <p>
        <Link to={profilePath(user.display_name)}>Back to my profile</Link>
      </p>
    </section>
  );
}
