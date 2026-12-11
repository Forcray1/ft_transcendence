import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import * as ui from "../lib/ui";

export default function LoginPage() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Already logged in (or just logged in): go to the lobby.
  if (user) return <Navigate to="/" replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} className={`${ui.panel} ${ui.form}`}>
        <h1 className={ui.h1}>Connexion</h1>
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
        {error && (
          <p role="alert" className={ui.errorText}>
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`self-start ${ui.button}`}>
          {busy ? "Connexion..." : "Se connecter"}
        </button>
        <p>
          Pas encore de compte ?{" "}
          <Link to="/register" className={ui.link}>
            Créer un compte
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
