import { Link } from "react-router-dom";
import AvatarUploader from "../components/AvatarUploader";
import ProfileForm from "../components/ProfileForm";
import { useAuth } from "../context/AuthContext";
import { profilePath } from "../api/users";
import * as ui from "../lib/ui";

export default function EditProfilePage() {
  const { user } = useAuth();

  return (
    <section className={`${ui.panel} mx-auto max-w-2xl`}>
      <h1 className={`mb-6 ${ui.h1}`}>Modifier le profil</h1>
      <AvatarUploader />
      <ProfileForm />
      <p className="mt-6">
        <Link to={profilePath(user.display_name)} className={ui.link}>
          Retour à mon profil
        </Link>
      </p>
    </section>
  );
}
