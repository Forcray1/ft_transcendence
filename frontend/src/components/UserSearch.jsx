import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { acceptRequest, searchUsers, sendRequest } from "../api/friends";
import { profilePath } from "../api/users";
import * as ui from "../lib/ui";
import Avatar from "./Avatar";

// Recherche d'utilisateurs par pseudo, avec possibilité de les ajouter en ami.
// `onChange` est appelé après chaque changement, pour que la page rafraîchisse ses listes.
export default function UserSearch({ onChange }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // Recherche 300 ms après que l'utilisateur arrête de taper (anti-rebond),
  // pas à chaque frappe.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setResults([]);
      setSearched(false);
      setError(null);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      searchUsers(text)
        .then((found) => {
          if (cancelled) return;
          setResults(found);
          setSearched(true);
          setError(null);
        })
        .catch((e) => {
          if (!cancelled) setError(e.message);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function act(item, action) {
    setBusyId(item.id);
    setError(null);
    try {
      const result = await action(); // { relationship }
      setResults((list) =>
        list.map((other) => (other.id === item.id ? { ...other, ...result } : other)),
      );
      if (onChange) onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">Chercher des utilisateurs</h2>
      <div className={ui.field}>
        <label htmlFor="user-search">Pseudo</label>
        <input
          id="user-search"
          className={ui.input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Au moins 2 caractères"
          maxLength={30}
        />
      </div>

      {error && <p role="alert" className={ui.errorText}>{error}</p>}
      {searched && results.length === 0 && <p className={ui.muted}>Aucun utilisateur trouvé.</p>}

      <ul className="user-list mt-3">
        {results.map((item) => (
          <li key={item.id}>
            <Avatar src={item.avatar_url} name={item.display_name} size={40} />
            <Link to={profilePath(item.display_name)} className={ui.link}>
              {item.display_name}
            </Link>
            <span className="spacer" />

            {item.relationship === "none" && (
              <button
                type="button"
                className={ui.buttonSecondary}
                onClick={() => act(item, () => sendRequest(item.id))}
                disabled={busyId === item.id}
              >
                Ajouter
              </button>
            )}
            {item.relationship === "request_sent" && (
              <span className={ui.muted}>Demande envoyée</span>
            )}
            {item.relationship === "request_received" && (
              <button
                type="button"
                className={ui.buttonSecondary}
                onClick={() => act(item, () => acceptRequest(item.id))}
                disabled={busyId === item.id}
              >
                Accepter
              </button>
            )}
            {item.relationship === "friends" && <span className={ui.muted}>Amis</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
