import { useState } from "react";
import { updateProfile } from "../api/users";
import { useAuth } from "../context/AuthContext";
import * as ui from "../lib/ui";
import { BIO_MAX, validateBio, validateDisplayName } from "../lib/validation";

export default function ProfileForm() {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user.display_name);
  const [bio, setBio] = useState(user.bio ?? "");
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  // Only the fields that really changed are sent (PATCH semantics).
  const changes = {};
  if (displayName !== user.display_name) changes.display_name = displayName;
  if (bio.trim() !== (user.bio ?? "")) changes.bio = bio.trim();
  const hasChanges = Object.keys(changes).length > 0;

  async function onSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setMessage(null);

    const nextErrors = {};
    if ("display_name" in changes) {
      const problem = validateDisplayName(changes.display_name);
      if (problem) nextErrors.display_name = problem;
    }
    if ("bio" in changes) {
      const problem = validateBio(changes.bio);
      if (problem) nextErrors.bio = problem;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !hasChanges) return;

    setBusy(true);
    try {
      const updated = await updateProfile(changes);
      setUser(updated); // the whole app now shows the new data
      setMessage("Profil enregistré.");
    } catch (e) {
      if (e.code === "display_name_taken") {
        setErrors({ display_name: e.message });
      } else {
        setErrors({ form: e.message });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className={ui.form}>
      <div className={ui.field}>
        <label htmlFor="display_name">Pseudo</label>
        <input
          id="display_name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={30}
          aria-invalid={Boolean(errors.display_name)}
          className={ui.input}
        />
        {errors.display_name && (
          <p role="alert" className={ui.errorText}>
            {errors.display_name}
          </p>
        )}
      </div>

      <div className={ui.field}>
        <label htmlFor="bio">Bio</label>
        <textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={4}
          aria-invalid={Boolean(errors.bio)}
          className={ui.input}
        />
        <small className={`text-sm ${ui.muted}`}>
          {bio.length}/{BIO_MAX}
        </small>
        {errors.bio && (
          <p role="alert" className={ui.errorText}>
            {errors.bio}
          </p>
        )}
      </div>

      {errors.form && (
        <p role="alert" className={ui.errorText}>
          {errors.form}
        </p>
      )}
      {message && (
        <p role="status" className={ui.successText}>
          {message}
        </p>
      )}

      <button type="submit" disabled={busy || !hasChanges} className={`self-start ${ui.button}`}>
        {busy ? "Enregistrement..." : "Enregistrer"}
      </button>
    </form>
  );
}
