import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import * as ui from "../lib/ui";

export default function RegisterPage() {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Already logged in: go to the lobby.
  if (user) return <Navigate to="/" replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas");
      return;
    }

    if (password.length < 8) {
      setError("Le mot de passe doit faire au moins 8 caractères");
      return;
    }

    setBusy(true);
    try {
      const { register } = await import("../api/auth");
      await register(email, displayName, password);
      // After successful registration, redirect to login
      window.location.href = "/login";
    } catch (e) {
      setError(e.message || "L'inscription a échoué");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} className={`${ui.panel} ${ui.form}`}>
        <h1 className={ui.h1}>Créer un compte</h1>
        <div className={ui.field}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={ui.input}
          />
        </div>
        <div className={ui.field}>
          <label htmlFor="displayName">Pseudo</label>
          <input
            id="displayName"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            className={ui.input}
          />
        </div>
        <div className={ui.field}>
          <label htmlFor="password">Mot de passe</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={ui.input}
          />
        </div>
        <div className={ui.field}>
          <label htmlFor="confirmPassword">Confirme le mot de passe</label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className={ui.input}
          />
        </div>
        <p className={ui.muted}>
          En créant un compte, tu acceptes notre{" "}
          <Link to="/privacy" className={ui.link}>
            politique de confidentialité
          </Link>
          .
        </p>
        {error && (
          <p role="alert" className={ui.errorText}>
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`self-start ${ui.button}`}>
          {busy ? "Création..." : "Créer mon compte"}
        </button>
        <p>
          Déjà un compte ?{" "}
          <Link to="/login" className={ui.link}>
            Se connecter
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
