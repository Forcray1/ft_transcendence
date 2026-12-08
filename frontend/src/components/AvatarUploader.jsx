import { useEffect, useRef, useState } from "react";
import { removeAvatar, uploadAvatar } from "../api/users";
import { useAuth } from "../context/AuthContext";
import * as ui from "../lib/ui";
import { validateAvatarFile } from "../lib/validation";
import Avatar from "./Avatar";

export default function AvatarUploader() {
  const { user, setUser } = useAuth();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Free the temporary preview URL when it changes or the component disappears.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function onFileChosen(event) {
    const chosen = event.target.files[0];
    if (!chosen) return;

    const problem = validateAvatarFile(chosen);
    if (problem) {
      setError(problem);
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    setError(null);
    setFile(chosen);
    setPreviewUrl(URL.createObjectURL(chosen)); // local preview, nothing uploaded yet
  }

  async function onUpload() {
    setBusy(true);
    setError(null);
    try {
      setUser(await uploadAvatar(file));
      setFile(null);
      setPreviewUrl(null);
      inputRef.current.value = ""; // allows choosing the same file again later
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    setBusy(true);
    setError(null);
    try {
      setUser(await removeAvatar());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-8 flex flex-col items-start gap-5">
      <Avatar src={previewUrl || user.avatar_url} name={user.display_name} size={128} />

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={onFileChosen}
        hidden
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => inputRef.current.click()}
          disabled={busy}
          className={ui.buttonSecondary}
        >
          Choisir une image
        </button>
        <button type="button" onClick={onUpload} disabled={!file || busy} className={ui.button}>
          {busy ? "Envoi..." : "Envoyer"}
        </button>
        <button type="button" onClick={onRemove} disabled={busy} className={ui.buttonSecondary}>
          Supprimer
        </button>
      </div>

      {error && (
        <p role="alert" className={ui.errorText}>
          {error}
        </p>
      )}
    </div>
  );
}
